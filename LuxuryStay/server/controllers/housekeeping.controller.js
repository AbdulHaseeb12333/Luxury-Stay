const HousekeepingTask = require('../models/housekeepingTask.model');
const MaintenanceRequest = require('../models/maintenanceRequest.model');
const Room = require('../models/room.model');
const Booking = require('../models/booking.model');
const User = require('../models/user.model');
const {
  autoAssignCleaningForRoom,
  getChecklistForTaskType,
} = require('../utils/autoHousekeeping');
const { createStaffNotification } = require('../utils/notify.util');
const { createGuestNotification } = require('../utils/guestNotify.util');

const generateTaskCode = () =>
  `HK-${Math.floor(1000 + Math.random() * 9000)}-${Date.now().toString().slice(-3)}`;

const roomHasRoomService = (room) => {
  if (!room) return false;
  const type = String(room.type || '').trim().toLowerCase();
  if (type === 'solo' || type === 'solo sanctuary') return false;
  if (Array.isArray(room.amenities) && room.amenities.length > 0) {
    return room.amenities.some(
      (item) => String(item || '').trim().toLowerCase() === 'room service'
    );
  }
  return true;
};

const pickAvailableHousekeeper = async () => {
  const staffList = await User.find({
    role: { $regex: /^housekeeping$/i },
    isActive: { $ne: false },
  }).select('_id');

  if (staffList.length === 0) return null;

  const workloads = await Promise.all(
    staffList.map(async (s) => {
      const openCount = await HousekeepingTask.countDocuments({
        assignedTo: s._id,
        status: 'Pending',
      });
      return { id: s._id, openCount };
    })
  );

  workloads.sort((a, b) => a.openCount - b.openCount);
  return workloads[0].id;
};

const buildChecklist = (taskType) => {
  const fromUtil =
    typeof getChecklistForTaskType === 'function' ? getChecklistForTaskType(taskType) : [];
  if (Array.isArray(fromUtil) && fromUtil.length > 0) return fromUtil;
  return [
    { label: 'Knock & greet guest politely before entering', done: false },
    { label: `Complete ${taskType}`, done: false },
    { label: 'Replace fresh towels, linens & toiletries', done: false },
    { label: 'Final suite inspection & freshening', done: false },
  ];
};

// 1. GET /api/housekeeping
exports.getAllHousekeepingData = async (req, res) => {
  try {
    const userId = String(req.user?.id || req.user?._id);
    const isHousekeeper = String(req.user?.role || '').toLowerCase() === 'housekeeping';

    const dirtyRooms = await Room.find({ status: 'Cleaning' }).select('_id');
    for (const dr of dirtyRooms) {
      await autoAssignCleaningForRoom(dr._id, {
        taskType: 'Turnover Cleaning',
        priority: 'High',
        notes: 'Room cleaning, towel replacement & toiletries restock',
      });
    }

    const taskQuery = isHousekeeper ? { assignedTo: userId } : {};

    const [tasks, allRooms, staff, openMaintenanceCount] = await Promise.all([
      HousekeepingTask.find(taskQuery)
        .populate('room', 'roomNumber floor type status')
        .populate('assignedTo', 'firstName lastName role')
        .populate('scheduledBy', 'firstName lastName role')
        .populate('requestedBy', 'firstName lastName role')
        .populate('completedBy', 'firstName lastName')
        .sort({ status: -1, priority: -1, createdAt: -1 }),
      Room.find().select('roomNumber floor type status').sort({ floor: 1, roomNumber: 1 }),
      User.find({ role: { $regex: /^housekeeping$/i }, isActive: { $ne: false } })
        .select('firstName lastName role')
        .sort({ firstName: 1 }),
      MaintenanceRequest.countDocuments({ status: { $in: ['Pending', 'In Progress'] } }),
    ]);

    for (const t of tasks) {
      if (t.status === 'Pending' && (!t.checklist || t.checklist.length === 0)) {
        t.checklist = buildChecklist(t.taskType);
        await t.save();
      }
    }

    let visibleRooms = allRooms;
    if (isHousekeeper) {
      const assignedRoomIds = new Set(
        tasks.filter((t) => t.room?._id).map((t) => String(t.room._id))
      );
      visibleRooms = allRooms.filter((r) => assignedRoomIds.has(String(r._id)));
    }

    const stats = {
      roomsNeedingCleaning: visibleRooms.filter((r) => r.status === 'Cleaning').length,
      pendingCount: tasks.filter((t) => t.status === 'Pending').length,
      completedCount: tasks.filter((t) => t.status === 'Completed').length,
      openMaintenanceCount,
    };

    res.status(200).json({ tasks, rooms: visibleRooms, staff, stats });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load housekeeping data', error: error.message });
  }
};

// 2. POST /api/housekeeping/schedule
exports.scheduleCleaningTask = async (req, res) => {
  try {
    const {
      roomId,
      taskType = 'Turnover Cleaning',
      priority = 'Normal',
      assignedTo = null,
      notes = '',
    } = req.body;

    if (!roomId) {
      return res.status(400).json({ message: 'Please select a room to schedule cleaning.' });
    }

    const room = await Room.findById(roomId);
    if (!room) {
      return res.status(404).json({ message: 'Selected room not found.' });
    }

    if (room.status === 'Occupied') {
      return res.status(400).json({
        message: `Suite #${room.roomNumber} is currently Occupied.`,
      });
    }

    const existingPending = await HousekeepingTask.findOne({ room: room._id, status: 'Pending' });
    if (existingPending) {
      return res.status(400).json({
        message: `Suite #${room.roomNumber} already has an active cleaning task (${existingPending.taskCode}).`,
      });
    }

    let task;
    if (!assignedTo) {
      task = await autoAssignCleaningForRoom(room._id, {
        taskType,
        priority,
        notes: notes.trim() || 'Room cleaning, towel replacement & toiletries restock',
        scheduledBy: req.user?.id || req.user?._id,
      });
    } else {
      const assignee = await User.findOne({
        _id: assignedTo,
        role: { $regex: /^housekeeping$/i },
      });
      if (!assignee) {
        return res.status(400).json({ message: 'Tasks can only be assigned to Housekeeping staff.' });
      }

      task = await HousekeepingTask.create({
        taskCode: generateTaskCode(),
        room: room._id,
        requestSource: 'Staff',
        taskType,
        priority,
        status: 'Pending',
        checklist: buildChecklist(taskType),
        assignedTo: assignee._id,
        scheduledBy: req.user?.id || req.user?._id,
        notes: notes.trim(),
      });
    }

    if (room.status === 'Available') {
      room.status = 'Cleaning';
      await room.save();
    }

    await createStaffNotification({
      type: 'HOUSEKEEPING_ASSIGNED',
      priority: priority === 'Urgent' || priority === 'High' ? 'high' : 'normal',
      title: `Cleaning Task Scheduled • Suite #${room.roomNumber}`,
      message: `${taskType} (${task.taskCode}) scheduled for Suite #${room.roomNumber} • Priority: ${priority}.`,
      link: '/admin/housekeeping',
      room: room._id,
      targetUser: task.assignedTo || null,
      targetRoles: ['admin', 'manager', 'housekeeping'],
    });

    res.status(201).json({
      message: `Cleaning task ${task.taskCode} assigned for Suite #${room.roomNumber}`,
      task,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to schedule cleaning task', error: error.message });
  }
};

// 3. PATCH /api/housekeeping/:id/checklist/:itemId
exports.toggleChecklistItem = async (req, res) => {
  try {
    const { id, itemId } = req.params;
    const userId = String(req.user?.id || req.user?._id);
    const isHousekeeper = String(req.user?.role || '').toLowerCase() === 'housekeeping';

    const task = await HousekeepingTask.findById(id)
      .populate('room', 'roomNumber type')
      .populate('assignedTo', 'firstName lastName');
    if (!task) {
      return res.status(404).json({ message: 'Cleaning task not found.' });
    }

    if (isHousekeeper && String(task.assignedTo?._id || task.assignedTo) !== userId) {
      return res.status(403).json({ message: 'You can only update your own assigned tasks.' });
    }

    const item = task.checklist.id(itemId);
    if (!item) {
      return res.status(404).json({ message: 'Checklist item not found.' });
    }

    const prevDoneCount = task.checklist.filter((c) => c.done).length;
    item.done = !item.done;
    await task.save();

    const newDoneCount = task.checklist.filter((c) => c.done).length;
    const totalCount = task.checklist.length;

    // Notify Guest when Housekeeper begins working on their request (0 -> 1 step completed)
    if (
      task.requestSource === 'Guest' &&
      task.requestedBy &&
      prevDoneCount === 0 &&
      newDoneCount === 1
    ) {
      const staffName = task.assignedTo
        ? `${task.assignedTo.firstName} ${task.assignedTo.lastName}`.trim()
        : 'Housekeeping Staff';
      await createGuestNotification({
        targetUser: task.requestedBy,
        type: 'GUEST_HK_IN_PROGRESS',
        priority: 'normal',
        title: `Housekeeping In Progress • Suite #${task.room?.roomNumber || '—'}`,
        message: `${staffName} has started your "${task.taskType}" request (${task.taskCode}) — ${newDoneCount}/${totalCount} steps completed.`,
        actionType: 'VIEW_ROOM_CARE',
        booking: task.booking || null,
        room: task.room?._id || null,
      });
    }

    res.status(200).json({
      message: `${item.label} — ${item.done ? 'Done' : 'Unchecked'}`,
      task,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update checklist item', error: error.message });
  }
};

// 4. PATCH /api/housekeeping/:id/complete
exports.completeCleaningTask = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = String(req.user?.id || req.user?._id);
    const isHousekeeper = String(req.user?.role || '').toLowerCase() === 'housekeeping';

    const task = await HousekeepingTask.findById(id)
      .populate('room')
      .populate('assignedTo', 'firstName lastName');
    if (!task) {
      return res.status(404).json({ message: 'Cleaning task not found.' });
    }

    if (isHousekeeper && String(task.assignedTo?._id || task.assignedTo) !== userId) {
      return res.status(403).json({ message: 'You can only complete cleaning tasks assigned to you.' });
    }

    if (Array.isArray(task.checklist)) {
      task.checklist.forEach((c) => {
        c.done = true;
      });
    }

    task.status = 'Completed';
    task.completedBy = userId;
    task.completedAt = new Date();
    await task.save();

    let roomMsg = '';
    if (task.room && task.room.status === 'Cleaning') {
      const remainingPending = await HousekeepingTask.countDocuments({
        room: task.room._id,
        _id: { $ne: task._id },
        status: 'Pending',
      });
      if (remainingPending === 0) {
        await Room.findByIdAndUpdate(task.room._id, { status: 'Available' });
        roomMsg = ` • Suite #${task.room.roomNumber} is now Available`;
      }
    }

    if (task.room) {
      await createStaffNotification({
        type: 'HOUSEKEEPING_COMPLETED',
        priority: 'normal',
        title: `Housekeeping Completed • Suite #${task.room.roomNumber}`,
        message: `Task ${task.taskCode} (${task.taskType}) completed${roomMsg}.`,
        link: '/admin/rooms',
        room: task.room._id,
        targetRoles: ['admin', 'manager', 'receptionist'],
      });
    }

    // Notify Guest if this was a Guest Housekeeping Request
    if (task.requestSource === 'Guest' && task.requestedBy) {
      const staffName = task.assignedTo
        ? `${task.assignedTo.firstName} ${task.assignedTo.lastName}`.trim()
        : 'Housekeeping Team';
      await createGuestNotification({
        targetUser: task.requestedBy,
        type: 'GUEST_HK_COMPLETED',
        priority: 'normal',
        title: `Housekeeping Completed • Suite #${task.room?.roomNumber || '—'}`,
        message: `Your "${task.taskType}" request (${task.taskCode}) has been completed by ${staffName}. Enjoy your refreshed suite!`,
        actionType: 'VIEW_ROOM_CARE',
        booking: task.booking || null,
        room: task.room?._id || null,
      });
    }

    res.status(200).json({
      message: `Task ${task.taskCode} completed${roomMsg}`,
      task,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to complete cleaning task', error: error.message });
  }
};

// 5. PATCH /api/housekeeping/rooms/:roomId/mark-clean
exports.markRoomCleanDirectly = async (req, res) => {
  try {
    const { roomId } = req.params;
    const userId = String(req.user?.id || req.user?._id);
    const isHousekeeper = String(req.user?.role || '').toLowerCase() === 'housekeeping';

    if (isHousekeeper) {
      const hasAssignment = await HousekeepingTask.exists({
        room: roomId,
        assignedTo: userId,
        status: 'Pending',
      });
      if (!hasAssignment) {
        return res.status(403).json({ message: 'This room is not assigned to you.' });
      }
    }

    const room = await Room.findById(roomId);
    if (!room) {
      return res.status(404).json({ message: 'Room not found.' });
    }

    const pendingGuestTasks = await HousekeepingTask.find({
      room: room._id,
      status: 'Pending',
      requestSource: 'Guest',
      requestedBy: { $ne: null },
    }).select('taskCode taskType requestedBy booking');

    room.status = 'Available';
    await room.save();

    await HousekeepingTask.updateMany(
      { room: room._id, status: 'Pending' },
      {
        $set: {
          status: 'Completed',
          completedBy: userId,
          completedAt: new Date(),
        },
      }
    );

    for (const gt of pendingGuestTasks) {
      await createGuestNotification({
        targetUser: gt.requestedBy,
        type: 'GUEST_HK_COMPLETED',
        priority: 'normal',
        title: `Housekeeping Completed • Suite #${room.roomNumber}`,
        message: `Your "${gt.taskType}" request (${gt.taskCode}) for Suite #${room.roomNumber} has been completed.`,
        actionType: 'VIEW_ROOM_CARE',
        booking: gt.booking || null,
        room: room._id,
      });
    }

    await createStaffNotification({
      type: 'HOUSEKEEPING_COMPLETED',
      priority: 'normal',
      title: `Suite Ready • #${room.roomNumber}`,
      message: `Suite #${room.roomNumber} has been sanitized and marked Available for check-in.`,
      link: '/admin/rooms',
      room: room._id,
      targetRoles: ['admin', 'manager', 'receptionist'],
    });

    res.status(200).json({
      message: `Suite #${room.roomNumber} cleaned and marked Available`,
      room,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to mark room clean', error: error.message });
  }
};

// 6. POST /api/housekeeping/guest-request (Online Guest Requests Housekeeping)
exports.createGuestHousekeepingRequest = async (req, res) => {
  try {
    const guestId = req.user?.id || req.user?._id;
    const {
      bookingId,
      taskType = 'Linen & Towels Refresh',
      priority = 'Normal',
      notes = '',
    } = req.body;

    if (!bookingId) {
      return res.status(400).json({ message: 'Please select your active Checked-In suite.' });
    }

    const booking = await Booking.findOne({
      _id: bookingId,
      guest: guestId,
    }).populate('room');

    if (!booking || !booking.room) {
      return res.status(404).json({ message: 'Active reservation not found for your account.' });
    }

    if (booking.status !== 'Checked-In') {
      return res.status(400).json({
        message: `Housekeeping requests are only allowed when status is Checked-In (Current status: ${booking.status}).`,
      });
    }

    if (!roomHasRoomService(booking.room)) {
      return res.status(403).json({
        message: `Room Service is not included with ${booking.room.type} (Room #${booking.room.roomNumber}).`,
      });
    }

    const existingSameTask = await HousekeepingTask.findOne({
      room: booking.room._id,
      taskType,
      status: 'Pending',
    });

    if (existingSameTask) {
      return res.status(400).json({
        message: `A "${taskType}" request (${existingSameTask.taskCode}) is already pending for Suite #${booking.room.roomNumber}.`,
      });
    }

    const allowedPriorities = ['Normal', 'High', 'Urgent'];
    const safePriority = allowedPriorities.includes(priority) ? priority : 'Normal';
    const chosenHousekeeperId = await pickAvailableHousekeeper();

    const created = await HousekeepingTask.create({
      taskCode: generateTaskCode(),
      room: booking.room._id,
      booking: booking._id,
      requestedBy: guestId,
      requestSource: 'Guest',
      taskType,
      priority: safePriority,
      status: 'Pending',
      checklist: buildChecklist(taskType),
      assignedTo: chosenHousekeeperId,
      scheduledBy: guestId,
      notes: notes.trim() || `Guest requested ${taskType} for Suite #${booking.room.roomNumber}`,
    });

    const populatedTask = await HousekeepingTask.findById(created._id)
      .populate('room', 'roomNumber floor type')
      .populate('booking', 'bookingCode')
      .populate('assignedTo', 'firstName lastName role');

    const staffName = populatedTask.assignedTo
      ? `${populatedTask.assignedTo.firstName} ${populatedTask.assignedTo.lastName}`.trim()
      : 'Housekeeping Team';

    await createStaffNotification({
      type: 'HOUSEKEEPING_ASSIGNED',
      priority: safePriority === 'Urgent' || safePriority === 'High' ? 'high' : 'normal',
      title: `Guest Housekeeping Request • Suite #${booking.room.roomNumber}`,
      message: `In-house guest requested "${taskType}" (${populatedTask.taskCode}) • Assigned to ${staffName}.`,
      link: '/admin/housekeeping',
      booking: booking._id,
      room: booking.room._id,
      targetUser: chosenHousekeeperId || null,
      targetRoles: ['admin', 'manager', 'receptionist', 'housekeeping'],
    });

    await createGuestNotification({
      targetUser: guestId,
      type: 'GUEST_HK_SUBMITTED',
      priority: 'normal',
      title: `Housekeeping Requested • Suite #${booking.room.roomNumber}`,
      message: `Request ${populatedTask.taskCode} ("${taskType}", Priority: ${safePriority}) received and assigned to ${staffName}. We will notify you as work progresses.`,
      actionType: 'VIEW_ROOM_CARE',
      booking: booking._id,
      room: booking.room._id,
    });

    res.status(201).json({
      message: `Housekeeping request ${populatedTask.taskCode} submitted & assigned to ${staffName}.`,
      task: populatedTask,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to submit housekeeping request', error: error.message });
  }
};

// 7. GET /api/housekeeping/my-requests
exports.getMyGuestHousekeepingRequests = async (req, res) => {
  try {
    const guestId = req.user?.id || req.user?._id;
    const tasks = await HousekeepingTask.find({
      requestedBy: guestId,
      requestSource: 'Guest',
    })
      .populate('room', 'roomNumber floor type')
      .populate('booking', 'bookingCode')
      .populate('assignedTo', 'firstName lastName role')
      .populate('completedBy', 'firstName lastName')
      .sort({ createdAt: -1 });

    res.status(200).json({ tasks });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load your housekeeping requests', error: error.message });
  }
};
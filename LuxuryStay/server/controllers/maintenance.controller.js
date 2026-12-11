const MaintenanceRequest = require('../models/maintenanceRequest.model');
const HousekeepingTask = require('../models/housekeepingTask.model');
const Room = require('../models/room.model');
const Booking = require('../models/booking.model');
const User = require('../models/user.model');
const { createStaffNotification } = require('../utils/notify.util');
const { createGuestNotification } = require('../utils/guestNotify.util');

const generateTicketCode = () =>
  `MNT-${Math.floor(1000 + Math.random() * 9000)}-${Date.now().toString().slice(-2)}`;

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

const getRoomMaintenanceStatusValue = () => {
  const enumVals = Room.schema.path('status')?.enumValues || [];
  if (enumVals.includes('Under Maintenance')) return 'Under Maintenance';
  if (enumVals.includes('Maintenance')) return 'Maintenance';
  return 'Under Maintenance';
};

const pickAvailableTechnician = async () => {
  const techs = await User.find({
    role: { $regex: /^maintenance$/i },
    isActive: { $ne: false },
  }).select('_id');

  if (techs.length === 0) return null;

  const workloads = await Promise.all(
    techs.map(async (t) => {
      const openCount = await MaintenanceRequest.countDocuments({
        assignedTo: t._id,
        status: { $in: ['Pending', 'In Progress'] },
      });
      return { id: t._id, openCount };
    })
  );

  workloads.sort((a, b) => a.openCount - b.openCount);
  return workloads[0].id;
};

// 1. Get Maintenance Requests (Individual isolation for Maintenance staff; full view for Admin/Manager/Receptionist)
exports.getAllMaintenanceRequests = async (req, res) => {
  try {
    const userId = String(req.user?.id || req.user?._id);
    const userRole = String(req.user?.role || '').toLowerCase();

    if (userRole === 'housekeeping') {
      return res.status(403).json({
        message: 'Access denied. Housekeeping staff cannot view or manage maintenance queues.',
      });
    }

    const isTechnician = userRole === 'maintenance';
    const requestQuery = isTechnician ? { assignedTo: userId } : {};

    const [requests, allRooms, technicians] = await Promise.all([
      MaintenanceRequest.find(requestQuery)
        .populate('room', 'roomNumber floor type status')
        .populate('reportedBy', 'firstName lastName role email')
        .populate('assignedTo', 'firstName lastName role')
        .populate('resolvedBy', 'firstName lastName')
        .sort({ status: 1, priority: -1, createdAt: -1 }),
      Room.find().select('roomNumber floor type status').sort({ floor: 1, roomNumber: 1 }),
      User.find({ role: { $regex: /^maintenance$/i }, isActive: { $ne: false } })
        .select('firstName lastName role')
        .sort({ firstName: 1 }),
    ]);

    const stats = {
      total: requests.length,
      pendingCount: requests.filter((r) => r.status === 'Pending').length,
      inProgressCount: requests.filter((r) => r.status === 'In Progress').length,
      resolvedCount: requests.filter((r) => r.status === 'Resolved').length,
      guestReportedCount: requests.filter((r) => r.reporterType === 'Guest').length,
    };

    res.status(200).json({ requests, rooms: allRooms, technicians, stats });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load maintenance requests', error: error.message });
  }
};

// 2. Staff / Housekeeping / Admin Reports Maintenance Issue
exports.createStaffMaintenanceRequest = async (req, res) => {
  try {
    const userId = req.user?.id || req.user?._id;
    const userRole = String(req.user?.role || '').toLowerCase();

    const {
      roomId,
      category = 'Other',
      priority = 'Normal',
      description,
      putRoomUnderMaintenance = false,
      assignedTo = null,
    } = req.body;

    if (!roomId || !description?.trim()) {
      return res.status(400).json({ message: 'Room and issue description are required.' });
    }

    if (userRole === 'housekeeping') {
      const isAssigned = await HousekeepingTask.exists({
        room: roomId,
        assignedTo: userId,
      });
      if (!isAssigned) {
        return res.status(403).json({
          message: 'Housekeeping staff can only report maintenance for rooms assigned to them.',
        });
      }
    }

    const room = await Room.findById(roomId);
    if (!room) {
      return res.status(404).json({ message: 'Selected room not found.' });
    }

    const chosenTechId =
      userRole === 'maintenance'
        ? assignedTo || userId
        : assignedTo || (await pickAvailableTechnician());

    const ticket = await MaintenanceRequest.create({
      ticketCode: generateTicketCode(),
      room: room._id,
      reportedBy: userId,
      reporterType: 'Staff',
      category,
      priority,
      description: description.trim(),
      status: 'Pending',
      assignedTo: chosenTechId,
    });

    let roomNotice = '';
    if (putRoomUnderMaintenance && room.status !== 'Occupied') {
      room.status = getRoomMaintenanceStatusValue();
      await room.save();
      roomNotice = ` • Suite #${room.roomNumber} marked Under Maintenance`;
    }

    const isUrgent = ['Urgent', 'High'].includes(priority);
    await createStaffNotification({
      type: priority === 'Urgent' ? 'MAINTENANCE_URGENT' : 'MAINTENANCE_REPORTED',
      priority: priority === 'Urgent' ? 'critical' : isUrgent ? 'high' : 'normal',
      title: `${priority === 'Urgent' ? 'URGENT ' : ''}Maintenance • Suite #${room.roomNumber}`,
      message: `[${category}] ${description.trim()} (${ticket.ticketCode})${roomNotice}`,
      link: '/admin/maintenance',
      room: room._id,
      targetUser: chosenTechId || null,
      targetRoles: putRoomUnderMaintenance
        ? ['admin', 'manager', 'receptionist', 'maintenance']
        : ['admin', 'manager', 'maintenance'],
    });

    res.status(201).json({
      message: `Maintenance ticket ${ticket.ticketCode} created${roomNotice}`,
      request: ticket,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to report maintenance issue', error: error.message });
  }
};

// 3. Update Maintenance Request Status (Pending -> In Progress -> Resolved)
exports.updateMaintenanceStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, assignedTo, resolutionNotes } = req.body;
    const userId = String(req.user?.id || req.user?._id);
    const userRole = String(req.user?.role || '').toLowerCase();

    if (userRole === 'housekeeping') {
      return res.status(403).json({
        message: 'Housekeeping staff are not authorized to start or resolve maintenance tickets.',
      });
    }

    const ticket = await MaintenanceRequest.findById(id)
      .populate('room')
      .populate('assignedTo', 'firstName lastName');
    if (!ticket) {
      return res.status(404).json({ message: 'Maintenance request not found.' });
    }

    if (
      userRole === 'maintenance' &&
      String(ticket.assignedTo?._id || ticket.assignedTo) !== userId
    ) {
      return res.status(403).json({
        message: 'You can only update maintenance tickets assigned to you.',
      });
    }

    const prevStatus = ticket.status;
    if (status) ticket.status = status;
    if (assignedTo !== undefined) ticket.assignedTo = assignedTo || null;
    if (resolutionNotes !== undefined) ticket.resolutionNotes = resolutionNotes.trim();

    let roomReleaseNote = '';

    if (status === 'Resolved') {
      ticket.resolvedBy = userId;
      ticket.resolvedAt = new Date();

      const maintStatusVal = getRoomMaintenanceStatusValue();
      if (
        ticket.room &&
        (ticket.room.status === maintStatusVal ||
          ticket.room.status === 'Maintenance' ||
          ticket.room.status === 'Under Maintenance')
      ) {
        const otherOpen = await MaintenanceRequest.countDocuments({
          room: ticket.room._id,
          _id: { $ne: ticket._id },
          status: { $in: ['Pending', 'In Progress'] },
        });
        if (otherOpen === 0) {
          await Room.findByIdAndUpdate(ticket.room._id, { status: 'Available' });
          roomReleaseNote = ` • Suite #${ticket.room.roomNumber} is now Available`;
        }
      }
    }

    await ticket.save();

    const techName =
      ticket.assignedTo && typeof ticket.assignedTo === 'object'
        ? `${ticket.assignedTo.firstName || ''} ${ticket.assignedTo.lastName || ''}`.trim()
        : 'Engineering Specialist';

    if (status === 'Resolved' && ticket.room) {
      await createStaffNotification({
        type: 'MAINTENANCE_RESOLVED',
        priority: 'normal',
        title: `Maintenance Resolved • Suite #${ticket.room.roomNumber}`,
        message: `Ticket ${ticket.ticketCode} (${ticket.category}) resolved${roomReleaseNote}.`,
        link: '/admin/maintenance',
        room: ticket.room._id,
        targetRoles: ['admin', 'manager', 'receptionist', 'housekeeping'],
      });

      if (ticket.reporterType === 'Guest' && ticket.reportedBy) {
        const noteText = ticket.resolutionNotes
          ? ` Technician Note: "${ticket.resolutionNotes}".`
          : '';
        await createGuestNotification({
          targetUser: ticket.reportedBy,
          type: 'GUEST_MNT_RESOLVED',
          priority: 'normal',
          title: `Maintenance Resolved • Suite #${ticket.room.roomNumber}`,
          message: `Your ticket ${ticket.ticketCode} (${ticket.category}) has been resolved by ${techName}.${noteText}`,
          actionType: 'VIEW_ROOM_CARE',
          booking: ticket.booking || null,
          room: ticket.room._id,
        });
      }
    } else if (status === 'In Progress' && prevStatus !== 'In Progress' && ticket.room) {
      await createStaffNotification({
        type: 'MAINTENANCE_REPORTED',
        priority: 'normal',
        title: `Repair In Progress • Suite #${ticket.room.roomNumber}`,
        message: `Technician started work on ticket ${ticket.ticketCode} (${ticket.category}).`,
        link: '/admin/maintenance',
        room: ticket.room._id,
        targetRoles: ['admin', 'manager'],
      });

      if (ticket.reporterType === 'Guest' && ticket.reportedBy) {
        await createGuestNotification({
          targetUser: ticket.reportedBy,
          type: 'GUEST_MNT_IN_PROGRESS',
          priority: 'normal',
          title: `Technician Working • Suite #${ticket.room.roomNumber}`,
          message: `${techName} has started repair work on your ticket ${ticket.ticketCode} (${ticket.category}).`,
          actionType: 'VIEW_ROOM_CARE',
          booking: ticket.booking || null,
          room: ticket.room._id,
        });
      }
    }

    res.status(200).json({
      message: `Ticket ${ticket.ticketCode} updated to ${ticket.status}${roomReleaseNote}`,
      request: ticket,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update maintenance ticket', error: error.message });
  }
};

// 4. Online Guest Reports Issue for Their Checked-In Room
exports.createGuestMaintenanceRequest = async (req, res) => {
  try {
    const guestId = req.user?.id || req.user?._id;
    const { bookingId, category = 'Other', priority = 'High', description } = req.body;

    if (!bookingId || !description?.trim()) {
      return res.status(400).json({ message: 'Active booking and issue description are required.' });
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
        message: `Maintenance issues can only be reported when status is Checked-In (Current status: ${booking.status}).`,
      });
    }

    if (!roomHasRoomService(booking.room)) {
      return res.status(403).json({
        message: `In-room service requests are not included with ${booking.room.type} (Room #${booking.room.roomNumber}).`,
      });
    }

    const allowedPriorities = ['Normal', 'High', 'Urgent'];
    const safePriority = allowedPriorities.includes(priority) ? priority : 'High';
    const chosenTechId = await pickAvailableTechnician();

    const created = await MaintenanceRequest.create({
      ticketCode: generateTicketCode(),
      room: booking.room._id,
      booking: booking._id,
      reportedBy: guestId,
      reporterType: 'Guest',
      category,
      priority: safePriority,
      description: description.trim(),
      status: 'Pending',
      assignedTo: chosenTechId,
    });

    const populatedTicket = await MaintenanceRequest.findById(created._id)
      .populate('room', 'roomNumber floor type')
      .populate('booking', 'bookingCode')
      .populate('assignedTo', 'firstName lastName role');

    const techName = populatedTicket.assignedTo
      ? `${populatedTicket.assignedTo.firstName} ${populatedTicket.assignedTo.lastName}`.trim()
      : 'Engineering Team';

    await createStaffNotification({
      type: safePriority === 'Urgent' ? 'MAINTENANCE_URGENT' : 'MAINTENANCE_REPORTED',
      priority: safePriority === 'Urgent' ? 'critical' : 'high',
      title: `Guest Maintenance Alert • Suite #${booking.room.roomNumber}`,
      message: `In-house guest reported [${category}]: "${description.trim()}" (${populatedTicket.ticketCode}) • Assigned to ${techName}.`,
      link: '/admin/maintenance',
      booking: booking._id,
      room: booking.room._id,
      targetUser: chosenTechId || null,
      targetRoles: ['admin', 'manager', 'receptionist', 'maintenance'],
    });

    await createGuestNotification({
      targetUser: guestId,
      type: 'GUEST_MNT_SUBMITTED',
      priority: safePriority === 'Urgent' ? 'high' : 'normal',
      title: `Maintenance Ticket Logged • Suite #${booking.room.roomNumber}`,
      message: `Ticket ${populatedTicket.ticketCode} [${category}] submitted and assigned to ${techName}. You will receive live updates as repairs progress.`,
      actionType: 'VIEW_ROOM_CARE',
      booking: booking._id,
      room: booking.room._id,
    });

    res.status(201).json({
      message: `Maintenance ticket ${populatedTicket.ticketCode} submitted & assigned to ${techName}.`,
      request: populatedTicket,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to submit maintenance request', error: error.message });
  }
};

// 5. Online Guest Tracks Own Submitted Maintenance Requests
exports.getMyGuestMaintenanceRequests = async (req, res) => {
  try {
    const guestId = req.user?.id || req.user?._id;
    const requests = await MaintenanceRequest.find({
      reportedBy: guestId,
      reporterType: 'Guest',
    })
      .populate('room', 'roomNumber floor type')
      .populate('booking', 'bookingCode')
      .populate('assignedTo', 'firstName lastName role')
      .populate('resolvedBy', 'firstName lastName')
      .sort({ createdAt: -1 });

    res.status(200).json({ requests });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load your maintenance requests', error: error.message });
  }
};
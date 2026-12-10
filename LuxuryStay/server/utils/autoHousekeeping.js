const HousekeepingTask = require('../models/housekeepingTask.model');
const User = require('../models/user.model');

const DEFAULT_CHECKLIST_BY_TYPE = {
  'Post-Checkout Turnover': [
    { label: 'Strip & replace bed sheets, duvet & pillow covers', done: false },
    { label: 'Place fresh bath towels, hand towels & bath mat', done: false },
    { label: 'Restock shampoo, body wash, soap, tissue & dental kit', done: false },
    { label: 'Deep clean & sanitize bathroom, mirror & fixtures', done: false },
    { label: 'Vacuum carpet, mop floor & dust all surfaces', done: false },
    { label: 'Refill complimentary water bottles, tea/coffee & check AC/TV', done: false },
  ],
  'Turnover Cleaning': [
    { label: 'Change bed linen & arrange fresh pillows', done: false },
    { label: 'Replace bath & hand towels in bathroom', done: false },
    { label: 'Restock shampoo, soap, conditioner & tissues', done: false },
    { label: 'Sanitize washroom & mop/vacuum room floor', done: false },
    { label: 'Restock mineral water bottles & empty trash bins', done: false },
  ],
  'Deep Sanitization': [
    { label: 'Full disinfectant spray on mattress, sofa & curtains', done: false },
    { label: 'Deep scrub bathroom tiles, shower & washbasin', done: false },
    { label: 'Replace all towels, bathrobes & toiletries', done: false },
    { label: 'Sanitize AC vents, remote controls & door handles', done: false },
  ],
  'Linen & Towels Refresh': [
    { label: 'Replace used bed sheets & pillowcases', done: false },
    { label: 'Place fresh bath towels, face towels & bath mat', done: false },
    { label: 'Restock soap, shampoo & tissue box', done: false },
  ],
  'VIP Pre-Arrival Inspection': [
    { label: 'Verify crisp bed linen & VIP welcome amenities', done: false },
    { label: 'Check fresh towels, bathrobes, shampoo & luxury soap set', done: false },
    { label: 'Inspect room fragrance, AC cooling, lighting & Wi-Fi', done: false },
  ],
};

exports.getChecklistForTaskType = (taskType) => {
  const list = DEFAULT_CHECKLIST_BY_TYPE[taskType] || DEFAULT_CHECKLIST_BY_TYPE['Turnover Cleaning'];
  return list.map((item) => ({ label: item.label, done: false }));
};

const generateTaskCode = () =>
  `HK-${Math.floor(1000 + Math.random() * 9000)}-${Date.now().toString().slice(-3)}`;

exports.autoAssignCleaningForRoom = async (roomId, options = {}) => {
  if (!roomId) return null;

  const {
    taskType = 'Turnover Cleaning',
    priority = 'High',
    notes = 'Full room cleaning, fresh towels & toiletries restock',
    scheduledBy = null,
  } = options;

  // Find all existing pending tasks for this room
  const existingTasks = await HousekeepingTask.find({
    room: roomId,
    status: 'Pending',
  }).sort({ createdAt: 1 });

  if (existingTasks.length > 0) {
    // Auto-remove any duplicate pending tasks for the same room
    if (existingTasks.length > 1) {
      const duplicateIds = existingTasks.slice(1).map((t) => t._id);
      await HousekeepingTask.deleteMany({ _id: { $in: duplicateIds } });
    }

    const primary = existingTasks[0];
    // Backfill checklist if old task had empty checklist
    if (!primary.checklist || primary.checklist.length === 0) {
      primary.checklist = exports.getChecklistForTaskType(primary.taskType || taskType);
      await primary.save();
    }
    return primary;
  }

  // Strictly 'housekeeping' role only
  const hkStaff = await User.find({
    role: 'housekeeping',
    isActive: { $ne: false },
  }).select('_id');

  let chosenStaffId = null;

  if (hkStaff.length > 0) {
    const workloads = await Promise.all(
      hkStaff.map(async (member) => {
        const pendingCount = await HousekeepingTask.countDocuments({
          assignedTo: member._id,
          status: 'Pending',
        });
        return { staffId: member._id, pendingCount };
      })
    );

    workloads.sort((a, b) => a.pendingCount - b.pendingCount);
    chosenStaffId = workloads[0].staffId;
  }

  return await HousekeepingTask.create({
    taskCode: generateTaskCode(),
    room: roomId,
    taskType,
    priority,
    status: 'Pending',
    checklist: exports.getChecklistForTaskType(taskType),
    assignedTo: chosenStaffId,
    scheduledBy: scheduledBy || null,
    notes,
  });
};
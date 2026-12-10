const Notification = require('../models/notification.model');

exports.createStaffNotification = async ({
  type = 'GENERAL',
  priority = 'normal',
  title,
  message,
  link = '',
  booking = null,
  room = null,
  targetUser = null,
  targetRoles = ['admin', 'manager', 'receptionist'],
}) => {
  try {
    return await Notification.create({
      type,
      priority,
      title,
      message,
      link,
      booking,
      room,
      targetUser,
      targetRoles,
      forStaff: true,
    });
  } catch (err) {
    console.error('Staff Notification Dispatch Error:', err.message);
    return null;
  }
};
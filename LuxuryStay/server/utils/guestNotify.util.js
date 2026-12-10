const Notification = require('../models/notification.model');
const GuestProfile = require('../models/guestProfile.model');

const formatShortDate = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '—';

const resolveGuestUserId = async (bookingOrUserId) => {
  if (!bookingOrUserId) return null;

  // Direct ObjectId / String passed
  if (typeof bookingOrUserId === 'string' || !bookingOrUserId.guestModel) {
    return bookingOrUserId._id || bookingOrUserId;
  }

  // Booking object passed
  if (bookingOrUserId.guestModel === 'User') {
    return bookingOrUserId.guest?._id || bookingOrUserId.guest || null;
  }

  // Front-desk booking linked to a GuestProfile that has a registered User account
  if (bookingOrUserId.guestModel === 'GuestProfile' && bookingOrUserId.guest) {
    const profileId = bookingOrUserId.guest?._id || bookingOrUserId.guest;
    const profile = await GuestProfile.findById(profileId).select('user').lean();
    return profile?.user || null;
  }

  return null;
};

const createGuestNotification = async ({
  targetUser,
  bookingObj = null,
  type = 'GENERAL',
  priority = 'normal',
  title,
  message,
  actionType = 'NONE',
  booking = null,
  room = null,
  link = '/guest-portal',
}) => {
  try {
    const resolvedUserId =
      targetUser || (bookingObj ? await resolveGuestUserId(bookingObj) : null);

    if (!resolvedUserId) return null;

    return await Notification.create({
      type,
      priority,
      title,
      message,
      link,
      actionType,
      booking: booking || bookingObj?._id || null,
      room: room || bookingObj?.room?._id || bookingObj?.room || null,
      targetUser: resolvedUserId,
      targetRoles: ['guest'],
      forStaff: false,
      isRead: false,
    });
  } catch (err) {
    console.error('createGuestNotification error:', err.message);
    return null;
  }
};

module.exports = {
  createGuestNotification,
  resolveGuestUserId,
  formatShortDate,
};
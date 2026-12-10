const Booking = require('../models/booking.model');
const Notification = require('../models/notification.model');
const SystemSettings = require('../models/systemSettings.model');

const runBookingLifecycleChecks = async () => {
  try {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    const settings = await SystemSettings.findOne({ singletonKey: 'HOTEL_CONFIG' }).select(
      'policies.onlinePaymentExpiryHours'
    );
    const expiryHours = Math.max(1, Number(settings?.policies?.onlinePaymentExpiryHours) || 3);

    // 1. AUTO-CANCEL UNPAID ONLINE BOOKINGS AFTER EXPIRY WINDOW (DEFAULT: 3 HOURS)
    // Only cancels online ('User') bookings that are still Reserved + Pending payment
    // and do NOT have a screenshot currently waiting in 'Pending Verification'.
    const expiredUnpaidOnline = await Booking.find({
      status: 'Reserved',
      guestModel: 'User',
      paymentStatus: 'Pending',
      paymentVerificationStatus: { $in: ['None', 'Rejected'] },
      paymentExpiresAt: { $ne: null, $lte: now },
    })
      .populate('guest', 'firstName lastName')
      .populate('room', 'roomNumber type');

    for (const b of expiredUnpaidOnline) {
      b.status = 'Cancelled';
      b.cancellationReason = `Auto-Cancelled (Payment proof not uploaded within ${expiryHours} hour${
        expiryHours === 1 ? '' : 's'
      })`;
      await b.save();

      const guestName = b.guest
        ? `${b.guest.firstName || ''} ${b.guest.lastName || ''}`.trim() || 'Guest'
        : 'Guest';
      const roomLabel = b.room ? `Suite #${b.room.roomNumber}` : 'Assigned Suite';
      const guestUserId = b.guest?._id || b.guest || null;

      // Notify Front-Desk Staff (Admin, Manager, Receptionist)
      await Notification.create({
        type: 'PAYMENT_EXPIRED_CANCELLED',
        priority: 'high',
        title: `Unpaid Online Booking Expired • ${roomLabel}`,
        message: `${guestName} (${b.bookingCode}) did not submit advance payment proof within ${expiryHours} hour(s). Reservation auto-cancelled and suite released.`,
        link: '/admin/reservations',
        booking: b._id,
        room: b.room?._id || null,
        targetRoles: ['admin', 'manager', 'receptionist'],
        forStaff: true,
      });

      // Notify Online Guest in Guest Portal
      if (guestUserId) {
        await Notification.create({
          type: 'GUEST_PAYMENT_EXPIRED',
          priority: 'high',
          title: `Reservation Auto-Cancelled • ${b.bookingCode}`,
          message: `Your online reservation for ${b.room?.type || 'Suite'} (${roomLabel}) was automatically cancelled because advance payment proof was not submitted within ${expiryHours} hour(s). You may re-book anytime.`,
          actionType: 'VIEW_BOOKING',
          booking: b._id,
          room: b.room?._id || null,
          targetUser: guestUserId,
          forStaff: false,
        });
      }
    }

    // 2. AUTO-CANCEL NO-SHOWS: Status is still 'Reserved' and checkOutDate has passed (< startOfToday)
    const expiredReservations = await Booking.find({
      status: 'Reserved',
      checkOutDate: { $lt: startOfToday },
    })
      .populate('guest', 'firstName lastName')
      .populate('room', 'roomNumber type');

    for (const b of expiredReservations) {
      b.status = 'Cancelled';
      b.cancellationReason = 'Auto-Cancelled (No-Show: Dates Expired)';
      await b.save();

      const guestName = b.guest ? `${b.guest.firstName} ${b.guest.lastName}` : 'Guest';
      const roomLabel = b.room ? `Room ${b.room.roomNumber}` : 'Assigned Room';

      await Notification.create({
        type: 'NO_SHOW_CANCELLED',
        priority: 'normal',
        title: `No-Show Auto-Cancelled (${b.bookingCode})`,
        message: `${guestName} did not check in for ${roomLabel}. Reservation was automatically cancelled as stay dates expired.`,
        link: '/admin/reservations',
        booking: b._id,
        room: b.room?._id || null,
        targetUser: b.guestModel === 'User' ? b.guest?._id : null,
        targetRoles: ['admin', 'manager', 'receptionist'],
        forStaff: true,
      });
    }

    // 3. CHECK-OUT DUE / OVERSTAY ALERT (DO NOT AUTO CHECK-OUT):
    // Status is 'Checked-In' and checkOutDate is today or earlier (<= endOfToday)
    const dueCheckouts = await Booking.find({
      status: 'Checked-In',
      checkOutDate: { $lte: endOfToday },
    })
      .populate('guest', 'firstName lastName')
      .populate('room', 'roomNumber type');

    for (const b of dueCheckouts) {
      const alreadyAlertedToday = await Notification.findOne({
        type: 'CHECKOUT_DUE',
        booking: b._id,
        createdAt: { $gte: startOfToday },
      });

      if (!alreadyAlertedToday) {
        const guestName = b.guest ? `${b.guest.firstName} ${b.guest.lastName}` : 'Guest';
        const roomLabel = b.room ? `Room ${b.room.roomNumber}` : 'Room';
        const isOverdue = new Date(b.checkOutDate) < startOfToday;

        await Notification.create({
          type: 'CHECKOUT_DUE',
          priority: isOverdue ? 'high' : 'normal',
          title: isOverdue
            ? `Overdue Check-Out Alert (${roomLabel})`
            : `Check-Out Due Today (${roomLabel})`,
          message: isOverdue
            ? `${guestName} (${b.bookingCode}) has passed check-out date in ${roomLabel}. Manual check-out or stay extension required.`
            : `${guestName} (${b.bookingCode}) is scheduled to check out from ${roomLabel} today.`,
          link: '/admin/reservations',
          booking: b._id,
          room: b.room?._id || null,
          targetRoles: ['admin', 'manager', 'receptionist'],
          forStaff: true,
        });
      }
    }
  } catch (error) {
    console.error('Booking lifecycle check error:', error.message);
  }
};

module.exports = { runBookingLifecycleChecks };
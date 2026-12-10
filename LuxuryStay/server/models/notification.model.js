const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: [
        // Existing Staff / Admin Types
        'NEW_BOOKING',
        'CHECKIN_COMPLETED',
        'CHECKOUT_COMPLETED',
        'BOOKING_CANCELLED',
        'NO_SHOW_CANCELLED',
        'CHECKOUT_DUE',
        'HOUSEKEEPING_ASSIGNED',
        'HOUSEKEEPING_COMPLETED',
        'MAINTENANCE_REPORTED',
        'MAINTENANCE_URGENT',
        'MAINTENANCE_RESOLVED',
        'ROOM_STATUS_CHANGED',
        'STAFF_UPDATE',
        'GENERAL',
        // Online Payment Verification Staff Types
        'PAYMENT_PROOF_SUBMITTED',
        'PAYMENT_PROOF_APPROVED',
        'PAYMENT_PROOF_REJECTED',
        'PAYMENT_EXPIRED_CANCELLED',
        // Guest Portal Notification Types
        'GUEST_BOOKING_CONFIRMED',
        'GUEST_CHECKIN',
        'GUEST_CHECKOUT_INVOICE',
        'GUEST_RATE_STAY',
        'GUEST_BOOKING_CANCELLED',
        'GUEST_STAY_EXTENDED',
        'GUEST_ROOM_SHIFTED',
        'GUEST_KEY_REISSUED',
        'GUEST_SERVICE_ADDED',
        'GUEST_BILLING_UPDATED',
        'GUEST_INVOICE_EMAILED',
        'GUEST_HK_SUBMITTED',
        'GUEST_HK_IN_PROGRESS',
        'GUEST_HK_COMPLETED',
        'GUEST_MNT_SUBMITTED',
        'GUEST_MNT_IN_PROGRESS',
        'GUEST_MNT_RESOLVED',
        // Online Payment Verification Guest Types
        'GUEST_PAYMENT_SUBMITTED',
        'GUEST_PAYMENT_APPROVED',
        'GUEST_PAYMENT_REJECTED',
        'GUEST_PAYMENT_EXPIRED',
      ],
      required: true,
    },
    priority: {
      type: String,
      enum: ['low', 'normal', 'high', 'critical'],
      default: 'normal',
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    link: {
      type: String,
      default: '',
    },
    actionType: {
      type: String,
      enum: [
        'NONE',
        'VIEW_BOOKING',
        'OPEN_INVOICE',
        'RATE_STAY',
        'VIEW_ROOM_CARE',
        'UPLOAD_PAYMENT',
      ],
      default: 'NONE',
    },
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      default: null,
    },
    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
      default: null,
    },
    targetUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    targetRoles: {
      type: [String],
      default: ['admin', 'manager', 'receptionist'],
    },
    forStaff: {
      type: Boolean,
      default: true,
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    readBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    dismissedBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
  },
  { timestamps: true }
);

notificationSchema.index({ forStaff: 1, targetRoles: 1, createdAt: -1 });
notificationSchema.index({ forStaff: 1, targetUser: 1, createdAt: -1 });
notificationSchema.index({ dismissedBy: 1 });

module.exports = mongoose.model('Notification', notificationSchema);
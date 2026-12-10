const mongoose = require('mongoose');

const serviceChargeSchema = new mongoose.Schema(
  {
    category: {
      type: String,
      enum: [
        'Food & Dining',
        'Laundry & Dry Cleaning',
        'Room Service',
        'Airport Transfer',
        'Transportation',
        'Extra Mattress',
        'Extra Bed / Mattress',
        'Conference / Business',
        'Other',
      ],
      default: 'Food & Dining',
    },
    description: { type: String, required: true, trim: true },
    quantity: { type: Number, default: 1, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const paymentProofSchema = new mongoose.Schema(
  {
    screenshotUrl: {
      type: String,
      required: true,
      trim: true,
    },
    paymentMethod: {
      type: String,
      enum: ['Bank Transfer', 'Raast', 'EasyPaisa', 'JazzCash', 'Other'],
      default: 'Bank Transfer',
    },
    bankName: {
      type: String,
      trim: true,
      default: '',
    },
    paymentType: {
      type: String,
      enum: ['50% Advance', '100% Full', 'Remaining Balance', 'Custom'],
      default: '50% Advance',
    },
    claimedAmount: {
      type: Number,
      required: true,
      min: 1,
    },
    approvedAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    transactionId: {
      type: String,
      trim: true,
      default: '',
    },
    senderName: {
      type: String,
      trim: true,
      default: '',
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['Pending', 'Approved', 'Rejected'],
      default: 'Pending',
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: '',
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedByName: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { _id: true }
);

const bookingSchema = new mongoose.Schema(
  {
    bookingCode: {
      type: String,
      unique: true,
      required: true,
    },
    guest: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, 'Guest is required'],
      refPath: 'guestModel',
    },
    guestModel: {
      type: String,
      required: true,
      enum: ['GuestProfile', 'User'],
      default: 'GuestProfile',
    },
    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
      required: [true, 'Room assignment is required'],
    },
    checkInDate: {
      type: Date,
      required: [true, 'Check-in date is required'],
    },
    checkOutDate: {
      type: Date,
      required: [true, 'Check-out date is required'],
    },
    adults: {
      type: Number,
      default: 1,
      min: 1,
    },
    children: {
      type: Number,
      default: 0,
      min: 0,
    },
    nights: {
      type: Number,
      required: true,
      min: 1,
    },
    pricePerNight: {
      type: Number,
      required: true,
    },
    // Room Tariff Total (nights * pricePerNight)
    totalAmount: {
      type: Number,
      required: true,
    },
    // Additional Services & Billing Breakdown
    serviceCharges: [serviceChargeSchema],
    extraServicesTotal: { type: Number, default: 0, min: 0 },
    taxPercent: { type: Number, default: 0, min: 0 },
    taxAmount: { type: Number, default: 0, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 },
    grandTotal: { type: Number, default: 0, min: 0 },

    paymentStatus: {
      type: String,
      enum: ['Pending', 'Partial', 'Paid'],
      default: 'Pending',
    },
    // Online Bank / Raast Verification Tracking
    verifiedPaidAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    paymentVerificationStatus: {
      type: String,
      enum: ['None', 'Pending Verification', 'Approved', 'Rejected'],
      default: 'None',
    },
    paymentExpiresAt: {
      type: Date,
      default: null,
    },
    paymentProofs: [paymentProofSchema],

    status: {
      type: String,
      enum: ['Reserved', 'Checked-In', 'Checked-Out', 'Cancelled'],
      default: 'Reserved',
    },
    // Physical Room Key / Key Card Tracking
    roomKey: {
      cardCode: { type: String, default: '' },
      cardsIssued: { type: Number, default: 0 },
      reissueCount: { type: Number, default: 0 },
      replacementFee: { type: Number, default: 0 },
      status: {
        type: String,
        enum: ['Not Issued', 'Active', 'Revoked', 'Returned'],
        default: 'Not Issued',
      },
      issuedAt: { type: Date, default: null },
      expiresAt: { type: Date, default: null },
      revokedAt: { type: Date, default: null },
    },
    cancellationReason: {
      type: String,
      trim: true,
      default: '',
    },
    specialNotes: {
      type: String,
      trim: true,
      default: '',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

// Fast lookup for 3-hour unpaid online booking auto-cancellation
bookingSchema.index({ status: 1, guestModel: 1, paymentStatus: 1, paymentExpiresAt: 1 });

// Auto-recalculate Grand Total (Room Tariff + Key Fine + Services + Tax - Discount)
bookingSchema.pre('save', function () {
  const roomTariff = Number(this.totalAmount) || 0;
  const keyFine = Number(this.roomKey?.replacementFee) || 0;
  const servicesSum = Array.isArray(this.serviceCharges)
    ? this.serviceCharges.reduce((sum, item) => sum + (Number(item.total) || 0), 0)
    : 0;

  this.extraServicesTotal = servicesSum;
  const subtotal = roomTariff + keyFine + servicesSum;
  const taxPct = Number(this.taxPercent) || 0;
  this.taxAmount = Math.round((subtotal * taxPct) / 100);
  const discount = Number(this.discountAmount) || 0;
  this.grandTotal = Math.max(0, subtotal + this.taxAmount - discount);
});

module.exports = mongoose.model('Booking', bookingSchema);
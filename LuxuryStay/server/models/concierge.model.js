const mongoose = require('mongoose');

const conciergeRequestSchema = new mongoose.Schema(
  {
    requestCode: {
      type: String,
      unique: true,
      required: true,
    },
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: true,
    },
    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
      required: true,
    },
    guest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    guestName: {
      type: String,
      required: true,
      trim: true,
    },
    serviceType: {
      type: String,
      enum: ['Wake-Up Call', 'Transportation'],
      required: true,
    },
    requestedBy: {
      type: String,
      enum: ['Guest Portal', 'Front Desk'],
      default: 'Guest Portal',
    },

    // Wake-Up Call Fields
    wakeUpDate: {
      type: Date,
      default: null,
    },
    wakeUpTime: {
      type: String,
      trim: true,
      default: '',
    },
    callMode: {
      type: String,
      enum: ['Room Intercom', 'Personal Phone', 'Intercom + 10m Snooze', ''],
      default: 'Room Intercom',
    },

    // Transportation Fields (Per-KM Tariff + Live Route Distance)
    tripType: {
      type: String,
      enum: ['Airport Pickup', 'Airport Drop-Off', 'City Chauffeur', ''],
      default: '',
    },
    vehicleType: {
      type: String,
      trim: true,
      default: '',
    },
    passengerCapacityLabel: {
      type: String,
      trim: true,
      default: '',
    },
    pickupLocation: {
      type: String,
      trim: true,
      default: '',
    },
    dropoffLocation: {
      type: String,
      trim: true,
      default: '',
    },
    distanceKm: {
      type: Number,
      default: 0,
      min: 0,
    },
    ratePerKm: {
      type: Number,
      default: 0,
      min: 0,
    },
    estimatedDuration: {
      type: String,
      trim: true,
      default: '',
    },
    flightNumber: {
      type: String,
      trim: true,
      default: '',
    },
    passengers: {
      type: Number,
      default: 1,
      min: 1,
      max: 25,
    },
    scheduledDateTime: {
      type: Date,
      default: null,
    },
    driverDetails: {
      type: String,
      trim: true,
      default: '',
    },

    // Billing & Status
    charges: {
      type: Number,
      default: 0,
      min: 0,
    },
    billedToFolio: {
      type: Boolean,
      default: false,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['Pending', 'Scheduled', 'Confirmed', 'Completed', 'Cancelled'],
      default: 'Pending',
    },
    handledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ConciergeRequest', conciergeRequestSchema);
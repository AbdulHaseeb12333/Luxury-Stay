const mongoose = require('mongoose');

const guestFeedbackSchema = new mongoose.Schema(
  {
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: true,
      unique: true,
    },
    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
      required: true,
    },
    guest: {
      type: mongoose.Schema.Types.ObjectId,
      refPath: 'guestModel',
      default: null,
    },
    guestModel: {
      type: String,
      enum: ['User', 'GuestProfile'],
      default: 'User',
    },
    guestName: {
      type: String,
      trim: true,
      default: '',
    },
    source: {
      type: String,
      enum: ['Online', 'Walk-In'],
      default: 'Online',
    },
    overallRating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    cleanlinessRating: {
      type: Number,
      default: 5,
      min: 1,
      max: 5,
    },
    serviceRating: {
      type: Number,
      default: 5,
      min: 1,
      max: 5,
    },
    comfortRating: {
      type: Number,
      default: 5,
      min: 1,
      max: 5,
    },
    comment: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { timestamps: true }
);

module.exports =
  mongoose.models.GuestFeedback ||
  mongoose.model('GuestFeedback', guestFeedbackSchema);
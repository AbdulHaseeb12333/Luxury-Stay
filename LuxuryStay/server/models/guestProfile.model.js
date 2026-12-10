const mongoose = require('mongoose');

const preferencesSchema = new mongoose.Schema(
  {
    roomType: {
      type: String,
      enum: ['standard', 'deluxe', 'suite', 'presidential', ''],
      default: '',
    },
    bedType: {
      type: String,
      enum: ['king', 'queen', 'twin', 'single', ''],
      default: '',
    },
    floor: {
      type: String,
      enum: ['low', 'mid', 'high', ''],
      default: '',
    },
    language: { type: String, trim: true, maxlength: 40, default: 'English' },
    amenities: { type: [String], default: [] },
    specialRequests: { type: String, trim: true, maxlength: 500, default: '' },
  },
  { _id: false }
);

const guestProfileSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true, trim: true, maxlength: 60 },
    lastName: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, trim: true, lowercase: true, default: '' },
    contact: { type: String, required: true, trim: true, maxlength: 25 },
    cnic: { type: String, trim: true, maxlength: 15, default: '' },

    country: { type: String, trim: true, maxlength: 60, default: '' },
    city: { type: String, trim: true, maxlength: 60, default: '' },

    dateOfBirth: { type: Date, default: null },
    gender: { type: String, enum: ['male', 'female', 'other', ''], default: '' },
    address: { type: String, trim: true, maxlength: 250, default: '' },
    vipTier: {
      type: String,
      enum: ['Standard', 'Silver', 'Gold', 'VIP'],
      default: 'Standard',
    },
    preferences: { type: preferencesSchema, default: () => ({}) },
    notes: { type: String, trim: true, maxlength: 1000, default: '' },
    isActive: { type: Boolean, default: true },

    source: {
      type: String,
      enum: ['Walk-In', 'Registered'],
      default: 'Walk-In',
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

guestProfileSchema.index({ cnic: 1 });

module.exports = mongoose.model('GuestProfile', guestProfileSchema);
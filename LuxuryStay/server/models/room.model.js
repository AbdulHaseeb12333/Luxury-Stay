const mongoose = require('mongoose');

const roomSchema = new mongoose.Schema(
  {
    roomNumber: {
      type: String,
      required: [true, 'Room number is required'],
      unique: true,
      trim: true,
      uppercase: true,
    },
    floor: {
      type: Number,
      required: [true, 'Floor number is required'],
      min: 1,
      max: 20,
      default: 1,
    },
    type: {
      type: String,
      enum: [
        'Solo',
        'Couple / Standard',
        'Deluxe',
        'Executive Suite',
        'Luxury Suite',
        // Legacy categories kept for backward compatibility with existing DB records
        'Solo Sanctuary',
        'Deluxe Haven',
        'Royal Luxury Suite',
        'Presidential Penthouse',
        'Standard',
        'Presidential Suite',
      ],
      required: [true, 'Room type is required'],
    },
    bedType: {
      type: String,
      enum: ['Single', 'Twin Beds', 'Queen Bed', 'King Bed'],
      default: 'King Bed',
    },
    capacity: {
      type: Number,
      required: true,
      min: 1,
      max: 10,
      default: 2,
    },
    pricePerNight: {
      type: Number,
      required: [true, 'Price per night is required'],
      min: 0,
    },
    status: {
      type: String,
      enum: ['Available', 'Occupied', 'Cleaning', 'Maintenance'],
      default: 'Available',
    },
    amenities: {
      type: [String],
      default: ['Free Wi-Fi', 'Smart TV', 'Climate Control', 'Room Service'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    images: {
      type: [String],
      default: [],
    },
    video: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

roomSchema.virtual('isAvailable').get(function () {
  return this.status === 'Available';
});

roomSchema.set('toJSON', { virtuals: true });
roomSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Room', roomSchema);
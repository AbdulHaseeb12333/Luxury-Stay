const mongoose = require('mongoose');

const dishItemSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    tag: { type: String, default: '', trim: true },
    desc: { type: String, default: '', trim: true },
    price: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const fleetVehicleSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    capacity: { type: String, default: 'Up to 3 Guests', trim: true },
    ratePerKm: { type: Number, default: 160, min: 0 },
    rate: { type: Number, default: 160, min: 0 },
  },
  { _id: false }
);

const paymentAccountSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    bankName: { type: String, required: true, trim: true },
    accountTitle: { type: String, required: true, trim: true },
    accountNumber: { type: String, required: true, trim: true },
    iban: { type: String, default: '', trim: true },
    instructions: { type: String, default: '', trim: true },
  },
  { _id: false }
);

const heroSlideSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    tabLabel: { type: String, required: true, trim: true },
    eyebrow: { type: String, default: 'STAY IN LUXURY', trim: true },
    titleLine1: { type: String, required: true, trim: true },
    titleLine2: { type: String, default: '', trim: true },
    subtitle: { type: String, default: '', trim: true },
    videoUrl: { type: String, required: true, trim: true },
    startTime: { type: Number, default: 0, min: 0 },
    endTime: { type: Number, default: 0, min: 0 },
    duration: { type: Number, default: 10, min: 1, max: 20 },
    originalDuration: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const systemSettingsSchema = new mongoose.Schema(
  {
    singletonKey: {
      type: String,
      default: 'HOTEL_CONFIG',
      unique: true,
    },
    hotelIdentity: {
      hotelName: { type: String, default: 'LuxuryStay Hospitality' },
      tagline: { type: String, default: 'Five-Star Urban Sanctuary' },
      contactPhone: { type: String, default: '+92 21 3568 9000' },
      contactEmail: { type: String, default: 'concierge@luxurystay.pk' },
      address: { type: String, default: 'Shahrah-e-Faisal, Karachi, Pakistan' },
      currency: { type: String, default: 'PKR' },
      ntnNumber: { type: String, default: 'NTN-4829104-7' },
    },
    taxPercent: {
      type: Number,
      default: 15,
      min: 0,
      max: 100,
    },
    serviceChargePercent: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    keyReplacementFine: {
      type: Number,
      default: 5000,
      min: 0,
    },
    freeKeyReissueLimit: {
      type: Number,
      default: 3,
      min: 0,
    },
    roomRates: {
      standard: { type: Number, default: 12000, min: 0 },
      deluxe: { type: Number, default: 18000, min: 0 },
      executiveSuite: { type: Number, default: 30000, min: 0 },
      presidentialSuite: { type: Number, default: 55000, min: 0 },
    },
    serviceRates: {
      laundry: { type: Number, default: 1500, min: 0 },
      extraMattress: { type: Number, default: 3500, min: 0 },
    },
    conciergeFleet: {
      type: [fleetVehicleSchema],
      default: [
        {
          id: 'fleet-1',
          name: 'Executive Sedan',
          capacity: 'Up to 3 Guests',
          ratePerKm: 160,
          rate: 160,
        },
        {
          id: 'fleet-2',
          name: 'Luxury SUV',
          capacity: 'Up to 5 Guests',
          ratePerKm: 280,
          rate: 280,
        },
        {
          id: 'fleet-3',
          name: 'VIP Sprinter Van',
          capacity: 'Up to 10 Guests',
          ratePerKm: 450,
          rate: 450,
        },
      ],
    },
    paymentAccounts: {
      type: [paymentAccountSchema],
      default: [
        {
          id: 'bank-1',
          bankName: 'Meezan Bank Limited',
          accountTitle: 'LuxuryStay Hospitality (Pvt) Ltd',
          accountNumber: '0104-0109284751',
          iban: 'PK48MEZN0001040109284751',
          instructions: 'Use your Booking Code (LS-...) as payment reference and upload screenshot.',
        },
        {
          id: 'bank-2',
          bankName: 'EasyPaisa / Raast Instant',
          accountTitle: 'LuxuryStay Reservations Desk',
          accountNumber: '0345-8901234',
          iban: 'PK21TMFB0000000034589012',
          instructions: 'Instant Raast / EasyPaisa transfer — upload full transaction receipt.',
        },
      ],
    },
    diningMenu: {
      Breakfast: { type: [dishItemSchema], default: undefined },
      Lunch: { type: [dishItemSchema], default: undefined },
      Snacks: { type: [dishItemSchema], default: undefined },
      Dinner: { type: [dishItemSchema], default: undefined },
    },
    heroSlides: {
      type: [heroSlideSchema],
      default: undefined,
    },
    policies: {
      checkInTime: { type: String, default: '14:00' },
      checkOutTime: { type: String, default: '12:00' },
      minAdvancePercent: { type: Number, default: 50, min: 0, max: 100 },
      onlinePaymentExpiryHours: { type: Number, default: 3, min: 1, max: 72 },
      freeCancellationHours: { type: Number, default: 24, min: 0 },
      cancellationPolicyText: {
        type: String,
        default:
          'Free cancellation up to 24 hours prior to check-in. Online reservations require 50% advance payment proof within 3 hours to remain confirmed.',
      },
      houseRulesText: {
        type: String,
        default:
          'Valid CNIC/Passport mandatory at check-in. Physical room keys must be returned at reception before check-out.',
      },
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SystemSettings', systemSettingsSchema);
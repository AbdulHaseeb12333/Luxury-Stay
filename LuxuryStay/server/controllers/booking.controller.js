const bcrypt = require('bcryptjs');
const Booking = require('../models/booking.model');
const Room = require('../models/room.model');
const User = require('../models/user.model');
const GuestProfile = require('../models/guestProfile.model');
const Notification = require('../models/notification.model');
const SystemSettings = require('../models/systemSettings.model');
const { sendInvoiceEmail } = require('../utils/sendInvoiceEmail');
const { sendWalkInFeedbackEmail } = require('../utils/sendFeedbackEmail');
const { runBookingLifecycleChecks } = require('../utils/bookingLifecycleMonitor');
const { autoAssignCleaningForRoom } = require('../utils/autoHousekeeping');
const { createStaffNotification } = require('../utils/notify.util');
const { createGuestNotification, formatShortDate } = require('../utils/guestNotify.util');
const GuestFeedback = require('../models/guestFeedback.model');

const DEFAULT_FREE_KEY_REISSUE_LIMIT = 3;
const DEFAULT_KEY_REISSUE_CHARGE_PKR = 5000;
const DEFAULT_HOTEL_TAX_PERCENT = 15;
const DEFAULT_MIN_ADVANCE_PERCENT = 50;
const DEFAULT_ONLINE_EXPIRY_HOURS = 3;

const DEFAULT_PAYMENT_ACCOUNTS = [
  {
    id: 'bank-1',
    bankName: 'Meezan Bank Limited',
    accountTitle: 'LuxuryStay Hospitality (Pvt) Ltd',
    accountNumber: '0104-0109284751',
    iban: 'PK48MEZN0001040109284751',
    instructions: 'Transfer 50% advance with Booking Code (LS-...) and upload screenshot.',
  },
  {
    id: 'bank-2',
    bankName: 'EasyPaisa / Raast Instant',
    accountTitle: 'LuxuryStay Reservations Desk',
    accountNumber: '0345-8901234',
    iban: 'PK21TMFB0000000034589012',
    instructions: 'Instant Raast / EasyPaisa 50% advance transfer — upload receipt screenshot.',
  },
];

const FIXED_SERVICE_PRICES = {
  'Laundry & Dry Cleaning': 1500,
  'Extra Mattress': 3500,
  'Extra Bed / Mattress': 3500,
};

const VALID_PAYMENT_METHODS = ['Bank Transfer', 'Raast', 'EasyPaisa', 'JazzCash', 'Other'];

const roomHasRoomService = (room) => {
  if (!room) return false;
  const type = String(room.type || '').trim().toLowerCase();
  if (type === 'solo' || type === 'solo sanctuary') return false;
  if (Array.isArray(room.amenities) && room.amenities.length > 0) {
    return room.amenities.some(
      (item) => String(item || '').trim().toLowerCase() === 'room service'
    );
  }
  return true;
};

const getMaxChildrenForRoom = (room) => {
  const type = String(room?.type || '').trim().toLowerCase();
  if (type === 'solo' || type === 'solo sanctuary') return 0;
  if (type === 'couple / standard' || type === 'standard') return 1;
  if (type === 'deluxe' || type === 'deluxe haven') return 2;
  if (type === 'executive suite') return 3;
  if (type === 'luxury suite' || type.includes('royal') || type.includes('presidential')) return 4;
  return Math.min(4, Math.max(0, (Number(room?.capacity) || 2) - 1));
};

const getLiveConfig = async () => {
  const cfg = await SystemSettings.findOne({ singletonKey: 'HOTEL_CONFIG' });
  const minAdvancePercent =
    cfg?.policies?.minAdvancePercent !== undefined && cfg?.policies?.minAdvancePercent !== null
      ? Math.min(100, Math.max(0, Number(cfg.policies.minAdvancePercent)))
      : DEFAULT_MIN_ADVANCE_PERCENT;
  const onlinePaymentExpiryHours =
    cfg?.policies?.onlinePaymentExpiryHours !== undefined &&
    cfg?.policies?.onlinePaymentExpiryHours !== null
      ? Math.max(1, Number(cfg.policies.onlinePaymentExpiryHours))
      : DEFAULT_ONLINE_EXPIRY_HOURS;
  const paymentAccounts =
    Array.isArray(cfg?.paymentAccounts) && cfg.paymentAccounts.length > 0
      ? cfg.paymentAccounts
      : DEFAULT_PAYMENT_ACCOUNTS;

  return {
    taxPercent: cfg?.taxPercent !== undefined ? Number(cfg.taxPercent) : DEFAULT_HOTEL_TAX_PERCENT,
    keyReplacementFine:
      cfg?.keyReplacementFine !== undefined
        ? Number(cfg.keyReplacementFine)
        : DEFAULT_KEY_REISSUE_CHARGE_PKR,
    freeKeyReissueLimit:
      cfg?.freeKeyReissueLimit !== undefined
        ? Number(cfg.freeKeyReissueLimit)
        : DEFAULT_FREE_KEY_REISSUE_LIMIT,
    minAdvancePercent,
    onlinePaymentExpiryHours,
    paymentAccounts,
    serviceRates: {
      laundry:
        cfg?.serviceRates?.laundry !== undefined
          ? Number(cfg.serviceRates.laundry)
          : FIXED_SERVICE_PRICES['Laundry & Dry Cleaning'],
      extraMattress:
        cfg?.serviceRates?.extraMattress !== undefined
          ? Number(cfg.serviceRates.extraMattress)
          : FIXED_SERVICE_PRICES['Extra Mattress'],
    },
  };
};

const calculateBillingBreakdown = (
  totalAmount,
  keyFine = 0,
  servicesTotal = 0,
  taxPercent = DEFAULT_HOTEL_TAX_PERCENT,
  discountAmount = 0
) => {
  const subtotal = Number(totalAmount || 0) + Number(keyFine || 0) + Number(servicesTotal || 0);
  const appliedTaxPct =
    taxPercent !== undefined && taxPercent !== null && Number(taxPercent) >= 0
      ? Number(taxPercent)
      : DEFAULT_HOTEL_TAX_PERCENT;
  const taxAmount = Math.round((subtotal * appliedTaxPct) / 100);
  const grandTotal = Math.max(0, subtotal + taxAmount - Number(discountAmount || 0));
  return { subtotal, appliedTaxPct, taxAmount, grandTotal };
};

const getCollectedAmountForBooking = (
  b,
  fallbackTaxPercent = DEFAULT_HOTEL_TAX_PERCENT,
  minAdvancePercent = DEFAULT_MIN_ADVANCE_PERCENT
) => {
  const taxPct =
    b.taxPercent !== undefined && b.taxPercent !== null && Number(b.taxPercent) > 0
      ? Number(b.taxPercent)
      : fallbackTaxPercent;

  const services = Array.isArray(b.serviceCharges)
    ? b.serviceCharges
        .filter((s) => String(s.category || '').toLowerCase() !== 'airport transfer')
        .reduce((acc, s) => acc + (Number(s.total) || 0), 0)
    : Number(b.extraServicesTotal) || 0;

  const { grandTotal } = calculateBillingBreakdown(
    b.totalAmount,
    b.roomKey?.replacementFee || 0,
    services,
    taxPct,
    b.discountAmount || 0
  );

  if (b.paymentStatus === 'Paid') return grandTotal;

  if (b.paymentStatus === 'Partial') {
    const verifiedPaid = Math.max(0, Number(b.verifiedPaidAmount || 0));
    if (verifiedPaid > 0) return Math.min(grandTotal, verifiedPaid);
    const baseRoom = Number(b.totalAmount || 0);
    const initialRoomBillWithTax = baseRoom + Math.round((baseRoom * taxPct) / 100);
    return Math.round((initialRoomBillWithTax * minAdvancePercent) / 100);
  }

  return 0;
};

const generateBookingCode = () => {
  const random = Math.floor(1000 + Math.random() * 9000);
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  return `LS-${datePart}-${random}`;
};

const buildKeyExpiry = (checkOutDate) => {
  const expiry = new Date(checkOutDate);
  expiry.setHours(12, 0, 0, 0);
  return expiry;
};

const generateRoomKey = (
  roomNumber,
  checkOutDate,
  cardsIssued = 1,
  reissueCount = 0,
  replacementFee = 0
) => {
  const random4 = Math.floor(1000 + Math.random() * 9000);
  return {
    cardCode: `KEY-${roomNumber}-${random4}`,
    cardsIssued: Number(cardsIssued) || 1,
    reissueCount: Number(reissueCount) || 0,
    replacementFee: Number(replacementFee) || 0,
    status: 'Active',
    issuedAt: new Date(),
    expiresAt: buildKeyExpiry(checkOutDate),
    revokedAt: null,
  };
};

const normalizeStayRange = (checkInStr, checkOutStr) => {
  const start = new Date(checkInStr);
  const end = new Date(checkOutStr);
  const queryEnd = new Date(end);
  if (queryEnd.getTime() === start.getTime()) {
    queryEnd.setDate(queryEnd.getDate() + 1);
  }
  return { start, end, queryEnd };
};

// Strict Check-In Date Unlock Helpers (Unlocks at 12:00 AM on the scheduled check-in date)
const getCheckInUnlockDate = (checkInDate) => {
  if (!checkInDate) return null;
  const raw = checkInDate instanceof Date ? checkInDate.toISOString() : String(checkInDate).trim();
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})(?:T00:00:00(?:\.000)?Z)?$/.exec(raw);
  if (dateOnlyMatch) {
    const [, y, m, d] = dateOnlyMatch;
    return new Date(Number(y), Number(m) - 1, Number(d), 0, 0, 0, 0);
  }
  const parsed = new Date(checkInDate);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate(), 0, 0, 0, 0);
};

const isCheckInDateLocked = (checkInDate) => {
  const unlockAt = getCheckInUnlockDate(checkInDate);
  if (!unlockAt) return false;
  return Date.now() < unlockAt.getTime();
};

const formatCheckInDateLabel = (checkInDate) => {
  const unlockAt = getCheckInUnlockDate(checkInDate);
  if (!unlockAt) return 'the scheduled check-in date';
  return unlockAt.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const hasDateConflict = async (roomId, checkIn, checkOut, excludeBookingId = null) => {
  const start = new Date(checkIn);
  const effectiveEnd = new Date(checkOut);
  if (effectiveEnd.getTime() === start.getTime()) {
    effectiveEnd.setDate(effectiveEnd.getDate() + 1);
  }

  const query = {
    room: roomId,
    status: { $in: ['Reserved', 'Checked-In'] },
    checkInDate: { $lt: effectiveEnd },
    checkOutDate: { $gt: start },
  };
  if (excludeBookingId) {
    query._id = { $ne: excludeBookingId };
  }
  const conflict = await Booking.findOne(query);
  return Boolean(conflict);
};

const buildFloorSummary = (allMatchingRooms) => {
  const floors = [];
  for (let f = 1; f <= 20; f++) {
    const roomsOnFloor = allMatchingRooms.filter((r) => Number(r.floor) === f);
    floors.push({
      floor: f,
      availableCount: roomsOnFloor.length,
      isAvailable: roomsOnFloor.length > 0,
    });
  }
  return floors;
};

const filterRoomsByFloor = (roomsList, floor) => {
  if (!floor || floor === 'All') return roomsList;
  if (floor === 'low') return roomsList.filter((r) => Number(r.floor) >= 1 && Number(r.floor) <= 7);
  if (floor === 'mid') return roomsList.filter((r) => Number(r.floor) >= 8 && Number(r.floor) <= 14);
  if (floor === 'high') return roomsList.filter((r) => Number(r.floor) >= 15 && Number(r.floor) <= 20);
  return roomsList.filter((r) => Number(r.floor) === Number(floor));
};

const dispatchBookingInvoiceEmail = async (bookingId, recipientEmailOverride = '') => {
  const booking = await Booking.findById(bookingId)
    .populate('guest', 'firstName lastName email contact cnic')
    .populate('room', 'roomNumber floor type bedType pricePerNight');

  if (!booking) {
    throw new Error('Booking not found');
  }

  let guestObj = {
    firstName: booking.guest?.firstName || 'Valued',
    lastName: booking.guest?.lastName || 'Guest',
    email: booking.guest?.email || '',
    contact: booking.guest?.contact || '',
    cnic: booking.guest?.cnic || '',
  };

  if (booking.guestModel === 'User' && booking.guest?._id) {
    const linkedProfile = await GuestProfile.findOne({ user: booking.guest._id });
    if (linkedProfile) {
      guestObj = {
        firstName: linkedProfile.firstName || guestObj.firstName,
        lastName: linkedProfile.lastName || guestObj.lastName,
        email: linkedProfile.email || guestObj.email,
        contact: linkedProfile.contact || guestObj.contact,
        cnic: linkedProfile.cnic || guestObj.cnic,
      };
    }
  }

  const targetEmail = String(recipientEmailOverride || guestObj.email || '').trim();
  if (!targetEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
    throw new Error('No valid guest email address found on this booking.');
  }

  const settings = await SystemSettings.findOne({ singletonKey: 'HOTEL_CONFIG' });
  const hotelInfo = {
    hotelName: settings?.hotelIdentity?.hotelName || 'LuxuryStay Hospitality',
    tagline: settings?.hotelIdentity?.tagline || 'Five-Star Urban Sanctuary',
    contactPhone: settings?.hotelIdentity?.contactPhone || '+92 21 3568 9000',
    contactEmail: settings?.hotelIdentity?.contactEmail || 'concierge@luxurystay.pk',
    address: settings?.hotelIdentity?.address || 'Shahrah-e-Faisal, Karachi, Pakistan',
    currency: settings?.hotelIdentity?.currency || 'PKR',
    ntnNumber: settings?.hotelIdentity?.ntnNumber || 'NTN-4829104-7',
  };

  const defaultTax =
    settings?.taxPercent !== undefined && settings?.taxPercent !== null
      ? Number(settings.taxPercent)
      : DEFAULT_HOTEL_TAX_PERCENT;
  const minAdvancePercent =
    settings?.policies?.minAdvancePercent !== undefined &&
    settings?.policies?.minAdvancePercent !== null
      ? Number(settings.policies.minAdvancePercent)
      : DEFAULT_MIN_ADVANCE_PERCENT;

  const roomCharges = Number(booking.totalAmount || 0);
  const keyFine = Number(booking.roomKey?.replacementFee || 0);
  const servicesList = (Array.isArray(booking.serviceCharges) ? booking.serviceCharges : []).filter(
    (item) => String(item.category || '').toLowerCase() !== 'airport transfer'
  );
  const servicesTotal = servicesList.reduce((sum, item) => sum + (Number(item.total) || 0), 0);

  const appliedTaxPercent =
    booking.taxPercent !== undefined &&
    booking.taxPercent !== null &&
    Number(booking.taxPercent) > 0
      ? Number(booking.taxPercent)
      : defaultTax;

  const subtotal = roomCharges + keyFine + servicesTotal;
  const taxAmount = Math.round((subtotal * appliedTaxPercent) / 100);
  const discountAmount = Math.max(0, Number(booking.discountAmount || 0));
  const grandTotal = Math.max(0, subtotal + taxAmount - discountAmount);

  const initialRoomBillWithTax = roomCharges + Math.round((roomCharges * appliedTaxPercent) / 100);
  const verifiedPaid = Math.max(0, Number(booking.verifiedPaidAmount || 0));
  const alreadyPaid =
    booking.paymentStatus === 'Paid'
      ? grandTotal
      : booking.paymentStatus === 'Partial'
      ? verifiedPaid > 0
        ? Math.min(grandTotal, verifiedPaid)
        : Math.round((initialRoomBillWithTax * minAdvancePercent) / 100)
      : 0;
  const remainingBalance = Math.max(0, grandTotal - alreadyPaid);

  const invoiceNumber = `INV-${String(booking.bookingCode || '0000').replace(/^LS-?/i, '')}`;
  const issueDate = new Date(booking.updatedAt || booking.createdAt || new Date()).toLocaleDateString(
    'en-GB',
    { day: '2-digit', month: 'short', year: 'numeric' }
  );

  await sendInvoiceEmail({
    toEmail: targetEmail,
    hotelInfo,
    invoiceNumber,
    issueDate,
    booking,
    guest: { ...guestObj, email: targetEmail },
    financials: {
      roomCharges,
      keyFine,
      servicesList,
      servicesTotal,
      appliedTaxPercent,
      subtotal,
      taxAmount,
      discountAmount,
      grandTotal,
      alreadyPaid,
      remainingBalance,
    },
  });

  return { booking, invoiceNumber, sentTo: targetEmail };
};

// 1. Get All Active Guests
exports.getAssignableGuests = async (req, res) => {
  try {
    const profiles = await GuestProfile.find({
      isArchived: { $ne: true },
    }).sort({ firstName: 1, lastName: 1 });

    const guests = profiles.map((p) => {
      const isRegistered = Boolean(p.user) || p.source === 'Registered';
      return {
        _id: isRegistered && p.user ? p.user : p._id,
        profileId: p._id,
        guestModel: isRegistered && p.user ? 'User' : 'GuestProfile',
        guestProfileId: p._id,
        userId: p.user || null,
        firstName: p.firstName,
        lastName: p.lastName,
        fullName: `${p.firstName} ${p.lastName}`.trim(),
        email: p.email || '',
        contact: p.contact || '',
        cnic: p.cnic || '',
        country: p.country || '',
        city: p.city || '',
        notes: p.notes || '',
        accountType: isRegistered ? 'Registered' : 'Walk-In',
        preferredRoomType: p.preferredRoomType || p.preferences?.roomType || '',
        preferredBedType: p.preferredBedType || p.preferences?.bedType || '',
        preferredFloor: p.preferredFloor || p.preferences?.floor || '',
        specialRequests: p.specialRequests || p.preferences?.specialRequests || '',
        preferences: p.preferences || {
          roomType: p.preferredRoomType || '',
          bedType: p.preferredBedType || '',
          floor: p.preferredFloor || '',
          language: 'English',
          amenities: [],
          specialRequests: p.specialRequests || '',
        },
      };
    });

    res.status(200).json({ guests });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load assignable guests', error: error.message });
  }
};

// 2. Get All Bookings
exports.getAllBookings = async (req, res) => {
  try {
    await runBookingLifecycleChecks();
    const liveCfg = await getLiveConfig();

    const bookings = await Booking.find()
      .populate('guest', 'firstName lastName email contact cnic vipTier preferences')
      .populate('room', 'roomNumber floor type bedType capacity pricePerNight status amenities')
      .sort({ createdAt: -1 });

    const collectedRevenue = bookings
      .filter((b) => b.status !== 'Cancelled')
      .reduce(
        (sum, b) =>
          sum + getCollectedAmountForBooking(b, liveCfg.taxPercent, liveCfg.minAdvancePercent),
        0
      );

    const pendingProofCount = bookings.filter(
      (b) =>
        b.status !== 'Cancelled' &&
        (b.paymentVerificationStatus === 'Pending Verification' ||
          (Array.isArray(b.paymentProofs) && b.paymentProofs.some((p) => p.status === 'Pending')))
    ).length;

    const stats = {
      totalBookings: bookings.length,
      reservedCount: bookings.filter((b) => b.status === 'Reserved').length,
      checkedInCount: bookings.filter((b) => b.status === 'Checked-In').length,
      checkedOutCount: bookings.filter((b) => b.status === 'Checked-Out').length,
      pendingProofCount,
      totalRevenue: collectedRevenue,
    };

    res.status(200).json({ bookings, stats, liveConfig: liveCfg });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load bookings', error: error.message });
  }
};

// 3. Check Room Availability (Supports minGuests capacity filtering)
exports.checkRoomAvailability = async (req, res) => {
  try {
    await runBookingLifecycleChecks();

    const { checkIn, checkOut, type, floor, minGuests } = req.query;
    if (!checkIn || !checkOut) {
      return res.status(400).json({ message: 'Check-in and check-out dates are required' });
    }

    const { start, end, queryEnd } = normalizeStayRange(checkIn, checkOut);
    if (end < start) {
      return res.status(400).json({ message: 'Check-out date cannot be before check-in date' });
    }

    const overlappingBookings = await Booking.find({
      status: { $in: ['Reserved', 'Checked-In'] },
      checkInDate: { $lt: queryEnd },
      checkOutDate: { $gt: start },
    }).select('room');

    const busyRoomIds = overlappingBookings.map((b) => b.room);

    const baseFilter = {
      _id: { $nin: busyRoomIds },
      status: 'Available',
    };

    if (type && type !== 'All') {
      baseFilter.type = type;
    }

    const parsedMinGuests = Number(minGuests);
    if (!Number.isNaN(parsedMinGuests) && parsedMinGuests > 0) {
      baseFilter.capacity = { $gte: parsedMinGuests };
    }

    const allMatchingRooms = await Room.find(baseFilter).sort({ floor: 1, roomNumber: 1 });
    const floorSummary = buildFloorSummary(allMatchingRooms);
    const availableRooms = filterRoomsByFloor(allMatchingRooms, floor);

    res.status(200).json({ availableRooms, floorSummary });
  } catch (error) {
    res.status(500).json({ message: 'Availability check failed', error: error.message });
  }
};

// 4. Create Booking (Staff Front-Desk)
exports.createBooking = async (req, res) => {
  try {
    const {
      guestId,
      guestModel = 'GuestProfile',
      walkInGuest = null,
      roomId,
      checkInDate,
      checkOutDate,
      adults,
      children,
      paymentStatus,
      specialNotes,
      immediateCheckIn,
    } = req.body;

    const isNewWalkIn = Boolean(walkInGuest && !guestId);

    if ((!guestId && !isNewWalkIn) || !roomId || !checkInDate || !checkOutDate) {
      return res
        .status(400)
        .json({ message: 'Guest details, room, check-in date, and check-out date are required' });
    }

    if (isNewWalkIn) {
      if (
        !walkInGuest.firstName?.trim() ||
        !walkInGuest.lastName?.trim() ||
        !walkInGuest.contact?.trim()
      ) {
        return res.status(400).json({
          message: 'Walk-in guest First Name, Last Name, and Contact Number are required.',
        });
      }
    }

    const effectivePayment = paymentStatus || 'Pending';

    if (immediateCheckIn && !['Partial', 'Paid'].includes(effectivePayment)) {
      return res.status(400).json({
        message: 'Minimum 50% payment (Partial or Paid) is required before checking in a guest.',
      });
    }

    const { start, end } = normalizeStayRange(checkInDate, checkOutDate);
    if (end < start) {
      return res.status(400).json({ message: 'Check-out date cannot be before check-in date' });
    }

    if (immediateCheckIn && isCheckInDateLocked(start)) {
      return res.status(400).json({
        message: `Immediate Check-In blocked: Check-In unlocks on ${formatCheckInDateLabel(
          start
        )}. Guests cannot be checked in before their scheduled check-in date.`,
      });
    }

    const [room, liveCfg] = await Promise.all([Room.findById(roomId), getLiveConfig()]);
    if (!room) return res.status(404).json({ message: 'Selected room not found' });

    const adultsNum = Math.max(1, Number(adults) || 1);
    const rawChildren =
      children === '' || children === undefined || children === null ? 0 : Number(children);
    if (Number.isNaN(rawChildren) || rawChildren < 0) {
      return res.status(400).json({
        message: 'Please enter a valid number of children (0 or more).',
      });
    }
    const childrenNum = rawChildren;
    const maxRoomCap = Number(room.capacity || 2);
    const maxChildrenCap = getMaxChildrenForRoom(room);

    if (adultsNum > maxRoomCap) {
      return res.status(400).json({
        message: `Adults (${adultsNum}) exceeds ${room.type} (Room ${room.roomNumber}) max capacity of ${maxRoomCap} adult(s).`,
      });
    }

    if (childrenNum > maxChildrenCap) {
      return res.status(400).json({
        message: `Max ${maxChildrenCap} ${
          maxChildrenCap === 1 ? 'child' : 'children'
        } allowed in ${room.type} (Room ${room.roomNumber}). You entered ${childrenNum}.`,
      });
    }

    if (room.status !== 'Available') {
      return res.status(400).json({
        message: `Room ${room.roomNumber} is currently ${room.status} and not available for booking.`,
      });
    }

    const conflict = await hasDateConflict(roomId, start, end);
    if (conflict) {
      return res
        .status(409)
        .json({ message: `Room ${room.roomNumber} is already reserved for these dates` });
    }

    let guest = null;
    let resolvedGuestModel = guestModel;
    let walkInProfileNotice = '';

    if (isNewWalkIn) {
      const mapRoomType = (t) => {
        const val = String(t || '').toLowerCase();
        if (val.includes('presidential')) return 'presidential';
        if (val.includes('royal') || val.includes('executive') || val.includes('suite')) return 'suite';
        if (val.includes('deluxe')) return 'deluxe';
        if (val.includes('solo') || val.includes('standard')) return 'standard';
        return '';
      };

      const mapBedType = (b) => {
        const val = String(b || '').toLowerCase();
        if (val.includes('king')) return 'king';
        if (val.includes('queen')) return 'queen';
        if (val.includes('twin')) return 'twin';
        if (val.includes('single')) return 'single';
        return '';
      };

      const mapFloorBand = (f) => {
        const num = Number(f);
        if (!Number.isNaN(num)) {
          if (num <= 7) return 'low';
          if (num <= 14) return 'mid';
          return 'high';
        }
        return '';
      };

      const cleanFirst = walkInGuest.firstName.trim();
      const cleanLast = walkInGuest.lastName.trim();
      const cleanContact = walkInGuest.contact.trim();
      const cleanEmail = (walkInGuest.email || '').trim().toLowerCase();
      const cleanCnic = (walkInGuest.cnic || '').trim();
      const cleanGender = ['male', 'female', 'other'].includes(walkInGuest.gender)
        ? walkInGuest.gender
        : '';

      const selectedAmenities =
        Array.isArray(walkInGuest.amenities) && walkInGuest.amenities.length > 0
          ? walkInGuest.amenities
          : Array.isArray(room.amenities)
          ? room.amenities
          : [];

      const autoPreferences = {
        roomType: mapRoomType(room.type),
        bedType: mapBedType(room.bedType),
        floor: mapFloorBand(room.floor),
        language: (walkInGuest.language || 'English').trim() || 'English',
        amenities: selectedAmenities,
        specialRequests: (specialNotes || '').trim(),
      };

      let existingProfile = null;
      if (cleanCnic) {
        existingProfile = await GuestProfile.findOne({ cnic: cleanCnic });
      }

      const staffUserId = req.user.id || req.user._id;

      if (existingProfile) {
        existingProfile.firstName = cleanFirst;
        existingProfile.lastName = cleanLast;
        existingProfile.contact = cleanContact;
        if (cleanEmail) existingProfile.email = cleanEmail;
        if (walkInGuest.dateOfBirth) existingProfile.dateOfBirth = new Date(walkInGuest.dateOfBirth);
        if (cleanGender) existingProfile.gender = cleanGender;
        if (walkInGuest.country?.trim()) existingProfile.country = walkInGuest.country.trim();
        if (walkInGuest.city?.trim()) existingProfile.city = walkInGuest.city.trim();
        if (walkInGuest.address?.trim()) existingProfile.address = walkInGuest.address.trim();
        if (walkInGuest.notes?.trim()) existingProfile.notes = walkInGuest.notes.trim();
        existingProfile.preferences = autoPreferences;
        existingProfile.markModified('preferences');
        existingProfile.updatedBy = staffUserId;
        await existingProfile.save();
        guest = existingProfile;
        walkInProfileNotice = ' • Existing Guest Profile Updated';
      } else {
        guest = await GuestProfile.create({
          firstName: cleanFirst,
          lastName: cleanLast,
          email: cleanEmail,
          contact: cleanContact,
          cnic: cleanCnic,
          dateOfBirth: walkInGuest.dateOfBirth ? new Date(walkInGuest.dateOfBirth) : null,
          gender: cleanGender,
          country: (walkInGuest.country || '').trim(),
          city: (walkInGuest.city || '').trim(),
          address: (walkInGuest.address || '').trim(),
          notes: (walkInGuest.notes || '').trim(),
          preferences: autoPreferences,
          source: 'Walk-In',
          user: null,
          isActive: true,
          createdBy: staffUserId,
          updatedBy: staffUserId,
        });
        walkInProfileNotice = ' • Walk-In Guest Profile Auto-Created';
      }

      resolvedGuestModel = 'GuestProfile';
    } else {
      guest =
        guestModel === 'User'
          ? await User.findOne({ _id: guestId, role: 'guest' })
          : await GuestProfile.findById(guestId);

      if (!guest) return res.status(404).json({ message: 'Selected guest not found' });
    }

    const nights = Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60 * 24)));
    const totalAmount = nights * room.pricePerNight;
    const { appliedTaxPct, taxAmount, grandTotal } = calculateBillingBreakdown(
      totalAmount,
      0,
      0,
      liveCfg.taxPercent,
      0
    );
    const initialStatus = immediateCheckIn ? 'Checked-In' : 'Reserved';

    const roomKey =
      initialStatus === 'Checked-In' ? generateRoomKey(room.roomNumber, end, 1, 0, 0) : undefined;

    const initialVerifiedPaid =
      effectivePayment === 'Paid'
        ? grandTotal
        : effectivePayment === 'Partial'
        ? Math.round((grandTotal * liveCfg.minAdvancePercent) / 100)
        : 0;

    const booking = await Booking.create({
      bookingCode: generateBookingCode(),
      guest: guest._id,
      guestModel: resolvedGuestModel,
      room: room._id,
      checkInDate: start,
      checkOutDate: end,
      adults: adultsNum,
      children: childrenNum,
      nights,
      pricePerNight: room.pricePerNight,
      totalAmount,
      taxPercent: appliedTaxPct,
      taxAmount,
      discountAmount: 0,
      grandTotal,
      paymentStatus: effectivePayment,
      verifiedPaidAmount: initialVerifiedPaid,
      paymentVerificationStatus: initialVerifiedPaid > 0 ? 'Approved' : 'None',
      paymentExpiresAt: null,
      status: initialStatus,
      ...(roomKey ? { roomKey } : {}),
      specialNotes: specialNotes?.trim() || '',
      createdBy: req.user.id || req.user._id,
    });

    if (initialStatus === 'Checked-In') {
      room.status = 'Occupied';
      await room.save();
    }

    const guestFullName = `${guest.firstName || ''} ${guest.lastName || ''}`.trim() || 'Guest';

    await createStaffNotification({
      type: initialStatus === 'Checked-In' ? 'CHECKIN_COMPLETED' : 'NEW_BOOKING',
      priority: 'normal',
      title:
        initialStatus === 'Checked-In'
          ? `Walk-In Check-In • Suite #${room.roomNumber}`
          : `New Front-Desk Reservation • Suite #${room.roomNumber}`,
      message: `${guestFullName} (${booking.bookingCode}) • ${nights} night(s) • Payment: ${effectivePayment}.`,
      link: '/admin/reservations',
      booking: booking._id,
      room: room._id,
      targetRoles: ['admin', 'manager', 'receptionist'],
    });

    const canUseRoomCare = roomHasRoomService(room);
    const occupancySummary = `${booking.adults} Adult${booking.adults > 1 ? 's' : ''}${
      booking.children > 0 ? `, ${booking.children} Child` : ''
    }`;
    await createGuestNotification({
      bookingObj: booking,
      type: initialStatus === 'Checked-In' ? 'GUEST_CHECKIN' : 'GUEST_BOOKING_CONFIRMED',
      priority: 'high',
      title:
        initialStatus === 'Checked-In'
          ? `Welcome & Checked-In • Suite #${room.roomNumber}`
          : `Reservation Confirmed • Suite #${room.roomNumber}`,
      message: `Ref ${booking.bookingCode} • ${room.type} (Floor ${room.floor}, ${room.bedType || 'King Bed'}) • ${formatShortDate(start)} → ${formatShortDate(end)} (${nights}N, ${occupancySummary}) • Total incl. ${appliedTaxPct}% GST: PKR ${grandTotal.toLocaleString()} • Payment: ${effectivePayment}.${
        initialStatus === 'Checked-In'
          ? canUseRoomCare
            ? ' Room Key issued — In-Suite Room Care is now active.'
            : ' Room Key issued — enjoy your stay!'
          : ''
      }`,
      actionType:
        initialStatus === 'Checked-In' && canUseRoomCare ? 'VIEW_ROOM_CARE' : 'VIEW_BOOKING',
      booking: booking._id,
      room: room._id,
    });

    res.status(201).json({
      message:
        initialStatus === 'Checked-In'
          ? `Room ${room.roomNumber} checked in • Total Bill (Incl. ${appliedTaxPct}% GST): PKR ${grandTotal.toLocaleString()}${walkInProfileNotice}`
          : `Room ${room.roomNumber} (Floor ${room.floor}) reserved • Total Bill (Incl. ${appliedTaxPct}% GST): PKR ${grandTotal.toLocaleString()}${walkInProfileNotice}`,
      booking,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to create booking', error: error.message });
  }
};

// 5. Update Booking Status
exports.updateBookingStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, paymentStatus, cardsIssued } = req.body;

    const [booking, liveCfg] = await Promise.all([
      Booking.findById(id).populate('room'),
      getLiveConfig(),
    ]);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });

    const prevStatus = booking.status;
    const prevPaymentStatus = booking.paymentStatus;
    const effectivePaymentStatus = paymentStatus || booking.paymentStatus;

    if (status === 'Checked-In' && isCheckInDateLocked(booking.checkInDate)) {
      return res.status(400).json({
        message: `Check-In blocked: Check-In unlocks on ${formatCheckInDateLabel(
          booking.checkInDate
        )}. Guests cannot be checked in before their scheduled check-in date.`,
      });
    }

    if (status === 'Checked-In' && !['Partial', 'Paid'].includes(effectivePaymentStatus)) {
      return res.status(400).json({
        message:
          booking.guestModel === 'User'
            ? `Check-In blocked: Guest must upload & staff must approve ${liveCfg.minAdvancePercent}% advance screenshot first.`
            : `Check-In blocked: At least ${liveCfg.minAdvancePercent}% payment (Partial or Paid) must be completed first.`,
      });
    }

    if (status === 'Checked-Out' && effectivePaymentStatus !== 'Paid') {
      return res.status(400).json({
        message: 'Check-Out blocked: Select Paid (100%) payment status before checking out.',
      });
    }

    if (!booking.taxPercent || Number(booking.taxPercent) <= 0) {
      booking.taxPercent = liveCfg.taxPercent;
    }

    if (paymentStatus) {
      booking.paymentStatus = paymentStatus;
      const { grandTotal } = calculateBillingBreakdown(
        booking.totalAmount,
        booking.roomKey?.replacementFee || 0,
        booking.extraServicesTotal || 0,
        booking.taxPercent,
        booking.discountAmount || 0
      );

      if (paymentStatus === 'Paid') {
        booking.verifiedPaidAmount = grandTotal;
        booking.paymentExpiresAt = null;
        if (booking.paymentVerificationStatus !== 'Pending Verification') {
          booking.paymentVerificationStatus = 'Approved';
        }
      } else if (paymentStatus === 'Partial') {
        const minAdvanceAmt = Math.round((grandTotal * liveCfg.minAdvancePercent) / 100);
        booking.verifiedPaidAmount = Math.max(
          Number(booking.verifiedPaidAmount || 0),
          minAdvanceAmt
        );
        booking.paymentExpiresAt = null;
        if (booking.paymentVerificationStatus !== 'Pending Verification') {
          booking.paymentVerificationStatus = 'Approved';
        }
      } else if (paymentStatus === 'Pending') {
        booking.verifiedPaidAmount = 0;
      }
    }

    let keyNotice = '';

    if (status) {
      booking.status = status;
      if (status === 'Cancelled' && !booking.cancellationReason) {
        booking.cancellationReason = 'Cancelled by Front Desk';
      }

      if (booking.room) {
        if (status === 'Checked-In') {
          booking.paymentExpiresAt = null;
          await Room.findByIdAndUpdate(booking.room._id, { status: 'Occupied' });
          if (booking.roomKey?.status !== 'Active') {
            booking.roomKey = generateRoomKey(
              booking.room.roomNumber,
              booking.checkOutDate,
              Number(cardsIssued) || 1,
              booking.roomKey?.reissueCount || 0,
              booking.roomKey?.replacementFee || 0
            );
            booking.markModified('roomKey');
            keyNotice = ` • ${booking.roomKey.cardsIssued} Physical Key(s) Handed Over`;
          }

          await createStaffNotification({
            type: 'CHECKIN_COMPLETED',
            priority: 'normal',
            title: `Guest Checked In • Suite #${booking.room.roomNumber}`,
            message: `Booking ${booking.bookingCode} is now Checked-In and Suite #${booking.room.roomNumber} is Occupied.`,
            link: '/admin/reservations',
            booking: booking._id,
            room: booking.room._id,
            targetRoles: ['admin', 'manager', 'receptionist'],
          });
        } else if (status === 'Checked-Out') {
          await Room.findByIdAndUpdate(booking.room._id, { status: 'Cleaning' });

          await autoAssignCleaningForRoom(booking.room._id, {
            taskType: 'Post-Checkout Turnover',
            priority: 'High',
            notes: `Auto-assigned after checkout (${booking.bookingCode})`,
            scheduledBy: req.user?.id || req.user?._id,
          });

          await createStaffNotification({
            type: 'CHECKOUT_COMPLETED',
            priority: 'high',
            title: `Checkout & Turnover • Suite #${booking.room.roomNumber}`,
            message: `Booking ${booking.bookingCode} checked out. Suite #${booking.room.roomNumber} queued for post-checkout cleaning.`,
            link: '/admin/housekeeping',
            booking: booking._id,
            room: booking.room._id,
            targetRoles: ['admin', 'manager', 'receptionist', 'housekeeping'],
          });

          if (booking.roomKey && booking.roomKey.status === 'Active') {
            booking.roomKey.status = 'Returned';
            booking.roomKey.revokedAt = new Date();
            booking.markModified('roomKey');
            keyNotice = ' • Room Keys Returned & Cleaning Auto-Assigned';
          } else {
            keyNotice = ' • Cleaning Auto-Assigned';
          }
        } else if (status === 'Cancelled') {
          if (booking.room.status === 'Occupied') {
            await Room.findByIdAndUpdate(booking.room._id, { status: 'Available' });
          }
          if (booking.roomKey && booking.roomKey.status === 'Active') {
            booking.roomKey.status = 'Revoked';
            booking.roomKey.revokedAt = new Date();
            booking.markModified('roomKey');
          }

          await createStaffNotification({
            type: 'BOOKING_CANCELLED',
            priority: 'high',
            title: `Reservation Cancelled • Suite #${booking.room.roomNumber}`,
            message: `Booking ${booking.bookingCode} has been cancelled (${booking.cancellationReason || 'Front Desk'}).`,
            link: '/admin/reservations',
            booking: booking._id,
            room: booking.room._id,
            targetRoles: ['admin', 'manager', 'receptionist'],
          });
        }
      }
    }

    await booking.save();

    const suiteNum = booking.room?.roomNumber || '—';
    const suiteType = booking.room?.type || 'Luxury Suite';
    const invoiceNumber = `INV-${String(booking.bookingCode || '0000').replace(/^LS-?/i, '')}`;

    if (status && status !== prevStatus) {
      if (status === 'Checked-In') {
        const canUseRoomCare = roomHasRoomService(booking.room);
        await createGuestNotification({
          bookingObj: booking,
          type: 'GUEST_CHECKIN',
          priority: 'high',
          title: `Check-In Complete • Suite #${suiteNum}`,
          message: canUseRoomCare
            ? `Welcome to ${suiteType} (Suite #${suiteNum}, Floor ${booking.room?.floor || 1}). ${booking.roomKey?.cardsIssued || 1} Key(s) issued for ${booking.bookingCode}. You can now request Housekeeping or Maintenance anytime from Room Care.`
            : `Welcome to ${suiteType} (Suite #${suiteNum}, Floor ${booking.room?.floor || 1}). ${booking.roomKey?.cardsIssued || 1} Key(s) issued for ${booking.bookingCode}. Enjoy your stay — please contact the front desk if you need any assistance.`,
          actionType: canUseRoomCare ? 'VIEW_ROOM_CARE' : 'VIEW_BOOKING',
          booking: booking._id,
          room: booking.room?._id || null,
        });
      } else if (status === 'Checked-Out') {
        try {
          const mailResult = await dispatchBookingInvoiceEmail(booking._id);
          keyNotice += ` • PDF Invoice Emailed to ${mailResult.sentTo}`;
        } catch (mailErr) {
          keyNotice += ` • (Email failed: ${mailErr.message})`;
        }

        if (booking.guestModel === 'GuestProfile') {
          try {
            const walkInGuest = await GuestProfile.findById(booking.guest);
            if (walkInGuest?.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(walkInGuest.email)) {
              const fullName =
                `${walkInGuest.firstName || ''} ${walkInGuest.lastName || ''}`.trim() ||
                'Valued Guest';
              const settings = await SystemSettings.findOne({ singletonKey: 'HOTEL_CONFIG' });
              const hotelName =
                settings?.hotelIdentity?.hotelName || 'LuxuryStay Hospitality';

              await sendWalkInFeedbackEmail({
                toEmail: walkInGuest.email,
                guestName: fullName,
                booking,
                hotelName,
              });
              keyNotice += ` • Review Link Emailed to ${walkInGuest.email}`;
            }
          } catch (fbMailErr) {
            console.error('❌ [WALK-IN REVIEW EMAIL FAILED]:', fbMailErr.message);
          }
        }

        await createGuestNotification({
          bookingObj: booking,
          type: 'GUEST_RATE_STAY',
          priority: 'normal',
          title: `How Was Your Stay? • Suite #${suiteNum}`,
          message: `Thank you for staying in ${suiteType} (Suite #${suiteNum}). Please take a moment to rate your cleanliness, hospitality, and suite comfort.`,
          actionType: 'RATE_STAY',
          booking: booking._id,
          room: booking.room?._id || null,
        });

        await createGuestNotification({
          bookingObj: booking,
          type: 'GUEST_CHECKOUT_INVOICE',
          priority: 'high',
          title: `Checkout Complete & Invoice Ready • ${invoiceNumber}`,
          message: `Your stay (${booking.bookingCode}) at Suite #${suiteNum} is checked out and keys returned. Final Settled Bill: PKR ${Number(booking.grandTotal || 0).toLocaleString()} (Paid). Tap below to view or download your official invoice.`,
          actionType: 'OPEN_INVOICE',
          booking: booking._id,
          room: booking.room?._id || null,
        });
      } else if (status === 'Cancelled') {
        await createGuestNotification({
          bookingObj: booking,
          type: 'GUEST_BOOKING_CANCELLED',
          priority: 'high',
          title: `Reservation Cancelled • ${booking.bookingCode}`,
          message: `Your reservation for ${suiteType} (Suite #${suiteNum}) has been cancelled. Reason: ${booking.cancellationReason || 'Front Desk'}.`,
          actionType: 'VIEW_BOOKING',
          booking: booking._id,
          room: booking.room?._id || null,
        });
      }
    } else if (paymentStatus && paymentStatus !== prevPaymentStatus) {
      await createGuestNotification({
        bookingObj: booking,
        type: 'GUEST_BILLING_UPDATED',
        priority: 'normal',
        title: `Payment Status Updated • ${invoiceNumber}`,
        message: `Your payment status for Suite #${suiteNum} (${booking.bookingCode}) is now marked as "${booking.paymentStatus}". Grand Total: PKR ${Number(booking.grandTotal || 0).toLocaleString()}.`,
        actionType: 'OPEN_INVOICE',
        booking: booking._id,
        room: booking.room?._id || null,
      });
    }

    res.status(200).json({
      message: `Booking ${booking.bookingCode} updated (${booking.status})${keyNotice}`,
      booking,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update booking', error: error.message });
  }
};

// 6. Extend Stay
exports.extendBookingStay = async (req, res) => {
  try {
    const { id } = req.params;
    const { newCheckOutDate } = req.body;

    const [booking, liveCfg] = await Promise.all([
      Booking.findById(id).populate('room'),
      getLiveConfig(),
    ]);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });

    if (!['Reserved', 'Checked-In'].includes(booking.status)) {
      return res.status(400).json({ message: 'Only active stays can be extended' });
    }

    const newEnd = new Date(newCheckOutDate);
    if (newEnd <= new Date(booking.checkOutDate)) {
      return res
        .status(400)
        .json({ message: 'New check-out date must be after current check-out date' });
    }

    const conflict = await hasDateConflict(
      booking.room._id,
      booking.checkOutDate,
      newEnd,
      booking._id
    );
    if (conflict) {
      return res
        .status(409)
        .json({ message: `Room ${booking.room.roomNumber} is already reserved for extended dates` });
    }

    const totalNights = Math.max(
      1,
      Math.ceil((newEnd - new Date(booking.checkInDate)) / (1000 * 60 * 60 * 24))
    );

    booking.checkOutDate = newEnd;
    booking.nights = totalNights;
    booking.totalAmount = totalNights * booking.pricePerNight;
    if (!booking.taxPercent || Number(booking.taxPercent) <= 0) {
      booking.taxPercent = liveCfg.taxPercent;
    }

    if (booking.status === 'Checked-In' && booking.roomKey?.status === 'Active') {
      booking.roomKey.expiresAt = buildKeyExpiry(newEnd);
      booking.markModified('roomKey');
    }

    await booking.save();

    await createGuestNotification({
      bookingObj: booking,
      type: 'GUEST_STAY_EXTENDED',
      priority: 'normal',
      title: `Stay Extended • Suite #${booking.room?.roomNumber || '—'}`,
      message: `Your stay (${booking.bookingCode}) has been extended until ${formatShortDate(newEnd)} (${totalNights} nights total). Updated Grand Total: PKR ${Number(booking.grandTotal || 0).toLocaleString()}.`,
      actionType: 'OPEN_INVOICE',
      booking: booking._id,
      room: booking.room?._id || null,
    });

    res.status(200).json({
      message: `Stay extended to ${newEnd.toLocaleDateString()} (${totalNights} nights)`,
      booking,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to extend stay', error: error.message });
  }
};

// 7. Reassign Booking to Another Room
exports.reassignBookingRoom = async (req, res) => {
  try {
    const { id } = req.params;
    const { newRoomId } = req.body;

    const [booking, liveCfg] = await Promise.all([Booking.findById(id), getLiveConfig()]);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });

    if (['Checked-Out', 'Cancelled'].includes(booking.status)) {
      return res.status(400).json({ message: 'Cannot reassign a closed or cancelled booking' });
    }

    const newRoom = await Room.findById(newRoomId);
    if (!newRoom) return res.status(404).json({ message: 'Target room not found' });

    const adultsNum = Math.max(1, Number(booking.adults) || 1);
    const childrenNum = Math.max(0, Number(booking.children) || 0);
    const maxRoomCap = Number(newRoom.capacity || 2);
    const maxChildrenCap = getMaxChildrenForRoom(newRoom);

    if (adultsNum > maxRoomCap) {
      return res.status(400).json({
        message: `Cannot reassign: Booking has ${adultsNum} adult(s), but ${newRoom.type} (Room ${newRoom.roomNumber}) allows max ${maxRoomCap} adult(s).`,
      });
    }

    if (childrenNum > maxChildrenCap) {
      return res.status(400).json({
        message: `Cannot reassign: Booking has ${childrenNum} ${
          childrenNum === 1 ? 'child' : 'children'
        }, but ${newRoom.type} (Room ${newRoom.roomNumber}) allows max ${maxChildrenCap} ${
          maxChildrenCap === 1 ? 'child' : 'children'
        }.`,
      });
    }

    if (newRoom.status !== 'Available') {
      return res.status(400).json({
        message: `Room ${newRoom.roomNumber} is currently ${newRoom.status} and cannot be assigned.`,
      });
    }

    const conflict = await hasDateConflict(
      newRoomId,
      booking.checkInDate,
      booking.checkOutDate,
      booking._id
    );
    if (conflict) {
      return res
        .status(409)
        .json({ message: `Room ${newRoom.roomNumber} is not available for these dates` });
    }

    const oldRoomId = booking.room;
    const oldRoomDoc = await Room.findById(oldRoomId).select('roomNumber');
    const existingKeyFee = Number(booking.roomKey?.replacementFee || 0);
    booking.room = newRoom._id;
    booking.pricePerNight = newRoom.pricePerNight;
    booking.totalAmount = booking.nights * newRoom.pricePerNight;
    if (!booking.taxPercent || Number(booking.taxPercent) <= 0) {
      booking.taxPercent = liveCfg.taxPercent;
    }

    if (booking.status === 'Checked-In') {
      booking.roomKey = generateRoomKey(
        newRoom.roomNumber,
        booking.checkOutDate,
        booking.roomKey?.cardsIssued || 1,
        booking.roomKey?.reissueCount || 0,
        existingKeyFee
      );
      booking.markModified('roomKey');
      await Room.findByIdAndUpdate(oldRoomId, { status: 'Cleaning' });
      await Room.findByIdAndUpdate(newRoom._id, { status: 'Occupied' });

      await autoAssignCleaningForRoom(oldRoomId, {
        taskType: 'Room Shift Turnover',
        priority: 'High',
        notes: `Auto-assigned after guest shifted from room (${booking.bookingCode})`,
        scheduledBy: req.user?.id || req.user?._id,
      });

      await createStaffNotification({
        type: 'HOUSEKEEPING_ASSIGNED',
        priority: 'high',
        title: `Room Shift Turnover • Suite #${oldRoomDoc?.roomNumber || 'Vacated'}`,
        message: `Guest (${booking.bookingCode}) shifted to Suite #${newRoom.roomNumber}. Vacated room requires cleaning.`,
        link: '/admin/housekeeping',
        booking: booking._id,
        room: oldRoomId,
        targetRoles: ['admin', 'manager', 'receptionist', 'housekeeping'],
      });
    }

    await booking.save();

    await createGuestNotification({
      bookingObj: booking,
      type: 'GUEST_ROOM_SHIFTED',
      priority: 'high',
      title: `Suite Updated • New Suite #${newRoom.roomNumber}`,
      message: `Your reservation ${booking.bookingCode} has been shifted from Suite #${oldRoomDoc?.roomNumber || '—'} to ${newRoom.type} — Suite #${newRoom.roomNumber} (Floor ${newRoom.floor}). Updated Tariff: PKR ${Number(booking.grandTotal || 0).toLocaleString()}.`,
      actionType: 'VIEW_BOOKING',
      booking: booking._id,
      room: newRoom._id,
    });

    res.status(200).json({
      message:
        booking.status === 'Checked-In'
          ? `Guest shifted to Room ${newRoom.roomNumber} & New Keys handed over`
          : `Guest reassigned to Room ${newRoom.roomNumber} (Floor ${newRoom.floor})`,
      booking,
    });
  } catch (error) {
    res.status(500).json({ message: 'Room reassignment failed', error: error.message });
  }
};

// 7B. Reissue Lost / Spare Room Key
exports.reissueRoomKey = async (req, res) => {
  try {
    const { id } = req.params;
    const { cardsIssued } = req.body || {};

    const [booking, liveCfg] = await Promise.all([
      Booking.findById(id)
        .populate('guest', 'firstName lastName email contact cnic vipTier preferences')
        .populate('room', 'roomNumber floor type bedType capacity pricePerNight status'),
      getLiveConfig(),
    ]);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });

    if (booking.status !== 'Checked-In') {
      return res
        .status(400)
        .json({ message: 'Keys can only be issued or reissued for Checked-In guests.' });
    }

    if (!booking.room) {
      return res.status(404).json({ message: 'Assigned room not found' });
    }

    const qtyRequested = Math.max(1, Number(cardsIssued) || 1);
    const prevCardsIssued = Number(booking.roomKey?.cardsIssued || 1);
    const prevReissueCount = Number(booking.roomKey?.reissueCount || 0);

    const prevTotalAllocated = Math.max(prevCardsIssued, prevCardsIssued + prevReissueCount);
    const nextCardsIssued = prevCardsIssued + qtyRequested;
    const nextTotalAllocated = nextCardsIssued;

    const prevChargeableKeys = Math.max(0, prevTotalAllocated - liveCfg.freeKeyReissueLimit);
    const nextChargeableKeys = Math.max(0, nextTotalAllocated - liveCfg.freeKeyReissueLimit);
    const newlyChargeableKeys = Math.max(0, nextChargeableKeys - prevChargeableKeys);

    const chargeAdded = newlyChargeableKeys * liveCfg.keyReplacementFine;
    const updatedReplacementFee = Number(booking.roomKey?.replacementFee || 0) + chargeAdded;
    const nextReissueCount = prevReissueCount + qtyRequested;

    booking.roomKey = generateRoomKey(
      booking.room.roomNumber,
      booking.checkOutDate,
      nextCardsIssued,
      nextReissueCount,
      updatedReplacementFee
    );
    booking.markModified('roomKey');

    if (!booking.taxPercent || Number(booking.taxPercent) <= 0) {
      booking.taxPercent = liveCfg.taxPercent;
    }

    if (chargeAdded > 0 && booking.paymentStatus === 'Paid') {
      booking.paymentStatus = 'Partial';
    }

    await booking.save();

    await createGuestNotification({
      bookingObj: booking,
      type: 'GUEST_KEY_REISSUED',
      priority: chargeAdded > 0 ? 'high' : 'normal',
      title: `Room Key Reissued • Suite #${booking.room.roomNumber}`,
      message:
        chargeAdded > 0
          ? `Spare key issued for Suite #${booking.room.roomNumber}. A key replacement charge of PKR ${chargeAdded.toLocaleString()} has been added to your folio.`
          : `Complimentary spare key issued for Suite #${booking.room.roomNumber} (${Math.min(
              nextCardsIssued,
              liveCfg.freeKeyReissueLimit
            )} of ${liveCfg.freeKeyReissueLimit} free keys used).`,
      actionType: chargeAdded > 0 ? 'OPEN_INVOICE' : 'VIEW_BOOKING',
      booking: booking._id,
      room: booking.room._id,
    });

    const freeRemaining = Math.max(0, liveCfg.freeKeyReissueLimit - nextCardsIssued);
    const message =
      chargeAdded > 0
        ? `Spare key issued • PKR ${chargeAdded.toLocaleString()} lost key fine added to bill`
        : `Spare key issued • ${freeRemaining} of ${liveCfg.freeKeyReissueLimit} free key(s) remaining`;

    res.status(200).json({
      message,
      chargeAdded,
      reissueCount: nextReissueCount,
      cardsIssued: nextCardsIssued,
      freeLimit: liveCfg.freeKeyReissueLimit,
      booking,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to reissue room key', error: error.message });
  }
};

// 8. Public Check Available Rooms (with real guest feedback ratings)
exports.getPublicAvailableRooms = async (req, res) => {
  try {
    await runBookingLifecycleChecks();

    const { checkIn, checkOut, type, floor, minGuests } = req.query;
    if (!checkIn || !checkOut) {
      return res.status(400).json({ message: 'Please select check-in and check-out dates' });
    }

    const { start, end, queryEnd } = normalizeStayRange(checkIn, checkOut);
    if (end < start) {
      return res.status(400).json({ message: 'Check-out date cannot be before check-in date' });
    }

    const overlappingBookings = await Booking.find({
      status: { $in: ['Reserved', 'Checked-In'] },
      checkInDate: { $lt: queryEnd },
      checkOutDate: { $gt: start },
    }).select('room');

    const busyRoomIds = overlappingBookings.map((b) => b.room);

    const baseFilter = {
      _id: { $nin: busyRoomIds },
      status: 'Available',
    };

    if (type && type !== 'All') {
      baseFilter.type = type;
    }

    const parsedMinGuests = Number(minGuests);
    if (!Number.isNaN(parsedMinGuests) && parsedMinGuests > 0) {
      baseFilter.capacity = { $gte: parsedMinGuests };
    }

    const allMatchingRooms = await Room.find(baseFilter)
      .sort({
        floor: 1,
        pricePerNight: 1,
        roomNumber: 1,
      })
      .lean();

    const floorSummary = buildFloorSummary(allMatchingRooms);
    const filteredRooms = filterRoomsByFloor(allMatchingRooms, floor);

    const roomIds = filteredRooms.map((r) => r._id);
    const ratingStats = roomIds.length
      ? await GuestFeedback.aggregate([
          { $match: { room: { $in: roomIds } } },
          {
            $group: {
              _id: '$room',
              avgRating: { $avg: '$overallRating' },
              reviewCount: { $sum: 1 },
            },
          },
        ])
      : [];

    const ratingMap = {};
    ratingStats.forEach((s) => {
      ratingMap[String(s._id)] = {
        averageRating: Math.round((Number(s.avgRating) || 0) * 10) / 10,
        reviewCount: Number(s.reviewCount) || 0,
      };
    });

    const availableRooms = filteredRooms.map((r) => {
      const info = ratingMap[String(r._id)] || { averageRating: 0, reviewCount: 0 };
      return {
        ...r,
        averageRating: info.averageRating,
        reviewCount: info.reviewCount,
      };
    });

    res.status(200).json({ availableRooms, floorSummary });
  } catch (error) {
    res.status(500).json({ message: 'Failed to check room availability', error: error.message });
  }
};

// 9. Online Guest Creates Reservation (With 3-Hour Payment Expiry & Bank Account Return)
exports.createOnlineBooking = async (req, res) => {
  try {
    await runBookingLifecycleChecks();

    const {
      roomId,
      checkInDate,
      checkOutDate,
      adults,
      children,
      specialNotes,
      firstName,
      lastName,
      email,
      contact,
      cnic,
      dateOfBirth,
      gender,
      country,
      city,
      address,
    } = req.body;

    if (!roomId || !checkInDate || !checkOutDate) {
      return res
        .status(400)
        .json({ message: 'Room, check-in date, and check-out date are required' });
    }

    const { start, end } = normalizeStayRange(checkInDate, checkOutDate);
    if (end < start) {
      return res.status(400).json({ message: 'Check-out date cannot be before check-in date' });
    }

    const userId = req.user.id || req.user._id;
    const [userAccount, room, liveCfg] = await Promise.all([
      User.findById(userId),
      Room.findById(roomId),
      getLiveConfig(),
    ]);

    if (!userAccount) return res.status(404).json({ message: 'User account not found' });
    if (!room) return res.status(404).json({ message: 'Selected room not found' });

    const adultsNum = Math.max(1, Number(adults) || 1);
    const rawChildren =
      children === '' || children === undefined || children === null ? 0 : Number(children);
    if (Number.isNaN(rawChildren) || rawChildren < 0) {
      return res.status(400).json({
        message: 'Please enter a valid number of children (0 or more).',
      });
    }
    const childrenNum = rawChildren;
    const maxRoomCap = Number(room.capacity || 2);
    const maxChildrenCap = getMaxChildrenForRoom(room);

    if (adultsNum > maxRoomCap) {
      return res.status(400).json({
        message: `You selected ${adultsNum} adult(s), but ${room.type} (Room ${room.roomNumber}) allows a maximum of ${maxRoomCap} adult(s). Please select a larger suite.`,
      });
    }

    if (childrenNum > maxChildrenCap) {
      return res.status(400).json({
        message: `You selected ${childrenNum} ${
          childrenNum === 1 ? 'child' : 'children'
        }, but ${room.type} (Room ${room.roomNumber}) allows a maximum of ${maxChildrenCap} ${
          maxChildrenCap === 1 ? 'child' : 'children'
        }. Please select a larger suite.`,
      });
    }

    if (room.status !== 'Available') {
      return res.status(400).json({
        message: `This room is currently ${room.status} and unavailable for booking.`,
      });
    }

    const conflict = await hasDateConflict(roomId, start, end);
    if (conflict) {
      return res
        .status(409)
        .json({ message: `Room ${room.roomNumber} is already booked for those dates.` });
    }

    const mapRoomType = (t) => {
      const val = (t || '').toLowerCase();
      if (val.includes('presidential')) return 'presidential';
      if (val.includes('royal') || val.includes('executive') || val.includes('suite')) return 'suite';
      if (val.includes('deluxe')) return 'deluxe';
      if (val.includes('solo') || val.includes('standard')) return 'standard';
      return '';
    };

    const mapBedType = (b) => {
      const val = (b || '').toLowerCase();
      if (val.includes('king')) return 'king';
      if (val.includes('queen')) return 'queen';
      if (val.includes('twin')) return 'twin';
      if (val.includes('single')) return 'single';
      return '';
    };

    const mapFloor = (f) => {
      const num = Number(f);
      if (!Number.isNaN(num)) {
        if (num <= 7) return 'low';
        if (num <= 14) return 'mid';
        return 'high';
      }
      return '';
    };

    let guestProfile = await GuestProfile.findOne({
      $or: [
        { user: userAccount._id },
        ...(userAccount.email ? [{ email: userAccount.email.toLowerCase() }] : []),
      ],
    });

    const mappedPreferences = {
      roomType: mapRoomType(room.type),
      bedType: mapBedType(room.bedType),
      floor: mapFloor(room.floor),
      language: 'English',
      amenities: Array.isArray(room.amenities) ? room.amenities : [],
      specialRequests: (specialNotes || '').trim(),
    };

    const profileData = {
      firstName: (firstName || userAccount.firstName || 'Guest').trim(),
      lastName: (lastName || userAccount.lastName || 'User').trim(),
      email: (email || userAccount.email || '').trim().toLowerCase(),
      contact: (contact || userAccount.contact || 'N/A').trim(),
      cnic: (cnic || guestProfile?.cnic || '').trim(),
      dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : guestProfile?.dateOfBirth || null,
      gender: gender || guestProfile?.gender || '',
      country: (country || guestProfile?.country || '').trim(),
      city: (city || guestProfile?.city || '').trim(),
      address: (address || guestProfile?.address || '').trim(),
      preferences: mappedPreferences,
      source: 'Registered',
      user: userAccount._id,
      isActive: true,
      updatedBy: userAccount._id,
    };

    if (guestProfile) {
      Object.assign(guestProfile, profileData);
      guestProfile.markModified('preferences');
      await guestProfile.save();
    } else {
      guestProfile = await GuestProfile.create({
        ...profileData,
        createdBy: userAccount._id,
      });
    }

    const nights = Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60 * 24)));
    const totalAmount = nights * room.pricePerNight;
    const { appliedTaxPct, taxAmount, grandTotal } = calculateBillingBreakdown(
      totalAmount,
      0,
      0,
      liveCfg.taxPercent,
      0
    );

    const minAdvanceAmount = Math.round((grandTotal * liveCfg.minAdvancePercent) / 100);
    const paymentExpiresAt = new Date(
      Date.now() + liveCfg.onlinePaymentExpiryHours * 60 * 60 * 1000
    );

    const booking = await Booking.create({
      bookingCode: generateBookingCode(),
      guest: userAccount._id,
      guestModel: 'User',
      room: room._id,
      checkInDate: start,
      checkOutDate: end,
      adults: adultsNum,
      children: childrenNum,
      nights,
      pricePerNight: room.pricePerNight,
      totalAmount,
      taxPercent: appliedTaxPct,
      taxAmount,
      discountAmount: 0,
      grandTotal,
      paymentStatus: 'Pending',
      verifiedPaidAmount: 0,
      paymentVerificationStatus: 'None',
      paymentExpiresAt,
      paymentProofs: [],
      status: 'Reserved',
      specialNotes: specialNotes?.trim() || '',
      createdBy: userAccount._id,
    });

    await createStaffNotification({
      type: 'NEW_BOOKING',
      priority: 'high',
      title: `New Online Reservation • Suite #${room.roomNumber}`,
      message: `${profileData.firstName} ${profileData.lastName} booked Suite #${room.roomNumber} (${room.type}) for ${nights} night(s) • Ref: ${booking.bookingCode}. Awaiting ${liveCfg.minAdvancePercent}% advance proof within ${liveCfg.onlinePaymentExpiryHours}h.`,
      link: '/admin/reservations',
      booking: booking._id,
      room: room._id,
      targetRoles: ['admin', 'manager', 'receptionist'],
    });

    const occSummary = `${booking.adults} Adult${booking.adults > 1 ? 's' : ''}${
      booking.children > 0 ? `, ${booking.children} Child` : ''
    }`;
    await createGuestNotification({
      targetUser: userAccount._id,
      type: 'GUEST_BOOKING_CONFIRMED',
      priority: 'high',
      title: `Reservation Held • Upload ${liveCfg.minAdvancePercent}% Advance (${booking.bookingCode})`,
      message: `Suite #${room.roomNumber} (${room.type}, ${formatShortDate(start)} → ${formatShortDate(end)}, ${nights}N, ${occSummary}) is reserved. Total incl. ${appliedTaxPct}% GST: PKR ${grandTotal.toLocaleString()}. Please transfer ${liveCfg.minAdvancePercent}% advance (PKR ${minAdvanceAmount.toLocaleString()}) and upload screenshot within ${liveCfg.onlinePaymentExpiryHours} hour(s).`,
      actionType: 'UPLOAD_PAYMENT',
      booking: booking._id,
      room: room._id,
    });

    res.status(201).json({
      message: `Reservation created (${booking.bookingCode})! Please upload ${liveCfg.minAdvancePercent}% advance screenshot within ${liveCfg.onlinePaymentExpiryHours} hours.`,
      booking,
      guestProfile,
      paymentAccounts: liveCfg.paymentAccounts,
      paymentPolicy: {
        minAdvancePercent: liveCfg.minAdvancePercent,
        minAdvanceAmount,
        onlinePaymentExpiryHours: liveCfg.onlinePaymentExpiryHours,
        taxPercent: appliedTaxPct,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Online reservation failed', error: error.message });
  }
};

// 9B. Online Guest Uploads 50% Advance Payment Screenshot
exports.submitOnlinePaymentProof = async (req, res) => {
  try {
    await runBookingLifecycleChecks();

    const guestId = req.user.id || req.user._id;
    const { id } = req.params;
    const {
      claimedAmount,
      paymentMethod = 'Bank Transfer',
      bankName = '',
      transactionId = '',
      senderName = '',
      notes = '',
    } = req.body || {};

    if (!req.file) {
      return res
        .status(400)
        .json({ message: 'Please attach a clear image screenshot of your 50% advance payment.' });
    }

    const [booking, liveCfg] = await Promise.all([
      Booking.findOne({ _id: id, guest: guestId, guestModel: 'User' })
        .populate('room', 'roomNumber floor type bedType capacity pricePerNight amenities images')
        .populate('guest', 'firstName lastName email contact'),
      getLiveConfig(),
    ]);

    if (!booking) {
      return res.status(404).json({ message: 'Reservation not found.' });
    }

    if (booking.status === 'Cancelled') {
      return res.status(400).json({
        message:
          booking.cancellationReason ||
          'This reservation has already been cancelled and cannot accept payments.',
      });
    }

    if (booking.status !== 'Reserved' || booking.paymentStatus !== 'Pending') {
      return res.status(400).json({
        message: '50% advance payment is already completed or verified for this booking.',
      });
    }

    const hasPendingProof =
      Array.isArray(booking.paymentProofs) &&
      booking.paymentProofs.some((p) => p.status === 'Pending');

    if (hasPendingProof) {
      return res.status(400).json({
        message:
          'A 50% advance screenshot is already awaiting staff verification for this booking.',
      });
    }

    if (!booking.taxPercent || Number(booking.taxPercent) <= 0) {
      booking.taxPercent = liveCfg.taxPercent;
    }

    const { grandTotal } = calculateBillingBreakdown(
      booking.totalAmount,
      booking.roomKey?.replacementFee || 0,
      booking.extraServicesTotal || 0,
      booking.taxPercent,
      booking.discountAmount || 0
    );

    const expectedAdvanceAmount = Math.round((grandTotal * liveCfg.minAdvancePercent) / 100);
    const amountNum =
      claimedAmount !== undefined && claimedAmount !== null && String(claimedAmount).trim() !== ''
        ? Math.round(Number(claimedAmount))
        : expectedAdvanceAmount;

    if (Number.isNaN(amountNum) || amountNum <= 0) {
      return res.status(400).json({ message: 'Please enter a valid 50% advance amount in PKR.' });
    }

    const safeMethod = VALID_PAYMENT_METHODS.includes(paymentMethod)
      ? paymentMethod
      : 'Bank Transfer';

    const screenshotUrl = `/uploads/payments/${req.file.filename}`;

    booking.paymentProofs.push({
      screenshotUrl,
      paymentMethod: safeMethod,
      bankName: String(bankName || '').trim(),
      paymentType: `${liveCfg.minAdvancePercent}% Advance`,
      claimedAmount: amountNum,
      approvedAmount: 0,
      transactionId: String(transactionId || '').trim(),
      senderName: String(senderName || '').trim(),
      notes: String(notes || '').trim(),
      status: 'Pending',
      rejectionReason: '',
      submittedAt: new Date(),
    });

    booking.paymentVerificationStatus = 'Pending Verification';
    await booking.save();

    const guestFullName = booking.guest
      ? `${booking.guest.firstName || ''} ${booking.guest.lastName || ''}`.trim() || 'Online Guest'
      : 'Online Guest';
    const suiteNum = booking.room?.roomNumber || '—';

    await createStaffNotification({
      type: 'PAYMENT_PROOF_SUBMITTED',
      priority: 'high',
      title: `50% Advance Slip Uploaded • ${booking.bookingCode}`,
      message: `${guestFullName} (Suite #${suiteNum}) submitted ${safeMethod} proof for PKR ${amountNum.toLocaleString()} (${liveCfg.minAdvancePercent}% Advance)${
        transactionId ? ` • TID: ${transactionId}` : ''
      }. Review & approve in Payment Verification.`,
      link: '/admin/payment-verification',
      booking: booking._id,
      room: booking.room?._id || null,
      targetRoles: ['admin', 'manager', 'receptionist'],
    });

    await createGuestNotification({
      targetUser: guestId,
      type: 'GUEST_PAYMENT_SUBMITTED',
      priority: 'normal',
      title: `50% Advance Proof Received • ${booking.bookingCode}`,
      message: `Your ${safeMethod} 50% advance screenshot for PKR ${amountNum.toLocaleString()} has been submitted for Suite #${suiteNum}. Front desk will verify shortly.`,
      actionType: 'UPLOAD_PAYMENT',
      booking: booking._id,
      room: booking.room?._id || null,
    });

    res.status(201).json({
      message:
        '50% advance screenshot uploaded! Front desk will verify and approve shortly.',
      booking,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to submit payment proof', error: error.message });
  }
};

// 9C. Staff (Admin / Manager / Receptionist) Reviews (Approve / Reject) 50% Advance Proof
exports.reviewPaymentProof = async (req, res) => {
  try {
    const { id, proofId } = req.params;
    const { action, approvedAmount, rejectionReason = '' } = req.body || {};

    if (!['approve', 'reject'].includes(String(action || '').toLowerCase())) {
      return res.status(400).json({ message: 'Review action must be either "approve" or "reject".' });
    }

    const staffId = req.user.id || req.user._id;
    const [booking, staffUser, liveCfg] = await Promise.all([
      Booking.findById(id)
        .populate('guest', 'firstName lastName email contact cnic vipTier preferences')
        .populate('room', 'roomNumber floor type bedType capacity pricePerNight status amenities'),
      User.findById(staffId).select('firstName lastName role'),
      getLiveConfig(),
    ]);

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found.' });
    }

    if (booking.status === 'Cancelled') {
      return res.status(400).json({ message: 'Cannot review payment proof on a cancelled booking.' });
    }

    const proof = booking.paymentProofs.id(proofId);
    if (!proof) {
      return res.status(404).json({ message: 'Payment proof record not found.' });
    }

    if (proof.status !== 'Pending') {
      return res.status(400).json({
        message: `This payment slip has already been ${proof.status.toLowerCase()}.`,
      });
    }

    const reviewerName = staffUser
      ? `${staffUser.firstName || ''} ${staffUser.lastName || ''}`.trim() ||
        staffUser.role ||
        'Front Desk'
      : 'Front Desk';

    if (!booking.taxPercent || Number(booking.taxPercent) <= 0) {
      booking.taxPercent = liveCfg.taxPercent;
    }

    const { grandTotal } = calculateBillingBreakdown(
      booking.totalAmount,
      booking.roomKey?.replacementFee || 0,
      booking.extraServicesTotal || 0,
      booking.taxPercent,
      booking.discountAmount || 0
    );

    const expectedAdvance = Math.round((grandTotal * liveCfg.minAdvancePercent) / 100);
    const suiteNum = booking.room?.roomNumber || '—';
    const guestName = booking.guest
      ? `${booking.guest.firstName || ''} ${booking.guest.lastName || ''}`.trim() || 'Guest'
      : 'Guest';

    if (String(action).toLowerCase() === 'approve') {
      const parsedApproved =
        approvedAmount !== undefined && approvedAmount !== null && approvedAmount !== ''
          ? Math.round(Number(approvedAmount))
          : Number(proof.claimedAmount || expectedAdvance);

      if (Number.isNaN(parsedApproved) || parsedApproved <= 0) {
        return res.status(400).json({ message: 'Approved amount must be greater than 0 PKR.' });
      }

      proof.status = 'Approved';
      proof.approvedAmount = parsedApproved;
      proof.rejectionReason = '';
      proof.reviewedAt = new Date();
      proof.reviewedBy = staffId;
      proof.reviewedByName = reviewerName;

      booking.verifiedPaidAmount = parsedApproved;
      booking.paymentStatus = 'Partial';
      booking.paymentExpiresAt = null;

      const anyOtherPending = booking.paymentProofs.some((p) => p.status === 'Pending');
      booking.paymentVerificationStatus = anyOtherPending ? 'Pending Verification' : 'Approved';
      booking.markModified('paymentProofs');
      await booking.save();

      const futureCheckInLocked = isCheckInDateLocked(booking.checkInDate);
      const checkInStatusNote = futureCheckInLocked
        ? `Check-In will unlock on ${formatCheckInDateLabel(booking.checkInDate)}.`
        : 'Check-In is now unlocked!';

      await createStaffNotification({
        type: 'PAYMENT_PROOF_APPROVED',
        priority: 'normal',
        title: `50% Advance Approved • ${booking.bookingCode}`,
        message: `${reviewerName} approved 50% advance (PKR ${parsedApproved.toLocaleString()}) for ${guestName} (Suite #${suiteNum}). ${checkInStatusNote}`,
        link: '/admin/payment-verification',
        booking: booking._id,
        room: booking.room?._id || null,
        targetRoles: ['admin', 'manager', 'receptionist'],
      });

      await createGuestNotification({
        bookingObj: booking,
        type: 'GUEST_PAYMENT_APPROVED',
        priority: 'high',
        title: `50% Advance Approved • ${booking.bookingCode}`,
        message: `Your ${proof.paymentMethod} 50% advance of PKR ${parsedApproved.toLocaleString()} for Suite #${suiteNum} has been approved by ${reviewerName}. ${checkInStatusNote}`,
        actionType: 'OPEN_INVOICE',
        booking: booking._id,
        room: booking.room?._id || null,
      });

      return res.status(200).json({
        message: `Approved PKR ${parsedApproved.toLocaleString()} (${liveCfg.minAdvancePercent}% Advance) • ${checkInStatusNote}`,
        booking,
      });
    }

    // REJECT FLOW
    const cleanReason =
      String(rejectionReason || '').trim() ||
      'Receipt could not be verified. Please upload a clear, valid 50% advance payment screenshot.';

    proof.status = 'Rejected';
    proof.approvedAmount = 0;
    proof.rejectionReason = cleanReason;
    proof.reviewedAt = new Date();
    proof.reviewedBy = staffId;
    proof.reviewedByName = reviewerName;

    const anyOtherPending = booking.paymentProofs.some((p) => p.status === 'Pending');
    booking.paymentVerificationStatus = anyOtherPending ? 'Pending Verification' : 'Rejected';

    if (booking.status === 'Reserved' && booking.paymentStatus === 'Pending') {
      booking.paymentExpiresAt = new Date(
        Date.now() + liveCfg.onlinePaymentExpiryHours * 60 * 60 * 1000
      );
    }

    booking.markModified('paymentProofs');
    await booking.save();

    await createStaffNotification({
      type: 'PAYMENT_PROOF_REJECTED',
      priority: 'normal',
      title: `Payment Proof Rejected • ${booking.bookingCode}`,
      message: `${reviewerName} rejected ${guestName}'s screenshot (PKR ${Number(
        proof.claimedAmount
      ).toLocaleString()}). Reason: ${cleanReason}`,
      link: '/admin/payment-verification',
      booking: booking._id,
      room: booking.room?._id || null,
      targetRoles: ['admin', 'manager', 'receptionist'],
    });

    await createGuestNotification({
      bookingObj: booking,
      type: 'GUEST_PAYMENT_REJECTED',
      priority: 'high',
      title: `Payment Proof Rejected • Re-upload Required (${booking.bookingCode})`,
      message: `Your payment slip of PKR ${Number(
        proof.claimedAmount
      ).toLocaleString()} for Suite #${suiteNum} was rejected. Reason: "${cleanReason}". Please upload a valid 50% advance screenshot from your Guest Portal.`,
      actionType: 'UPLOAD_PAYMENT',
      booking: booking._id,
      room: booking.room?._id || null,
    });

    return res.status(200).json({
      message: `Payment proof rejected. Guest has been notified to re-upload.`,
      booking,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to review payment proof', error: error.message });
  }
};

// 10. Online Guest Gets Own Bookings (Also returns live Bank Accounts & Payment Policy)
exports.getMyOnlineBookings = async (req, res) => {
  try {
    await runBookingLifecycleChecks();

    const guestId = req.user.id || req.user._id;
    const [bookings, notifications, liveCfg] = await Promise.all([
      Booking.find({ guest: guestId, guestModel: 'User' })
        .populate('room', 'roomNumber floor type bedType capacity pricePerNight amenities images')
        .sort({ createdAt: -1 }),
      Notification.find({
        targetUser: guestId,
        forStaff: false,
        dismissedBy: { $ne: guestId },
        type: { $ne: 'GUEST_INVOICE_EMAILED' },
      })
        .sort({ createdAt: -1 })
        .limit(20),
      getLiveConfig(),
    ]);

    res.status(200).json({
      bookings,
      notifications,
      paymentAccounts: liveCfg.paymentAccounts,
      paymentPolicy: {
        minAdvancePercent: liveCfg.minAdvancePercent,
        onlinePaymentExpiryHours: liveCfg.onlinePaymentExpiryHours,
        taxPercent: liveCfg.taxPercent,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load your bookings', error: error.message });
  }
};

// 10B. Guest Portal Live Notifications Feed
exports.getMyGuestNotifications = async (req, res) => {
  try {
    await runBookingLifecycleChecks();

    const guestId = req.user?.id || req.user?._id;
    const notifications = await Notification.find({
      targetUser: guestId,
      forStaff: false,
      dismissedBy: { $ne: guestId },
      type: { $ne: 'GUEST_INVOICE_EMAILED' },
    })
      .populate('booking', 'bookingCode status paymentStatus grandTotal')
      .populate('room', 'roomNumber type floor amenities')
      .sort({ createdAt: -1 })
      .limit(35)
      .lean();

    const unreadCount = notifications.filter((n) => !n.isRead).length;

    res.status(200).json({ notifications, unreadCount });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load guest notifications', error: error.message });
  }
};

// 10C. Guest Marks All Own Notifications Read
exports.markAllGuestNotificationsRead = async (req, res) => {
  try {
    const guestId = req.user?.id || req.user?._id;
    await Notification.updateMany(
      { targetUser: guestId, forStaff: false, dismissedBy: { $ne: guestId }, isRead: false },
      { $set: { isRead: true }, $addToSet: { readBy: guestId } }
    );
    res.status(200).json({ message: 'All notifications marked as read' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to mark notifications read', error: error.message });
  }
};

// 10D. Guest Marks Single Notification Read
exports.markSingleGuestNotificationRead = async (req, res) => {
  try {
    const guestId = req.user?.id || req.user?._id;
    await Notification.findOneAndUpdate(
      { _id: req.params.id, targetUser: guestId, forStaff: false },
      { $set: { isRead: true }, $addToSet: { readBy: guestId } }
    );
    res.status(200).json({ message: 'Notification marked as read' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update notification', error: error.message });
  }
};

// 10E. Guest Permanently Dismisses Single Notification
exports.dismissGuestNotification = async (req, res) => {
  try {
    const guestId = req.user?.id || req.user?._id;
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, targetUser: guestId, forStaff: false },
      { $addToSet: { dismissedBy: guestId, readBy: guestId }, $set: { isRead: true } },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    res.status(200).json({ message: 'Notification dismissed', id: notification._id });
  } catch (error) {
    res.status(500).json({ message: 'Failed to dismiss notification', error: error.message });
  }
};

// 11. Online Guest Cancels Own Booking
exports.cancelMyOnlineBooking = async (req, res) => {
  try {
    const guestId = req.user.id || req.user._id;
    const booking = await Booking.findOne({
      _id: req.params.id,
      guest: guestId,
      guestModel: 'User',
    }).populate('room', 'roomNumber type');

    if (!booking) return res.status(404).json({ message: 'Booking not found' });

    if (booking.status !== 'Reserved') {
      return res
        .status(400)
        .json({ message: `Cannot cancel a booking that is already ${booking.status}` });
    }

    booking.status = 'Cancelled';
    booking.cancellationReason = 'Cancelled by Guest Online';
    await booking.save();

    await createStaffNotification({
      type: 'BOOKING_CANCELLED',
      priority: 'high',
      title: `Online Booking Cancelled • Suite #${booking.room?.roomNumber || ''}`,
      message: `Guest cancelled reservation ${booking.bookingCode} online.`,
      link: '/admin/reservations',
      booking: booking._id,
      room: booking.room?._id || null,
      targetRoles: ['admin', 'manager', 'receptionist'],
    });

    await createGuestNotification({
      targetUser: guestId,
      type: 'GUEST_BOOKING_CANCELLED',
      priority: 'normal',
      title: `Booking Cancelled • ${booking.bookingCode}`,
      message: `Your reservation for ${booking.room?.type || 'Suite'} (Suite #${booking.room?.roomNumber || '—'}) has been cancelled as requested.`,
      actionType: 'VIEW_BOOKING',
      booking: booking._id,
      room: booking.room?._id || null,
    });

    res.status(200).json({ message: `Booking ${booking.bookingCode} cancelled`, booking });
  } catch (error) {
    res.status(500).json({ message: 'Failed to cancel booking', error: error.message });
  }
};

// 12. Staff Notifications Feed
exports.getStaffNotifications = async (req, res) => {
  try {
    await runBookingLifecycleChecks();

    const userIdObj = req.user?.id || req.user?._id;
    const userId = String(userIdObj || '');
    const role = String(req.user?.role || '').toLowerCase();

    let query = { forStaff: true, dismissedBy: { $ne: userIdObj } };

    if (role !== 'admin' && role !== 'manager') {
      query = {
        forStaff: true,
        dismissedBy: { $ne: userIdObj },
        $or: [
          { targetRoles: role },
          { targetUser: userIdObj },
          { targetRoles: { $exists: false } },
          { targetRoles: { $size: 0 } },
        ],
      };
    }

    const rawNotifications = await Notification.find(query)
      .sort({ createdAt: -1 })
      .limit(35)
      .lean();

    const notifications = rawNotifications.map((n) => {
      const readByThisUser =
        n.isRead === true ||
        (Array.isArray(n.readBy) && n.readBy.some((id) => String(id) === userId));
      return {
        ...n,
        isRead: readByThisUser,
      };
    });

    const unreadCount = notifications.filter((n) => !n.isRead).length;

    res.status(200).json({ notifications, unreadCount });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load notifications', error: error.message });
  }
};

exports.markAllNotificationsRead = async (req, res) => {
  try {
    const userId = req.user?.id || req.user?._id;
    const role = String(req.user?.role || '').toLowerCase();

    const filter =
      role === 'admin' || role === 'manager'
        ? { forStaff: true, dismissedBy: { $ne: userId } }
        : {
            forStaff: true,
            dismissedBy: { $ne: userId },
            $or: [
              { targetRoles: role },
              { targetUser: userId },
              { targetRoles: { $exists: false } },
              { targetRoles: { $size: 0 } },
            ],
          };

    await Notification.updateMany(filter, {
      $addToSet: { readBy: userId },
    });

    res.status(200).json({ message: 'All notifications marked as read' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update notifications', error: error.message });
  }
};

// 12B. Staff Marks Single Notification Read
exports.markSingleStaffNotificationRead = async (req, res) => {
  try {
    const userId = req.user?.id || req.user?._id;
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, forStaff: true },
      { $addToSet: { readBy: userId } },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    res.status(200).json({ message: 'Notification marked as read', id: notification._id });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update notification', error: error.message });
  }
};

// 12C. Staff Permanently Dismisses Single Notification
exports.dismissStaffNotification = async (req, res) => {
  try {
    const userId = req.user?.id || req.user?._id;
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, forStaff: true },
      { $addToSet: { dismissedBy: userId, readBy: userId } },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    res.status(200).json({ message: 'Notification dismissed', id: notification._id });
  } catch (error) {
    res.status(500).json({ message: 'Failed to dismiss notification', error: error.message });
  }
};

// 13. Online Guest Gets Own Profile
exports.getMyGuestProfile = async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const [userAccount, guestProfile] = await Promise.all([
      User.findById(userId).select('-password'),
      GuestProfile.findOne({
        $or: [
          { user: userId },
          ...(req.user?.email ? [{ email: req.user.email.toLowerCase() }] : []),
        ],
      }),
    ]);

    if (!userAccount) return res.status(404).json({ message: 'User not found' });

    res.status(200).json({
      profile: {
        firstName: guestProfile?.firstName || userAccount.firstName || '',
        lastName: guestProfile?.lastName || userAccount.lastName || '',
        email: userAccount.email || '',
        contact: guestProfile?.contact || userAccount.contact || '',
        cnic: guestProfile?.cnic || '',
        dateOfBirth: guestProfile?.dateOfBirth
          ? new Date(guestProfile.dateOfBirth).toISOString().split('T')[0]
          : '',
        gender: guestProfile?.gender || '',
        country: guestProfile?.country || '',
        city: guestProfile?.city || '',
        address: guestProfile?.address || '',
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load profile', error: error.message });
  }
};

// 14. Online Guest Updates Own Profile
exports.updateMyGuestProfile = async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const { firstName, lastName, contact, dateOfBirth, gender, country, city, address } = req.body;

    if (!firstName?.trim() || !lastName?.trim() || !contact?.trim()) {
      return res.status(400).json({ message: 'First name, last name, and contact are required' });
    }

    const userAccount = await User.findById(userId);
    if (!userAccount) return res.status(404).json({ message: 'User not found' });

    userAccount.firstName = firstName.trim();
    userAccount.lastName = lastName.trim();
    userAccount.contact = contact.trim();
    await userAccount.save();

    let guestProfile = await GuestProfile.findOne({
      $or: [
        { user: userId },
        ...(userAccount.email ? [{ email: userAccount.email.toLowerCase() }] : []),
      ],
    });

    const updateFields = {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      contact: contact.trim(),
      dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : guestProfile?.dateOfBirth || null,
      gender: gender || '',
      country: (country || '').trim(),
      city: (city || '').trim(),
      address: (address || '').trim(),
      source: 'Registered',
      user: userId,
      updatedBy: userId,
    };

    if (guestProfile) {
      Object.assign(guestProfile, updateFields);
      await guestProfile.save();
    } else {
      guestProfile = await GuestProfile.create({
        ...updateFields,
        email: (userAccount.email || '').toLowerCase(),
        createdBy: userId,
      });
    }

    res.status(200).json({
      message: 'Profile updated successfully',
      profile: {
        firstName: guestProfile.firstName,
        lastName: guestProfile.lastName,
        email: userAccount.email,
        contact: guestProfile.contact,
        cnic: guestProfile.cnic || '',
        dateOfBirth: guestProfile.dateOfBirth
          ? new Date(guestProfile.dateOfBirth).toISOString().split('T')[0]
          : '',
        gender: guestProfile.gender || '',
        country: guestProfile.country || '',
        city: guestProfile.city || '',
        address: guestProfile.address || '',
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update profile', error: error.message });
  }
};

// 15. Online Guest Changes Password
exports.changeMyPassword = async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword || newPassword.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters' });
    }

    const userAccount = await User.findById(userId).select('+password');
    if (!userAccount) return res.status(404).json({ message: 'User not found' });

    const isMatch =
      typeof userAccount.matchPassword === 'function'
        ? await userAccount.matchPassword(currentPassword)
        : await bcrypt.compare(currentPassword, userAccount.password);

    if (!isMatch) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }

    userAccount.password = newPassword;
    await userAccount.save();

    res.status(200).json({ message: 'Password changed successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to change password', error: error.message });
  }
};

// 16. Add Additional Service Charge
exports.addBookingService = async (req, res) => {
  try {
    const { id } = req.params;
    const { category = 'Food & Dining', description, quantity = 1, unitPrice } = req.body;

    const [booking, liveCfg] = await Promise.all([
      Booking.findById(id)
        .populate('guest', 'firstName lastName email contact cnic')
        .populate('room', 'roomNumber floor type bedType capacity pricePerNight status'),
      getLiveConfig(),
    ]);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });

    if (booking.status === 'Cancelled') {
      return res.status(400).json({ message: 'Cannot add services to a cancelled booking' });
    }

    let fixedRate;
    if (category === 'Laundry & Dry Cleaning') {
      fixedRate = liveCfg.serviceRates?.laundry ?? FIXED_SERVICE_PRICES['Laundry & Dry Cleaning'];
    } else if (category === 'Extra Mattress' || category === 'Extra Bed / Mattress') {
      fixedRate = liveCfg.serviceRates?.extraMattress ?? FIXED_SERVICE_PRICES['Extra Mattress'];
    }

    const resolvedPrice = fixedRate !== undefined ? fixedRate : Number(unitPrice);
    const resolvedDescription =
      description?.trim() || (fixedRate !== undefined ? `${category} Service` : '');

    if (!resolvedDescription || Number.isNaN(resolvedPrice) || resolvedPrice < 0) {
      return res.status(400).json({ message: 'Service description and valid price are required' });
    }

    const qty = Math.max(1, Number(quantity) || 1);
    const lineTotal = qty * resolvedPrice;

    booking.serviceCharges.push({
      category,
      description: resolvedDescription,
      quantity: qty,
      unitPrice: resolvedPrice,
      total: lineTotal,
    });

    if (!booking.taxPercent || Number(booking.taxPercent) <= 0) {
      booking.taxPercent = liveCfg.taxPercent;
    }

    await booking.save();

    await createGuestNotification({
      bookingObj: booking,
      type: 'GUEST_SERVICE_ADDED',
      priority: 'normal',
      title: `Service Charge Added • Suite #${booking.room?.roomNumber || '—'}`,
      message: `${resolvedDescription} (${category} × ${qty}) of PKR ${lineTotal.toLocaleString()} added to folio ${booking.bookingCode}. Updated Grand Total: PKR ${Number(booking.grandTotal || 0).toLocaleString()}.`,
      actionType: 'OPEN_INVOICE',
      booking: booking._id,
      room: booking.room?._id || null,
    });

    res.status(200).json({
      message: `${resolvedDescription} (PKR ${lineTotal.toLocaleString()}) added to bill`,
      booking,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to add service charge', error: error.message });
  }
};

// 17. Remove Service Charge Item
exports.removeBookingService = async (req, res) => {
  try {
    const { id, serviceId } = req.params;
    const [booking, liveCfg] = await Promise.all([
      Booking.findById(id)
        .populate('guest', 'firstName lastName email contact cnic')
        .populate('room', 'roomNumber floor type bedType capacity pricePerNight status'),
      getLiveConfig(),
    ]);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });

    const removedItem = booking.serviceCharges.find(
      (item) => String(item._id) === String(serviceId)
    );

    booking.serviceCharges = booking.serviceCharges.filter(
      (item) => String(item._id) !== String(serviceId)
    );
    if (!booking.taxPercent || Number(booking.taxPercent) <= 0) {
      booking.taxPercent = liveCfg.taxPercent;
    }
    await booking.save();

    if (removedItem) {
      await createGuestNotification({
        bookingObj: booking,
        type: 'GUEST_BILLING_UPDATED',
        priority: 'low',
        title: `Folio Adjusted • Suite #${booking.room?.roomNumber || '—'}`,
        message: `${removedItem.description} (PKR ${Number(removedItem.total || 0).toLocaleString()}) was removed from your bill (${booking.bookingCode}). Updated Grand Total: PKR ${Number(booking.grandTotal || 0).toLocaleString()}.`,
        actionType: 'OPEN_INVOICE',
        booking: booking._id,
        room: booking.room?._id || null,
      });
    }

    res.status(200).json({
      message: 'Service item removed from bill',
      booking,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to remove service item', error: error.message });
  }
};

// 18. Update Tax %, Discount & Payment Status on Bill
exports.updateBookingBilling = async (req, res) => {
  try {
    const { id } = req.params;
    const { taxPercent, discountAmount, paymentStatus } = req.body;

    const [booking, liveCfg] = await Promise.all([
      Booking.findById(id)
        .populate('guest', 'firstName lastName email contact cnic')
        .populate('room', 'roomNumber floor type bedType capacity pricePerNight status'),
      getLiveConfig(),
    ]);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });

    booking.taxPercent =
      taxPercent !== undefined && Number(taxPercent) >= 0
        ? Number(taxPercent)
        : liveCfg.taxPercent;
    if (discountAmount !== undefined) {
      booking.discountAmount = Math.max(0, Number(discountAmount) || 0);
    }

    await booking.save();

    if (paymentStatus) {
      booking.paymentStatus = paymentStatus;
      if (paymentStatus === 'Paid') {
        booking.verifiedPaidAmount = Number(booking.grandTotal || 0);
        booking.paymentExpiresAt = null;
      } else if (paymentStatus === 'Partial') {
        const minAdv = Math.round(
          (Number(booking.grandTotal || 0) * liveCfg.minAdvancePercent) / 100
        );
        booking.verifiedPaidAmount = Math.max(Number(booking.verifiedPaidAmount || 0), minAdv);
        booking.paymentExpiresAt = null;
      }
      await booking.save();
    }

    const invoiceNumber = `INV-${String(booking.bookingCode || '0000').replace(/^LS-?/i, '')}`;
    const discountNote =
      Number(booking.discountAmount || 0) > 0
        ? ` • Courtesy Discount: PKR ${Number(booking.discountAmount).toLocaleString()}`
        : '';

    await createGuestNotification({
      bookingObj: booking,
      type: 'GUEST_BILLING_UPDATED',
      priority: 'normal',
      title: `Invoice Updated • ${invoiceNumber}`,
      message: `Your folio for Suite #${booking.room?.roomNumber || '—'} has been updated. Payment Status: ${booking.paymentStatus}${discountNote} • Grand Total: PKR ${Number(booking.grandTotal || 0).toLocaleString()}.`,
      actionType: 'OPEN_INVOICE',
      booking: booking._id,
      room: booking.room?._id || null,
    });

    res.status(200).json({
      message: `Invoice updated — Grand Total: PKR ${Number(booking.grandTotal).toLocaleString()}`,
      booking,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update billing details', error: error.message });
  }
};

// 19. Send Official Tax Invoice via Email
exports.emailBookingInvoice = async (req, res) => {
  try {
    const { id } = req.params;
    const { recipientEmail } = req.body || {};

    const bookingCheck = await Booking.findById(id).select('guest guestModel');
    if (!bookingCheck) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    const userRole = String(req.user?.role || '').toLowerCase();
    const userId = String(req.user?.id || req.user?._id || '');

    if (userRole === 'guest') {
      const bookingGuestId = String(bookingCheck.guest || '');
      if (bookingCheck.guestModel !== 'User' || bookingGuestId !== userId) {
        return res.status(403).json({ message: 'Not authorized to access this invoice' });
      }
    }

    const { invoiceNumber, sentTo } = await dispatchBookingInvoiceEmail(id, recipientEmail);

    res.status(200).json({
      message: `Official PDF invoice ${invoiceNumber} emailed to ${sentTo}`,
      invoiceNumber,
      sentTo,
    });
  } catch (error) {
    console.error('emailBookingInvoice error:', error);
    const statusCode = /valid guest email/i.test(error.message) ? 400 : 500;
    res.status(statusCode).json({
      message: error.message || 'Failed to email invoice',
    });
  }
};
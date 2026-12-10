const ConciergeRequest = require('../models/concierge.model');
const Booking = require('../models/booking.model');
const SystemSettings = require('../models/systemSettings.model');

const DEFAULT_HOTEL_TAX_PERCENT = 15;
const DEFAULT_AIRPORT_DISTANCE_KM = 22.5;
const DEFAULT_CITY_DISTANCE_KM = 8.5;

const DEFAULT_FLEET = [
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
];

const parseMaxGuests = (capacityStr = '', fallback = 3) => {
  const nums = String(capacityStr).match(/\d+/g);
  if (nums && nums.length > 0) {
    return Number(nums[nums.length - 1]) || fallback;
  }
  return fallback;
};

const pickVehicleForGuestCount = (guestCount, fleetList = DEFAULT_FLEET) => {
  const safeCount = Math.max(1, Number(guestCount) || 1);
  const list = Array.isArray(fleetList) && fleetList.length > 0 ? fleetList : DEFAULT_FLEET;

  const sorted = [...list]
    .map((v, idx) => {
      const maxGuests = parseMaxGuests(v.capacity, idx === 0 ? 3 : idx === 1 ? 5 : 10);
      return {
        ...v,
        maxGuests,
        capacityLabel: v.capacity?.trim() || `Up to ${maxGuests} Guests`,
        perKm: Math.max(0, Number(v.ratePerKm ?? v.rate) || 0),
      };
    })
    .sort((a, b) => a.maxGuests - b.maxGuests);

  const matched = sorted.find((v) => safeCount <= v.maxGuests);
  return matched || sorted[sorted.length - 1];
};

const getLiveFleetConfig = async () => {
  try {
    const settings = await SystemSettings.findOne({ singletonKey: 'HOTEL_CONFIG' }).select(
      'conciergeFleet taxPercent'
    );

    const rawFleet =
      Array.isArray(settings?.conciergeFleet) && settings.conciergeFleet.length > 0
        ? settings.conciergeFleet
        : DEFAULT_FLEET;

    const fleet = rawFleet.map((item, idx) => {
      const raw = typeof item.toObject === 'function' ? item.toObject() : { ...item };
      const nameLower = String(raw.name || '').toLowerCase();
      const legacyFlat = Number(raw.rate || 0);
      const storedPerKm = Number(raw.ratePerKm);

      let perKm;
      if (legacyFlat >= 1000 && storedPerKm !== legacyFlat) {
        if (nameLower.includes('sedan')) perKm = 160;
        else if (nameLower.includes('suv')) perKm = 280;
        else if (nameLower.includes('van') || nameLower.includes('sprinter')) perKm = 450;
        else perKm = Math.max(80, Math.round(legacyFlat / 22.5));
      } else {
        perKm = Math.max(0, Number(raw.ratePerKm ?? raw.rate ?? 160));
      }

      return {
        id: String(raw.id || `fleet-${idx + 1}`),
        name: String(raw.name || `Vehicle ${idx + 1}`).trim(),
        capacity:
          typeof raw.capacity === 'string' && raw.capacity.trim()
            ? raw.capacity.trim()
            : 'Up to 3 Guests',
        ratePerKm: perKm,
        rate: perKm,
      };
    });

    const vehicleRates = {};
    fleet.forEach((v) => {
      vehicleRates[v.name] = v.ratePerKm;
    });

    const taxPercent =
      settings?.taxPercent !== undefined && settings?.taxPercent !== null
        ? Number(settings.taxPercent)
        : DEFAULT_HOTEL_TAX_PERCENT;

    return { fleet, vehicleRates, taxPercent };
  } catch (err) {
    const vehicleRates = {};
    DEFAULT_FLEET.forEach((v) => {
      vehicleRates[v.name] = v.ratePerKm;
    });
    return { fleet: DEFAULT_FLEET, vehicleRates, taxPercent: DEFAULT_HOTEL_TAX_PERCENT };
  }
};

const generateRequestCode = () => {
  const randomDigits = Math.floor(100000 + Math.random() * 900000);
  return `CON-${randomDigits}`;
};

const resolveGuestFullName = (booking) => {
  if (booking?.guestInfo?.firstName || booking?.guestInfo?.lastName) {
    return `${booking.guestInfo.firstName || ''} ${booking.guestInfo.lastName || ''}`.trim();
  }
  if (booking?.guest?.firstName || booking?.guest?.lastName) {
    return `${booking.guest.firstName || ''} ${booking.guest.lastName || ''}`.trim();
  }
  if (booking?.guest?.name) return booking.guest.name;
  return 'Valued Guest';
};

const getBookingGuestCount = (booking) => {
  const adults = Math.max(1, Number(booking?.adults) || 1);
  const children = Math.max(0, Number(booking?.children) || 0);
  return Math.max(1, adults + children);
};

const resolveDistanceKm = (rawKm, tripType) => {
  const parsed = Number(rawKm);
  if (!Number.isNaN(parsed) && parsed > 0) {
    return Number(parsed.toFixed(1));
  }
  if (tripType === 'Airport Pickup' || tripType === 'Airport Drop-Off') {
    return DEFAULT_AIRPORT_DISTANCE_KM;
  }
  return DEFAULT_CITY_DISTANCE_KM;
};

const syncChargeToBookingFolio = async (reqDoc, shouldBill) => {
  if (reqDoc.serviceType !== 'Transportation' || Number(reqDoc.charges) <= 0) return;

  const booking = await Booking.findById(reqDoc.booking);
  if (!booking) return;

  if (!Array.isArray(booking.serviceCharges)) {
    booking.serviceCharges = [];
  }

  const refTag = `[${reqDoc.requestCode}]`;

  if (shouldBill && !reqDoc.billedToFolio) {
    const alreadyExists = booking.serviceCharges.some((item) =>
      String(item.description || '').includes(refTag)
    );

    if (!alreadyExists) {
      const kmNote =
        Number(reqDoc.distanceKm) > 0 && Number(reqDoc.ratePerKm) > 0
          ? ` • ${Number(reqDoc.distanceKm).toFixed(1)} km @ PKR ${Number(
              reqDoc.ratePerKm
            ).toLocaleString()}/km`
          : '';

      booking.serviceCharges.push({
        category: 'Transportation',
        description: `${reqDoc.tripType || 'Chauffeur Transfer'} (${
          reqDoc.vehicleType
        }${kmNote}) ${refTag}`,
        quantity: 1,
        unitPrice: Number(reqDoc.charges),
        total: Number(reqDoc.charges),
        addedAt: new Date(),
      });

      if (!booking.taxPercent || Number(booking.taxPercent) <= 0) {
        const { taxPercent } = await getLiveFleetConfig();
        booking.taxPercent = taxPercent;
      }

      if (booking.paymentStatus === 'Paid') {
        booking.paymentStatus = 'Partial';
      }

      await booking.save();
    }
    reqDoc.billedToFolio = true;
  } else if (!shouldBill && reqDoc.billedToFolio) {
    booking.serviceCharges = booking.serviceCharges.filter(
      (item) => !String(item.description || '').includes(refTag)
    );
    await booking.save();
    reqDoc.billedToFolio = false;
  }
};

// @desc    Get logged-in guest's ALL concierge requests & live Per-KM fleet
// @route   GET /api/concierge/my
// @access  Private (Guest)
exports.getMyConciergeRequests = async (req, res) => {
  try {
    const userId = req.user?.id || req.user?._id;
    const [myBookings, { fleet, vehicleRates }] = await Promise.all([
      Booking.find({ guest: userId }).select('_id'),
      getLiveFleetConfig(),
    ]);
    const bookingIds = myBookings.map((b) => b._id);

    const requests = await ConciergeRequest.find({
      $or: [{ guest: userId }, { booking: {$in: bookingIds } }],
    })
      .populate('room', 'roomNumber type floor capacity')
      .populate('booking', 'bookingCode status checkInDate checkOutDate adults children')
      .sort({ createdAt: -1 });

    res.json({
      requests,
      fleet,
      vehicleRates,
    });
  } catch (err) {
    console.error('getMyConciergeRequests error:', err);
    res.status(500).json({ message: 'Failed to fetch concierge requests' });
  }
};

// @desc    Create new Wake-Up Call or Per-KM Transportation request from Guest Portal
// @route   POST /api/concierge/my
// @access  Private (Guest)
exports.createMyConciergeRequest = async (req, res) => {
  try {
    const userId = req.user?.id || req.user?._id;
    const {
      bookingId,
      serviceType,
      wakeUpDate,
      wakeUpTime,
      callMode,
      tripType,
      pickupLocation,
      dropoffLocation,
      distanceKm,
      estimatedDuration,
      flightNumber,
      passengers,
      scheduledDateTime,
      notes,
    } = req.body;

    if (!bookingId || !['Wake-Up Call', 'Transportation'].includes(serviceType)) {
      return res.status(400).json({ message: 'Valid stay and service type are required.' });
    }

    const booking = await Booking.findOne({
      _id: bookingId,
      guest: userId,
    })
      .populate('room', 'roomNumber type floor capacity')
      .populate('guest', 'firstName lastName name email');

    if (!booking) {
      return res.status(404).json({ message: 'Reservation not found.' });
    }

    if (!['Reserved', 'Checked-In'].includes(booking.status)) {
      return res.status(400).json({
        message: 'New concierge requests are only available for active or upcoming stays.',
      });
    }

    if (serviceType === 'Wake-Up Call') {
      if (booking.status !== 'Checked-In') {
        return res
          .status(400)
          .json({ message: 'Wake-up calls can be scheduled once you are Checked-In.' });
      }
      if (!wakeUpDate || !wakeUpTime) {
        return res.status(400).json({ message: 'Wake-up date and time are required.' });
      }
    }

    if (serviceType === 'Transportation') {
      if (!pickupLocation?.trim() || !dropoffLocation?.trim() || !scheduledDateTime) {
        return res
          .status(400)
          .json({ message: 'Pickup, drop-off location, and date/time are required.' });
      }
    }

    const { fleet } = await getLiveFleetConfig();
    const bookingGuestCount = getBookingGuestCount(booking);
    const effectivePassengers = Math.min(
      25,
      Math.max(1, Number(passengers) || bookingGuestCount)
    );
    const matchedVehicle = pickVehicleForGuestCount(effectivePassengers, fleet);
    const selectedTripType = tripType || 'Airport Pickup';

    const safeDistanceKm =
      serviceType === 'Transportation' ? resolveDistanceKm(distanceKm, selectedTripType) : 0;
    const perKmRate = serviceType === 'Transportation' ? matchedVehicle.perKm : 0;
    const computedCharges =
      serviceType === 'Transportation' ? Math.max(0, Math.round(safeDistanceKm * perKmRate)) : 0;

    const newReq = await ConciergeRequest.create({
      requestCode: generateRequestCode(),
      booking: booking._id,
      room: booking.room?._id || booking.room,
      guest: userId,
      guestName: resolveGuestFullName(booking),
      serviceType,
      requestedBy: 'Guest Portal',
      wakeUpDate: serviceType === 'Wake-Up Call' ? new Date(wakeUpDate) : null,
      wakeUpTime: serviceType === 'Wake-Up Call' ? wakeUpTime : '',
      callMode: serviceType === 'Wake-Up Call' ? callMode || 'Room Intercom' : '',
      tripType: serviceType === 'Transportation' ? selectedTripType : '',
      vehicleType: serviceType === 'Transportation' ? matchedVehicle.name : '',
      passengerCapacityLabel: serviceType === 'Transportation' ? matchedVehicle.capacityLabel : '',
      pickupLocation: serviceType === 'Transportation' ? pickupLocation.trim() : '',
      dropoffLocation: serviceType === 'Transportation' ? dropoffLocation.trim() : '',
      distanceKm: safeDistanceKm,
      ratePerKm: perKmRate,
      estimatedDuration:
        serviceType === 'Transportation' ? String(estimatedDuration || '').trim() : '',
      flightNumber: serviceType === 'Transportation' ? (flightNumber || '').trim() : '',
      passengers: serviceType === 'Transportation' ? matchedVehicle.maxGuests : 1,
      scheduledDateTime:
        serviceType === 'Transportation' ? new Date(scheduledDateTime) : null,
      charges: computedCharges,
      billedToFolio: false,
      notes: (notes || '').trim(),
      status: serviceType === 'Wake-Up Call' ? 'Scheduled' : 'Pending',
    });

    const populated = await ConciergeRequest.findById(newReq._id)
      .populate('room', 'roomNumber type floor capacity')
      .populate('booking', 'bookingCode status checkInDate checkOutDate adults children');

    res.status(201).json({
      message:
        serviceType === 'Wake-Up Call'
          ? 'Wake-up call scheduled with the front desk!'
          : `${matchedVehicle.name} (${safeDistanceKm} km • PKR ${computedCharges.toLocaleString()}) requested! Will post to your folio once confirmed.`,
      request: populated,
    });
  } catch (err) {
    console.error('createMyConciergeRequest error:', err);
    res.status(500).json({ message: err.message || 'Failed to submit concierge request' });
  }
};

// @desc    Cancel own pending/scheduled request from Guest Portal
// @route   PATCH /api/concierge/my/:id/cancel
// @access  Private (Guest)
exports.cancelMyConciergeRequest = async (req, res) => {
  try {
    const userId = req.user?.id || req.user?._id;
    const reqDoc = await ConciergeRequest.findOne({
      _id: req.params.id,
      guest: userId,
    });

    if (!reqDoc) {
      return res.status(404).json({ message: 'Request not found.' });
    }

    if (!['Pending', 'Scheduled'].includes(reqDoc.status)) {
      return res.status(400).json({
        message:
          'Confirmed or completed requests cannot be cancelled online. Please contact reception.',
      });
    }

    reqDoc.status = 'Cancelled';
    await reqDoc.save();

    res.json({ message: 'Request cancelled successfully.', request: reqDoc });
  } catch (err) {
    console.error('cancelMyConciergeRequest error:', err);
    res.status(500).json({ message: 'Unable to cancel request' });
  }
};

// @desc    Get all concierge requests, active stays & live Per-KM fleet (Admin / Staff)
// @route   GET /api/concierge
// @access  Private (Staff)
exports.getAllConciergeRequests = async (req, res) => {
  try {
    const [requests, activeBookings, { fleet, vehicleRates }] = await Promise.all([
      ConciergeRequest.find({})
        .populate('room', 'roomNumber type floor capacity')
        .populate('booking', 'bookingCode status checkInDate checkOutDate adults children')
        .populate('guest', 'firstName lastName name email contact')
        .sort({ createdAt: -1 }),
      Booking.find({ status: { $in: ['Checked-In', 'Reserved'] } })
        .populate('room', 'roomNumber type floor capacity')
        .populate('guest', 'firstName lastName name email contact')
        .sort({ status: 1, checkInDate: 1 }),
      getLiveFleetConfig(),
    ]);

    res.json({
      requests,
      activeBookings,
      fleet,
      vehicleRates,
    });
  } catch (err) {
    console.error('getAllConciergeRequests error:', err);
    res.status(500).json({ message: 'Failed to load concierge queue' });
  }
};

// @desc    Front-desk walk-in / receptionist direct entry (Per-KM auto-fare, confirms & bills folio)
// @route   POST /api/concierge/front-desk
// @access  Private (Staff)
exports.createFrontDeskConciergeRequest = async (req, res) => {
  try {
    const staffId = req.user?.id || req.user?._id || null;
    const {
      bookingId,
      serviceType,
      wakeUpDate,
      wakeUpTime,
      callMode,
      tripType,
      pickupLocation,
      dropoffLocation,
      distanceKm,
      estimatedDuration,
      flightNumber,
      passengers,
      scheduledDateTime,
      driverDetails,
      customCharge,
      notes,
    } = req.body;

    if (!bookingId || !['Wake-Up Call', 'Transportation'].includes(serviceType)) {
      return res.status(400).json({ message: 'Booking and valid service type are required.' });
    }

    const booking = await Booking.findById(bookingId)
      .populate('room', 'roomNumber type floor capacity')
      .populate('guest', 'firstName lastName name email');

    if (!booking) {
      return res.status(404).json({ message: 'Selected reservation not found.' });
    }

    if (serviceType === 'Wake-Up Call' && (!wakeUpDate || !wakeUpTime)) {
      return res.status(400).json({ message: 'Wake-up date and time are required.' });
    }

    if (
      serviceType === 'Transportation' &&
      (!pickupLocation?.trim() || !dropoffLocation?.trim() || !scheduledDateTime)
    ) {
      return res
        .status(400)
        .json({ message: 'Pickup, drop-off location, and date/time are required.' });
    }

    const { fleet } = await getLiveFleetConfig();
    const bookingGuestCount = getBookingGuestCount(booking);
    const effectivePassengers = Math.min(
      25,
      Math.max(1, Number(passengers) || bookingGuestCount)
    );
    const matchedVehicle = pickVehicleForGuestCount(effectivePassengers, fleet);
    const selectedTripType = tripType || 'Airport Drop-Off';

    const safeDistanceKm =
      serviceType === 'Transportation' ? resolveDistanceKm(distanceKm, selectedTripType) : 0;
    const perKmRate = serviceType === 'Transportation' ? matchedVehicle.perKm : 0;
    const calculatedFare =
      serviceType === 'Transportation' ? Math.max(0, Math.round(safeDistanceKm * perKmRate)) : 0;

    const finalCharge =
      serviceType === 'Transportation'
        ? customCharge !== '' && customCharge !== undefined && customCharge !== null
          ? Math.max(0, Number(customCharge))
          : calculatedFare
        : 0;

    const newReq = await ConciergeRequest.create({
      requestCode: generateRequestCode(),
      booking: booking._id,
      room: booking.room?._id || booking.room,
      guest: booking.guest?._id || booking.guest || null,
      guestName: resolveGuestFullName(booking),
      serviceType,
      requestedBy: 'Front Desk',
      wakeUpDate: serviceType === 'Wake-Up Call' ? new Date(wakeUpDate) : null,
      wakeUpTime: serviceType === 'Wake-Up Call' ? wakeUpTime : '',
      callMode: serviceType === 'Wake-Up Call' ? callMode || 'Room Intercom' : '',
      tripType: serviceType === 'Transportation' ? selectedTripType : '',
      vehicleType: serviceType === 'Transportation' ? matchedVehicle.name : '',
      passengerCapacityLabel: serviceType === 'Transportation' ? matchedVehicle.capacityLabel : '',
      pickupLocation: serviceType === 'Transportation' ? pickupLocation.trim() : '',
      dropoffLocation: serviceType === 'Transportation' ? dropoffLocation.trim() : '',
      distanceKm: safeDistanceKm,
      ratePerKm: perKmRate,
      estimatedDuration:
        serviceType === 'Transportation' ? String(estimatedDuration || '').trim() : '',
      flightNumber: serviceType === 'Transportation' ? (flightNumber || '').trim() : '',
      passengers: serviceType === 'Transportation' ? matchedVehicle.maxGuests : 1,
      scheduledDateTime:
        serviceType === 'Transportation' ? new Date(scheduledDateTime) : null,
      driverDetails: serviceType === 'Transportation' ? (driverDetails || '').trim() : '',
      charges: finalCharge,
      billedToFolio: false,
      notes: (notes || '').trim(),
      status: serviceType === 'Wake-Up Call' ? 'Scheduled' : 'Confirmed',
      handledBy: staffId,
    });

    if (serviceType === 'Transportation' && finalCharge > 0) {
      await syncChargeToBookingFolio(newReq, true);
      await newReq.save();
    }

    const populated = await ConciergeRequest.findById(newReq._id)
      .populate('room', 'roomNumber type floor capacity')
      .populate('booking', 'bookingCode status checkInDate checkOutDate adults children')
      .populate('guest', 'firstName lastName name email contact');

    res.status(201).json({
      message:
        serviceType === 'Wake-Up Call'
          ? 'Front-desk wake-up call scheduled.'
          : `${matchedVehicle.name} (${safeDistanceKm} km) confirmed & PKR ${finalCharge.toLocaleString()} added to suite folio.`,
      request: populated,
    });
  } catch (err) {
    console.error('createFrontDeskConciergeRequest error:', err);
    res.status(500).json({ message: err.message || 'Failed to log front-desk request' });
  }
};

// @desc    Update concierge request status / assign driver / sync folio charge
// @route   PATCH /api/concierge/:id
// @access  Private (Staff)
exports.updateConciergeRequestStatus = async (req, res) => {
  try {
    const staffId = req.user?.id || req.user?._id || null;
    const { status, driverDetails } = req.body;
    const allowedStatuses = ['Pending', 'Scheduled', 'Confirmed', 'Completed', 'Cancelled'];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid status value.' });
    }

    const reqDoc = await ConciergeRequest.findById(req.params.id);
    if (!reqDoc) {
      return res.status(404).json({ message: 'Concierge request not found.' });
    }

    if (driverDetails !== undefined) {
      reqDoc.driverDetails = String(driverDetails).trim();
    }

    reqDoc.status = status;
    reqDoc.handledBy = staffId || reqDoc.handledBy;

    if (reqDoc.serviceType === 'Transportation') {
      if (['Confirmed', 'Completed'].includes(status)) {
        await syncChargeToBookingFolio(reqDoc, true);
      } else if (status === 'Cancelled') {
        await syncChargeToBookingFolio(reqDoc, false);
      }
    }

    await reqDoc.save();

    const populated = await ConciergeRequest.findById(reqDoc._id)
      .populate('room', 'roomNumber type floor capacity')
      .populate('booking', 'bookingCode status checkInDate checkOutDate adults children')
      .populate('guest', 'firstName lastName name email contact');

    res.json({
      message:
        reqDoc.serviceType === 'Transportation' && status === 'Confirmed'
          ? `Transfer ${reqDoc.requestCode} confirmed & PKR ${Number(
              reqDoc.charges || 0
            ).toLocaleString()} billed to suite folio!`
          : `Request ${reqDoc.requestCode} marked as ${status}.`,
      request: populated,
    });
  } catch (err) {
    console.error('updateConciergeRequestStatus error:', err);
    res.status(500).json({ message: err.message || 'Failed to update request status' });
  }
};
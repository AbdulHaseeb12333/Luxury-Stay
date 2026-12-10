const Room = require('../models/room.model');
const Booking = require('../models/booking.model');
const GuestFeedback = require('../models/guestFeedback.model');
const { createStaffNotification } = require('../utils/notify.util');

const VALID_STATUSES = ['Available', 'Occupied', 'Cleaning', 'Maintenance'];

const ROOM_CATEGORY_PRESETS = {
  Solo: {
    capacity: 2,
    bedType: 'Single',
    pricePerNight: 12000,
    amenities: ['Free Wi-Fi', 'Smart TV', 'Climate Control'],
  },
  'Couple / Standard': {
    capacity: 2,
    bedType: 'Queen Bed',
    pricePerNight: 18000,
    amenities: ['Free Wi-Fi', 'Smart TV', 'Climate Control', 'Room Service'],
  },
  Deluxe: {
    capacity: 3,
    bedType: 'King Bed',
    pricePerNight: 25000,
    amenities: ['Free Wi-Fi', 'Smart TV', 'Climate Control', 'Mini Bar', 'Room Service'],
  },
  'Executive Suite': {
    capacity: 4,
    bedType: 'King Bed',
    pricePerNight: 38000,
    amenities: [
      'Free Wi-Fi',
      'Smart TV',
      'Climate Control',
      'Mini Bar',
      'Private Balcony',
      'Room Service',
    ],
  },
  'Luxury Suite': {
    capacity: 6,
    bedType: 'King Bed',
    pricePerNight: 55000,
    amenities: [
      'Free Wi-Fi',
      'Smart TV',
      'Climate Control',
      'Mini Bar',
      'Ocean View',
      'Private Balcony',
      'Jacuzzi',
      'Room Service',
    ],
  },
  // Legacy presets
  'Solo Sanctuary': {
    capacity: 2,
    bedType: 'Single',
    pricePerNight: 12000,
    amenities: ['Free Wi-Fi', 'Smart TV', 'Climate Control'],
  },
  'Deluxe Haven': {
    capacity: 3,
    bedType: 'Queen Bed',
    pricePerNight: 18000,
    amenities: ['Free Wi-Fi', 'Smart TV', 'Climate Control', 'Mini Bar', 'Room Service'],
  },
  'Royal Luxury Suite': {
    capacity: 5,
    bedType: 'King Bed',
    pricePerNight: 42000,
    amenities: [
      'Free Wi-Fi',
      'Smart TV',
      'Climate Control',
      'Mini Bar',
      'Ocean View',
      'Private Balcony',
      'Room Service',
    ],
  },
  'Presidential Penthouse': {
    capacity: 6,
    bedType: 'King Bed',
    pricePerNight: 65000,
    amenities: [
      'Free Wi-Fi',
      'Smart TV',
      'Climate Control',
      'Mini Bar',
      'Ocean View',
      'Private Balcony',
      'Jacuzzi',
      'Room Service',
    ],
  },
  Standard: {
    capacity: 2,
    bedType: 'Queen Bed',
    pricePerNight: 12000,
    amenities: ['Free Wi-Fi', 'Smart TV', 'Climate Control'],
  },
  'Presidential Suite': {
    capacity: 6,
    bedType: 'King Bed',
    pricePerNight: 65000,
    amenities: [
      'Free Wi-Fi',
      'Smart TV',
      'Climate Control',
      'Mini Bar',
      'Ocean View',
      'Private Balcony',
      'Jacuzzi',
      'Room Service',
    ],
  },
};

const getPresetForType = (type) =>
  ROOM_CATEGORY_PRESETS[type] || {
    capacity: 2,
    bedType: 'King Bed',
    pricePerNight: 18000,
    amenities: ['Free Wi-Fi', 'Smart TV', 'Climate Control'],
  };

const normalizeFloorNumber = (floor) => {
  if (floor === undefined || floor === null || floor === '') return 1;
  const val = String(floor).trim().toLowerCase();
  if (val === 'low') return 1;
  if (val === 'mid') return 10;
  if (val === 'high') return 18;
  const num = Number(val);
  if (!Number.isNaN(num) && num >= 1 && num <= 20) return Math.floor(num);
  return 1;
};

// Live Guest Feedback Rating Aggregator (Default 0.0 when no guest reviews exist)
const attachFeedbackRatings = async (roomsList) => {
  if (!Array.isArray(roomsList) || roomsList.length === 0) return [];

  const roomIds = roomsList.map((r) => r._id);
  const stats = await GuestFeedback.aggregate([
    { $match: { room: {$in: roomIds } } },
    {
      $group: {
        _id: '$room',
        avgRating: { $avg: '$overallRating' },
        reviewCount: { $sum: 1 },
      },
    },
  ]);

  const ratingMap = {};
  stats.forEach((s) => {
    ratingMap[String(s._id)] = {
      averageRating: Math.round((Number(s.avgRating) || 0) * 10) / 10,
      reviewCount: Number(s.reviewCount) || 0,
    };
  });

  return roomsList.map((room) => {
    const plain = typeof room.toObject === 'function' ? room.toObject() : room;
    const info = ratingMap[String(plain._id)] || {
      averageRating: 0,
      reviewCount: 0,
    };
    return {
      ...plain,
      averageRating: info.averageRating,
      reviewCount: info.reviewCount,
    };
  });
};

// @desc    Get all rooms for Public Landing Page (with real guest feedback ratings)
// @route   GET /api/rooms/public
// @access  Public
exports.getPublicRooms = async (req, res) => {
  try {
    const rawRooms = await Room.find().sort({ floor: 1, roomNumber: 1 }).lean();
    const rooms = await attachFeedbackRatings(rawRooms);
    res.status(200).json({ rooms });
  } catch (error) {
    console.error('getPublicRooms error:', error);
    res.status(500).json({ message: 'Failed to load rooms', error: error.message });
  }
};

// @desc    Get all rooms & inventory stats (with Reserved booking status & live ratings)
// @route   GET /api/rooms
// @access  Private
exports.getAllRooms = async (req, res) => {
  try {
    const rawRooms = await Room.find().sort({ floor: 1, roomNumber: 1 }).lean();
    const rooms = await attachFeedbackRatings(rawRooms);

    const activeReservations = await Booking.find({ status: 'Reserved' })
      .populate('guest', 'firstName lastName')
      .sort({ checkInDate: 1 })
      .lean();

    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const reservationByRoom = {};
    activeReservations.forEach((b) => {
      const rId = String(b.room);
      if (!reservationByRoom[rId]) {
        reservationByRoom[rId] = b;
      }
    });

    const enrichedRooms = rooms.map((room) => {
      const resv = reservationByRoom[String(room._id)] || null;
      const isReservedToday =
        Boolean(resv) &&
        room.status === 'Available' &&
        new Date(resv.checkInDate) <= todayEnd;

      return {
        ...room,
        upcomingReservation: resv,
        isReservedToday,
      };
    });

    const stats = {
      totalRooms: enrichedRooms.length,
      availableCount: enrichedRooms.filter((r) => r.status === 'Available' && !r.isReservedToday).length,
      reservedCount: enrichedRooms.filter((r) => Boolean(r.upcomingReservation)).length,
      occupiedCount: enrichedRooms.filter((r) => r.status === 'Occupied').length,
      cleaningCount: enrichedRooms.filter((r) => r.status === 'Cleaning').length,
      maintenanceCount: enrichedRooms.filter((r) => r.status === 'Maintenance').length,
    };

    res.status(200).json({ rooms: enrichedRooms, stats });
  } catch (error) {
    console.error('getAllRooms error:', error);
    res.status(500).json({ message: 'Failed to load room inventory', error: error.message });
  }
};

// @desc    Add a new room to inventory
// @route   POST /api/rooms
// @access  Private (Admin, Manager)
exports.createRoom = async (req, res) => {
  try {
    const {
      roomNumber,
      floor,
      type,
      bedType,
      capacity,
      pricePerNight,
      status,
      description,
    } = req.body;

    if (!roomNumber || !type) {
      return res.status(400).json({ message: 'Room number and room type are required' });
    }

    const preset = getPresetForType(type);

    const parsedFloor = normalizeFloorNumber(floor);
    if (parsedFloor < 1 || parsedFloor > 20) {
      return res.status(400).json({ message: 'Floor must be between 1 and 20' });
    }

    const parsedCapacity =
      capacity !== undefined && capacity !== '' && !Number.isNaN(Number(capacity))
        ? Math.max(1, Math.min(10, Number(capacity)))
        : preset.capacity;

    const parsedPrice =
      pricePerNight !== undefined && pricePerNight !== ''
        ? Number(pricePerNight)
        : preset.pricePerNight;

    if (Number.isNaN(parsedPrice)) {
      return res.status(400).json({ message: 'Nightly price must be a valid number' });
    }

    const normalizedNumber = roomNumber.toString().trim().toUpperCase();
    const existing = await Room.findOne({ roomNumber: normalizedNumber });
    if (existing) {
      return res.status(409).json({ message: `Room ${normalizedNumber} already exists` });
    }

    const uploadedImages = (req.files?.images || []).map(
      (file) => `/uploads/rooms/${file.filename}`
    );
    const uploadedVideo = req.files?.video?.[0]
      ? `/uploads/rooms/${req.files.video[0].filename}`
      : '';

    const initialStatus = ['Available', 'Cleaning', 'Maintenance'].includes(status)
      ? status
      : 'Available';

    const room = await Room.create({
      roomNumber: normalizedNumber,
      floor: parsedFloor,
      type,
      bedType: bedType || preset.bedType,
      capacity: parsedCapacity,
      pricePerNight: parsedPrice,
      status: initialStatus,
      amenities: preset.amenities,
      description: description?.trim() || '',
      images: uploadedImages,
      video: uploadedVideo,
    });

    res.status(201).json({
      message: `Room ${room.roomNumber} (Floor ${room.floor} • ${room.type} • Max ${room.capacity} Guests) added to inventory`,
      room,
    });
  } catch (error) {
    console.error('createRoom error:', error);
    if (error.name === 'ValidationError' || error.code === 11000) {
      return res.status(400).json({ message: error.message, error: error.message });
    }
    res.status(500).json({ message: 'Failed to create room', error: error.message });
  }
};

// @desc    Update room details, type, pricing, or media
// @route   PUT /api/rooms/:id
// @access  Private (Admin, Manager)
exports.updateRoom = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      roomNumber,
      floor,
      type,
      bedType,
      capacity,
      pricePerNight,
      status,
      description,
      existingImages,
      removeVideo,
    } = req.body;

    const room = await Room.findById(id);
    if (!room) {
      return res.status(404).json({ message: 'Room not found' });
    }

    const previousStatus = room.status;
    const targetType = type || room.type;
    const preset = getPresetForType(targetType);

    if (roomNumber && roomNumber.trim().toUpperCase() !== room.roomNumber) {
      const duplicate = await Room.findOne({
        roomNumber: roomNumber.trim().toUpperCase(),
        _id: { $ne: id },
      });
      if (duplicate) {
        return res.status(409).json({ message: `Room ${roomNumber.toUpperCase()} already exists` });
      }
      room.roomNumber = roomNumber.trim().toUpperCase();
    }

    if (floor !== undefined && floor !== '') {
      room.floor = normalizeFloorNumber(floor);
    }

    if (type) {
      room.type = type;
      room.amenities = preset.amenities;
    }

    if (bedType) room.bedType = bedType;

    if (capacity !== undefined && capacity !== '') {
      const parsedCapacity = Number(capacity);
      if (!Number.isNaN(parsedCapacity) && parsedCapacity > 0) {
        room.capacity = Math.min(10, parsedCapacity);
      }
    }

    if (pricePerNight !== undefined && pricePerNight !== '') {
      const parsedPrice = Number(pricePerNight);
      if (Number.isNaN(parsedPrice)) {
        return res.status(400).json({ message: 'Nightly price must be a valid number' });
      }
      room.pricePerNight = parsedPrice;
    }

    if (description !== undefined) room.description = description.trim();

    if (
      status &&
      VALID_STATUSES.includes(status) &&
      room.status !== 'Occupied' &&
      status !== 'Occupied'
    ) {
      room.status = status;
    }

    let keptImages = room.images || [];
    if (existingImages !== undefined) {
      try {
        const parsed = JSON.parse(existingImages);
        if (Array.isArray(parsed)) keptImages = parsed;
      } catch {
        keptImages = room.images || [];
      }
    }

    const newlyUploadedImages = (req.files?.images || []).map(
      (file) => `/uploads/rooms/${file.filename}`
    );
    room.images = [...keptImages, ...newlyUploadedImages].slice(0, 5);

    if (req.files?.video?.[0]) {
      room.video = `/uploads/rooms/${req.files.video[0].filename}`;
    } else if (removeVideo === 'true') {
      room.video = '';
    }

    await room.save();

    if (room.status !== previousStatus) {
      const statusTargetRoles =
        room.status === 'Cleaning'
          ? ['admin', 'manager', 'receptionist', 'housekeeping']
          : room.status === 'Maintenance'
          ? ['admin', 'manager', 'receptionist', 'maintenance']
          : ['admin', 'manager', 'receptionist'];

      await createStaffNotification({
        type: 'ROOM_STATUS_CHANGED',
        priority: room.status === 'Maintenance' ? 'high' : 'normal',
        title: `Room Status Updated • Suite #${room.roomNumber}`,
        message: `Suite #${room.roomNumber} (${room.type}) is now marked as ${room.status}.`,
        link: '/admin/rooms',
        room: room._id,
        targetRoles: statusTargetRoles,
      });
    }

    res.status(200).json({
      message: `Room ${room.roomNumber} updated successfully`,
      room,
    });
  } catch (error) {
    console.error('updateRoom error:', error);
    if (error.name === 'ValidationError' || error.code === 11000) {
      return res.status(400).json({ message: error.message, error: error.message });
    }
    res.status(500).json({ message: 'Failed to update room', error: error.message });
  }
};

// @desc    Quick update room status
// @route   PATCH /api/rooms/:id/status
exports.updateRoomStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Invalid room status specified' });
    }

    const room = await Room.findById(id);
    if (!room) {
      return res.status(404).json({ message: 'Room not found' });
    }

    const activeStay = await Booking.findOne({ room: id, status: 'Checked-In' });
    if (room.status === 'Occupied' || activeStay) {
      return res.status(400).json({
        message: `Room ${room.roomNumber} is locked (Occupied). Check out the guest from Reservations first.`,
      });
    }

    if (status === 'Occupied') {
      return res.status(400).json({
        message: 'Room status can only become Occupied when a guest checks in via Reservations.',
      });
    }

    const updatedRoom = await Room.findByIdAndUpdate(
      id,
      { $set: { status, floor: normalizeFloorNumber(room.floor) } },
      { returnDocument: 'after' }
    );

    const statusTargetRoles =
      updatedRoom.status === 'Cleaning'
        ? ['admin', 'manager', 'receptionist', 'housekeeping']
        : updatedRoom.status === 'Maintenance'
        ? ['admin', 'manager', 'receptionist', 'maintenance']
        : ['admin', 'manager', 'receptionist'];

    await createStaffNotification({
      type: 'ROOM_STATUS_CHANGED',
      priority: updatedRoom.status === 'Maintenance' ? 'high' : 'normal',
      title: `Room Status Updated • Suite #${updatedRoom.roomNumber}`,
      message: `Suite #${updatedRoom.roomNumber} (${updatedRoom.type}) is now marked as ${updatedRoom.status}.`,
      link: '/admin/rooms',
      room: updatedRoom._id,
      targetRoles: statusTargetRoles,
    });

    res.status(200).json({
      message: `Room ${updatedRoom.roomNumber} marked as ${updatedRoom.status}`,
      room: updatedRoom,
    });
  } catch (error) {
    console.error('updateRoomStatus error:', error);
    res.status(500).json({ message: 'Failed to update room status', error: error.message });
  }
};

// @desc    Delete room from inventory
// @route   DELETE /api/rooms/:id
// @access  Private (Admin, Manager)
exports.deleteRoom = async (req, res) => {
  try {
    const { id } = req.params;
    const room = await Room.findById(id);

    if (!room) {
      return res.status(404).json({ message: 'Room not found' });
    }

    if (room.status === 'Occupied') {
      return res
        .status(400)
        .json({ message: 'Cannot delete an occupied room. Check out the guest first.' });
    }

    await room.deleteOne();

    res.status(200).json({ message: `Room ${room.roomNumber} removed from inventory` });
  } catch (error) {
    console.error('deleteRoom error:', error);
    res.status(500).json({ message: 'Failed to delete room', error: error.message });
  }
};
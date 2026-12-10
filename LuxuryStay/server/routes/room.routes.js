const express = require('express');
const router = express.Router();
const {
  getPublicRooms,
  getAllRooms,
  createRoom,
  updateRoom,
  updateRoomStatus,
  deleteRoom,
} = require('../controllers/room.controller');
const { protect, authorizeRoles } = require('../middleware/auth.middleware');
const { uploadRoomMedia } = require('../middleware/upload.middleware');

// Public route for Landing Page (bina login ke chalega)
router.get('/public', getPublicRooms);

// Protected routes for Staff/Admin
router.use(protect);

router.get('/', authorizeRoles('admin', 'manager', 'receptionist', 'housekeeping', 'maintenance'), getAllRooms);
router.post('/', authorizeRoles('admin', 'manager'), uploadRoomMedia, createRoom);
router.put('/:id', authorizeRoles('admin', 'manager'), uploadRoomMedia, updateRoom);
router.patch('/:id/status', authorizeRoles('admin', 'manager', 'receptionist', 'housekeeping', 'maintenance'), updateRoomStatus);
router.delete('/:id', authorizeRoles('admin', 'manager'), deleteRoom);

module.exports = router;
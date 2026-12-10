const express = require('express');
const router = express.Router();
const {
  getAllHousekeepingData,
  scheduleCleaningTask,
  toggleChecklistItem,
  completeCleaningTask,
  markRoomCleanDirectly,
  createGuestHousekeepingRequest,
  getMyGuestHousekeepingRequests,
} = require('../controllers/housekeeping.controller');
const { protect, authorizeRoles } = require('../middleware/auth.middleware');

router.use(protect);

// Guest Self-Service Housekeeping Routes
router.post('/guest-request', createGuestHousekeepingRequest);
router.get('/my-requests', getMyGuestHousekeepingRequests);

// Staff & Admin Housekeeping Routes
router.get(
  '/',
  authorizeRoles('admin', 'manager', 'receptionist', 'housekeeping'),
  getAllHousekeepingData
);

router.post(
  '/schedule',
  authorizeRoles('admin', 'manager', 'receptionist'),
  scheduleCleaningTask
);

router.patch(
  '/:id/checklist/:itemId',
  authorizeRoles('admin', 'manager', 'receptionist', 'housekeeping'),
  toggleChecklistItem
);

router.patch(
  '/:id/complete',
  authorizeRoles('admin', 'manager', 'receptionist', 'housekeeping'),
  completeCleaningTask
);

router.patch(
  '/rooms/:roomId/mark-clean',
  authorizeRoles('admin', 'manager', 'receptionist', 'housekeeping'),
  markRoomCleanDirectly
);

module.exports = router;
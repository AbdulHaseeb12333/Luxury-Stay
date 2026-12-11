const express = require('express');
const router = express.Router();
const {
  getAllMaintenanceRequests,
  createStaffMaintenanceRequest,
  updateMaintenanceStatus,
  createGuestMaintenanceRequest,
  getMyGuestMaintenanceRequests,
} = require('../controllers/maintenance.controller');
const { protect, authorizeRoles } = require('../middleware/auth.middleware');

// Online Guest Routes
router.post('/guest-report', protect, createGuestMaintenanceRequest);
router.get('/my-requests', protect, getMyGuestMaintenanceRequests);


router.get(
  '/',
  protect,
  authorizeRoles('admin', 'manager', 'receptionist', 'maintenance'),
  getAllMaintenanceRequests
);


router.post(
  '/staff-report',
  protect,
  authorizeRoles('admin', 'manager', 'receptionist', 'housekeeping', 'maintenance'),
  createStaffMaintenanceRequest
);


router.patch(
  '/:id/status',
  protect,
  authorizeRoles('admin', 'manager', 'receptionist', 'maintenance'),
  updateMaintenanceStatus
);

module.exports = router;
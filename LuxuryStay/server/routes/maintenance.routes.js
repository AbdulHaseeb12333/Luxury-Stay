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

// Operational Maintenance Queue (Admin, Manager, Receptionist, Maintenance ONLY — Housekeeping excluded)
router.get(
  '/',
  protect,
  authorizeRoles('admin', 'manager', 'receptionist', 'maintenance'),
  getAllMaintenanceRequests
);

// Report Issue (Housekeeping can still report issues found in their assigned rooms via Housekeeping modal)
router.post(
  '/staff-report',
  protect,
  authorizeRoles('admin', 'manager', 'receptionist', 'housekeeping', 'maintenance'),
  createStaffMaintenanceRequest
);

// Start / Resolve Maintenance Work (Admin, Manager, Receptionist, Maintenance ONLY)
router.patch(
  '/:id/status',
  protect,
  authorizeRoles('admin', 'manager', 'receptionist', 'maintenance'),
  updateMaintenanceStatus
);

module.exports = router;
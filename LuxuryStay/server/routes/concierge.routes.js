const express = require('express');
const router = express.Router();
const {
  getMyConciergeRequests,
  createMyConciergeRequest,
  cancelMyConciergeRequest,
  getAllConciergeRequests,
  createFrontDeskConciergeRequest,
  updateConciergeRequestStatus,
} = require('../controllers/concierge.controller');
const { protect, authorizeRoles } = require('../middleware/auth.middleware');

// Guest Portal Routes
router.get('/my', protect, getMyConciergeRequests);
router.post('/my', protect, createMyConciergeRequest);
router.patch('/my/:id/cancel', protect, cancelMyConciergeRequest);

// Admin / Manager / Receptionist Front-Desk Routes
router.get(
  '/',
  protect,
  authorizeRoles('admin', 'manager', 'receptionist'),
  getAllConciergeRequests
);
router.post(
  '/front-desk',
  protect,
  authorizeRoles('admin', 'manager', 'receptionist'),
  createFrontDeskConciergeRequest
);
router.patch(
  '/:id',
  protect,
  authorizeRoles('admin', 'manager', 'receptionist'),
  updateConciergeRequestStatus
);

module.exports = router;
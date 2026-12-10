const express = require('express');
const router = express.Router();
const {
  getExecutiveReport,
  applyDynamicPricing,
  submitGuestFeedback,
  getMyGuestFeedback,
  getPublicWalkInBookingForReview,
  submitPublicWalkInFeedback,
} = require('../controllers/analytics.controller');
const { protect, authorizeRoles } = require('../middleware/auth.middleware');

// Public Walk-In Magic-Link Feedback Routes (No Login Required)
router.get('/public-feedback/:bookingId', getPublicWalkInBookingForReview);
router.post('/public-feedback/:bookingId', submitPublicWalkInFeedback);

// Online Guest Feedback Routes
router.post('/feedback', protect, submitGuestFeedback);
router.get('/my-feedback', protect, getMyGuestFeedback);

// Management Reporting & Analytics Routes (Admin & Manager)
router.get('/report', protect, authorizeRoles('admin', 'manager'), getExecutiveReport);
router.post('/apply-pricing', protect, authorizeRoles('admin', 'manager'), applyDynamicPricing);

module.exports = router;
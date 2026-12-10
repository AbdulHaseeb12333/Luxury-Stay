const express = require('express');
const router = express.Router();
const {
  createInquiry,
  getAllInquiries,
  getNewInquiryCount,
  replyToInquiry,
  deleteInquiry,
} = require('../controllers/inquiry.controller');
const { protect, authorizeRoles } = require('../middleware/auth.middleware');

// Public route for Landing Page Contact Form
router.post('/', createInquiry);

// Staff & Admin routes
router.get(
  '/unread-count',
  protect,
  authorizeRoles('admin', 'manager', 'receptionist'),
  getNewInquiryCount
);
router.get(
  '/',
  protect,
  authorizeRoles('admin', 'manager', 'receptionist'),
  getAllInquiries
);
router.post(
  '/:id/reply',
  protect,
  authorizeRoles('admin', 'manager', 'receptionist'),
  replyToInquiry
);
router.delete(
  '/:id',
  protect,
  authorizeRoles('admin', 'manager'),
  deleteInquiry
);

module.exports = router;
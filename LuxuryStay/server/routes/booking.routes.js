const express = require('express');
const router = express.Router();
const {
  getAllBookings,
  getAssignableGuests,
  checkRoomAvailability,
  createBooking,
  updateBookingStatus,
  extendBookingStay,
  reassignBookingRoom,
  reissueRoomKey,
  addBookingService,
  removeBookingService,
  updateBookingBilling,
  emailBookingInvoice,
  getPublicAvailableRooms,
  createOnlineBooking,
  submitOnlinePaymentProof,
  reviewPaymentProof,
  getMyOnlineBookings,
  getMyGuestNotifications,
  markAllGuestNotificationsRead,
  markSingleGuestNotificationRead,
  dismissGuestNotification,
  cancelMyOnlineBooking,
  getStaffNotifications,
  markAllNotificationsRead,
  markSingleStaffNotificationRead,
  dismissStaffNotification,
  getMyGuestProfile,
  updateMyGuestProfile,
  changeMyPassword,
} = require('../controllers/booking.controller');
const { protect, authorizeRoles } = require('../middleware/auth.middleware');
const { uploadPaymentProof } = require('../middleware/upload.middleware');

// Public & Online Guest Routes
router.get('/public/availability', getPublicAvailableRooms);
router.post('/online', protect, createOnlineBooking);
router.get('/my-bookings', protect, getMyOnlineBookings);
router.post('/my-bookings/:id/payment-proof', protect, uploadPaymentProof, submitOnlinePaymentProof);
router.get('/my-notifications', protect, getMyGuestNotifications);
router.patch('/my-notifications/read-all', protect, markAllGuestNotificationsRead);
router.patch('/my-notifications/:id/read', protect, markSingleGuestNotificationRead);
router.delete('/my-notifications/:id', protect, dismissGuestNotification);
router.patch('/my-bookings/:id/cancel', protect, cancelMyOnlineBooking);
router.get('/my-profile', protect, getMyGuestProfile);
router.put('/my-profile', protect, updateMyGuestProfile);
router.patch('/change-password', protect, changeMyPassword);

// Authenticated Routes (Both Guest & Staff can email invoice)
router.use(protect);
router.post('/:id/email-invoice', emailBookingInvoice);

// All Operational Staff Notifications (Includes Housekeeping & Maintenance)
router.get(
  '/notifications',
  authorizeRoles('admin', 'manager', 'receptionist', 'housekeeping', 'maintenance'),
  getStaffNotifications
);
router.patch(
  '/notifications/read-all',
  authorizeRoles('admin', 'manager', 'receptionist', 'housekeeping', 'maintenance'),
  markAllNotificationsRead
);
router.patch(
  '/notifications/:id/read',
  authorizeRoles('admin', 'manager', 'receptionist', 'housekeeping', 'maintenance'),
  markSingleStaffNotificationRead
);
router.delete(
  '/notifications/:id',
  authorizeRoles('admin', 'manager', 'receptionist', 'housekeeping', 'maintenance'),
  dismissStaffNotification
);

// Staff & Admin Front-Desk Routes
router.use(authorizeRoles('admin', 'manager', 'receptionist'));

router.get('/', getAllBookings);
router.get('/guests-list', getAssignableGuests);
router.get('/availability', checkRoomAvailability);
router.post('/', createBooking);
router.patch('/:id/status', updateBookingStatus);
router.patch('/:id/extend', extendBookingStay);
router.patch('/:id/reassign', reassignBookingRoom);
router.patch('/:id/reissue-key', reissueRoomKey);

// Online Payment Proof Verification (Admin, Manager, Receptionist)
router.patch('/:id/payment-proofs/:proofId/review', reviewPaymentProof);

// Billing & Additional Services Routes
router.post('/:id/services', addBookingService);
router.delete('/:id/services/:serviceId', removeBookingService);
router.patch('/:id/billing', updateBookingBilling);

module.exports = router;
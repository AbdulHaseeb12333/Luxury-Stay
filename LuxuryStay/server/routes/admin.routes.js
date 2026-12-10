const express = require('express');
const router = express.Router();
const {
  getAllUsers,
  createStaffAccount,
  updateUserProfile,
  updateUserRole,
  toggleUserStatus,
} = require('../controllers/admin.controller');
const { protect, authorizeRoles } = require('../middleware/auth.middleware');

router.use(protect);

router.get('/users', authorizeRoles('admin', 'manager'), getAllUsers);
router.post('/users', authorizeRoles('admin'), createStaffAccount);
router.put('/users/:id', authorizeRoles('admin'), updateUserProfile);
router.patch('/users/:id/role', authorizeRoles('admin'), updateUserRole);
router.patch('/users/:id/status', authorizeRoles('admin'), toggleUserStatus);

module.exports = router;
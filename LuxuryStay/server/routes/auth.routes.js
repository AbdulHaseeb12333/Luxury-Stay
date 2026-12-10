const express = require('express');
const router = express.Router();
const {
  registerUser,
  verifyOtp,
  resendOtp,
  forgotPassword,
  verifyResetOtp,
  resetPassword,
  loginUser,
  refreshAccessToken,
  logoutUser,
} = require('../controllers/auth.controller');

router.post('/register', registerUser);
router.post('/verify-otp', verifyOtp);
router.post('/resend-otp', resendOtp);
router.post('/forgot-password', forgotPassword);
router.post('/verify-reset-otp', verifyResetOtp);
router.post('/reset-password', resetPassword);
router.post('/login', loginUser);
router.get('/refresh', refreshAccessToken);
router.post('/logout', logoutUser);

module.exports = router;
const crypto = require('crypto');
const User = require('../models/user.model');
const jwt = require('jsonwebtoken');
const generateTokens = require('../utils/generateTokens.util');
const { sendOtpEmail } = require('../utils/sendEmail.util');

const OTP_EXPIRY_MS = 2 * 60 * 1000; // 2 Minutes
const RESEND_COOLDOWN_MS = 60 * 1000; // 60 Seconds
const MAX_OTP_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 Minutes
const RESET_TOKEN_EXPIRY_MS = 10 * 60 * 1000; // 10 Minutes

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
};

const hashValue = (val) =>
  crypto.createHash('sha256').update(String(val)).digest('hex');

const issueAndSendOtp = async (user, purpose = 'reset') => {
  const otp = String(crypto.randomInt(100000, 999999));
  user.otpHash = hashValue(otp);
  user.otpExpiresAt = new Date(Date.now() + OTP_EXPIRY_MS);
  user.otpLastSentAt = new Date();
  user.otpAttempts = 0;
  await user.save();

  await sendOtpEmail({
    to: user.email,
    firstName: user.firstName,
    otp,
    purpose,
  });
};


// @desc    Direct Guest Registration (No OTP, Redirects to Login)
// @route   POST /api/auth/register
exports.registerUser = async (req, res) => {
  try {
    const { firstName, lastName, email, contact, password } = req.body;

    if (!firstName || !lastName || !email || !contact || !password) {
      return res.status(400).json({ message: 'Please fill all required fields' });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(normalizedEmail)) {
      return res.status(400).json({ message: 'Please enter a valid email address' });
    }

    const strongPasswordRegex = /^(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]{8,}$/;
    if (!strongPasswordRegex.test(password)) {
      return res.status(400).json({
        message:
          'Password must be at least 8 characters with 1 uppercase letter, 1 number, and 1 special character (@$!%*?&#).',
      });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(400).json({ message: 'Email is already registered. Please sign in.' });
    }

    const user = await User.create({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: normalizedEmail,
      contact: contact.trim(),
      password,
      isVerified: true,
    });

    res.status(201).json({
      message: 'Account created successfully! Please sign in.',
      email: user.email,
    });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Registration failed' });
  }
};

// Kept exported so existing auth.routes.js does not break
exports.verifyOtp = async (req, res) => {
  return res.status(400).json({
    message: 'Email OTP verification is disabled. Please sign in directly.',
  });
};

exports.resendOtp = async (req, res) => {
  return res.status(400).json({
    message: 'Email OTP verification is disabled. Please sign in directly.',
  });
};

// ==================== FORGOT PASSWORD + OTP RESET FLOW ====================

// @desc    Step 1: Send Password Reset OTP (with 60s cooldown)
// @route   POST /api/auth/forgot-password
exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: 'Please enter your registered email address' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(404).json({ message: 'No account found with this email address' });
    }

    if (!user.isActive) {
      return res.status(403).json({ message: 'This account is deactivated. Contact Admin.' });
    }

    if (user.otpLockedUntil && user.otpLockedUntil > new Date()) {
      const minsLeft = Math.ceil((user.otpLockedUntil - Date.now()) / 60000);
      return res.status(429).json({
        message: `Too many failed attempts. Try again in ${minsLeft} minute(s).`,
      });
    }

    if (user.otpLastSentAt) {
      const elapsed = Date.now() - new Date(user.otpLastSentAt).getTime();
      if (elapsed < RESEND_COOLDOWN_MS) {
        const waitSeconds = Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000);
        return res.status(429).json({
          cooldownSeconds: waitSeconds,
          message: `Please wait ${waitSeconds}s before requesting another reset code.`,
        });
      }
    }

    await issueAndSendOtp(user, 'reset');

    res.json({
      email: user.email,
      expiresInSeconds: 120,
      cooldownSeconds: 60,
      message: 'A 6-digit password reset code has been sent to your email.',
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Step 2: Verify Password Reset OTP & Issue Single-Use Reset Token
// @route   POST /api/auth/verify-reset-otp
exports.verifyResetOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ message: 'Email and 6-digit OTP are required' });
    }

    const cleanOtp = String(otp).trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      return res.status(400).json({ message: 'Please enter a valid 6-digit numeric code' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(404).json({ message: 'Account not found' });
    }

    if (user.otpLockedUntil && user.otpLockedUntil > new Date()) {
      const minsLeft = Math.ceil((user.otpLockedUntil - Date.now()) / 60000);
      return res.status(429).json({
        message: `Too many failed attempts. Locked for ${minsLeft} minute(s).`,
      });
    }

    if (!user.otpHash || !user.otpExpiresAt || user.otpExpiresAt < new Date()) {
      return res.status(400).json({
        expired: true,
        message: 'Reset OTP has expired (2-minute limit). Request a new code.',
      });
    }

    const incomingHash = hashValue(cleanOtp);
    const isMatch = crypto.timingSafeEqual(
      Buffer.from(incomingHash, 'hex'),
      Buffer.from(user.otpHash, 'hex')
    );

    if (!isMatch) {
      user.otpAttempts += 1;

      if (user.otpAttempts >= MAX_OTP_ATTEMPTS) {
        user.otpLockedUntil = new Date(Date.now() + LOCKOUT_DURATION_MS);
        user.otpHash = '';
        user.otpExpiresAt = null;
        await user.save();
        return res.status(429).json({
          message: 'Maximum 5 attempts exceeded. Locked for 15 minutes.',
        });
      }

      await user.save();
      const remaining = MAX_OTP_ATTEMPTS - user.otpAttempts;
      return res.status(400).json({
        message: `Invalid reset OTP. ${remaining} attempt(s) remaining.`,
      });
    }

    const rawResetToken = crypto.randomBytes(32).toString('hex');
    user.resetTokenHash = hashValue(rawResetToken);
    user.resetTokenExpiresAt = new Date(Date.now() + RESET_TOKEN_EXPIRY_MS);

    user.isVerified = true;
    user.otpHash = '';
    user.otpExpiresAt = null;
    user.otpAttempts = 0;
    user.otpLockedUntil = null;
    await user.save();

    res.json({
      resetToken: rawResetToken,
      message: 'OTP verified! Now set your new password.',
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Step 3: Reset Password Using Verified Reset Token
// @route   POST /api/auth/reset-password
exports.resetPassword = async (req, res) => {
  try {
    const { email, resetToken, newPassword } = req.body;

    if (!email || !resetToken || !newPassword) {
      return res.status(400).json({ message: 'All fields are required to reset password' });
    }

    const strongPasswordRegex = /^(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]{8,}$/;
    if (!strongPasswordRegex.test(newPassword)) {
      return res.status(400).json({
        message:
          'Password must be at least 8 characters with 1 uppercase letter, 1 number, and 1 special character (@$!%*?&#).',
      });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user || !user.resetTokenHash || !user.resetTokenExpiresAt) {
      return res.status(400).json({ message: 'Invalid or expired password reset session' });
    }

    if (user.resetTokenExpiresAt < new Date()) {
      user.resetTokenHash = '';
      user.resetTokenExpiresAt = null;
      await user.save();
      return res.status(400).json({ message: 'Reset session expired. Please verify OTP again.' });
    }

    const incomingTokenHash = hashValue(resetToken);
    const isValidToken =
      incomingTokenHash.length === user.resetTokenHash.length &&
      crypto.timingSafeEqual(
        Buffer.from(incomingTokenHash, 'hex'),
        Buffer.from(user.resetTokenHash, 'hex')
      );

    if (!isValidToken) {
      return res.status(403).json({ message: 'Unauthorized password reset token' });
    }

    const isSamePassword = await user.matchPassword(newPassword);
    if (isSamePassword) {
      return res.status(400).json({ message: 'New password must be different from your old password' });
    }

    user.password = newPassword;
    user.resetTokenHash = '';
    user.resetTokenExpiresAt = null;
    user.refreshToken = '';
    await user.save();

    res.json({
      message: 'Password reset successfully! Please sign in with your new password.',
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Direct Login User (No OTP Required)
// @route   POST /api/auth/login
exports.loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Please provide email and password' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    if (!user.isActive) {
      return res.status(403).json({ message: 'Your account has been deactivated. Contact Admin.' });
    }

    // Auto-verify any older accounts created before OTP was disabled
    if (user.isVerified !== true) {
      user.isVerified = true;
    }

    const { accessToken, refreshToken } = generateTokens(user);
    user.refreshToken = refreshToken;
    await user.save();

    res.cookie('jwt_refresh', refreshToken, cookieOptions);

    res.json({
      accessToken,
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        contact: user.contact,
        role: user.role,
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Refresh Access Token
// @route   GET /api/auth/refresh
exports.refreshAccessToken = async (req, res) => {
  try {
    const cookies = req.cookies;
    if (!cookies?.jwt_refresh) return res.status(401).json({ message: 'Unauthorized' });

    const refreshToken = cookies.jwt_refresh;
    const user = await User.findOne({ refreshToken });
    if (!user) return res.status(403).json({ message: 'Forbidden' });

    if (!user.isActive) {
      res.clearCookie('jwt_refresh', {
        httpOnly: true,
        sameSite: 'strict',
        secure: process.env.NODE_ENV === 'production',
      });
      return res.status(403).json({ message: 'Account deactivated. Session terminated.' });
    }

    jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET, (err, decoded) => {
      if (err || user._id.toString() !== decoded.id) {
        return res.status(403).json({ message: 'Invalid refresh token' });
      }
      const { accessToken } = generateTokens(user);
      res.json({
        accessToken,
        user: {
          id: user._id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          contact: user.contact,
          role: user.role,
        },
      });
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Logout User
// @route   POST /api/auth/logout
exports.logoutUser = async (req, res) => {
  const cookies = req.cookies;
  if (cookies?.jwt_refresh) {
    await User.findOneAndUpdate({ refreshToken: cookies.jwt_refresh }, { refreshToken: '' });
  }
  res.clearCookie('jwt_refresh', {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
  });
  res.json({ message: 'Logged out successfully' });
};
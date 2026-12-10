const User = require('../models/user.model');

const STAFF_ROLES = ['manager', 'receptionist', 'housekeeping', 'maintenance'];
const ALL_ROLES = ['admin', 'manager', 'receptionist', 'housekeeping', 'maintenance', 'guest'];

// @desc    Get all users & role/staff statistics
// @route   GET /api/admin/users
// @access  Private (Admin, Manager)
exports.getAllUsers = async (req, res) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });

    const roleBreakdown = ALL_ROLES.reduce((acc, role) => {
      acc[role] = users.filter((u) => u.role === role).length;
      return acc;
    }, {});

    const stats = {
      totalUsers: users.length,
      activeUsers: users.filter((u) => u.isActive).length,
      staffCount: users.filter((u) => STAFF_ROLES.includes(u.role)).length,
      guestCount: users.filter((u) => u.role === 'guest').length,
      roleBreakdown,
    };

    res.status(200).json({ users, stats });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching user records', error: error.message });
  }
};

// @desc    Create a new staff account with access level
// @route   POST /api/admin/users
// @access  Private (Admin)
exports.createStaffAccount = async (req, res) => {
  try {
    const { firstName, lastName, email, contact, password, role } = req.body;

    if (!firstName || !lastName || !email || !contact || !password) {
      return res.status(400).json({ message: 'All fields are required' });
    }

    if (!ALL_ROLES.includes(role)) {
      return res.status(400).json({ message: 'Invalid role selected' });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
    if (existingUser) {
      return res.status(409).json({ message: 'An account with this email already exists' });
    }

    const user = await User.create({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.toLowerCase().trim(),
      contact: contact.trim(),
      password,
      role,
      isActive: true,
    });

    res.status(201).json({
      message: `${user.firstName} ${user.lastName} added as ${role}`,
      user: {
        _id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        contact: user.contact,
        role: user.role,
        isActive: user.isActive,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to create staff account', error: error.message });
  }
};

// @desc    Modify staff/user profile details & access level
// @route   PUT /api/admin/users/:id
// @access  Private (Admin)
exports.updateUserProfile = async (req, res) => {
  try {
    const { id } = req.params;
    const { firstName, lastName, email, contact, role } = req.body;

    if (id === req.user.id || id === req.user._id?.toString()) {
      return res.status(403).json({ message: 'Use profile settings to modify your own admin account' });
    }

    const targetUser = await User.findById(id);
    if (!targetUser) {
      return res.status(404).json({ message: 'Account not found' });
    }

    if (email && email.toLowerCase().trim() !== targetUser.email) {
      const emailTaken = await User.findOne({
        email: email.toLowerCase().trim(),
        _id: { $ne: id },
      });
      if (emailTaken) {
        return res.status(409).json({ message: 'Email is already registered to another account' });
      }
      targetUser.email = email.toLowerCase().trim();
    }

    if (firstName) targetUser.firstName = firstName.trim();
    if (lastName) targetUser.lastName = lastName.trim();
    if (contact) targetUser.contact = contact.trim();
    if (role && ALL_ROLES.includes(role)) targetUser.role = role;

    await targetUser.save();

    res.status(200).json({
      message: `Updated profile for ${targetUser.firstName} ${targetUser.lastName}`,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update profile', error: error.message });
  }
};

// @desc    Quick update user access role
// @route   PATCH /api/admin/users/:id/role
// @access  Private (Admin)
exports.updateUserRole = async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    if (id === req.user.id || id === req.user._id?.toString()) {
      return res.status(403).json({ message: 'You cannot change your own role' });
    }

    if (!ALL_ROLES.includes(role)) {
      return res.status(400).json({ message: 'Invalid role specified' });
    }

    const updatedUser = await User.findByIdAndUpdate(
      id,
      { role },
      { new: true }
    ).select('-password');

    if (!updatedUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.status(200).json({
      message: `${updatedUser.firstName}'s access level updated to ${role}`,
      user: updatedUser,
    });
  } catch (error) {
    res.status(500).json({ message: 'Role update failed', error: error.message });
  }
};

// @desc    Activate or Deactivate staff/guest account
// @route   PATCH /api/admin/users/:id/status
// @access  Private (Admin)
exports.toggleUserStatus = async (req, res) => {
  try {
    const { id } = req.params;

    if (id === req.user.id || id === req.user._id?.toString()) {
      return res.status(403).json({ message: 'You cannot deactivate your own account' });
    }

    const targetUser = await User.findById(id);
    if (!targetUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    targetUser.isActive = !targetUser.isActive;
    if (!targetUser.isActive) {
      targetUser.refreshToken = '';
    }
    await targetUser.save();

    res.status(200).json({
      message: `${targetUser.firstName} ${targetUser.lastName} has been ${
        targetUser.isActive ? 'activated' : 'deactivated'
      }`,
      isActive: targetUser.isActive,
    });
  } catch (error) {
    res.status(500).json({ message: 'Status update failed', error: error.message });
  }
};
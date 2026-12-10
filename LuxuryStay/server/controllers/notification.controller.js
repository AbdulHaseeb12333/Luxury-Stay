const Notification = require('../models/notification.model');

// @desc    Get Notifications Filtered by Logged-in Staff Role (or Guest User)
// @route   GET /api/notifications
exports.getNotifications = async (req, res) => {
  try {
    const userId = req.user._id;
    const role = (req.user.role || 'guest').toLowerCase();

    let query = { dismissedBy: { $ne: userId } };

    if (role === 'guest') {
      query.targetUser = userId;
    } else if (role === 'admin' || role === 'manager') {
      // Admin & Manager see all staff operational notifications
      query.forStaff = true;
    } else {
      // Receptionist, Housekeeping, Maintenance see alerts targeted to their role or specific user
      query.forStaff = true;
      query.$or = [
        { targetRoles: role },
        { targetUser: userId },
        { targetRoles: { $exists: false } },
        { targetRoles: { $size: 0 } },
      ];
    }

    const notifications = await Notification.find(query)
      .sort({ createdAt: -1 })
      .limit(40)
      .lean();

    const formatted = notifications.map((n) => {
      const hasRead =
        n.isRead === true ||
        (Array.isArray(n.readBy) &&
          n.readBy.some((id) => id.toString() === userId.toString()));
      return {
        ...n,
        isRead: hasRead,
      };
    });

    const unreadCount = formatted.filter((n) => !n.isRead).length;

    res.json({
      unreadCount,
      notifications: formatted,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Mark Single Notification as Read
// @route   PATCH /api/notifications/:id/read
exports.markAsRead = async (req, res) => {
  try {
    const userId = req.user._id;
    const notification = await Notification.findByIdAndUpdate(
      req.params.id,
      {
        $addToSet: { readBy: userId },
      },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    res.json({ message: 'Marked as read', id: notification._id });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Mark All Visible Notifications as Read
// @route   PATCH /api/notifications/read-all
exports.markAllAsRead = async (req, res) => {
  try {
    const userId = req.user._id;
    const role = (req.user.role || 'guest').toLowerCase();

    const filter =
      role === 'guest'
        ? { targetUser: userId, dismissedBy: { $ne: userId } }
        : role === 'admin' || role === 'manager'
        ? { forStaff: true, dismissedBy: { $ne: userId } }
        : {
            forStaff: true,
            dismissedBy: { $ne: userId },$or: [{ targetRoles: role }, { targetUser: userId }],
          };

    await Notification.updateMany(filter, {
      $addToSet: { readBy: userId },
    });

    res.json({ message: 'All notifications marked as read' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Dismiss Single Notification Permanently for Logged-in User
// @route   DELETE /api/notifications/:id
exports.dismissNotification = async (req, res) => {
  try {
    const userId = req.user._id;
    const notification = await Notification.findByIdAndUpdate(
      req.params.id,
      {
        $addToSet: { dismissedBy: userId, readBy: userId },
      },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    res.json({ message: 'Notification dismissed', id: notification._id });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
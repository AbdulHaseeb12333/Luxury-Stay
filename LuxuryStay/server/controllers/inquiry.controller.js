const Inquiry = require('../models/inquiry.model');
const {
  sendInquiryConfirmationEmail,
  sendInquiryAdminAlertEmail,
  sendInquiryReplyEmail,
} = require('../utils/sendEmail.util');

// @desc    Submit a new guest inquiry from Landing Page (Public)
// @route   POST /api/inquiries
exports.createInquiry = async (req, res) => {
  try {
    const { fullName, phone, email, suite, inquiry } = req.body;

    if (!fullName?.trim() || !phone?.trim() || !email?.trim() || !suite?.trim() || !inquiry?.trim()) {
      return res.status(400).json({ message: 'Please complete all required inquiry fields.' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(normalizedEmail)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    const created = await Inquiry.create({
      fullName: fullName.trim(),
      phone: phone.trim(),
      email: normalizedEmail,
      suite: suite.trim(),
      inquiry: inquiry.trim(),
      status: 'New',
    });

    Promise.allSettled([
      sendInquiryConfirmationEmail({
        to: created.email,
        fullName: created.fullName,
        suite: created.suite,
        inquiry: created.inquiry,
      }),
      sendInquiryAdminAlertEmail({
        fullName: created.fullName,
        phone: created.phone,
        email: created.email,
        suite: created.suite,
        inquiry: created.inquiry,
      }),
    ]).catch(() => {});

    res.status(201).json({
      message: 'Your inquiry has been submitted! Our concierge team will respond shortly.',
      inquiry: created,
    });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to submit inquiry.' });
  }
};

// @desc    Get all guest inquiries with status counts (Admin / Manager / Receptionist)
// @route   GET /api/inquiries
exports.getAllInquiries = async (req, res) => {
  try {
    const { status, search } = req.query;
    const filter = {};

    if (status && ['New', 'Replied'].includes(status)) {
      filter.status = status;
    }

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [
        { fullName: regex },
        { email: regex },
        { phone: regex },
        { suite: regex },
        { inquiry: regex },
      ];
    }

    const [inquiries, total, newCount, repliedCount] = await Promise.all([
      Inquiry.find(filter)
        .populate('repliedBy', 'firstName lastName role')
        .sort({ createdAt: -1 }),
      Inquiry.countDocuments(),
      Inquiry.countDocuments({ status: 'New' }),
      Inquiry.countDocuments({ status: 'Replied' }),
    ]);

    res.status(200).json({
      inquiries,
      counts: {
        total,
        newCount,
        repliedCount,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load inquiries', error: error.message });
  }
};

// @desc    Lightweight unread/new inquiry counter for Dashboard Sidebar badge
// @route   GET /api/inquiries/unread-count
exports.getNewInquiryCount = async (req, res) => {
  try {
    const newCount = await Inquiry.countDocuments({ status: 'New' });
    res.status(200).json({ newCount });
  } catch (error) {
    res.status(500).json({ message: 'Failed to count inquiries', error: error.message });
  }
};

// @desc    Send official email reply to a guest inquiry & mark Replied
// @route   POST /api/inquiries/:id/reply
exports.replyToInquiry = async (req, res) => {
  try {
    const { replyMessage } = req.body;
    if (!replyMessage || !replyMessage.trim()) {
      return res.status(400).json({ message: 'Please write a reply message before sending.' });
    }

    const item = await Inquiry.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ message: 'Inquiry not found.' });
    }

    const staffName = req.user?.firstName
      ? `${req.user.firstName} ${req.user.lastName || ''}`.trim()
      : 'LuxuryStay Concierge Team';

    let emailSent = false;
    try {
      await sendInquiryReplyEmail({
        to: item.email,
        fullName: item.fullName,
        suite: item.suite,
        originalInquiry: item.inquiry,
        replyMessage: replyMessage.trim(),
        staffName,
      });
      emailSent = true;
    } catch (mailErr) {
      console.error('Inquiry reply email failed:', mailErr.message);
    }

    item.replyMessage = replyMessage.trim();
    item.status = 'Replied';
    item.repliedAt = new Date();
    item.repliedBy = req.user?.id || req.user?._id || null;
    await item.save();

    const populated = await Inquiry.findById(item._id).populate(
      'repliedBy',
      'firstName lastName role'
    );

    res.status(200).json({
      emailSent,
      message: emailSent
        ? `Reply sent via email to ${item.email} & marked as Replied!`
        : 'Reply saved in dashboard, but email delivery failed (check SMTP settings in .env).',
      inquiry: populated,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to send reply', error: error.message });
  }
};

// @desc    Delete an inquiry (Admin / Manager)
// @route   DELETE /api/inquiries/:id
exports.deleteInquiry = async (req, res) => {
  try {
    const deleted = await Inquiry.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Inquiry not found.' });
    }
    res.status(200).json({ message: 'Inquiry deleted successfully.' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete inquiry', error: error.message });
  }
};
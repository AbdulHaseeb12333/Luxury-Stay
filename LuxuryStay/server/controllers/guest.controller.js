const GuestProfile = require('../models/guestProfile.model');

const VIP_TIERS = ['Standard', 'Silver', 'Gold', 'VIP'];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CNIC_REGEX = /^\d{5}-\d{7}-\d{1}$/;

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const handleError = (res, error, fallbackMessage) => {
  if (error.name === 'ValidationError' || error.name === 'CastError') {
    return res.status(400).json({ message: error.message });
  }
  return res.status(500).json({ message: fallbackMessage, error: error.message });
};

const sanitizeGuestInput = (body = {}) => {
  const text = (value) => (typeof value === 'string' ? value.trim() : undefined);

  const data = {
    firstName: text(body.firstName),
    lastName: text(body.lastName),
    email: text(body.email)?.toLowerCase(),
    contact: text(body.contact),
    cnic: text(body.cnic),
    country: text(body.country),
    city: text(body.city),
    address: text(body.address),
    gender: text(body.gender),
    dateOfBirth: body.dateOfBirth === '' ? null : body.dateOfBirth,
    vipTier: text(body.vipTier),
    notes: text(body.notes),
    preferences: body.preferences && typeof body.preferences === 'object' ? body.preferences : undefined,
  };

  Object.keys(data).forEach((key) => data[key] === undefined && delete data[key]);
  return data;
};

const validateInput = (data, isCreate) => {
  const requiredFields = ['firstName', 'lastName', 'contact'];
  const invalidRequired = requiredFields.some((key) => (isCreate ? !data[key] : data[key] === ''));

  if (invalidRequired) return 'First name, last name and contact number are required';
  if (data.email && data.email !== '' && !EMAIL_REGEX.test(data.email)) return 'Please enter a valid email address';
  if (data.cnic && data.cnic !== '' && !CNIC_REGEX.test(data.cnic)) return 'CNIC must be in XXXXX-XXXXXXX-X format';
  if (data.vipTier && !VIP_TIERS.includes(data.vipTier)) return 'Invalid VIP tier selected';
  return null;
};

const registeredQuery = {
  $or: [{ source: 'Registered' }, { user: { $ne: null } }],
};

const walkInQuery = {
  source: { $ne: 'Registered' },
  user: null,
};

const getGuestStats = async () => {
  const [total, registered, walkIn, withPreferences] = await Promise.all([
    GuestProfile.countDocuments(),
    GuestProfile.countDocuments(registeredQuery),
    GuestProfile.countDocuments(walkInQuery),
    GuestProfile.countDocuments({ 'preferences.roomType': { $ne: '' } }),
  ]);
  return { total, registered, walkIn, withPreferences };
};

exports.getGuests = async (req, res) => {
  try {
    const search = String(req.query.search || '').trim();
    const accountType = String(req.query.status || 'all');
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);

    const conditions = [];

    if (search) {
      const pattern = new RegExp(escapeRegex(search), 'i');
      conditions.push({
        $or: [
          { firstName: pattern },
          { lastName: pattern },
          { email: pattern },
          { contact: pattern },
          { cnic: pattern },
          { country: pattern },
          { city: pattern },
        ],
      });
    }

    if (accountType === 'registered') conditions.push(registeredQuery);
    if (accountType === 'walkin') conditions.push(walkInQuery);

    const filter = conditions.length > 0 ? { $and: conditions } : {};

    const [guests, total, stats] = await Promise.all([
      GuestProfile.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      GuestProfile.countDocuments(filter),
      getGuestStats(),
    ]);

    res.status(200).json({
      guests,
      pagination: { page, limit, total, pages: Math.max(Math.ceil(total / limit), 1) },
      stats,
    });
  } catch (error) {
    handleError(res, error, 'Error fetching guest profiles');
  }
};

exports.getGuestById = async (req, res) => {
  try {
    const guest = await GuestProfile.findById(req.params.id).lean();
    if (!guest) return res.status(404).json({ message: 'Guest profile not found' });
    res.status(200).json({ guest });
  } catch (error) {
    handleError(res, error, 'Error fetching guest profile');
  }
};

exports.createGuest = async (req, res) => {
  try {
    const data = sanitizeGuestInput(req.body);
    const validationError = validateInput(data, true);
    if (validationError) return res.status(400).json({ message: validationError });

    if (data.email) {
      const emailTaken = await GuestProfile.findOne({ email: data.email });
      if (emailTaken) return res.status(409).json({ message: 'Guest with this email already exists.' });
    }

    if (data.cnic) {
      const cnicTaken = await GuestProfile.findOne({ cnic: data.cnic });
      if (cnicTaken) return res.status(409).json({ message: 'Guest with this CNIC already exists.' });
    }

    const guest = await GuestProfile.create({
      ...data,
      source: 'Walk-In',
      createdBy: req.user._id,
      updatedBy: req.user._id,
    });

    res.status(201).json({
      message: `${guest.firstName}'s profile has been added to the system.`,
      guest,
    });
  } catch (error) {
    handleError(res, error, 'Failed to create guest profile');
  }
};

exports.updateGuest = async (req, res) => {
  try {
    const guest = await GuestProfile.findById(req.params.id);
    if (!guest) return res.status(404).json({ message: 'Guest profile not found' });

    const data = sanitizeGuestInput(req.body);
    const validationError = validateInput(data, false);
    if (validationError) return res.status(400).json({ message: validationError });

    if (data.email && data.email !== guest.email) {
      const emailTaken = await GuestProfile.findOne({ email: data.email, _id: { $ne: guest._id } });
      if (emailTaken) return res.status(409).json({ message: 'Email already in use.' });
    }

    if (data.cnic && data.cnic !== guest.cnic) {
      const cnicTaken = await GuestProfile.findOne({ cnic: data.cnic, _id: { $ne: guest._id } });
      if (cnicTaken) return res.status(409).json({ message: 'CNIC already in use.' });
    }

    if (data.preferences) {
      guest.preferences = { ...guest.preferences.toObject(), ...data.preferences };
      delete data.preferences;
    }

    guest.set(data);
    guest.updatedBy = req.user._id;
    await guest.save();

    res.status(200).json({ message: `Updated profile for ${guest.firstName}`, guest });
  } catch (error) {
    handleError(res, error, 'Failed to update guest profile');
  }
};

exports.deleteGuest = async (req, res) => {
  try {
    const guest = await GuestProfile.findByIdAndDelete(req.params.id);
    if (!guest) return res.status(404).json({ message: 'Guest profile not found' });

    res.status(200).json({
      message: `${guest.firstName} ${guest.lastName}'s profile has been deleted.`,
    });
  } catch (error) {
    handleError(res, error, 'Failed to delete guest profile');
  }
};
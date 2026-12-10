const path = require('path');
const fs = require('fs');
const SystemSettings = require('../models/systemSettings.model');
const Room = require('../models/room.model');

const REQUIRED_HERO_SLIDES = 3;
const MAX_HERO_CLIP_SECONDS = 20;
const MIN_HERO_CLIP_SECONDS = 1;

const DEFAULT_CONCIERGE_FLEET = [
  {
    id: 'fleet-1',
    name: 'Executive Sedan',
    capacity: 'Up to 3 Guests',
    ratePerKm: 160,
    rate: 160,
  },
  {
    id: 'fleet-2',
    name: 'Luxury SUV',
    capacity: 'Up to 5 Guests',
    ratePerKm: 280,
    rate: 280,
  },
  {
    id: 'fleet-3',
    name: 'VIP Sprinter Van',
    capacity: 'Up to 10 Guests',
    ratePerKm: 450,
    rate: 450,
  },
];

const DEFAULT_PAYMENT_ACCOUNTS = [
  {
    id: 'bank-1',
    bankName: 'Meezan Bank Limited',
    accountTitle: 'LuxuryStay Hospitality (Pvt) Ltd',
    accountNumber: '0104-0109284751',
    iban: 'PK48MEZN0001040109284751',
    instructions: 'Use your Booking Code (LS-...) as payment reference and upload screenshot.',
  },
  {
    id: 'bank-2',
    bankName: 'EasyPaisa / Raast Instant',
    accountTitle: 'LuxuryStay Reservations Desk',
    accountNumber: '0345-8901234',
    iban: 'PK21TMFB0000000034589012',
    instructions: 'Instant Raast / EasyPaisa transfer — upload full transaction receipt.',
  },
];

// One-time auto-migration if legacy flat per-trip rates (3500 / 6500 / 11000) exist in DB
const migrateLegacyFleetRates = (fleet = []) => {
  if (!Array.isArray(fleet) || fleet.length === 0) {
    return { fleet: DEFAULT_CONCIERGE_FLEET, changed: true };
  }

  let changed = false;
  const normalized = fleet.map((item, idx) => {
    const raw = typeof item.toObject === 'function' ? item.toObject() : { ...item };
    const nameLower = String(raw.name || '').toLowerCase();
    const legacyFlatRate = Number(raw.rate || 0);
    const storedPerKm = Number(raw.ratePerKm);

    let perKm;
    if (legacyFlatRate >= 1000 && storedPerKm !== legacyFlatRate) {
      if (nameLower.includes('sedan')) perKm = 160;
      else if (nameLower.includes('suv')) perKm = 280;
      else if (nameLower.includes('van') || nameLower.includes('sprinter')) perKm = 450;
      else perKm = Math.max(80, Math.round(legacyFlatRate / 22.5));
      changed = true;
    } else if (!Number.isNaN(storedPerKm) && storedPerKm >= 0) {
      perKm = storedPerKm;
    } else {
      perKm = Math.max(0, legacyFlatRate || 160);
      changed = true;
    }

    if (Number(raw.rate) !== perKm || Number(raw.ratePerKm) !== perKm) {
      changed = true;
    }

    return {
      id: String(raw.id || `fleet-${idx + 1}`),
      name: String(raw.name || `Vehicle ${idx + 1}`).trim(),
      capacity:
        typeof raw.capacity === 'string' && raw.capacity.trim()
          ? raw.capacity.trim()
          : 'Up to 3 Guests',
      ratePerKm: perKm,
      rate: perKm,
    };
  });

  return { fleet: normalized, changed };
};

const getOrCreateSettings = async () => {
  let settings = await SystemSettings.findOne({ singletonKey: 'HOTEL_CONFIG' });
  if (!settings) {
    settings = await SystemSettings.create({ singletonKey: 'HOTEL_CONFIG' });
  }

  let dirty = false;

  const { fleet, changed } = migrateLegacyFleetRates(settings.conciergeFleet);
  if (changed) {
    settings.conciergeFleet = fleet;
    settings.markModified('conciergeFleet');
    dirty = true;
  }

  if (!Array.isArray(settings.paymentAccounts) || settings.paymentAccounts.length === 0) {
    settings.paymentAccounts = DEFAULT_PAYMENT_ACCOUNTS;
    settings.markModified('paymentAccounts');
    dirty = true;
  }

  if (
    settings.policies?.onlinePaymentExpiryHours === undefined ||
    settings.policies?.onlinePaymentExpiryHours === null ||
    Number(settings.policies.onlinePaymentExpiryHours) < 1
  ) {
    settings.policies = {
      ...(settings.policies?.toObject ? settings.policies.toObject() : settings.policies || {}),
      onlinePaymentExpiryHours: 3,
    };
    settings.markModified('policies');
    dirty = true;
  }

  if (dirty) {
    await settings.save();
  }

  return settings;
};

const sanitizeDishList = (list) => {
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => item && typeof item.name === 'string' && item.name.trim())
    .map((item, idx) => ({
      id: String(item.id || `dish-${Date.now()}-${idx}`),
      name: item.name.trim(),
      tag: typeof item.tag === 'string' ? item.tag.trim() : '',
      desc: typeof item.desc === 'string' ? item.desc.trim() : '',
      price: Math.max(0, Number(item.price) || 0),
    }));
};

const sanitizeConciergeFleet = (list) => {
  if (!Array.isArray(list)) return DEFAULT_CONCIERGE_FLEET;
  const cleaned = list
    .filter((item) => item && typeof item.name === 'string' && item.name.trim())
    .map((item, idx) => {
      const perKm = Math.max(0, Number(item.ratePerKm ?? item.rate) || 0);
      return {
        id: String(item.id || `fleet-${Date.now()}-${idx}`),
        name: item.name.trim(),
        capacity:
          typeof item.capacity === 'string' && item.capacity.trim()
            ? item.capacity.trim()
            : 'Up to 4 Guests',
        ratePerKm: perKm,
        rate: perKm,
      };
    });
  return cleaned.length > 0 ? cleaned : DEFAULT_CONCIERGE_FLEET;
};

const sanitizePaymentAccounts = (list) => {
  if (!Array.isArray(list)) return DEFAULT_PAYMENT_ACCOUNTS;
  const cleaned = list
    .filter(
      (item) =>
        item &&
        typeof item.bankName === 'string' &&
        item.bankName.trim() &&
        typeof item.accountNumber === 'string' &&
        item.accountNumber.trim()
    )
    .map((item, idx) => ({
      id: String(item.id || `bank-${Date.now()}-${idx}`),
      bankName: item.bankName.trim(),
      accountTitle:
        typeof item.accountTitle === 'string' && item.accountTitle.trim()
          ? item.accountTitle.trim()
          : 'LuxuryStay Hospitality',
      accountNumber: item.accountNumber.trim(),
      iban: typeof item.iban === 'string' ? item.iban.trim() : '',
      instructions: typeof item.instructions === 'string' ? item.instructions.trim() : '',
    }));
  return cleaned.length > 0 ? cleaned : DEFAULT_PAYMENT_ACCOUNTS;
};

const validateAndSanitizeHeroSlides = (slides) => {
  if (!Array.isArray(slides)) {
    return { error: 'Hero showcase configuration is invalid.' };
  }

  const populatedCount = slides.filter(
    (s) => s && typeof s.videoUrl === 'string' && s.videoUrl.trim().length > 0
  ).length;

  if (slides.length > REQUIRED_HERO_SLIDES) {
    return {
      error: `Maximum ${REQUIRED_HERO_SLIDES} hero videos are allowed on the landing page.`,
    };
  }

  if (slides.length < REQUIRED_HERO_SLIDES || populatedCount < REQUIRED_HERO_SLIDES) {
    const missing = REQUIRED_HERO_SLIDES - populatedCount;
    return {
      error:
        populatedCount === 0
          ? `Exactly ${REQUIRED_HERO_SLIDES} hero videos are required. All slots are empty — please add ${REQUIRED_HERO_SLIDES} videos before applying changes.`
          : `Exactly ${REQUIRED_HERO_SLIDES} hero videos are required for the landing showcase. You currently have ${populatedCount} — please add ${missing} more video${
              missing === 1 ? '' : 's'
            } before applying changes.`,
    };
  }

  const sanitized = [];

  for (let i = 0; i < REQUIRED_HERO_SLIDES; i++) {
    const raw = slides[i] || {};
    const slotNum = `0${i + 1}`;
    const videoUrl = String(raw.videoUrl || '').trim();
    const tabLabel = String(raw.tabLabel || '').trim();
    const eyebrow = String(raw.eyebrow || '').trim() || 'STAY IN LUXURY';
    const titleLine1 = String(raw.titleLine1 || '').trim();
    const titleLine2 = String(raw.titleLine2 || '').trim();
    const subtitle = String(raw.subtitle || '').trim();

    if (!videoUrl) {
      return { error: `Slide ${slotNum}: Video is missing. Please upload or select a video.` };
    }
    if (!tabLabel) {
      return {
        error: `Slide ${slotNum}: Please enter a bottom tab title (e.g. Presidential Suite).`,
      };
    }
    if (!titleLine1) {
      return { error: `Slide ${slotNum}: Please enter the main hero heading.` };
    }

    const startTime = Math.max(0, Number(raw.startTime) || 0);
    const endTime = Math.max(0, Number(raw.endTime) || 0);
    const originalDuration = Math.max(0, Number(raw.originalDuration) || 0);

    let clipDuration;
    if (endTime > startTime) {
      clipDuration = Number((endTime - startTime).toFixed(2));
    } else {
      clipDuration = Number((Number(raw.duration) || 10).toFixed(2));
    }

    if (clipDuration < MIN_HERO_CLIP_SECONDS) {
      return {
        error: `Slide ${slotNum}: Video duration must be at least ${MIN_HERO_CLIP_SECONDS} second.`,
      };
    }

    if (clipDuration > MAX_HERO_CLIP_SECONDS + 0.05) {
      return {
        error: `Slide ${slotNum}: Selected clip is ${clipDuration.toFixed(
          1
        )}s, which exceeds the 20-second limit. Please trim it to 20 seconds or less.`,
      };
    }

    const safeDuration = Math.min(
      MAX_HERO_CLIP_SECONDS,
      Math.max(MIN_HERO_CLIP_SECONDS, clipDuration)
    );
    const safeEndTime =
      endTime > startTime ? Number((startTime + safeDuration).toFixed(2)) : 0;

    sanitized.push({
      id: String(raw.id || `hero-slide-${i + 1}`),
      tabLabel,
      eyebrow,
      titleLine1,
      titleLine2,
      subtitle,
      videoUrl,
      startTime: Number(startTime.toFixed(2)),
      endTime: safeEndTime,
      duration: Number(safeDuration.toFixed(2)),
      originalDuration: Number(originalDuration.toFixed(2)),
    });
  }

  return { slides: sanitized };
};

const cleanupUnusedHeroVideos = (previousSlides = [], nextSlides = []) => {
  if (!Array.isArray(previousSlides) || previousSlides.length === 0) return;
  const activeUrls = new Set((nextSlides || []).map((s) => s.videoUrl));

  previousSlides.forEach((oldSlide) => {
    const url = oldSlide?.videoUrl || '';
    if (url.startsWith('/uploads/hero/') && !activeUrls.has(url)) {
      const fullPath = path.join(__dirname, '..', url);
      fs.unlink(fullPath, () => {});
    }
  });
};

// GET /api/settings/public
exports.getPublicHeroSettings = async (req, res) => {
  try {
    const settings = await getOrCreateSettings();
    res.status(200).json({
      heroSlides:
        Array.isArray(settings.heroSlides) && settings.heroSlides.length === REQUIRED_HERO_SLIDES
          ? settings.heroSlides
          : null,
      hotelIdentity: settings.hotelIdentity,
      taxPercent: settings.taxPercent ?? 15,
      paymentAccounts:
        Array.isArray(settings.paymentAccounts) && settings.paymentAccounts.length > 0
          ? settings.paymentAccounts
          : DEFAULT_PAYMENT_ACCOUNTS,
      paymentPolicy: {
        minAdvancePercent: settings.policies?.minAdvancePercent ?? 50,
        onlinePaymentExpiryHours: settings.policies?.onlinePaymentExpiryHours ?? 3,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load public settings', error: error.message });
  }
};

// POST /api/settings/hero-video
exports.uploadHeroSlideVideo = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Please select a video file to upload.' });
    }

    const videoUrl = `/uploads/hero/${req.file.filename}`;
    res.status(201).json({
      message: 'Video uploaded! Adjust your trim range and click Apply Changes.',
      videoUrl,
      fileName: req.file.filename,
      size: req.file.size,
    });
  } catch (error) {
    res.status(500).json({ message: 'Hero video upload failed', error: error.message });
  }
};

// PUT /api/settings/hero
exports.updateHeroSlides = async (req, res) => {
  try {
    const { heroSlides } = req.body;
    const validation = validateAndSanitizeHeroSlides(heroSlides);
    if (validation.error) {
      return res.status(400).json({ message: validation.error });
    }

    const settings = await getOrCreateSettings();
    const prevSlides = Array.isArray(settings.heroSlides) ? [...settings.heroSlides] : [];

    settings.heroSlides = validation.slides;
    settings.markModified('heroSlides');
    settings.updatedBy = req.user?.id || req.user?._id;
    await settings.save();

    cleanupUnusedHeroVideos(prevSlides, validation.slides);

    res.status(200).json({
      message: 'Landing page hero showcase updated live!',
      heroSlides: settings.heroSlides,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update hero showcase', error: error.message });
  }
};

// GET /api/settings
exports.getSystemSettings = async (req, res) => {
  try {
    const settings = await getOrCreateSettings();
    res.status(200).json({ settings });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load system settings', error: error.message });
  }
};

// PUT /api/settings
exports.updateSystemSettings = async (req, res) => {
  try {
    const {
      hotelIdentity,
      taxPercent,
      serviceChargePercent,
      keyReplacementFine,
      freeKeyReissueLimit,
      roomRates,
      serviceRates,
      conciergeFleet,
      paymentAccounts,
      diningMenu,
      heroSlides,
      policies,
      syncExistingRoomPrices,
    } = req.body;

    const settings = await getOrCreateSettings();

    if (heroSlides !== undefined) {
      const validation = validateAndSanitizeHeroSlides(heroSlides);
      if (validation.error) {
        return res.status(400).json({ message: validation.error });
      }
      const prevSlides = Array.isArray(settings.heroSlides) ? [...settings.heroSlides] : [];
      settings.heroSlides = validation.slides;
      settings.markModified('heroSlides');
      cleanupUnusedHeroVideos(prevSlides, validation.slides);
    }

    if (hotelIdentity) {
      settings.hotelIdentity = {
        hotelName: (hotelIdentity.hotelName ?? settings.hotelIdentity.hotelName).trim(),
        tagline: (hotelIdentity.tagline ?? settings.hotelIdentity.tagline).trim(),
        contactPhone: (hotelIdentity.contactPhone ?? settings.hotelIdentity.contactPhone).trim(),
        contactEmail: (hotelIdentity.contactEmail ?? settings.hotelIdentity.contactEmail).trim(),
        address: (hotelIdentity.address ?? settings.hotelIdentity.address).trim(),
        currency: (hotelIdentity.currency ?? settings.hotelIdentity.currency).trim() || 'PKR',
        ntnNumber: (hotelIdentity.ntnNumber ?? settings.hotelIdentity.ntnNumber).trim(),
      };
    }

    if (taxPercent !== undefined)
      settings.taxPercent = Math.min(100, Math.max(0, Number(taxPercent)));
    if (serviceChargePercent !== undefined)
      settings.serviceChargePercent = Math.min(100, Math.max(0, Number(serviceChargePercent)));
    if (keyReplacementFine !== undefined)
      settings.keyReplacementFine = Math.max(0, Number(keyReplacementFine));
    if (freeKeyReissueLimit !== undefined)
      settings.freeKeyReissueLimit = Math.max(0, Number(freeKeyReissueLimit));

    if (roomRates) {
      settings.roomRates = {
        standard: Math.max(0, Number(roomRates.standard ?? settings.roomRates.standard)),
        deluxe: Math.max(0, Number(roomRates.deluxe ?? settings.roomRates.deluxe)),
        executiveSuite: Math.max(
          0,
          Number(roomRates.executiveSuite ?? settings.roomRates.executiveSuite)
        ),
        presidentialSuite: Math.max(
          0,
          Number(roomRates.presidentialSuite ?? settings.roomRates.presidentialSuite)
        ),
      };
    }

    if (serviceRates) {
      settings.serviceRates = {
        laundry: Math.max(
          0,
          Number(serviceRates.laundry ?? settings.serviceRates?.laundry ?? 1500)
        ),
        extraMattress: Math.max(
          0,
          Number(serviceRates.extraMattress ?? settings.serviceRates?.extraMattress ?? 3500)
        ),
      };
      settings.markModified('serviceRates');
    }

    if (Array.isArray(conciergeFleet)) {
      settings.conciergeFleet = sanitizeConciergeFleet(conciergeFleet);
      settings.markModified('conciergeFleet');
    }

    if (Array.isArray(paymentAccounts)) {
      settings.paymentAccounts = sanitizePaymentAccounts(paymentAccounts);
      settings.markModified('paymentAccounts');
    }

    if (diningMenu && typeof diningMenu === 'object') {
      settings.diningMenu = {
        Breakfast: sanitizeDishList(diningMenu.Breakfast),
        Lunch: sanitizeDishList(diningMenu.Lunch),
        Snacks: sanitizeDishList(diningMenu.Snacks),
        Dinner: sanitizeDishList(diningMenu.Dinner),
      };
      settings.markModified('diningMenu');
    }

    if (policies) {
      settings.policies = {
        ...settings.policies,
        ...policies,
        minAdvancePercent: Math.min(
          100,
          Math.max(0, Number(policies.minAdvancePercent ?? settings.policies.minAdvancePercent))
        ),
        onlinePaymentExpiryHours: Math.min(
          72,
          Math.max(
            1,
            Number(
              policies.onlinePaymentExpiryHours ??
                settings.policies?.onlinePaymentExpiryHours ??
                3
            )
          )
        ),
        freeCancellationHours: Math.max(
          0,
          Number(policies.freeCancellationHours ?? settings.policies.freeCancellationHours)
        ),
      };
      settings.markModified('policies');
    }

    settings.updatedBy = req.user?.id || req.user?._id;
    await settings.save();

    let updatedRoomsCount = 0;
    if (syncExistingRoomPrices && roomRates) {
      const updates = await Promise.all([
        Room.updateMany(
          { type: 'Standard' },
          { $set: { pricePerNight: settings.roomRates.standard } }
        ),
        Room.updateMany(
          { type: 'Deluxe' },
          { $set: { pricePerNight: settings.roomRates.deluxe } }
        ),
        Room.updateMany(
          { type: 'Executive Suite' },
          { $set: { pricePerNight: settings.roomRates.executiveSuite } }
        ),
        Room.updateMany(
          { type: 'Presidential Suite' },
          { $set: { pricePerNight: settings.roomRates.presidentialSuite } }
        ),
      ]);
      updatedRoomsCount = updates.reduce((sum, u) => sum + (u.modifiedCount || 0), 0);
    }

    res.status(200).json({
      message: syncExistingRoomPrices
        ? `System settings saved & ${updatedRoomsCount} room tariff(s) updated live!`
        : 'System configurations saved successfully!',
      settings,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to save system settings', error: error.message });
  }
};
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import {
  X,
  Check,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Loader2,
  AlertCircle,
  ShieldCheck,
  Sparkles,
  Building2,
  BedDouble,
  Users,
  Calendar,
  MapPin,
  Landmark,
  Copy,
  Upload,
  Clock,
  Image as ImageIcon,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import styles from './BookingWizardModal.module.css';

const API_ORIGIN = (
  import.meta.env?.VITE_API_URL || 'http://localhost:5000/api'
).replace(/\/api\/?$/, '');

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1000&q=85';

const DEFAULT_BANK_ACCOUNTS = [
  {
    id: 'bank-1',
    bankName: 'Meezan Bank Limited',
    accountTitle: 'LuxuryStay Hospitality (Pvt) Ltd',
    accountNumber: '0104-0109284751',
    iban: 'PK48MEZN0001040109284751',
    instructions: 'Transfer 50% advance with Booking Code (LS-...) and upload screenshot.',
  },
  {
    id: 'bank-2',
    bankName: 'EasyPaisa / Raast Instant',
    accountTitle: 'LuxuryStay Reservations Desk',
    accountNumber: '0345-8901234',
    iban: 'PK21TMFB0000000034589012',
    instructions: 'Instant Raast / EasyPaisa 50% advance transfer — upload receipt screenshot.',
  },
];

const toMediaUrl = (path) => {
  if (!path) return FALLBACK_IMAGE;
  return path.startsWith('http') ? path : `${API_ORIGIN}${path}`;
};

const todayStr = () => new Date().toISOString().split('T')[0];
const tomorrowStr = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().split('T')[0];
};

const formatPrettyDate = (dateStr) => {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const formatCountdown = (ms) => {
  if (ms <= 0) return '00:00:00';
  const totalSec = Math.floor(ms / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, '0')).join(':');
};

const GENDER_OPTIONS = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'other', label: 'Other' },
];

const getDefaultRoomCapacity = (room) => {
  const cap = Number(room?.capacity);
  if (!Number.isNaN(cap) && cap > 0) return cap;
  const label = String(room?.type || room?.category || room?.name || '').toLowerCase();
  if (label.includes('luxury') || label.includes('presidential') || label.includes('royal')) {
    return 6;
  }
  if (label.includes('executive')) return 4;
  if (label.includes('deluxe')) return 3;
  return 2;
};

const getFlagEmoji = (countryName) => {
  const c = countryName?.trim().toLowerCase();
  if (!c) return null;
  if (c === 'pk' || c.includes('pak')) return '🇵🇰';
  if (c === 'in' || c.includes('ind')) return '🇮🇳';
  if (c === 'us' || c.includes('usa') || c.includes('united states')) return '🇺🇸';
  if (c === 'uk' || c.includes('united kingdom') || c.includes('britain')) return '🇬🇧';
  if (c.includes('uae') || c.includes('dubai') || c.includes('emirates')) return '🇦🇪';
  if (c.includes('can')) return '🇨🇦';
  if (c.includes('aus')) return '🇦🇺';
  if (c === 'ksa' || c.includes('sau') || c.includes('arab')) return '🇸🇦';
  if (c.includes('tur')) return '🇹🇷';
  return '🌍';
};

export default function BookingWizardModal({ room, onClose }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const genderRef = useRef(null);

  const maxRoomGuests = getDefaultRoomCapacity(room);

  const [step, setStep] = useState(1);
  const [stepLoading, setStepLoading] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [genderOpen, setGenderOpen] = useState(false);
  const [serverError, setServerError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  const [taxPercent, setTaxPercent] = useState(15);
  const [paymentAccounts, setPaymentAccounts] = useState(DEFAULT_BANK_ACCOUNTS);
  const [paymentPolicy, setPaymentPolicy] = useState({
    minAdvancePercent: 50,
    onlinePaymentExpiryHours: 3,
  });

  const [copiedKey, setCopiedKey] = useState('');
  const [remainingMs, setRemainingMs] = useState(null);
  const [proofForm, setProofForm] = useState({
    paymentMethod: 'Bank Transfer',
    bankName: DEFAULT_BANK_ACCOUNTS[0].bankName,
    claimedAmount: '',
    transactionId: '',
    senderName: '',
    notes: '',
  });
  const [screenshotFile, setScreenshotFile] = useState(null);
  const [screenshotPreview, setScreenshotPreview] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);
  const [proofError, setProofError] = useState('');
  const [proofSubmitted, setProofSubmitted] = useState(false);

  const [form, setForm] = useState({
    firstName: user?.firstName || '',
    lastName: user?.lastName || '',
    email: user?.email || '',
    contact: user?.contact || '',
    cnic: '',
    dateOfBirth: '',
    gender: '',
    country: '',
    city: '',
    address: '',
    checkInDate: todayStr(),
    checkOutDate: tomorrowStr(),
    adults: maxRoomGuests,
    specialNotes: '',
  });

  useEffect(() => {
    let active = true;
    api
      .get('/settings/public')
      .then((res) => {
        if (!active) return;
        const d = res.data || {};
        if (d.taxPercent !== undefined && d.taxPercent !== null) {
          setTaxPercent(Number(d.taxPercent));
        }
        if (Array.isArray(d.paymentAccounts) && d.paymentAccounts.length > 0) {
          setPaymentAccounts(d.paymentAccounts);
          setProofForm((prev) => ({
            ...prev,
            bankName: d.paymentAccounts[0].bankName,
          }));
        }
        if (d.paymentPolicy) {
          setPaymentPolicy({
            minAdvancePercent: Number(d.paymentPolicy.minAdvancePercent ?? 50),
            onlinePaymentExpiryHours: Number(d.paymentPolicy.onlinePaymentExpiryHours ?? 3),
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!room) return;
    setForm((prev) => ({
      ...prev,
      adults: getDefaultRoomCapacity(room),
    }));
  }, [room]);

  useEffect(() => {
    if (!user) return;

    let isMounted = true;
    const loadSavedGuestProfile = async () => {
      setProfileLoading(true);
      try {
        const res = await api.get('/bookings/my-profile');
        const p = res.data?.profile;
        if (!isMounted || !p) return;

        setForm((prev) => ({
          ...prev,
          firstName: p.firstName || user.firstName || prev.firstName || '',
          lastName: p.lastName || user.lastName || prev.lastName || '',
          email: p.email || user.email || prev.email || '',
          contact: p.contact || user.contact || prev.contact || '',
          cnic: p.cnic || prev.cnic || '',
          dateOfBirth: p.dateOfBirth || prev.dateOfBirth || '',
          gender: p.gender ? p.gender.toLowerCase() : prev.gender || '',
          country: p.country || prev.country || '',
          city: p.city || prev.city || '',
          address: p.address || prev.address || '',
        }));
      } catch (err) {
        if (!isMounted) return;
        setForm((prev) => ({
          ...prev,
          firstName: prev.firstName || user.firstName || '',
          lastName: prev.lastName || user.lastName || '',
          email: prev.email || user.email || '',
          contact: prev.contact || user.contact || '',
        }));
      } finally {
        if (isMounted) setProfileLoading(false);
      }
    };

    loadSavedGuestProfile();
    return () => {
      isMounted = false;
    };
  }, [user]);

  useEffect(() => {
    const closeDrop = (e) => {
      if (genderRef.current && !genderRef.current.contains(e.target)) {
        setGenderOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape' && !stepLoading && !submitting && !uploadingProof) {
        if (genderOpen) setGenderOpen(false);
        else onClose();
      }
    };
    document.addEventListener('mousedown', closeDrop);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', closeDrop);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [genderOpen, onClose, stepLoading, submitting, uploadingProof]);

  useEffect(() => {
    if (genderOpen && genderRef.current) {
      genderRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [genderOpen]);

  useEffect(() => {
    if (step !== 4 || !confirmedBooking?.paymentExpiresAt || proofSubmitted) return;

    const updateTimer = () => {
      const diff = new Date(confirmedBooking.paymentExpiresAt).getTime() - Date.now();
      setRemainingMs(Math.max(0, diff));
    };

    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [step, confirmedBooking?.paymentExpiresAt, proofSubmitted]);

  useEffect(() => {
    return () => {
      if (screenshotPreview) URL.revokeObjectURL(screenshotPreview);
    };
  }, [screenshotPreview]);

  if (!room) return null;

  const pricePerNight = Number(room.priceNum || room.pricePerNight || 0);
  const isSameDayStay =
    Boolean(form.checkInDate) &&
    Boolean(form.checkOutDate) &&
    form.checkInDate === form.checkOutDate;

  const nights = Math.max(
    1,
    Math.ceil(
      (new Date(form.checkOutDate) - new Date(form.checkInDate)) / (1000 * 60 * 60 * 24)
    ) || 1
  );
  const durationLabel = isSameDayStay
    ? '1 Day (Same-Day)'
    : `${nights} ${nights === 1 ? 'Night' : 'Nights'}`;

  const baseTariff = nights * pricePerNight;
  const estTaxAmount = Math.round((baseTariff * taxPercent) / 100);
  const estGrandTotal = baseTariff + estTaxAmount;

  const finalGrandTotal = confirmedBooking?.grandTotal
    ? Number(confirmedBooking.grandTotal)
    : estGrandTotal;
  const minAdvancePct = Number(paymentPolicy.minAdvancePercent ?? 50);
  const expiryHours = Number(paymentPolicy.onlinePaymentExpiryHours ?? 3);
  const minAdvanceAmount = Math.round((finalGrandTotal * minAdvancePct) / 100);

  const coverImage = toMediaUrl(room.images?.[0]);
  const roomCategoryLabel = room.category || room.type || room.name || 'Suite';
  const roomBedLabel = room.beds || room.bedType || 'King Bed';

  const rawFloor =
    room.floor !== undefined && room.floor !== null && room.floor !== ''
      ? String(room.floor).replace(/floor/i, '').trim()
      : '';

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: '' }));
    }
  };

  const handleCnicChange = (e) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 13);
    let formatted = digits;
    if (digits.length > 5) {
      formatted = `${digits.slice(0, 5)}-${digits.slice(5)}`;
    }
    if (digits.length > 12) {
      formatted = `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12, 13)}`;
    }
    updateField('cnic', formatted);
  };

  const validateStep1 = () => {
    const errs = {};
    if (!form.firstName.trim()) errs.firstName = 'First name is required';
    if (!form.lastName.trim()) errs.lastName = 'Last name is required';
    if (!form.contact.trim() || form.contact.replace(/\D/g, '').length < 10) {
      errs.contact = 'Enter a valid contact number';
    }
    if (!/^\d{5}-\d{7}-\d{1}$/.test(form.cnic)) {
      errs.cnic = 'Enter complete 13-digit CNIC';
    }
    if (!form.dateOfBirth) errs.dateOfBirth = 'Date of birth is required';
    if (!form.gender) errs.gender = 'Please select gender';
    if (!form.country.trim()) errs.country = 'Country is required';
    if (!form.city.trim()) errs.city = 'City is required';
    if (!form.address.trim()) errs.address = 'Address is required';

    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const validateStep2 = () => {
    const errs = {};
    if (!form.checkInDate) errs.checkInDate = 'Check-in date is required';
    if (!form.checkOutDate) errs.checkOutDate = 'Check-out date is required';
    if (
      form.checkInDate &&
      form.checkOutDate &&
      new Date(form.checkOutDate) < new Date(form.checkInDate)
    ) {
      errs.checkOutDate = 'Check-out cannot be before check-in';
    }
    const guestsVal = Number(form.adults);
    if (!guestsVal || guestsVal < 1 || guestsVal > maxRoomGuests) {
      errs.adults = `Select between 1 and ${maxRoomGuests} guests`;
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleNextStep = () => {
    setServerError('');
    if (step === 1 && !validateStep1()) return;
    if (step === 2 && !validateStep2()) return;

    setStepLoading(true);
    setTimeout(() => {
      setStep((s) => s + 1);
      setStepLoading(false);
    }, 260);
  };

  const handleConfirmBooking = async () => {
    setServerError('');
    setSubmitting(true);
    try {
      const res = await api.post('/bookings/online', {
        roomId: room.id || room._id,
        checkInDate: form.checkInDate,
        checkOutDate: form.checkOutDate,
        adults: Number(form.adults) || maxRoomGuests,
        children: 0,
        specialNotes: form.specialNotes,
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email,
        contact: form.contact,
        cnic: form.cnic,
        dateOfBirth: form.dateOfBirth,
        gender: form.gender,
        country: form.country,
        city: form.city,
        address: form.address,
      });

      const created = res.data?.booking;
      const liveBanks =
        Array.isArray(res.data?.paymentAccounts) && res.data.paymentAccounts.length > 0
          ? res.data.paymentAccounts
          : paymentAccounts;
      const livePol = res.data?.paymentPolicy || paymentPolicy;

      setConfirmedBooking(created);
      setPaymentAccounts(liveBanks);
      if (livePol) {
        setPaymentPolicy({
          minAdvancePercent: Number(livePol.minAdvancePercent ?? 50),
          onlinePaymentExpiryHours: Number(livePol.onlinePaymentExpiryHours ?? 3),
        });
      }

      const bookedTotal = Number(created?.grandTotal || estGrandTotal);
      const advPct = Number(livePol?.minAdvancePercent ?? 50);
      const defaultAdvance = Math.round((bookedTotal * advPct) / 100);

      setProofForm({
        paymentMethod: 'Bank Transfer',
        bankName: liveBanks[0]?.bankName || 'Meezan Bank Limited',
        claimedAmount: String(defaultAdvance),
        transactionId: '',
        senderName: `${form.firstName} ${form.lastName}`.trim(),
        notes: '',
      });
      setStep(4);
    } catch (err) {
      setServerError(err.response?.data?.message || 'Booking failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyText = (text, key) => {
    if (!text) return;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1800);
  };

  const handleScreenshotPick = (e) => {
    const file = e.target.files?.[0];
    setProofError('');
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setProofError('Please upload a valid image screenshot (JPG, PNG, or WebP).');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setProofError('Screenshot file size must be under 10 MB.');
      return;
    }

    if (screenshotPreview) URL.revokeObjectURL(screenshotPreview);
    setScreenshotFile(file);
    setScreenshotPreview(URL.createObjectURL(file));
  };

  const handleUploadProofSubmit = async (e) => {
    e.preventDefault();
    if (!confirmedBooking?._id) return;

    setProofError('');
    const amt = Math.round(Number(proofForm.claimedAmount) || 0);
    if (amt <= 0) {
      setProofError('Please enter a valid 50% advance amount in PKR.');
      return;
    }
    if (!screenshotFile) {
      setProofError('Please attach your 50% advance payment screenshot.');
      return;
    }

    setUploadingProof(true);
    try {
      const fd = new FormData();
      fd.append('screenshot', screenshotFile);
      fd.append('claimedAmount', String(amt));
      fd.append('paymentMethod', proofForm.paymentMethod);
      fd.append('bankName', proofForm.bankName);
      fd.append('paymentType', `${minAdvancePct}% Advance`);
      fd.append('transactionId', proofForm.transactionId);
      fd.append('senderName', proofForm.senderName);
      fd.append('notes', proofForm.notes);

      const res = await api.post(
        `/bookings/my-bookings/${confirmedBooking._id}/payment-proof`,
        fd,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );

      if (res.data?.booking) {
        setConfirmedBooking(res.data.booking);
      }
      setProofSubmitted(true);
    } catch (err) {
      setProofError(
        err.response?.data?.message || 'Failed to upload screenshot. Please try again.'
      );
    } finally {
      setUploadingProof(false);
    }
  };

  const isBusy = stepLoading || submitting || profileLoading || uploadingProof;
  const activeGenderLabel = GENDER_OPTIONS.find((g) => g.value === form.gender)?.label || '';
  const flag = getFlagEmoji(form.country);
  const currentGuestNum = Number(form.adults) || maxRoomGuests;
  const guestOptions = Array.from({ length: maxRoomGuests }, (_, i) => i + 1);
  const fullGuestName = `${form.firstName} ${form.lastName}`.trim() || 'Guest';

  const stepsMeta = [
    { num: 1, code: '01', label: 'Guest Details' },
    { num: 2, code: '02', label: 'Stay & Guests' },
    { num: 3, code: '03', label: 'Review' },
    { num: 4, code: '04', label: '50% Advance' },
  ];

  return (
    <div className={styles.overlay} onClick={() => !isBusy && onClose()}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.topRail}>
          <div
            className={styles.topRailFill}
            style={{ width: `${(step / 4) * 100}%` }}
          />
          {isBusy && <div className={styles.topRailPulse} />}
        </div>

        {/* ==================== LEFT EDITORIAL SUITE SHOWCASE ==================== */}
        <aside className={styles.leftPanel}>
          <div className={styles.heroWrap}>
            <img
              src={coverImage}
              alt={room.name}
              className={styles.heroImg}
              onError={(e) => {
                e.currentTarget.src = FALLBACK_IMAGE;
              }}
            />
            <div className={styles.heroScrim} />

            <div className={styles.heroTopBar}>
              <span className={styles.heroBadge}>{roomCategoryLabel}</span>
              {room.roomNumber && (
                <span className={styles.heroSuiteCode}>SUITE #{room.roomNumber}</span>
              )}
            </div>

            <div className={styles.heroTitleBlock}>
              <h4 className={styles.heroTitle}>{room.name || roomCategoryLabel}</h4>
              <div className={styles.heroSpecsRow}>
                <span>
                  <BedDouble size={12} /> {roomBedLabel}
                </span>
                {rawFloor && (
                  <span>
                    <Building2 size={12} /> Floor {rawFloor}
                  </span>
                )}
                <span>
                  <Users size={12} /> Up to {maxRoomGuests}
                </span>
              </div>
            </div>
          </div>

          <div className={styles.leftContent}>
            {Array.isArray(room.perks) && room.perks.length > 0 && (
              <div className={styles.perksSection}>
                <span className={styles.microLabel}>Suite Privileges</span>
                <div className={styles.perkGrid}>
                  {room.perks.slice(0, 6).map((p, idx) => (
                    <span key={idx} className={styles.perkItem}>
                      <span className={styles.perkDiamond} />
                      {p}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className={styles.folioBox}>
              <div className={styles.folioHead}>
                <span className={styles.microLabel} style={{ marginBottom: 0 }}>
                  Live Tariff Estimate
                </span>
                <span className={styles.folioStatusPill}>{minAdvancePct}% Partial</span>
              </div>

              <div className={styles.folioRows}>
                <div className={styles.folioRow}>
                  <span>Room ({durationLabel})</span>
                  <strong>PKR {baseTariff.toLocaleString()}</strong>
                </div>
                <div className={styles.folioRow}>
                  <span>Hotel GST ({taxPercent}%)</span>
                  <strong>PKR {estTaxAmount.toLocaleString()}</strong>
                </div>
                <div className={styles.folioRow}>
                  <span>{minAdvancePct}% Advance Required</span>
                  <strong style={{ color: '#f0d79d' }}>
                    PKR {minAdvanceAmount.toLocaleString()}
                  </strong>
                </div>
              </div>

              <div className={styles.folioDivider} />

              <div className={styles.folioTotal}>
                <span>Grand Total</span>
                <strong>PKR {finalGrandTotal.toLocaleString()}</strong>
              </div>
            </div>

            <div className={styles.conciergeNotes}>
              <div>
                <Clock size={13} />
                <span>
                  Upload {minAdvancePct}% advance screenshot within {expiryHours}h to hold suite
                </span>
              </div>
              <div>
                <ShieldCheck size={13} />
                <span>Approved {minAdvancePct}% slip unlocks Check-In</span>
              </div>
            </div>
          </div>
        </aside>

        {/* ==================== RIGHT ALABASTER WORKSPACE ==================== */}
        <div className={styles.rightPanel}>
          <header className={styles.header}>
            <div>
              <span className={styles.headerEyebrow}>LuxuryStay Private Concierge</span>
              <h3 className={styles.headerTitle}>
                {step === 4
                  ? proofSubmitted
                    ? '50% Advance Submitted'
                    : `Complete ${minAdvancePct}% Advance Transfer`
                  : 'Reserve Your Sanctuary'}
              </h3>
            </div>

            <button
              type="button"
              className={styles.closeBtn}
              disabled={isBusy}
              onClick={onClose}
              aria-label="Close modal"
            >
              <X size={18} strokeWidth={1.8} />
            </button>
          </header>

          {/* EDITORIAL 4-STEP STEPPER */}
          <nav className={styles.stepBar} aria-label="Booking steps">
            {stepsMeta.map((s) => {
              const isActive = step === s.num;
              const isDone = step > s.num;
              return (
                <div
                  key={s.num}
                  className={`${styles.stepTab} ${
                    isActive ? styles.stepTabActive : isDone ? styles.stepTabDone : ''
                  }`}
                >
                  <span className={styles.stepNum}>
                    {isDone ? <Check size={12} strokeWidth={2.8} /> : s.code}
                  </span>
                  <span className={styles.stepText}>{s.label}</span>
                </div>
              );
            })}
          </nav>

          {/* SCROLLABLE FORM STAGE */}
          <div className={styles.body}>
            {serverError && (
              <div className={styles.alertBanner} role="alert">
                <AlertCircle size={16} />
                <span>{serverError}</span>
              </div>
            )}

            {/* STEP 1: GUEST DETAILS */}
            {step === 1 && (
              <div key="step-1" className={styles.pane}>
                <div className={styles.grid2}>
                  <div className={styles.field}>
                    <label>
                      First Name <span className={styles.req}>*</span>
                    </label>
                    <div className={styles.inputShell}>
                      <input
                        type="text"
                        placeholder="Enter first name"
                        className={fieldErrors.firstName ? styles.errInput : ''}
                        value={form.firstName}
                        onChange={(e) => updateField('firstName', e.target.value)}
                      />
                      <span className={styles.focusLine} />
                    </div>
                    {fieldErrors.firstName && (
                      <span className={styles.errMsg}>{fieldErrors.firstName}</span>
                    )}
                  </div>

                  <div className={styles.field}>
                    <label>
                      Last Name <span className={styles.req}>*</span>
                    </label>
                    <div className={styles.inputShell}>
                      <input
                        type="text"
                        placeholder="Enter last name"
                        className={fieldErrors.lastName ? styles.errInput : ''}
                        value={form.lastName}
                        onChange={(e) => updateField('lastName', e.target.value)}
                      />
                      <span className={styles.focusLine} />
                    </div>
                    {fieldErrors.lastName && (
                      <span className={styles.errMsg}>{fieldErrors.lastName}</span>
                    )}
                  </div>
                </div>

                <div className={styles.grid2}>
                  <div className={styles.field}>
                    <label>Email Address</label>
                    <div className={styles.inputShell}>
                      <input
                        type="email"
                        placeholder="guest@email.com"
                        value={form.email}
                        onChange={(e) => updateField('email', e.target.value)}
                      />
                      <span className={styles.focusLine} />
                    </div>
                  </div>

                  <div className={styles.field}>
                    <label>
                      Contact Number <span className={styles.req}>*</span>
                    </label>
                    <div className={styles.inputShell}>
                      <input
                        type="text"
                        placeholder="03XX-XXXXXXX"
                        className={fieldErrors.contact ? styles.errInput : ''}
                        value={form.contact}
                        onChange={(e) => updateField('contact', e.target.value)}
                      />
                      <span className={styles.focusLine} />
                    </div>
                    {fieldErrors.contact && (
                      <span className={styles.errMsg}>{fieldErrors.contact}</span>
                    )}
                  </div>
                </div>

                <div className={styles.grid2}>
                  <div className={styles.field}>
                    <label>
                      CNIC Number <span className={styles.req}>*</span>
                    </label>
                    <div className={styles.inputShell}>
                      <input
                        type="text"
                        placeholder="XXXXX-XXXXXXX-X"
                        maxLength={15}
                        className={fieldErrors.cnic ? styles.errInput : ''}
                        value={form.cnic}
                        onChange={handleCnicChange}
                      />
                      <span className={styles.focusLine} />
                    </div>
                    {fieldErrors.cnic && (
                      <span className={styles.errMsg}>{fieldErrors.cnic}</span>
                    )}
                  </div>

                  <div className={styles.field}>
                    <label>
                      Date of Birth <span className={styles.req}>*</span>
                    </label>
                    <div className={styles.inputShell}>
                      <input
                        type="date"
                        max={todayStr()}
                        className={fieldErrors.dateOfBirth ? styles.errInput : ''}
                        value={form.dateOfBirth}
                        onChange={(e) => updateField('dateOfBirth', e.target.value)}
                      />
                      <span className={styles.focusLine} />
                    </div>
                    {fieldErrors.dateOfBirth && (
                      <span className={styles.errMsg}>{fieldErrors.dateOfBirth}</span>
                    )}
                  </div>
                </div>

                <div className={styles.grid2}>
                  <div className={styles.field}>
                    <label>
                      Gender <span className={styles.req}>*</span>
                    </label>
                    <div className={styles.dropdownWrap} ref={genderRef}>
                      <button
                        type="button"
                        className={`${styles.dropdownTrigger} ${
                          !activeGenderLabel ? styles.placeholderText : ''
                        } ${genderOpen ? styles.dropdownOpen : ''} ${
                          fieldErrors.gender ? styles.errInput : ''
                        }`}
                        onClick={() => setGenderOpen((prev) => !prev)}
                      >
                        <span>{activeGenderLabel || 'Select Gender'}</span>
                        <ChevronDown
                          size={15}
                          className={`${styles.chevron} ${
                            genderOpen ? styles.chevronFlip : ''
                          }`}
                        />
                      </button>

                      {genderOpen && (
                        <div className={styles.dropdownMenu}>
                          {GENDER_OPTIONS.map((opt) => {
                            const active = form.gender === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                className={`${styles.dropdownOption} ${
                                  active ? styles.dropdownOptionActive : ''
                                }`}
                                onClick={() => {
                                  updateField('gender', opt.value);
                                  setGenderOpen(false);
                                }}
                              >
                                <span>{opt.label}</span>
                                {active && <Check size={14} />}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                    {fieldErrors.gender && (
                      <span className={styles.errMsg}>{fieldErrors.gender}</span>
                    )}
                  </div>

                  <div className={styles.field}>
                    <label>
                      Country <span className={styles.req}>*</span>
                    </label>
                    <div className={styles.inputShell}>
                      {flag && <span className={styles.flagIcon}>{flag}</span>}
                      <input
                        type="text"
                        placeholder="e.g. Pakistan"
                        style={{ paddingLeft: flag ? '40px' : '14px' }}
                        className={fieldErrors.country ? styles.errInput : ''}
                        value={form.country}
                        onChange={(e) => updateField('country', e.target.value)}
                      />
                      <span className={styles.focusLine} />
                    </div>
                    {fieldErrors.country && (
                      <span className={styles.errMsg}>{fieldErrors.country}</span>
                    )}
                  </div>
                </div>

                <div className={styles.grid2}>
                  <div className={styles.field}>
                    <label>
                      City <span className={styles.req}>*</span>
                    </label>
                    <div className={styles.inputShell}>
                      <input
                        type="text"
                        placeholder="e.g. Karachi"
                        className={fieldErrors.city ? styles.errInput : ''}
                        value={form.city}
                        onChange={(e) => updateField('city', e.target.value)}
                      />
                      <span className={styles.focusLine} />
                    </div>
                    {fieldErrors.city && (
                      <span className={styles.errMsg}>{fieldErrors.city}</span>
                    )}
                  </div>

                  <div className={styles.field}>
                    <label>
                      Full Address <span className={styles.req}>*</span>
                    </label>
                    <div className={styles.inputShell}>
                      <input
                        type="text"
                        placeholder="Street, Area, City"
                        className={fieldErrors.address ? styles.errInput : ''}
                        value={form.address}
                        onChange={(e) => updateField('address', e.target.value)}
                      />
                      <span className={styles.focusLine} />
                    </div>
                    {fieldErrors.address && (
                      <span className={styles.errMsg}>{fieldErrors.address}</span>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2: STAY DATES & GUEST TILES */}
            {step === 2 && (
              <div key="step-2" className={styles.pane}>
                <div className={styles.suiteStrip}>
                  <img
                    src={coverImage}
                    alt={roomCategoryLabel}
                    className={styles.suiteStripImg}
                    onError={(e) => {
                      e.currentTarget.src = FALLBACK_IMAGE;
                    }}
                  />
                  <div className={styles.suiteStripInfo}>
                    <div className={styles.suiteStripTitleRow}>
                      <strong>
                        {roomCategoryLabel}
                        {room.roomNumber ? ` — #${room.roomNumber}` : ''}
                      </strong>
                      <span className={styles.suiteStripPrice}>
                        PKR {pricePerNight.toLocaleString()}
                        <small>/night</small>
                      </span>
                    </div>
                    <div className={styles.suiteStripSpecs}>
                      {rawFloor && (
                        <span>
                          <Building2 size={12} /> Floor {rawFloor}
                        </span>
                      )}
                      <span>
                        <BedDouble size={12} /> {roomBedLabel}
                      </span>
                      <span>
                        <Users size={12} /> Max {maxRoomGuests} Guests
                      </span>
                    </div>
                  </div>
                </div>

                <div className={styles.grid2}>
                  <div className={styles.field}>
                    <label>
                      Check-In Date <span className={styles.req}>*</span>
                    </label>
                    <div className={styles.inputShell}>
                      <input
                        type="date"
                        min={todayStr()}
                        className={fieldErrors.checkInDate ? styles.errInput : ''}
                        value={form.checkInDate}
                        onChange={(e) => {
                          const nextIn = e.target.value;
                          setForm((prev) => ({
                            ...prev,
                            checkInDate: nextIn,
                            checkOutDate:
                              prev.checkOutDate && prev.checkOutDate < nextIn
                                ? nextIn
                                : prev.checkOutDate,
                          }));
                          if (fieldErrors.checkInDate) {
                            setFieldErrors((prev) => ({ ...prev, checkInDate: '' }));
                          }
                        }}
                      />
                      <span className={styles.focusLine} />
                    </div>
                    {fieldErrors.checkInDate && (
                      <span className={styles.errMsg}>{fieldErrors.checkInDate}</span>
                    )}
                  </div>

                  <div className={styles.field}>
                    <label>
                      Check-Out Date <span className={styles.req}>*</span>
                    </label>
                    <div className={styles.inputShell}>
                      <input
                        type="date"
                        min={form.checkInDate}
                        className={fieldErrors.checkOutDate ? styles.errInput : ''}
                        value={form.checkOutDate}
                        onChange={(e) => updateField('checkOutDate', e.target.value)}
                      />
                      <span className={styles.focusLine} />
                    </div>
                    {fieldErrors.checkOutDate && (
                      <span className={styles.errMsg}>{fieldErrors.checkOutDate}</span>
                    )}
                  </div>
                </div>

                <div className={styles.field}>
                  <label>
                    Number of Guests (Max {maxRoomGuests}){' '}
                    <span className={styles.req}>*</span>
                  </label>
                  <div
                    className={styles.guestTilesGrid}
                    style={{
                      gridTemplateColumns: `repeat(${Math.min(guestOptions.length, 6)}, minmax(0, 1fr))`,
                    }}
                  >
                    {guestOptions.map((num) => {
                      const active = Number(form.adults) === num;
                      return (
                        <button
                          key={num}
                          type="button"
                          className={`${styles.guestTile} ${
                            active ? styles.guestTileActive : ''
                          }`}
                          onClick={() => updateField('adults', num)}
                        >
                          <span className={styles.guestTileNum}>{num}</span>
                          <span className={styles.guestTileLbl}>
                            {num === 1 ? 'Guest' : 'Guests'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {fieldErrors.adults && (
                    <span className={styles.errMsg}>{fieldErrors.adults}</span>
                  )}
                </div>

                <div className={styles.field}>
                  <label>Special Requests (Optional)</label>
                  <div className={styles.inputShell}>
                    <textarea
                      rows={3}
                      placeholder="e.g. Late arrival, airport transfer, extra pillows..."
                      value={form.specialNotes}
                      onChange={(e) => updateField('specialNotes', e.target.value)}
                    />
                    <span className={styles.focusLine} />
                  </div>
                </div>
              </div>
            )}

            {/* STEP 3: EMBOSSED RESERVATION DOSSIER */}
            {step === 3 && (
              <div key="step-3" className={styles.pane}>
                <div className={styles.folioCard}>
                  <div className={styles.folioCardTop}>
                    <div>
                      <span className={styles.folioCardKicker}>Reservation Dossier</span>
                      <h4 className={styles.folioCardSuite}>
                        {roomCategoryLabel}
                        {room.roomNumber ? ` • Suite #${room.roomNumber}` : ''}
                      </h4>
                    </div>
                    <span className={styles.folioDurationBadge}>{durationLabel}</span>
                  </div>

                  <div className={styles.folioDateBar}>
                    <div>
                      <small>Check-In</small>
                      <strong>{formatPrettyDate(form.checkInDate)}</strong>
                      <span>From 2:00 PM</span>
                    </div>
                    <div className={styles.folioDateArrow}>
                      <Calendar size={14} />
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <small>Check-Out</small>
                      <strong>{formatPrettyDate(form.checkOutDate)}</strong>
                      <span>Until 12:00 PM</span>
                    </div>
                  </div>

                  <div className={styles.folioDetails}>
                    <div className={styles.folioDetailRow}>
                      <span>Primary Guest</span>
                      <strong>{fullGuestName}</strong>
                    </div>
                    <div className={styles.folioDetailRow}>
                      <span>Contact</span>
                      <strong>
                        {form.contact}
                        {form.email ? ` • ${form.email}` : ''}
                      </strong>
                    </div>
                    <div className={styles.folioDetailRow}>
                      <span>CNIC / DOB</span>
                      <strong>
                        {form.cnic} • {form.dateOfBirth}
                      </strong>
                    </div>
                    <div className={styles.folioDetailRow}>
                      <span>Residence</span>
                      <strong>
                        <MapPin size={12} style={{ verticalAlign: '-1px', marginRight: 4 }} />
                        {form.city}, {form.country}
                      </strong>
                    </div>
                    <div className={styles.folioDetailRow}>
                      <span>Room Tariff + GST ({taxPercent}%)</span>
                      <strong>
                        PKR {baseTariff.toLocaleString()} + PKR {estTaxAmount.toLocaleString()}
                      </strong>
                    </div>
                  </div>

                  <div className={styles.folioCardFooter}>
                    <div>
                      <span className={styles.folioFootLabel}>
                        Grand Total (Incl. {taxPercent}% GST)
                      </span>
                      <small className={styles.folioFootSub}>
                        {minAdvancePct}% Partial Advance: PKR {minAdvanceAmount.toLocaleString()} (within{' '}
                        {expiryHours}h)
                      </small>
                    </div>
                    <strong className={styles.folioFootTotal}>
                      PKR {estGrandTotal.toLocaleString()}
                    </strong>
                  </div>
                </div>

                <div className={styles.paymentPolicyNote}>
                  <Clock size={15} />
                  <span>
                    After clicking <strong>Reserve &amp; View Bank Details</strong>, your suite will
                    be held for <strong>{expiryHours} hours</strong>. Upload your{' '}
                    <strong>{minAdvancePct}% advance</strong> screenshot to unlock Check-In once
                    approved by staff.
                  </span>
                </div>
              </div>
            )}

            {/* STEP 4: 50% ADVANCE BANK DETAILS & SCREENSHOT UPLOAD */}
            {step === 4 && (
              <div key="step-4" className={styles.paymentStepWrap}>
                <div className={styles.ticketCompact}>
                  <div>
                    <span className={styles.ticketCompactKicker}>Reservation Reference</span>
                    <strong className={styles.ticketCompactCode}>
                      {confirmedBooking?.bookingCode || 'CONFIRMED'}
                    </strong>
                    <span className={styles.ticketCompactMeta}>
                      {roomCategoryLabel}
                      {room.roomNumber ? ` #${room.roomNumber}` : ''} •{' '}
                      {formatPrettyDate(form.checkInDate)} → {formatPrettyDate(form.checkOutDate)}
                    </span>
                  </div>
                  <div className={styles.ticketCompactRight}>
                    <span
                      className={
                        proofSubmitted ? styles.statusPillVerify : styles.statusPillPending
                      }
                    >
                      {proofSubmitted ? 'Pending Verification' : `${minAdvancePct}% Advance Due`}
                    </span>
                    <strong>PKR {minAdvanceAmount.toLocaleString()}</strong>
                    <small>Grand Total: PKR {finalGrandTotal.toLocaleString()}</small>
                  </div>
                </div>

                {proofSubmitted ? (
                  <div className={styles.proofSuccessCard}>
                    <div className={styles.sealOuter}>
                      <div className={styles.sealCircle}>
                        <CheckCircle2 size={30} strokeWidth={1.9} />
                      </div>
                    </div>

                    <span className={styles.confirmKicker}>
                      <Sparkles size={11} /> 50% Advance Screenshot Sent
                    </span>
                    <h3 className={styles.confirmTitle}>Payment Under Verification</h3>
                    <p className={styles.confirmSub}>
                      We have received your <strong>{proofForm.paymentMethod}</strong> 50% advance
                      receipt of{' '}
                      <strong>PKR {Number(proofForm.claimedAmount || 0).toLocaleString()}</strong>{' '}
                      for <strong>{confirmedBooking?.bookingCode}</strong>. Check-In will unlock
                      automatically once approved by Admin, Manager, or Receptionist.
                    </p>

                    <div className={styles.proofSuccessActions}>
                      <button
                        type="button"
                        className={styles.ctaBtn}
                        onClick={() => {
                          onClose();
                          navigate('/guest-portal', { state: { tab: 'bookings' } });
                        }}
                      >
                        <span className={styles.ctaInner}>
                          <span>Track in Guest Portal</span>
                          <ArrowRight size={15} className={styles.ctaArrow} />
                        </span>
                      </button>
                      <button type="button" className={styles.backBtn} onClick={onClose}>
                        Return to Suites
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className={styles.expiryBanner}>
                      <div className={styles.expiryLeft}>
                        <Clock size={16} />
                        <div>
                          <strong>
                            Upload {minAdvancePct}% advance proof within {expiryHours} hours
                          </strong>
                          <span>
                            Unpaid online reservations auto-cancel after timer expiry.
                          </span>
                        </div>
                      </div>
                      {remainingMs !== null && (
                        <div className={styles.countdownBadge}>
                          {formatCountdown(remainingMs)}
                        </div>
                      )}
                    </div>

                    <div className={styles.bankSection}>
                      <div className={styles.bankSectionTitle}>
                        <Landmark size={14} />
                        <span>Official Hotel Bank &amp; Raast Accounts</span>
                      </div>

                      <div className={styles.bankCardsGrid}>
                        {paymentAccounts.map((acc) => (
                          <div key={acc.id || acc.accountNumber} className={styles.bankCard}>
                            <div className={styles.bankCardHead}>
                              <strong>{acc.bankName}</strong>
                              <span>{acc.accountTitle}</span>
                            </div>

                            <div className={styles.bankCopyRow}>
                              <div>
                                <small>Account / Mobile #</small>
                                <strong>{acc.accountNumber}</strong>
                              </div>
                              <button
                                type="button"
                                className={styles.copyMiniBtn}
                                onClick={() =>
                                  handleCopyText(acc.accountNumber, `acc-${acc.id}`)
                                }
                              >
                                {copiedKey === `acc-${acc.id}` ? (
                                  <>
                                    <Check size={12} /> Copied
                                  </>
                                ) : (
                                  <>
                                    <Copy size={12} /> Copy
                                  </>
                                )}
                              </button>
                            </div>

                            {acc.iban && (
                              <div className={styles.bankCopyRow}>
                                <div>
                                  <small>IBAN / Raast</small>
                                  <strong className={styles.ibanText}>{acc.iban}</strong>
                                </div>
                                <button
                                  type="button"
                                  className={styles.copyMiniBtn}
                                  onClick={() => handleCopyText(acc.iban, `iban-${acc.id}`)}
                                >
                                  {copiedKey === `iban-${acc.id}` ? (
                                    <>
                                      <Check size={12} /> Copied
                                    </>
                                  ) : (
                                    <>
                                      <Copy size={12} /> Copy
                                    </>
                                  )}
                                </button>
                              </div>
                            )}

                            {acc.instructions && (
                              <p className={styles.bankInst}>{acc.instructions}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    <form onSubmit={handleUploadProofSubmit} className={styles.uploadProofBox}>
                      <div className={styles.bankSectionTitle}>
                        <Upload size={14} />
                        <span>Upload {minAdvancePct}% Advance Screenshot</span>
                      </div>

                      {proofError && (
                        <div className={styles.alertBanner} role="alert">
                          <AlertCircle size={15} />
                          <span>{proofError}</span>
                        </div>
                      )}

                      <div className={styles.grid2}>
                        <div className={styles.field}>
                          <label>Payment Method</label>
                          <select
                            className={styles.nativeSelect}
                            value={proofForm.paymentMethod}
                            onChange={(e) =>
                              setProofForm((prev) => ({
                                ...prev,
                                paymentMethod: e.target.value,
                              }))
                            }
                          >
                            <option value="Bank Transfer">Bank Transfer</option>
                            <option value="Raast">Raast Instant</option>
                            <option value="EasyPaisa">EasyPaisa</option>
                            <option value="JazzCash">JazzCash</option>
                          </select>
                        </div>

                        <div className={styles.field}>
                          <label>50% Advance Amount (PKR) *</label>
                          <div className={styles.inputShell}>
                            <input
                              type="number"
                              min={1}
                              required
                              value={proofForm.claimedAmount}
                              onChange={(e) =>
                                setProofForm((prev) => ({
                                  ...prev,
                                  claimedAmount: e.target.value,
                                }))
                              }
                            />
                            <span className={styles.focusLine} />
                          </div>
                        </div>
                      </div>

                      <div className={styles.grid2}>
                        <div className={styles.field}>
                          <label>Paid To Account</label>
                          <select
                            className={styles.nativeSelect}
                            value={proofForm.bankName}
                            onChange={(e) =>
                              setProofForm((prev) => ({ ...prev, bankName: e.target.value }))
                            }
                          >
                            {paymentAccounts.map((acc) => (
                              <option key={acc.id || acc.bankName} value={acc.bankName}>
                                {acc.bankName}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className={styles.field}>
                          <label>Transaction ID / TID (Optional)</label>
                          <div className={styles.inputShell}>
                            <input
                              type="text"
                              placeholder="e.g. RAAST-998124"
                              value={proofForm.transactionId}
                              onChange={(e) =>
                                setProofForm((prev) => ({
                                  ...prev,
                                  transactionId: e.target.value,
                                }))
                              }
                            />
                            <span className={styles.focusLine} />
                          </div>
                        </div>
                      </div>

                      <div className={styles.field}>
                        <label>
                          Payment Receipt Screenshot (JPG / PNG) <span className={styles.req}>*</span>
                        </label>
                        <label className={styles.dropZone}>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleScreenshotPick}
                            style={{ display: 'none' }}
                          />
                          {screenshotPreview ? (
                            <div className={styles.previewRow}>
                              <img
                                src={screenshotPreview}
                                alt="Payment proof preview"
                                className={styles.previewThumb}
                              />
                              <div className={styles.previewMeta}>
                                <strong>{screenshotFile?.name}</strong>
                                <span>Click to change screenshot</span>
                              </div>
                            </div>
                          ) : (
                            <div className={styles.dropZoneEmpty}>
                              <ImageIcon size={20} />
                              <div>
                                <strong>Click to select 50% advance screenshot</strong>
                                <span>Clear receipt showing amount &amp; reference (max 10 MB)</span>
                              </div>
                            </div>
                          )}
                        </label>
                      </div>

                      <div className={styles.proofFormActions}>
                        <button
                          type="button"
                          className={styles.backBtn}
                          disabled={uploadingProof}
                          onClick={() => {
                            onClose();
                            navigate('/guest-portal', { state: { tab: 'bookings' } });
                          }}
                        >
                          Upload Later in Portal
                        </button>

                        <button
                          type="submit"
                          className={styles.ctaBtnGold}
                          disabled={uploadingProof}
                        >
                          <span className={styles.ctaInner}>
                            {uploadingProof ? (
                              <>
                                <Loader2 size={15} className={styles.spin} />
                                <span>Uploading Receipt...</span>
                              </>
                            ) : (
                              <>
                                <Upload size={15} />
                                <span>Submit 50% Advance Proof</span>
                              </>
                            )}
                          </span>
                        </button>
                      </div>
                    </form>
                  </>
                )}
              </div>
            )}
          </div>

          {/* STICKY FOOTER (Steps 1–3) */}
          {step < 4 && (
            <footer className={styles.footer}>
              {step > 1 ? (
                <button
                  type="button"
                  className={styles.backBtn}
                  disabled={isBusy}
                  onClick={() => {
                    setServerError('');
                    setStep((s) => s - 1);
                  }}
                >
                  <ArrowLeft size={15} className={styles.backArrow} />
                  <span>Previous</span>
                </button>
              ) : (
                <div className={styles.footerHint}>
                  <span className={styles.footerHintDot} />
                  <span>Secure Concierge Booking</span>
                </div>
              )}

              {step < 3 ? (
                <button
                  type="button"
                  className={styles.ctaBtn}
                  disabled={isBusy}
                  onClick={handleNextStep}
                >
                  <span className={styles.ctaInner}>
                    {stepLoading ? (
                      <>
                        <Loader2 size={15} className={styles.spin} />
                        <span>Continuing...</span>
                      </>
                    ) : (
                      <>
                        <span>{step === 1 ? 'Continue to Stay' : 'Review Reservation'}</span>
                        <ArrowRight size={15} className={styles.ctaArrow} />
                      </>
                    )}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  className={styles.ctaBtnGold}
                  disabled={isBusy}
                  onClick={handleConfirmBooking}
                >
                  <span className={styles.ctaInner}>
                    {submitting ? (
                      <>
                        <Loader2 size={15} className={styles.spin} />
                        <span>Reserving Suite...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={15} />
                        <span>Reserve &amp; View Bank Details</span>
                      </>
                    )}
                  </span>
                </button>
              )}
            </footer>
          )}
        </div>
      </div>
    </div>
  );
}
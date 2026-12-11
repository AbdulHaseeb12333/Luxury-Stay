import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  CalendarCheck,
  KeyRound,
  Clock,
  Lock,
  Wallet,
  Plus,
  Search,
  LogIn,
  LogOut as CheckOutIcon,
  ArrowLeftRight,
  CalendarPlus,
  XCircle,
  AlertTriangle,
  Building2,
  CheckCircle2,
  User,
  UserPlus,
  Users,
  Calendar,
  ShieldCheck,
  Receipt,
  ChevronDown,
  Check,
  X,
  Landmark,
  Image as ImageIcon,
  FileCheck2,
} from 'lucide-react';
import api from '../../services/api';
import LuxuryLoader from '../../components/common/LuxuryLoader';
import BillingFolioModal from '../../components/admin/BillingFolioModal';
import styles from './Reservations.module.css';

const API_ORIGIN = (
  import.meta.env?.VITE_API_URL || 'http://localhost:5000/api'
).replace(/\/api\/?$/, '');

const FALLBACK_ROOM_IMAGE =
  'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=600&q=80';

const toMediaUrl = (path) => {
  if (!path) return FALLBACK_ROOM_IMAGE;
  return path.startsWith('http') ? path : `${API_ORIGIN}${path}`;
};

const FLOORS_LIST = Array.from({ length: 20 }, (_, i) => i + 1);
const DEFAULT_FREE_REISSUE_LIMIT = 3;
const DEFAULT_REISSUE_FINE_PKR = 5000;
const DEFAULT_HOTEL_TAX_PERCENT = 15;
const DEFAULT_MIN_ADVANCE_PERCENT = 50;

const ROOM_CATEGORY_OPTIONS = [
  { value: 'Solo', label: 'Solo', defaultGuests: 2 },
  { value: 'Couple / Standard', label: 'Couple / Standard', defaultGuests: 2 },
  { value: 'Deluxe', label: 'Deluxe', defaultGuests: 3 },
  { value: 'Executive Suite', label: 'Executive Suite', defaultGuests: 4 },
  { value: 'Luxury Suite', label: 'Luxury Suite', defaultGuests: 6 },
];

const getDefaultGuestsForType = (roomType, fallbackCapacity = 2) => {
  const type = String(roomType || '').trim().toLowerCase();
  const matched = ROOM_CATEGORY_OPTIONS.find((cat) => cat.value.toLowerCase() === type);
  if (matched) return matched.defaultGuests;
  if (type.includes('solo')) return 2;
  if (type.includes('couple') || type.includes('standard')) return 2;
  if (type.includes('deluxe')) return 3;
  if (type.includes('executive')) return 4;
  if (type.includes('luxury') || type.includes('royal') || type.includes('presidential')) return 6;
  return Number(fallbackCapacity) || 2;
};

const SUITE_AMENITIES = [
  'Free Wi-Fi',
  'Smart TV',
  'Climate Control',
  'Mini Bar',
  'Ocean View',
  'Private Balcony',
  'Jacuzzi',
  'Room Service',
];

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

const EMPTY_WALKIN = {
  firstName: '',
  lastName: '',
  cnic: '',
  dateOfBirth: '',
  gender: '',
  contact: '',
  email: '',
  country: '',
  city: '',
  address: '',
  language: '',
  amenities: [],
  notes: '',
};

const formatCnicInput = (val = '') => {
  const digits = val.replace(/\D/g, '').slice(0, 13);
  if (digits.length <= 5) return digits;
  if (digits.length <= 12) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
};

const toLocalDateInputStr = (dateObj = new Date()) => {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const todayStr = () => toLocalDateInputStr(new Date());
const tomorrowStr = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return toLocalDateInputStr(d);
};

const formatCountdown = (ms) => {
  if (ms <= 0) return '00:00:00';
  const totalSec = Math.floor(ms / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, '0')).join(':');
};


const getCheckInUnlockDate = (checkInDate) => {
  if (!checkInDate) return null;
  const raw =
    checkInDate instanceof Date ? checkInDate.toISOString() : String(checkInDate).trim();
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})(?:T00:00:00(?:\.000)?Z)?$/.exec(raw);
  if (dateOnlyMatch) {
    const [, y, m, d] = dateOnlyMatch;
    return new Date(Number(y), Number(m) - 1, Number(d), 0, 0, 0, 0);
  }
  const parsed = new Date(checkInDate);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate(), 0, 0, 0, 0);
};

const getCheckInUnlockRemainingMs = (checkInDate, nowMs = Date.now()) => {
  const unlockAt = getCheckInUnlockDate(checkInDate);
  if (!unlockAt) return 0;
  return Math.max(0, unlockAt.getTime() - nowMs);
};

const formatCheckInUnlockTimer = (ms) => {
  if (ms <= 0) return '00:00:00';
  const totalSec = Math.floor(ms / 1000);
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const hms = [hrs, mins, secs].map((v) => String(v).padStart(2, '0')).join(':');
  return days > 0 ? `${days}d ${hms}` : hms;
};

const hasMinimumFiftyPercentPaid = (paymentStatus) =>
  paymentStatus === 'Partial' || paymentStatus === 'Paid';

/* ==================== COMPACT LUXURY ROOM PHOTO PICKER ==================== */
const RoomPhotoDropdown = ({
  rooms = [],
  value,
  onChange,
  taxPercent = DEFAULT_HOTEL_TAX_PERCENT,
  emptyLabel = 'No rooms available for selected dates',
  disabled = false,
}) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  const selectedRoom = rooms.find((r) => r._id === value) || rooms[0] || null;

  useEffect(() => {
    const handleOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  if (rooms.length === 0 || !selectedRoom) {
    return (
      <div className={styles.roomPickerEmpty}>
        <span>{emptyLabel}</span>
      </div>
    );
  }

  const renderRoomRow = (r, isOption = false, isSelected = false) => (
    <>
      <div className={styles.roomPickerLeft}>
        <img
          src={toMediaUrl(r.images?.[0])}
          alt={`Room ${r.roomNumber}`}
          className={styles.roomPickerThumb}
          onError={(e) => {
            e.currentTarget.src = FALLBACK_ROOM_IMAGE;
          }}
        />
        <div className={styles.roomPickerMeta}>
          <div className={styles.roomPickerTopRow}>
            <span className={styles.roomPickerNum}>Room {r.roomNumber}</span>
            <span className={styles.roomPickerTypeChip}>{r.type}</span>
            <span className={styles.roomPickerFloor}>Fl. {r.floor || 1}</span>
          </div>
          <div className={styles.roomPickerSub}>{r.bedType || 'King Bed'}</div>
        </div>
      </div>

      <div className={styles.roomPickerRight}>
        <div className={styles.roomPickerPriceWrap}>
          <strong className={styles.roomPickerPrice}>
            PKR {Number(r.pricePerNight).toLocaleString()}
          </strong>
          <span className={styles.roomPickerPriceSub}>/night +{taxPercent}% GST</span>
        </div>

        {isOption ? (
          isSelected ? (
            <span className={styles.roomPickerCheck}>
              <Check size={13} />
            </span>
          ) : (
            <span className={styles.roomPickerCheckSpacer} />
          )
        ) : (
          <ChevronDown
            size={16}
            className={`${styles.roomPickerChevron} ${
              open ? styles.roomPickerChevronOpen : ''
            }`}
          />
        )}
      </div>
    </>
  );

  return (
    <div className={styles.roomPickerWrap} ref={wrapRef}>
      <button
        type="button"
        disabled={disabled}
        className={`${styles.roomPickerTrigger} ${open ? styles.roomPickerTriggerOpen : ''}`}
        onClick={() => setOpen((prev) => !prev)}
      >
        {renderRoomRow(selectedRoom, false, false)}
      </button>

      {open && (
        <div className={styles.roomPickerMenu} role="listbox">
          {rooms.map((r) => {
            const isSelected = r._id === selectedRoom._id;
            return (
              <button
                key={r._id}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`${styles.roomPickerOption} ${
                  isSelected ? styles.roomPickerOptionActive : ''
                }`}
                onClick={() => {
                  onChange(r._id);
                  setOpen(false);
                }}
              >
                {renderRoomRow(r, true, isSelected)}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

const Reservations = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [bookings, setBookings] = useState([]);
  const [guests, setGuests] = useState([]);
  const [liveConfig, setLiveConfig] = useState({
    taxPercent: DEFAULT_HOTEL_TAX_PERCENT,
    keyReplacementFine: DEFAULT_REISSUE_FINE_PKR,
    freeKeyReissueLimit: DEFAULT_FREE_REISSUE_LIMIT,
    minAdvancePercent: DEFAULT_MIN_ADVANCE_PERCENT,
    onlinePaymentExpiryHours: 3,
  });
  const [stats, setStats] = useState({
    totalBookings: 0,
    reservedCount: 0,
    checkedInCount: 0,
    checkedOutCount: 0,
    pendingProofCount: 0,
    totalRevenue: 0,
  });

  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState('');
  const [nowTick, setNowTick] = useState(() => Date.now());

  const [showNewModal, setShowNewModal] = useState(false);
  const [guestMode, setGuestMode] = useState('existing');
  const [walkIn, setWalkIn] = useState(EMPTY_WALKIN);
  const [submittingBooking, setSubmittingBooking] = useState(false);

  const [availableRooms, setAvailableRooms] = useState([]);
  const [floorSummary, setFloorSummary] = useState([]);
  const [checkingAvail, setCheckingAvail] = useState(false);
  const [roomTypeFilter, setRoomTypeFilter] = useState('Solo');
  const [floorFilter, setFloorFilter] = useState('All');

  const [form, setForm] = useState({
    guestId: '',
    guestModel: 'GuestProfile',
    roomId: '',
    checkInDate: todayStr(),
    checkOutDate: tomorrowStr(),
    guestsCount: '2',
    paymentStatus: 'Pending',
    specialNotes: '',
    immediateCheckIn: false,
  });

  const [reassignTarget, setReassignTarget] = useState(null);
  const [reassignRooms, setReassignRooms] = useState([]);
  const [selectedNewRoomId, setSelectedNewRoomId] = useState('');

  const [extendTarget, setExtendTarget] = useState(null);
  const [newCheckOutDate, setNewCheckOutDate] = useState('');

  const [checkInTarget, setCheckInTarget] = useState(null);
  const [cardsToIssue, setCardsToIssue] = useState(1);
  const [checkingInLoading, setCheckingInLoading] = useState(false);

  const [keyTarget, setKeyTarget] = useState(null);
  const [reissueCardsCount, setReissueCardsCount] = useState(1);
  const [reissuingKey, setReissuingKey] = useState(false);
  const [reissueSuccessFlash, setReissueSuccessFlash] = useState('');

  const [billingTarget, setBillingTarget] = useState(null);
  const [billingMode, setBillingMode] = useState('folio');

  const freeReissueLimit =
    liveConfig.freeKeyReissueLimit !== undefined && liveConfig.freeKeyReissueLimit !== null
      ? Number(liveConfig.freeKeyReissueLimit)
      : DEFAULT_FREE_REISSUE_LIMIT;

  const reissueFinePkr =
    liveConfig.keyReplacementFine !== undefined && liveConfig.keyReplacementFine !== null
      ? Number(liveConfig.keyReplacementFine)
      : DEFAULT_REISSUE_FINE_PKR;

  const activeTaxPercent =
    liveConfig.taxPercent !== undefined && liveConfig.taxPercent !== null
      ? Number(liveConfig.taxPercent)
      : DEFAULT_HOTEL_TAX_PERCENT;

  const minAdvancePercent =
    liveConfig.minAdvancePercent !== undefined && liveConfig.minAdvancePercent !== null
      ? Number(liveConfig.minAdvancePercent)
      : DEFAULT_MIN_ADVANCE_PERCENT;

  const selectedRoomObj = availableRooms.find((r) => r._id === form.roomId);
  const parsedGuests =
    form.guestsCount === '' || form.guestsCount === null || form.guestsCount === undefined
      ? 0
      : Number(form.guestsCount);
  const isGuestsValid = !Number.isNaN(parsedGuests) && parsedGuests >= 1 && parsedGuests <= 15;

  const formatDate = (iso) => {
    const d = getCheckInUnlockDate(iso) || new Date(iso);
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const formatShortDate = (iso) => {
    const d = getCheckInUnlockDate(iso) || new Date(iso);
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
  };

  const getBookingBillTotal = (b) => {
    const base = Number(b.totalAmount) || 0;
    const keyFine = Number(b.roomKey?.replacementFee) || 0;
    const services = Array.isArray(b.serviceCharges)
      ? b.serviceCharges
          .filter((s) => String(s.category || '').toLowerCase() !== 'airport transfer')
          .reduce((acc, s) => acc + (Number(s.total) || 0), 0)
      : Number(b.extraServicesTotal) || 0;
    const subtotal = base + keyFine + services;
    const taxPct =
      b.taxPercent !== undefined && b.taxPercent !== null && Number(b.taxPercent) > 0
        ? Number(b.taxPercent)
        : activeTaxPercent;
    const taxAmt = Math.round((subtotal * taxPct) / 100);
    const discount = Number(b.discountAmount) || 0;
    return Math.max(0, subtotal + taxAmt - discount);
  };

  const getBookingPaidAmount = (b, finalBill) => {
    if (b.paymentStatus === 'Paid') return finalBill;
    if (b.paymentStatus === 'Partial') {
      const verifiedPaid = Math.max(0, Number(b.verifiedPaidAmount || 0));
      if (verifiedPaid > 0) return Math.min(finalBill, verifiedPaid);
      const baseRoom = Number(b.totalAmount) || 0;
      const taxPct =
        b.taxPercent !== undefined && b.taxPercent !== null && Number(b.taxPercent) > 0
          ? Number(b.taxPercent)
          : activeTaxPercent;
      const initialRoomWithTax = baseRoom + Math.round((baseRoom * taxPct) / 100);
      return Math.round((initialRoomWithTax * minAdvancePercent) / 100);
    }
    return 0;
  };

  const getPendingProofForBooking = (b) => {
    if (!Array.isArray(b?.paymentProofs)) return null;
    return b.paymentProofs.find((p) => p.status === 'Pending') || null;
  };

  const showToast = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 4200);
  };

  const fetchBookingsAndGuests = async () => {
    try {
      const [bookRes, guestRes] = await Promise.all([
        api.get('/bookings'),
        api.get('/bookings/guests-list'),
      ]);
      const freshBookings = bookRes.data.bookings || [];
      setBookings(freshBookings);
      setStats(bookRes.data.stats || {});
      if (bookRes.data.liveConfig) {
        setLiveConfig((prev) => ({
          ...prev,
          ...bookRes.data.liveConfig,
        }));
      }
      setGuests(guestRes.data.guests || []);
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Failed to load reservations');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookingsAndGuests();
  }, []);

  const hasAnyUnpaidOnlineTimer = bookings.some(
    (b) =>
      b.guestModel === 'User' &&
      b.status === 'Reserved' &&
      b.paymentStatus === 'Pending' &&
      !getPendingProofForBooking(b) &&
      Boolean(b.paymentExpiresAt)
  );

  const hasAnyFutureCheckInTimer = bookings.some(
    (b) => b.status === 'Reserved' && getCheckInUnlockRemainingMs(b.checkInDate, nowTick) > 0
  );

  const newBookingCheckInLockMs = getCheckInUnlockRemainingMs(form.checkInDate, nowTick);
  const isNewBookingDateLocked = newBookingCheckInLockMs > 0;

  const hasAnyActiveTimer =
    hasAnyUnpaidOnlineTimer ||
    hasAnyFutureCheckInTimer ||
    (showNewModal && isNewBookingDateLocked);

  useEffect(() => {
    if (!hasAnyActiveTimer) return;
    const t = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(t);
  }, [hasAnyActiveTimer]);

  useEffect(() => {
    if (isNewBookingDateLocked && form.immediateCheckIn) {
      setForm((prev) => ({ ...prev, immediateCheckIn: false }));
    }
  }, [isNewBookingDateLocked, form.immediateCheckIn]);

  useEffect(() => {
    if (!showNewModal) return;
    if (!form.checkInDate || !form.checkOutDate) return;

    const loadAvailable = async () => {
      setCheckingAvail(true);
      try {
        const res = await api.get('/bookings/availability', {
          params: {
            checkIn: form.checkInDate,
            checkOut: form.checkOutDate,
            type: roomTypeFilter,
            floor: floorFilter,
          },
        });
        const list = res.data.availableRooms || [];
        setAvailableRooms(list);
        setFloorSummary(res.data.floorSummary || []);
        setForm((prev) => {
          const validCurrent = list.some((r) => r._id === prev.roomId);
          if (validCurrent) return prev;
          const nextRoom = list[0];
          return {
            ...prev,
            roomId: nextRoom?._id || '',
            ...(roomTypeFilter === 'All' && nextRoom
              ? {
                  guestsCount: String(
                    Number(nextRoom.capacity) || getDefaultGuestsForType(nextRoom.type)
                  ),
                }
              : {}),
          };
        });
      } catch (err) {
        setAvailableRooms([]);
        setFloorSummary([]);
      } finally {
        setCheckingAvail(false);
      }
    };

    loadAvailable();
  }, [showNewModal, form.checkInDate, form.checkOutDate, roomTypeFilter, floorFilter]);

  const handleRoomCategoryChange = (nextType) => {
    setRoomTypeFilter(nextType);
    setFloorFilter('All');
    if (nextType !== 'All') {
      setForm((prev) => ({
        ...prev,
        guestsCount: String(getDefaultGuestsForType(nextType)),
      }));
    }
  };

  const handleRoomSelect = (nextRoomId) => {
    const picked = availableRooms.find((r) => r._id === nextRoomId);
    const nextCap = picked
      ? Number(picked.capacity) || getDefaultGuestsForType(picked.type)
      : Number(form.guestsCount) || 2;
    setForm((prev) => ({
      ...prev,
      roomId: nextRoomId,
      guestsCount: String(nextCap),
    }));
  };

  const handleGuestsInput = (rawValue) => {
    const digitsOnly = String(rawValue || '').replace(/[^\d]/g, '').slice(0, 2);
    const normalized = digitsOnly.length > 1 ? digitsOnly.replace(/^0+(?=\d)/, '') : digitsOnly;
    setForm((prev) => ({
      ...prev,
      guestsCount: normalized,
    }));
  };

  const applyGuestAutoFill = (guestObj) => {
    if (!guestObj) return;
    setForm((prev) => ({
      ...prev,
      guestId: guestObj._id,
      guestModel: guestObj.guestModel || 'GuestProfile',
      specialNotes:
        guestObj.preferences?.specialRequests || guestObj.specialRequests || '',
    }));
  };

  const openCreateModal = () => {
    const firstGuest = guests[0];
    const defaultMode = firstGuest ? 'existing' : 'walkin';

    setGuestMode(defaultMode);
    setWalkIn(EMPTY_WALKIN);
    setRoomTypeFilter('Solo');
    setFloorFilter('All');
    setForm({
      guestId: firstGuest?._id || '',
      guestModel: firstGuest?.guestModel || 'GuestProfile',
      roomId: '',
      checkInDate: todayStr(),
      checkOutDate: tomorrowStr(),
      guestsCount: String(getDefaultGuestsForType('Solo')),
      paymentStatus: 'Pending',
      specialNotes:
        firstGuest?.preferences?.specialRequests || firstGuest?.specialRequests || '',
      immediateCheckIn: false,
    });
    setShowNewModal(true);
  };

  const handleSwitchGuestMode = (mode) => {
    setGuestMode(mode);
    if (mode === 'walkin') {
      setFloorFilter('All');
      setForm((prev) => ({
        ...prev,
        specialNotes: '',
      }));
    } else if (guests.length > 0) {
      const target = guests.find((g) => g._id === form.guestId) || guests[0];
      applyGuestAutoFill(target);
    }
  };

  const handleGuestSelect = (selectedId) => {
    const found = guests.find((g) => g._id === selectedId);
    if (!found) {
      setForm({ ...form, guestId: '', guestModel: 'GuestProfile', specialNotes: '' });
      return;
    }
    applyGuestAutoFill(found);
  };

  const toggleWalkInAmenity = (am) => {
    setWalkIn((prev) => ({
      ...prev,
      amenities: prev.amenities.includes(am)
        ? prev.amenities.filter((item) => item !== am)
        : [...prev.amenities, am],
    }));
  };

  const handleCreateBooking = async (e) => {
    e.preventDefault();

    if (!isGuestsValid) {
      showToast('Please enter a valid number of guests (at least 1).');
      return;
    }

    if (!selectedRoomObj) {
      showToast('Please select an available room.');
      return;
    }

    const liveLockMs = getCheckInUnlockRemainingMs(form.checkInDate);
    if (form.immediateCheckIn && liveLockMs > 0) {
      showToast(
        `Check-In button unlocks on ${formatDate(
          form.checkInDate
        )} at 12:00 AM (${formatCheckInUnlockTimer(liveLockMs)} left).`
      );
      return;
    }

    if (form.immediateCheckIn && !hasMinimumFiftyPercentPaid(form.paymentStatus)) {
      showToast('Please select Partial (50% Advance) or Paid (100%) before immediate check-in.');
      return;
    }

    if (guestMode === 'walkin') {
      if (!walkIn.firstName.trim() || !walkIn.lastName.trim() || !walkIn.contact.trim()) {
        showToast('Please fill in First Name, Last Name, and Contact Number.');
        return;
      }
    }

    setSubmittingBooking(true);
    try {
      const baseBookingFields = {
        roomId: form.roomId,
        checkInDate: form.checkInDate,
        checkOutDate: form.checkOutDate,
        adults: parsedGuests,
        children: 0,
        paymentStatus: form.paymentStatus,
        specialNotes: form.specialNotes,
        immediateCheckIn: liveLockMs > 0 ? false : form.immediateCheckIn,
      };

      const payload =
        guestMode === 'walkin'
          ? {
              ...baseBookingFields,
              walkInGuest: {
                firstName: walkIn.firstName.trim(),
                lastName: walkIn.lastName.trim(),
                cnic: walkIn.cnic.trim(),
                dateOfBirth: walkIn.dateOfBirth || null,
                gender: walkIn.gender,
                contact: walkIn.contact.trim(),
                email: walkIn.email.trim(),
                country: walkIn.country.trim(),
                city: walkIn.city.trim(),
                address: walkIn.address.trim(),
                language: walkIn.language.trim(),
                amenities: walkIn.amenities,
                notes: walkIn.notes.trim(),
              },
            }
          : {
              ...baseBookingFields,
              guestId: form.guestId,
              guestModel: form.guestModel,
            };

      const res = await api.post('/bookings', payload);
      showToast(res.data.message);
      setShowNewModal(false);
      setWalkIn(EMPTY_WALKIN);
      fetchBookingsAndGuests();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not create booking');
    } finally {
      setSubmittingBooking(false);
    }
  };

  const handleBookingUpdate = async (bookingId, payload, bookingObj = null) => {
    if (payload.status === 'Checked-In' && bookingObj) {
      const lockMs = getCheckInUnlockRemainingMs(bookingObj.checkInDate);
      if (lockMs > 0) {
        showToast(
          `Check-In button unlocks on ${formatDate(
            bookingObj.checkInDate
          )} at 12:00 AM (${formatCheckInUnlockTimer(lockMs)} left).`
        );
        return;
      }

      if (!hasMinimumFiftyPercentPaid(bookingObj.paymentStatus)) {
        showToast(
          bookingObj.guestModel === 'User'
            ? `Check-In blocked: Approve guest's ${minAdvancePercent}% advance screenshot first.`
            : `Check-In blocked: Complete at least ${minAdvancePercent}% payment (Partial or Paid) first.`
        );
        return;
      }
    }

    try {
      const res = await api.patch(`/bookings/${bookingId}/status`, payload);
      showToast(res.data.message);
      fetchBookingsAndGuests();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update booking');
    }
  };


  const handleGoToPaymentVerification = (bookingObj) => {
    if (!bookingObj?._id) return;
    navigate(`/admin/payment-verification?bookingId=${bookingObj._id}`);
  };

  const handleOpenCheckInModal = (bookingObj) => {
    const lockMs = getCheckInUnlockRemainingMs(bookingObj.checkInDate);
    if (lockMs > 0) {
      showToast(
        `Check-In button unlocks on ${formatDate(
          bookingObj.checkInDate
        )} at 12:00 AM (${formatCheckInUnlockTimer(lockMs)} left).`
      );
      return;
    }

    if (!hasMinimumFiftyPercentPaid(bookingObj.paymentStatus)) {
      showToast(
        bookingObj.guestModel === 'User'
          ? `Check-In blocked: Approve guest's ${minAdvancePercent}% advance screenshot first.`
          : `Check-In blocked: Complete at least ${minAdvancePercent}% payment (Partial or Paid) first.`
      );
      return;
    }
    setCheckingInLoading(false);
    setCardsToIssue(1);
    setCheckInTarget(bookingObj);
  };

  const handleConfirmCheckInAndIssueKey = async () => {
    if (!checkInTarget) return;
    const lockMs = getCheckInUnlockRemainingMs(checkInTarget.checkInDate);
    if (lockMs > 0) {
      showToast(
        `Check-In button unlocks on ${formatDate(
          checkInTarget.checkInDate
        )} at 12:00 AM (${formatCheckInUnlockTimer(lockMs)} left).`
      );
      setCheckInTarget(null);
      return;
    }

    setCheckingInLoading(true);
    try {
      const res = await api.patch(`/bookings/${checkInTarget._id}/status`, {
        status: 'Checked-In',
        cardsIssued: Number(cardsToIssue) || 1,
      });
      showToast(res.data.message);
      setCheckInTarget(null);
      fetchBookingsAndGuests();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to check in guest');
    } finally {
      setCheckingInLoading(false);
    }
  };

  const handleOpenCheckoutBillModal = (bookingObj) => {
    setBillingMode('checkout');
    setBillingTarget(bookingObj);
  };

  const handleOpenFolioModal = (bookingObj) => {
    setBillingMode('folio');
    setBillingTarget(bookingObj);
  };

  const handleOpenKeyModal = (bookingObj) => {
    setReissueSuccessFlash('');
    setReissueCardsCount(1);
    setKeyTarget(bookingObj);
  };

  const handleReissueKey = async (bookingId) => {
    setReissuingKey(true);
    setReissueSuccessFlash('');
    try {
      const qtyToIssue = Number(reissueCardsCount) || 1;
      const res = await api.patch(`/bookings/${bookingId}/reissue-key`, {
        cardsIssued: qtyToIssue,
      });

      const updatedBooking = res.data.booking;
      const resolvedLimit =
        res.data.freeLimit !== undefined ? Number(res.data.freeLimit) : freeReissueLimit;

      if (res.data.freeLimit !== undefined) {
        setLiveConfig((prev) => ({
          ...prev,
          freeKeyReissueLimit: Number(res.data.freeLimit),
        }));
      }

      setKeyTarget(updatedBooking);
      setBookings((prev) =>
        prev.map((item) => (item._id === bookingId ? updatedBooking : item))
      );

      const usedNow = Number(updatedBooking.roomKey?.cardsIssued || 1);
      const remainingAfter = Math.max(0, resolvedLimit - usedNow);

      setReissueSuccessFlash(
        res.data.chargeAdded > 0
          ? `Spare Key Issued • PKR ${res.data.chargeAdded.toLocaleString()} lost key charge added to bill`
          : `Spare Key Issued • ${remainingAfter} of ${resolvedLimit} Free Key(s) Left`
      );
      setTimeout(() => setReissueSuccessFlash(''), 3500);

      showToast(res.data.message);
      fetchBookingsAndGuests();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to reissue room key');
    } finally {
      setReissuingKey(false);
    }
  };

  const openReassignModal = async (booking) => {
    setReassignTarget(booking);
    try {
      const res = await api.get('/bookings/availability', {
        params: {
          checkIn: booking.checkInDate.split('T')[0],
          checkOut: booking.checkOutDate.split('T')[0],
        },
      });
      const list = res.data.availableRooms || [];
      setReassignRooms(list);
      setSelectedNewRoomId(list[0]?._id || '');
    } catch (err) {
      setReassignRooms([]);
    }
  };

  const handleReassignSubmit = async (e) => {
    e.preventDefault();
    if (!selectedNewRoomId) return;
    try {
      const res = await api.patch(`/bookings/${reassignTarget._id}/reassign`, {
        newRoomId: selectedNewRoomId,
      });
      showToast(res.data.message);
      setReassignTarget(null);
      fetchBookingsAndGuests();
    } catch (err) {
      showToast(err.response?.data?.message || 'Room reassignment failed');
    }
  };

  const openExtendModal = (booking) => {
    setExtendTarget(booking);
    const currentEnd = new Date(booking.checkOutDate);
    currentEnd.setDate(currentEnd.getDate() + 1);
    setNewCheckOutDate(currentEnd.toISOString().split('T')[0]);
  };

  const handleExtendSubmit = async (e) => {
    e.preventDefault();
    if (!extendTarget || !newCheckOutDate) return;
    try {
      const res = await api.patch(`/bookings/${extendTarget._id}/extend`, {
        newCheckOutDate,
      });
      showToast(res.data.message);
      setExtendTarget(null);
      fetchBookingsAndGuests();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not extend stay');
    }
  };

  const selectedGuestObj = guests.find((g) => g._id === form.guestId);
  const walkInFlag = getFlagEmoji(walkIn.country);

  const isSameDayStay =
    Boolean(form.checkInDate) &&
    Boolean(form.checkOutDate) &&
    form.checkInDate === form.checkOutDate;

  const previewNights = Math.max(
    1,
    Math.ceil(
      (new Date(form.checkOutDate) - new Date(form.checkInDate)) / (1000 * 60 * 60 * 24)
    ) || 1
  );
  const previewDurationLabel = isSameDayStay
    ? '1 Day (Same-Day Stay)'
    : `${previewNights} ${previewNights === 1 ? 'Night' : 'Nights'}`;

  const previewBaseTariff = selectedRoomObj ? previewNights * selectedRoomObj.pricePerNight : 0;
  const previewTaxAmount = Math.round((previewBaseTariff * activeTaxPercent) / 100);
  const previewTotalWithTax = previewBaseTariff + previewTaxAmount;

  const previewPayableNow =
    form.paymentStatus === 'Paid'
      ? previewTotalWithTax
      : form.paymentStatus === 'Partial'
      ? Math.round((previewTotalWithTax * minAdvancePercent) / 100)
      : 0;

  const canImmediateCheckIn =
    hasMinimumFiftyPercentPaid(form.paymentStatus) && !isNewBookingDateLocked;

  const canSubmitNewBooking =
    Boolean(form.roomId) &&
    Boolean(selectedRoomObj) &&
    isGuestsValid &&
    !submittingBooking &&
    (guestMode === 'existing'
      ? Boolean(form.guestId)
      : Boolean(
          walkIn.firstName.trim() && walkIn.lastName.trim() && walkIn.contact.trim()
        ));

  const pendingProofBookingsCount = bookings.filter(
    (b) => b.status !== 'Cancelled' && Boolean(getPendingProofForBooking(b))
  ).length;

  const filteredBookings = bookings.filter((b) => {
    const matchesStatus =
      statusFilter === 'All'
        ? true
        : statusFilter === 'Pending Proofs'
        ? b.status !== 'Cancelled' && Boolean(getPendingProofForBooking(b))
        : b.status === statusFilter;

    const q = search.toLowerCase();
    const guestName = `${b.guest?.firstName || ''} ${b.guest?.lastName || ''}`.toLowerCase();
    const roomNum = (b.room?.roomNumber || '').toLowerCase();
    const code = (b.bookingCode || '').toLowerCase();
    return matchesStatus && (guestName.includes(q) || roomNum.includes(q) || code.includes(q));
  });

  const isBookingSameDay = (b) =>
    b.checkInDate?.split('T')[0] === b.checkOutDate?.split('T')[0];

  const isCheckoutDueOrOverdue = (booking) => {
    if (booking.status !== 'Checked-In') return false;
    const now = new Date();
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    return new Date(booking.checkOutDate) <= endOfToday;
  };

  const getStatusBadgeClass = (st) => {
    switch (st) {
      case 'Reserved':
        return styles.badgeReserved;
      case 'Checked-In':
        return styles.badgeCheckedIn;
      case 'Checked-Out':
        return styles.badgeCheckedOut;
      case 'Cancelled':
        return styles.badgeCancelled;
      default:
        return styles.badgeReserved;
    }
  };

  const currentlyIssuedKeys = Number(keyTarget?.roomKey?.cardsIssued || 1);
  const currentKeyFee = Number(keyTarget?.roomKey?.replacementFee || 0);

  const freeKeysLeft = Math.max(0, freeReissueLimit - currentlyIssuedKeys);
  const selectedQty = Number(reissueCardsCount) || 1;
  const chargeableQtyOnNext = Math.max(0, currentlyIssuedKeys + selectedQty - freeReissueLimit);
  const nextReissueChargePreview = chargeableQtyOnNext * reissueFinePkr;
  const willChargeOnNextReissue = chargeableQtyOnNext > 0;

  const checkInBillTotal = checkInTarget ? getBookingBillTotal(checkInTarget) : 0;
  const checkInPaidAmount = checkInTarget
    ? getBookingPaidAmount(checkInTarget, checkInBillTotal)
    : 0;
  const checkInBalanceDue = Math.max(0, checkInBillTotal - checkInPaidAmount);

  if (loading) return <LuxuryLoader message="Loading Reservations Desk..." />;

  return (
    <div className={styles.pageWrap}>
      <div className={styles.pageHeader}>
        <div>
          <div className={styles.eyebrow}>
            <span className={styles.eyebrowLine}></span>
            <span>Front Desk Operations</span>
          </div>
          <h1 className={styles.pageTitle}>
            Room <span>Reservations</span>
          </h1>
          <p className={styles.pageSub}>
            Verify online 50% advance payment screenshots, unlock manual check-in on arrival date, log room keys, and manage check-outs &amp; walk-in assignments.
          </p>
        </div>

        <button className={styles.primaryBtn} onClick={openCreateModal}>
          <Plus size={16} /> New Reservation
        </button>
      </div>

      {pendingProofBookingsCount > 0 && (
        <div className={styles.proofAlertBanner}>
          <div className={styles.proofAlertLeft}>
            <span className={styles.proofAlertIcon}>
              <Landmark size={17} />
            </span>
            <div>
              <strong>
                {pendingProofBookingsCount} Online 50% Advance Receipt
                {pendingProofBookingsCount === 1 ? '' : 's'} Pending Approval
              </strong>
              <span>
                Open Payment Verification to approve/reject screenshots and unlock Check-In.
              </span>
            </div>
          </div>

          <button
            type="button"
            className={styles.proofAlertBtn}
            onClick={() => navigate('/admin/payment-verification')}
          >
            <FileCheck2 size={14} /> Open Payment Verification ({pendingProofBookingsCount})
          </button>
        </div>
      )}

      <div className={styles.statsStrip}>
        <div className={styles.statCell}>
          <div>
            <div className={styles.statLabel}>Total Bookings</div>
            <div className={styles.statValue}>{stats.totalBookings}</div>
          </div>
          <div className={styles.statIconGold}><CalendarCheck size={19} /></div>
        </div>

        <div className={styles.statCell}>
          <div>
            <div className={styles.statLabel}>Upcoming Reserved</div>
            <div className={styles.statValue}>{stats.reservedCount}</div>
          </div>
          <div className={styles.statIconTeal}><Clock size={19} /></div>
        </div>

        <div className={styles.statCell}>
          <div>
            <div className={styles.statLabel}>In-House Checked-In</div>
            <div className={styles.statValue}>{stats.checkedInCount}</div>
          </div>
          <div className={styles.statIconNavy}><KeyRound size={19} /></div>
        </div>

        <div className={styles.statCell}>
          <div>
            <div className={styles.statLabel}>Collected Revenue</div>
            <div className={styles.statValue}>
              PKR {Number(stats.totalRevenue || 0).toLocaleString()}
            </div>
          </div>
          <div className={styles.statIconGold}><Wallet size={19} /></div>
        </div>
      </div>

      {feedback && <div className={styles.toastBanner}>{feedback}</div>}

      <section className={styles.directoryCard}>
        <div className={styles.directoryHeader}>
          <div className={styles.directoryTitleGroup}>
            <h2 className={styles.directoryTitle}>Booking Ledger</h2>
            <span className={styles.recordCountBadge}>
              {filteredBookings.length} of {stats.totalBookings}
            </span>
          </div>

          <div className={styles.searchWrap}>
            <Search size={15} className={styles.searchIcon} />
            <input
              type="text"
              className={styles.searchInput}
              placeholder="Search booking code, guest, or room #..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className={styles.tabsRow}>
          {['All', 'Pending Proofs', 'Reserved', 'Checked-In', 'Checked-Out', 'Cancelled'].map(
            (tab) => (
              <button
                key={tab}
                className={statusFilter === tab ? styles.tabActive : styles.tab}
                onClick={() => setStatusFilter(tab)}
              >
                <span>{tab}</span>
                {tab === 'Pending Proofs' && pendingProofBookingsCount > 0 && (
                  <span className={styles.tabCountBadge}>{pendingProofBookingsCount}</span>
                )}
              </button>
            )
          )}
        </div>

        <div className={styles.tableScroll}>
          <table className={styles.bookingsTable}>
            <thead>
              <tr>
                <th>Booking &amp; Guest</th>
                <th>Assigned Room</th>
                <th>Stay Schedule</th>
                <th>Bill &amp; Payment</th>
                <th>Status &amp; Key</th>
                <th>Front-Desk Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredBookings.length === 0 && (
                <tr>
                  <td colSpan={6} className={styles.emptyRow}>
                    {statusFilter === 'Pending Proofs'
                      ? 'No online 50% advance payment screenshots pending review right now.'
                      : 'No reservations found. Click "New Reservation" to assign a room.'}
                  </td>
                </tr>
              )}

              {filteredBookings.map((b) => {
                const isOnlineBooking = b.guestModel === 'User';
                const finalBill = getBookingBillTotal(b);
                const appliedTax =
                  b.taxPercent !== undefined && b.taxPercent !== null && Number(b.taxPercent) > 0
                    ? Number(b.taxPercent)
                    : activeTaxPercent;

                const paidAmount = getBookingPaidAmount(b, finalBill);
                const canCheckIn = hasMinimumFiftyPercentPaid(b.paymentStatus);
                const checkInLockMs =
                  b.status === 'Reserved'
                    ? getCheckInUnlockRemainingMs(b.checkInDate, nowTick)
                    : 0;
                const isCheckInDateLockedRow = checkInLockMs > 0;
                const checkoutDue = isCheckoutDueOrOverdue(b);
                const sameDayRow = isBookingSameDay(b);
                const keyFee = Number(b.roomKey?.replacementFee || 0);
                const extraSvc = Number(b.extraServicesTotal || 0);
                const totalGuestsRow = Math.max(
                  1,
                  (Number(b.adults) || 1) + (Number(b.children) || 0)
                );

                const proofsList = Array.isArray(b.paymentProofs) ? b.paymentProofs : [];
                const pendingProof = getPendingProofForBooking(b);
                const hasPendingSlip = Boolean(pendingProof) && b.status !== 'Cancelled';
                const latestProof =
                  proofsList.length > 0 ? proofsList[proofsList.length - 1] : null;
                const expiryMs =
                  isOnlineBooking &&
                  b.status === 'Reserved' &&
                  b.paymentStatus === 'Pending' &&
                  !pendingProof &&
                  b.paymentExpiresAt
                    ? Math.max(0, new Date(b.paymentExpiresAt).getTime() - nowTick)
                    : null;

                return (
                  <tr
                    key={b._id}
                    className={hasPendingSlip ? styles.rowPendingProof : ''}
                  >
                    <td>
                      <div className={styles.codeBadge}>
                        {b.bookingCode} • {isOnlineBooking ? 'Online' : 'Walk-In'}
                      </div>
                      <div className={styles.guestTitle}>
                        {b.guest?.firstName} {b.guest?.lastName}
                      </div>
                      <div className={styles.subText}>{b.guest?.contact}</div>
                    </td>

                    <td>
                      <div className={styles.roomTag}>
                        {b.room
                          ? `Room ${b.room.roomNumber} • Floor ${b.room.floor || 1} (${b.room.type})`
                          : 'Room Removed'}
                      </div>
                      <div className={styles.subText}>
                        {totalGuestsRow} {totalGuestsRow === 1 ? 'Guest' : 'Guests'}
                      </div>
                    </td>

                    <td>
                      <div className={styles.dateRange}>
                        {formatDate(b.checkInDate)} → {formatDate(b.checkOutDate)}
                      </div>
                      <div className={styles.subText}>
                        {sameDayRow
                          ? '1 Day (Same-Day Stay)'
                          : `${b.nights} ${b.nights === 1 ? 'Night' : 'Nights'}`}
                      </div>
                      {isCheckInDateLockedRow && !canCheckIn && (
                        <div
                          className={styles.checkInLockTimerTag}
                          title={`Manual Check-In unlocks on ${formatDate(b.checkInDate)} at 12:00 AM`}
                        >
                          <Lock size={10} /> Opens {formatShortDate(b.checkInDate)} ·{' '}
                          {formatCheckInUnlockTimer(checkInLockMs)}
                        </div>
                      )}
                      {checkoutDue && (
                        <div className={styles.checkoutDueTag}>
                          <AlertTriangle size={12} /> Check-Out Due
                        </div>
                      )}
                      {expiryMs !== null && (
                        <div className={styles.expiryMiniTag}>
                          <Clock size={11} /> Expires in {formatCountdown(expiryMs)}
                        </div>
                      )}
                    </td>

                    <td>
                      <div className={styles.amountText}>
                        PKR {Number(finalBill).toLocaleString()}
                      </div>
                      <div className={styles.billSubLine}>
                        Paid: PKR {Number(paidAmount).toLocaleString()} · {appliedTax}% GST
                      </div>
                      {extraSvc > 0 && (
                        <div className={styles.extraServiceTag}>
                          Services: +PKR {extraSvc.toLocaleString()}
                        </div>
                      )}
                      {keyFee > 0 && (
                        <div className={styles.keyFineTag}>
                          Key Fine: +PKR {keyFee.toLocaleString()}
                        </div>
                      )}

                      {isOnlineBooking && b.status === 'Reserved' && b.paymentStatus === 'Pending' ? (
                        <div className={styles.onlinePayMeta}>
                          {hasPendingSlip ? (
                            <button
                              type="button"
                              className={styles.slipUploadedChip}
                              title="Open Payment Verification page to review screenshot"
                              onClick={() => handleGoToPaymentVerification(b)}
                            >
                              <span className={styles.slipPulseDot} />
                              <span>
                                50% Slip · PKR{' '}
                                {Number(pendingProof.claimedAmount || 0).toLocaleString()}
                              </span>
                            </button>
                          ) : latestProof?.status === 'Rejected' ? (
                            <button
                              type="button"
                              className={styles.slipRejectedChip}
                              onClick={() => handleGoToPaymentVerification(b)}
                            >
                              50% Slip Rejected · View
                            </button>
                          ) : (
                            <span className={styles.onlinePayBadgePending}>
                              Awaiting {minAdvancePercent}% Slip
                            </span>
                          )}
                        </div>
                      ) : (
                        <select
                          className={styles.paymentSelect}
                          value={b.paymentStatus}
                          onChange={(e) =>
                            handleBookingUpdate(b._id, { paymentStatus: e.target.value })
                          }
                        >
                          <option value="Pending">Pending (0%)</option>
                          <option value="Partial">Partial (50%)</option>
                          <option value="Paid">Paid (100%)</option>
                        </select>
                      )}
                    </td>

                    <td>
                      <div className={styles.statusStack}>
                        <span className={getStatusBadgeClass(b.status)}>{b.status}</span>

                        {b.status === 'Checked-In' && b.roomKey?.status === 'Active' && (
                          <button
                            type="button"
                            onClick={() => handleOpenKeyModal(b)}
                            title="Log Lost / Spare Room Key"
                            className={styles.activeKeyChip}
                          >
                            <KeyRound size={11} />
                            {b.roomKey.cardsIssued || 1} Key(s) · Room {b.room?.roomNumber}
                          </button>
                        )}

                        {b.status === 'Checked-Out' && b.roomKey?.cardCode && (
                          <span className={styles.returnedKeyChip}>
                            <KeyRound size={11} /> Keys Returned
                          </span>
                        )}

                        {b.status === 'Cancelled' && b.cancellationReason && (
                          <div className={styles.cancelReasonText}>
                            {b.cancellationReason}
                          </div>
                        )}
                      </div>
                    </td>

                    <td>
                      <div className={styles.actionGroup}>
                        {b.status === 'Reserved' && (
                          <>
                            {canCheckIn ? (
                              isCheckInDateLockedRow ? (
                                <button
                                  type="button"
                                  className={styles.dateLockedCheckInBtn}
                                  disabled
                                  title={`Manual Check-In unlocks on ${formatDate(
                                    b.checkInDate
                                  )} at 12:00 AM`}
                                >
                                  <span className={styles.dateLockedTop}>
                                    <Lock size={11} />
                                    <span>Check-In · {formatShortDate(b.checkInDate)}</span>
                                  </span>
                                  <span className={styles.dateLockedTimer}>
                                    <Clock size={10} />
                                    <span>{formatCheckInUnlockTimer(checkInLockMs)}</span>
                                  </span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className={styles.checkInBtn}
                                  title="Check In & Hand Over Room Keys"
                                  onClick={() => handleOpenCheckInModal(b)}
                                >
                                  <LogIn size={13} /> Check In
                                </button>
                              )
                            ) : isOnlineBooking ? (
                              <button
                                type="button"
                                className={styles.verifyActionBtn}
                                title="Open Payment Verification page to review/verify 50% payment"
                                onClick={() => handleGoToPaymentVerification(b)}
                              >
                                <FileCheck2 size={13} /> Verify Payment
                              </button>
                            ) : (
                              <button
                                type="button"
                                className={styles.lockedCheckInBtn}
                                disabled
                                title={
                                  isCheckInDateLockedRow
                                    ? `Requires ${minAdvancePercent}% payment & Check-In unlocks on ${formatDate(b.checkInDate)}`
                                    : `Complete at least ${minAdvancePercent}% payment to unlock Check-In`
                                }
                              >
                                <Clock size={12} /> {minAdvancePercent}% Req.
                              </button>
                            )}

                            <div className={styles.iconCluster}>
                              <button
                                type="button"
                                className={styles.iconBtn}
                                title="Guest Bill & Additional Services"
                                onClick={() => handleOpenFolioModal(b)}
                              >
                                <Receipt size={14} />
                              </button>
                              <button
                                type="button"
                                className={styles.iconBtn}
                                title="Reassign Room"
                                onClick={() => openReassignModal(b)}
                              >
                                <ArrowLeftRight size={14} />
                              </button>
                              <button
                                type="button"
                                className={styles.cancelBtn}
                                title="Cancel Reservation"
                                onClick={() => handleBookingUpdate(b._id, { status: 'Cancelled' })}
                              >
                                <XCircle size={14} />
                              </button>
                            </div>
                          </>
                        )}

                        {b.status === 'Checked-In' && (
                          <>
                            <button
                              type="button"
                              className={styles.checkOutBtn}
                              title="Generate Final Checkout Bill, Settle Balance & Check Out Guest"
                              onClick={() => handleOpenCheckoutBillModal(b)}
                            >
                              <CheckOutIcon size={13} /> Bill &amp; Check Out
                            </button>

                            <div className={styles.iconCluster}>
                              <button
                                type="button"
                                className={styles.iconBtn}
                                title="Add Food / Laundry / Room Services"
                                onClick={() => handleOpenFolioModal(b)}
                              >
                                <Receipt size={14} />
                              </button>
                              <button
                                type="button"
                                className={`${styles.iconBtn} ${styles.iconBtnKey}`}
                                title="Log Lost / Spare Room Key"
                                onClick={() => handleOpenKeyModal(b)}
                              >
                                <KeyRound size={14} />
                              </button>
                              <button
                                type="button"
                                className={styles.iconBtn}
                                title="Extend Stay Dates"
                                onClick={() => openExtendModal(b)}
                              >
                                <CalendarPlus size={14} />
                              </button>
                              <button
                                type="button"
                                className={styles.iconBtn}
                                title="Shift / Reassign Room"
                                onClick={() => openReassignModal(b)}
                              >
                                <ArrowLeftRight size={14} />
                              </button>
                            </div>
                          </>
                        )}

                        {b.status === 'Checked-Out' && (
                          <div className={styles.iconCluster}>
                            {proofsList.length > 0 && (
                              <button
                                type="button"
                                className={styles.iconBtn}
                                title="Open Payment Verification"
                                onClick={() => handleGoToPaymentVerification(b)}
                              >
                                <ImageIcon size={14} />
                              </button>
                            )}
                            <button
                              type="button"
                              className={styles.iconBtn}
                              title="View / Print Final Paid Invoice"
                              onClick={() => handleOpenFolioModal(b)}
                            >
                              <Receipt size={14} />
                            </button>
                            <span className={styles.closedText}>Closed</span>
                          </div>
                        )}

                        {b.status === 'Cancelled' && (
                          <span className={styles.closedText}>Cancelled</span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* ==================== FRONT-DESK CHECK-IN & KEY HAND-OVER MODAL ==================== */}
      {checkInTarget && (
        <div
          className={styles.modalOverlay}
          role="dialog"
          aria-modal="true"
          onClick={() => !checkingInLoading && setCheckInTarget(null)}
        >
          <div className={styles.smallModalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div>
                <div className={styles.modalEyebrow}>
                  Front-Desk Check-In • {checkInTarget.bookingCode}
                </div>
                <h3>Confirm Check-In &amp; Key Hand-Over</h3>
              </div>
              <button
                type="button"
                className={styles.closeBtn}
                disabled={checkingInLoading}
                onClick={() => setCheckInTarget(null)}
              >
                <X size={20} />
              </button>
            </div>

            <div className={styles.infoGrid2}>
              <div className={styles.infoTile}>
                <div className={styles.infoTileLabel}>
                  <User size={12} /> Guest
                </div>
                <div className={styles.infoTileValue}>
                  {checkInTarget.guest?.firstName} {checkInTarget.guest?.lastName}
                </div>
                <div className={styles.infoTileSub}>
                  {checkInTarget.guest?.contact || '—'}
                </div>
              </div>

              <div className={styles.infoTile}>
                <div className={styles.infoTileLabel}>
                  <Building2 size={12} /> Room &amp; Key Slot
                </div>
                <div className={styles.infoTileValue}>
                  Room {checkInTarget.room?.roomNumber} (Floor {checkInTarget.room?.floor || 1})
                </div>
                <div className={styles.infoTileSubTeal}>
                  Rack Key #{checkInTarget.room?.roomNumber} • {checkInTarget.room?.type}
                </div>
              </div>

              <div className={styles.infoTile}>
                <div className={styles.infoTileLabel}>
                  <Calendar size={12} /> Stay Dates
                </div>
                <div className={styles.infoTileValue}>
                  {formatDate(checkInTarget.checkInDate)} → {formatDate(checkInTarget.checkOutDate)}
                </div>
                <div className={styles.infoTileSub}>
                  {checkInTarget.nights} {checkInTarget.nights === 1 ? 'Night' : 'Nights'}
                </div>
              </div>

              <div className={styles.infoTile}>
                <div className={styles.infoTileLabel}>
                  <ShieldCheck size={12} /> Advance Status
                </div>
                <div className={`${styles.infoTileValue} ${styles.infoTileValueTeal}`}>
                  PKR {checkInPaidAmount.toLocaleString()} ({checkInTarget.paymentStatus})
                </div>
                <div className={styles.infoTileSub}>
                  {checkInBalanceDue > 0
                    ? `Remaining at Check-Out: PKR ${checkInBalanceDue.toLocaleString()}`
                    : 'Paid in full'}
                </div>
              </div>
            </div>

            <div className={styles.modalField}>
              <label>Physical Room Keys / Cards Handed Over at Desk</label>
              <select
                value={cardsToIssue}
                onChange={(e) => setCardsToIssue(Number(e.target.value))}
                disabled={checkingInLoading}
              >
                <option value={1}>1 Physical Room Key / Card</option>
                <option value={2}>2 Physical Room Keys / Cards</option>
                <option value={3}>3 Physical Room Keys / Cards</option>
              </select>
            </div>

            <div className={styles.goldNoticeBox}>
              Room <strong>#{checkInTarget.room?.roomNumber}</strong> will be marked{' '}
              <strong>Occupied</strong> and <strong>{cardsToIssue} physical key(s)</strong> will be
              logged under this reservation until check-out.
            </div>

            <div className={styles.modalActionsRow}>
              <button
                type="button"
                disabled={checkingInLoading}
                onClick={() => setCheckInTarget(null)}
                className={styles.secondaryCancelBtn}
              >
                Cancel
              </button>
              <button
                type="button"
                className={`${styles.primaryBtn} ${styles.flex1}`}
                disabled={checkingInLoading}
                onClick={handleConfirmCheckInAndIssueKey}
              >
                <KeyRound size={15} />
                {checkingInLoading
                  ? 'Confirming Check-In...'
                  : 'Confirm Check-In & Hand Over Keys'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== RESERVE & ASSIGN ROOM MODAL ==================== */}
      {showNewModal && (
        <div className={styles.modalOverlay} role="dialog" aria-modal="true">
          <div
            className={`${styles.modalCard} ${
              guestMode === 'walkin' ? styles.modalCardWide : ''
            }`}
          >
            <div className={styles.modalHeader}>
              <div>
                <div className={styles.modalEyebrow}>Front-Desk Assignment</div>
                <h3>Reserve &amp; Assign Room</h3>
              </div>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setShowNewModal(false)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateBooking}>
              <div className={styles.guestModeToggle}>
                <button
                  type="button"
                  className={`${styles.guestModeBtn} ${
                    guestMode === 'existing' ? styles.guestModeBtnActive : ''
                  }`}
                  onClick={() => handleSwitchGuestMode('existing')}
                >
                  <Users size={14} />
                  <span>Existing Guest ({guests.length})</span>
                </button>
                <button
                  type="button"
                  className={`${styles.guestModeBtn} ${
                    guestMode === 'walkin' ? styles.guestModeBtnActive : ''
                  }`}
                  onClick={() => handleSwitchGuestMode('walkin')}
                >
                  <UserPlus size={14} />
                  <span>New Walk-In Guest</span>
                </button>
              </div>

              {guestMode === 'existing' ? (
                <div className={styles.modalField}>
                  <label>Select Guest — Walk-In or Registered</label>
                  <select
                    required
                    value={form.guestId}
                    onChange={(e) => handleGuestSelect(e.target.value)}
                  >
                    <option value="">-- Choose Guest --</option>
                    {guests.map((g) => (
                      <option key={`${g.guestModel}-${g._id}`} value={g._id}>
                        {g.firstName} {g.lastName} ({g.contact}) — [{g.accountType || 'Walk-In'}]
                      </option>
                    ))}
                  </select>
                  {selectedGuestObj && (
                    <div className={styles.prefHint}>
                      <strong>
                        {selectedGuestObj.firstName} {selectedGuestObj.lastName}
                      </strong>{' '}
                      ({selectedGuestObj.accountType || 'Walk-In'}) • Contact:{' '}
                      <strong>{selectedGuestObj.contact}</strong>
                      {selectedGuestObj.cnic ? ` • CNIC: ${selectedGuestObj.cnic}` : ''}
                      {selectedGuestObj.email ? ` • ${selectedGuestObj.email}` : ''}
                      {(selectedGuestObj.city || selectedGuestObj.country) && (
                        <>
                          {' '}
                          •{' '}
                          {[selectedGuestObj.city, selectedGuestObj.country]
                            .filter(Boolean)
                            .join(', ')}
                        </>
                      )}
                      {selectedGuestObj.preferences && (
                        <>
                          {' '}
                          | Pref: <strong>{selectedGuestObj.preferences.roomType || 'Any'}</strong> /{' '}
                          <strong>{selectedGuestObj.preferences.bedType || 'Any Bed'}</strong> /{' '}
                          <strong>{selectedGuestObj.preferences.floor || 'Any Floor'}</strong>
                        </>
                      )}
                      {selectedGuestObj.notes && (
                        <div className={styles.prefStaffNote}>
                          Staff Note: {selectedGuestObj.notes}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className={styles.walkInPanel}>
                  <div className={styles.walkInSectionTitle}>Identity Details</div>
                  <div className={styles.modalGrid}>
                    <div className={styles.modalField}>
                      <label>First Name *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Ali"
                        value={walkIn.firstName}
                        onChange={(e) => setWalkIn({ ...walkIn, firstName: e.target.value })}
                      />
                    </div>
                    <div className={styles.modalField}>
                      <label>Last Name *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Raza"
                        value={walkIn.lastName}
                        onChange={(e) => setWalkIn({ ...walkIn, lastName: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className={styles.modalGrid3}>
                    <div className={styles.modalField}>
                      <label>CNIC Number</label>
                      <input
                        type="text"
                        maxLength={15}
                        placeholder="XXXXX-XXXXXXX-X"
                        value={walkIn.cnic}
                        onChange={(e) =>
                          setWalkIn({ ...walkIn, cnic: formatCnicInput(e.target.value) })
                        }
                      />
                    </div>
                    <div className={styles.modalField}>
                      <label>Date of Birth</label>
                      <input
                        type="date"
                        value={walkIn.dateOfBirth}
                        onChange={(e) => setWalkIn({ ...walkIn, dateOfBirth: e.target.value })}
                      />
                    </div>
                    <div className={styles.modalField}>
                      <label>Gender</label>
                      <select
                        value={walkIn.gender}
                        onChange={(e) => setWalkIn({ ...walkIn, gender: e.target.value })}
                      >
                        <option value="">Not set</option>
                        <option value="male">Male</option>
                        <option value="female">Female</option>
                        <option value="other">Other</option>
                      </select>
                    </div>
                  </div>

                  <div className={styles.walkInSectionTitle}>Contact &amp; Location</div>
                  <div className={styles.modalGrid}>
                    <div className={styles.modalField}>
                      <label>Contact Number *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. 0300-1234567"
                        value={walkIn.contact}
                        onChange={(e) => setWalkIn({ ...walkIn, contact: e.target.value })}
                      />
                    </div>
                    <div className={styles.modalField}>
                      <label>Email Address (Optional)</label>
                      <input
                        type="email"
                        placeholder="e.g. guest@email.com"
                        value={walkIn.email}
                        onChange={(e) => setWalkIn({ ...walkIn, email: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className={styles.modalGrid3}>
                    <div className={styles.modalField}>
                      <label>Country</label>
                      <div className={styles.countryWrap}>
                        {walkInFlag && (
                          <span className={styles.countryFlag}>{walkInFlag}</span>
                        )}
                        <input
                          type="text"
                          placeholder="e.g. Pakistan"
                          value={walkIn.country}
                          onChange={(e) => setWalkIn({ ...walkIn, country: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className={styles.modalField}>
                      <label>City</label>
                      <input
                        type="text"
                        placeholder="e.g. Karachi"
                        value={walkIn.city}
                        onChange={(e) => setWalkIn({ ...walkIn, city: e.target.value })}
                      />
                    </div>

                    <div className={styles.modalField}>
                      <label>Language</label>
                      <input
                        type="text"
                        placeholder="e.g. Urdu, English"
                        value={walkIn.language}
                        onChange={(e) => setWalkIn({ ...walkIn, language: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className={styles.modalField}>
                    <label>Full Address</label>
                    <input
                      type="text"
                      placeholder="Street, Area, City"
                      value={walkIn.address}
                      onChange={(e) => setWalkIn({ ...walkIn, address: e.target.value })}
                    />
                  </div>

                  <div className={styles.walkInSectionTitle}>Suite Amenities &amp; Staff Notes</div>
                  <div className={styles.modalField}>
                    <label>Suite Amenities</label>
                    <div className={styles.amenityPickerRow}>
                      {SUITE_AMENITIES.map((am) => {
                        const active = walkIn.amenities.includes(am);
                        return (
                          <button
                            key={am}
                            type="button"
                            className={`${styles.amenityPillBtn} ${
                              active ? styles.amenityPillBtnActive : ''
                            }`}
                            onClick={() => toggleWalkInAmenity(am)}
                          >
                            {am}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className={styles.modalField} style={{ marginBottom: 0 }}>
                    <label>Staff Notes</label>
                    <textarea
                      rows={2}
                      placeholder="Private notes (staff only)..."
                      value={walkIn.notes}
                      onChange={(e) => setWalkIn({ ...walkIn, notes: e.target.value })}
                    />
                  </div>
                </div>
              )}

              <div className={styles.walkInSectionTitle} style={{ marginTop: 6 }}>
                Room &amp; Stay Details
              </div>

              <div className={styles.modalGrid}>
                <div className={styles.modalField}>
                  <label>Check-In Date</label>
                  <input
                    type="date"
                    required
                    value={form.checkInDate}
                    onChange={(e) => {
                      const nextIn = e.target.value;
                      const nextDateLocked = getCheckInUnlockRemainingMs(nextIn) > 0;
                      setForm((prev) => ({
                        ...prev,
                        checkInDate: nextIn,
                        checkOutDate:
                          prev.checkOutDate && prev.checkOutDate < nextIn
                            ? nextIn
                            : prev.checkOutDate,
                        immediateCheckIn: nextDateLocked ? false : prev.immediateCheckIn,
                      }));
                    }}
                  />
                </div>

                <div className={styles.modalField}>
                  <label>Check-Out Date</label>
                  <input
                    type="date"
                    required
                    min={form.checkInDate}
                    value={form.checkOutDate}
                    onChange={(e) => setForm({ ...form, checkOutDate: e.target.value })}
                  />
                </div>
              </div>

              <div className={styles.modalGrid}>
                <div className={styles.modalField}>
                  <label>Room Category</label>
                  <select
                    value={roomTypeFilter}
                    onChange={(e) => handleRoomCategoryChange(e.target.value)}
                  >
                    <option value="All">All Suite Categories</option>
                    {ROOM_CATEGORY_OPTIONS.map((cat) => (
                      <option key={cat.value} value={cat.value}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className={styles.modalField}>
                  <label>Guests</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    placeholder="e.g. 2"
                    className={!isGuestsValid && form.guestsCount !== '' ? styles.inputError : ''}
                    value={form.guestsCount}
                    onChange={(e) => handleGuestsInput(e.target.value)}
                  />
                </div>
              </div>

              <div className={styles.modalGrid}>
                <div className={styles.modalField}>
                  <label>Select Floor (1 – 20)</label>
                  <select
                    value={floorFilter}
                    onChange={(e) => setFloorFilter(e.target.value)}
                  >
                    <option value="All">All Floors (1 – 20)</option>
                    {FLOORS_LIST.map((f) => {
                      const info = floorSummary.find((item) => item.floor === f);
                      const count = info ? info.availableCount : 0;
                      return (
                        <option key={f} value={String(f)}>
                          Floor {f} — {count > 0 ? `${count} Room(s) Available` : 'Not Available'}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className={styles.modalField}>
                  <label>Payment Status</label>
                  <select
                    value={form.paymentStatus}
                    onChange={(e) => {
                      const nextPay = e.target.value;
                      setForm((prev) => ({
                        ...prev,
                        paymentStatus: nextPay,
                        immediateCheckIn:
                          hasMinimumFiftyPercentPaid(nextPay) && !isNewBookingDateLocked
                            ? prev.immediateCheckIn
                            : false,
                      }));
                    }}
                  >
                    <option value="Pending">Pending (PKR 0)</option>
                    <option value="Partial">Partial (50% Advance)</option>
                    <option value="Paid">Paid (100% Full)</option>
                  </select>
                </div>
              </div>

              {floorFilter !== 'All' && !checkingAvail && (
                availableRooms.length > 0 ? (
                  <div className={styles.floorBannerOk}>
                    Floor {floorFilter} is available — {availableRooms.length} room(s) ready.
                  </div>
                ) : (
                  <div className={styles.floorBannerErr}>
                    No rooms available on Floor {floorFilter} for these dates. Please choose another floor.
                  </div>
                )
              )}

              <div className={styles.modalField}>
                <label>
                  Available Rooms{' '}
                  {floorFilter !== 'All' ? `on Floor ${floorFilter}` : '(All Floors)'} (
                  {checkingAvail ? 'Checking...' : `${availableRooms.length} available`})
                </label>
                <RoomPhotoDropdown
                  rooms={availableRooms}
                  value={form.roomId}
                  taxPercent={activeTaxPercent}
                  disabled={checkingAvail}
                  emptyLabel={
                    checkingAvail
                      ? 'Checking available suites...'
                      : roomTypeFilter !== 'All'
                      ? `No ${roomTypeFilter} rooms available for these dates`
                      : 'No rooms available for selected dates'
                  }
                  onChange={handleRoomSelect}
                />
              </div>

              <div className={styles.modalField}>
                <label>Booking Notes / Special Requests</label>
                <input
                  type="text"
                  placeholder="Special requests or booking notes..."
                  value={form.specialNotes}
                  onChange={(e) => setForm({ ...form, specialNotes: e.target.value })}
                />
              </div>

              <label
                className={`${styles.checkboxRow} ${
                  !canImmediateCheckIn ? styles.checkboxRowDisabled : ''
                } ${isNewBookingDateLocked ? styles.checkboxRowLocked : ''}`}
              >
                <input
                  type="checkbox"
                  disabled={!canImmediateCheckIn}
                  checked={canImmediateCheckIn && form.immediateCheckIn}
                  onChange={(e) => setForm({ ...form, immediateCheckIn: e.target.checked })}
                />
                {isNewBookingDateLocked ? (
                  <span className={styles.checkboxLockContent}>
                    <Lock size={13} />
                    <span>
                      Check-In unlocks on <strong>{formatShortDate(form.checkInDate)}</strong> (12:00 AM)
                    </span>
                    <span className={styles.modalTimerBadge}>
                      <Clock size={11} /> {formatCheckInUnlockTimer(newBookingCheckInLockMs)}
                    </span>
                  </span>
                ) : (
                  <span>
                    {canImmediateCheckIn
                      ? 'Check in guest immediately (marks room Occupied & logs room keys)'
                      : 'Check in guest immediately (Select Partial 50% or Paid 100% first)'}
                  </span>
                )}
              </label>

              {selectedRoomObj && (
                <div className={styles.summaryStrip}>
                  <div>
                    <span>
                      Total ({previewDurationLabel} + {activeTaxPercent}% GST)
                    </span>
                    <strong>PKR {previewTotalWithTax.toLocaleString()}</strong>
                    <div className={styles.summarySubNote}>
                      Base: PKR {previewBaseTariff.toLocaleString()} + Tax: PKR{' '}
                      {previewTaxAmount.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <span>Collected Now ({form.paymentStatus})</span>
                    <strong>PKR {previewPayableNow.toLocaleString()}</strong>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={!canSubmitNewBooking}
                className={`${styles.primaryBtn} ${styles.fullWidth}`}
              >
                {submittingBooking ? 'Assigning Room...' : 'Confirm Room Assignment'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Extend Stay Modal */}
      {extendTarget && (
        <div className={styles.modalOverlay} role="dialog" aria-modal="true">
          <div className={styles.smallModalCard}>
            <div className={styles.modalHeader}>
              <h3>Extend Stay ({extendTarget.bookingCode})</h3>
              <button className={styles.closeBtn} onClick={() => setExtendTarget(null)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleExtendSubmit}>
              <p className={styles.reassignInfo}>
                Extending stay for{' '}
                <strong>
                  {extendTarget.guest?.firstName} {extendTarget.guest?.lastName}
                </strong>{' '}
                in <strong>Room {extendTarget.room?.roomNumber}</strong> (Current Check-Out:{' '}
                <strong>{formatDate(extendTarget.checkOutDate)}</strong>):
              </p>

              <div className={styles.modalField}>
                <label>New Check-Out Date</label>
                <input
                  type="date"
                  required
                  min={extendTarget.checkOutDate.split('T')[0]}
                  value={newCheckOutDate}
                  onChange={(e) => setNewCheckOutDate(e.target.value)}
                />
              </div>

              <button type="submit" className={`${styles.primaryBtn} ${styles.fullWidth}`}>
                Update Stay Dates &amp; Tariff
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Reassign Room Modal */}
      {reassignTarget && (
        <div className={styles.modalOverlay} role="dialog" aria-modal="true">
          <div className={styles.smallModalCard}>
            <div className={styles.modalHeader}>
              <h3>Reassign Room ({reassignTarget.bookingCode})</h3>
              <button className={styles.closeBtn} onClick={() => setReassignTarget(null)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleReassignSubmit}>
              <p className={styles.reassignInfo}>
                Moving{' '}
                <strong>
                  {reassignTarget.guest?.firstName} {reassignTarget.guest?.lastName}
                </strong>{' '}
                ({Math.max(1, (Number(reassignTarget.adults) || 1) + (Number(reassignTarget.children) || 0))}{' '}
                Guest(s)) from <strong>Room {reassignTarget.room?.roomNumber}</strong> to another
                available room:
              </p>

              <div className={styles.modalField}>
                <label>Select New Room</label>
                <RoomPhotoDropdown
                  rooms={reassignRooms}
                  value={selectedNewRoomId}
                  taxPercent={activeTaxPercent}
                  emptyLabel="No other rooms available for these dates"
                  onChange={(nextRoomId) => setSelectedNewRoomId(nextRoomId)}
                />
              </div>

              <button
                type="submit"
                disabled={!selectedNewRoomId}
                className={`${styles.primaryBtn} ${styles.fullWidth}`}
              >
                Confirm Room Change
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ==================== KEY HAND-OVER & LOST KEY LOG MODAL ==================== */}
      {keyTarget && (
        <div
          className={styles.modalOverlay}
          role="dialog"
          aria-modal="true"
          onClick={() => !reissuingKey && setKeyTarget(null)}
        >
          <div className={styles.smallModalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div>
                <div className={styles.modalEyebrow}>
                  Reception Key Rack • Room #{keyTarget.room?.roomNumber}
                </div>
                <h3>Room Key Hand-Over Log</h3>
              </div>
              <button
                type="button"
                className={styles.closeBtn}
                disabled={reissuingKey}
                onClick={() => setKeyTarget(null)}
              >
                <X size={20} />
              </button>
            </div>

            <div className={styles.keyLogBox}>
              <div className={styles.keyLogRow}>
                <span className={styles.keyLogLabel}>Room &amp; Floor:</span>
                <strong className={styles.keyLogValue}>
                  Room {keyTarget.room?.roomNumber} (Floor {keyTarget.room?.floor || 1})
                </strong>
              </div>
              <div className={styles.keyLogRow}>
                <span className={styles.keyLogLabel}>Occupied By:</span>
                <strong className={styles.keyLogValue}>
                  {keyTarget.guest?.firstName} {keyTarget.guest?.lastName} ({keyTarget.bookingCode})
                </strong>
              </div>
              <div className={styles.keyLogRow}>
                <span className={styles.keyLogLabel}>Keys Currently Issued:</span>
                <strong className={styles.keyLogValueTeal}>
                  {currentlyIssuedKeys} Physical Key(s)
                </strong>
              </div>
              <div className={styles.keyLogRow}>
                <span className={styles.keyLogLabel}>Return Due Date:</span>
                <strong className={styles.keyLogValue}>
                  {formatDate(keyTarget.roomKey?.expiresAt || keyTarget.checkOutDate)} (12:00 PM)
                </strong>
              </div>
            </div>

            <div
              className={
                freeKeysLeft === 0 ? styles.keyPolicyBannerWarn : styles.keyPolicyBannerOk
              }
            >
              <span>
                {freeKeysLeft === 0
                  ? `All ${freeReissueLimit} Free Key(s) Used • Lost key fine: PKR ${reissueFinePkr.toLocaleString()}/key`
                  : `Free Spare/Lost Key Replacements Left: ${freeKeysLeft} of ${freeReissueLimit}`}
              </span>
              {currentKeyFee > 0 && (
                <span className={styles.finePillBadge}>
                  Added to Bill: PKR {currentKeyFee.toLocaleString()}
                </span>
              )}
            </div>

            {reissueSuccessFlash && (
              <div className={styles.keySuccessFlash}>
                <CheckCircle2 size={15} /> {reissueSuccessFlash}
              </div>
            )}

            <div className={styles.modalField}>
              <label>Issue Spare / Replacement Key (If Guest Lost Key)</label>
              <div className={styles.keyReissueRow}>
                <select
                  value={reissueCardsCount}
                  onChange={(e) => setReissueCardsCount(Number(e.target.value))}
                  disabled={reissuingKey}
                  className={styles.keyQtySelect}
                >
                  <option value={1}>1 Key</option>
                  <option value={2}>2 Keys</option>
                  <option value={3}>3 Keys</option>
                </select>

                <button
                  type="button"
                  className={`${styles.primaryBtn} ${styles.flex1} ${
                    willChargeOnNextReissue ? styles.primaryBtnDanger : ''
                  }`}
                  disabled={reissuingKey}
                  onClick={() => handleReissueKey(keyTarget._id)}
                >
                  <KeyRound size={14} />
                  {reissuingKey
                    ? 'Logging...'
                    : willChargeOnNextReissue
                    ? `Issue Spare Key (+PKR ${nextReissueChargePreview.toLocaleString()})`
                    : `Issue Spare Key (Free ${freeKeysLeft}/${freeReissueLimit})`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

  
      {billingTarget && (
        <BillingFolioModal
          booking={billingTarget}
          mode={billingMode}
          onClose={() => setBillingTarget(null)}
          onUpdated={fetchBookingsAndGuests}
          onCheckoutSuccess={(msg) => showToast(msg)}
        />
      )}
    </div>
  );
};

export default Reservations;
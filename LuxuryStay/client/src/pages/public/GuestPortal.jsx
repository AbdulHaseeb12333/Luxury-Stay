import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router';
import {
  ArrowUpRight,
  ArrowRight,
  LogOut,
  LayoutDashboard,
  CalendarCheck,
  Calendar,
  User,
  Lock,
  Save,
  KeyRound,
  BedDouble,
  Clock,
  CheckCircle2,
  XCircle,
  Sparkles,
  Wallet,
  Receipt,
  X,
  Users,
  MapPin,
  Phone,
  Mail,
  ShieldCheck,
  Search,
  Eye,
  EyeOff,
  Printer,
  RotateCcw,
  Building2,
  FileText,
  Crown,
  UtensilsCrossed,
  AlertCircle,
  Wrench,
  Star,
  Globe,
  Home,
  Car,
  Landmark,
  Upload,
  Copy,
  Check,
  Image as ImageIcon,
  Loader2,
  ZoomIn,
  ZoomOut,
  ExternalLink,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import InvoiceModal from '../../components/admin/InvoiceModal';
import GuestRoomCareHub from '../../components/guests/GuestRoomCareHub';
import GuestConciergeHub from '../../components/guests/GuestConciergeHub';
import GuestFeedbackModal from '../../components/guests/GuestFeedbackModal';
import GuestNotificationBell from '../../components/guests/GuestNotificationBell';
import styles from '../../styles/GuestPortal.module.css';

const API_ORIGIN = (
  import.meta.env?.VITE_API_URL || 'http://localhost:5000/api'
).replace(/\/api\/?$/, '');

const FALLBACK_ROOM_IMAGE =
  'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1000&q=85';

const DEFAULT_HOTEL_TAX_PERCENT = 15;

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
  if (!path) return FALLBACK_ROOM_IMAGE;
  return path.startsWith('http') ? path : `${API_ORIGIN}${path}`;
};

const toProofUrl = (path) => {
  if (!path) return '';
  return path.startsWith('http') ? path : `${API_ORIGIN}${path}`;
};

const formatDate = (d) =>
  d
    ? new Date(d).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '—';

const formatDateTime = (d) =>
  d
    ? new Date(d).toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';

const formatDayName = (d) =>
  d
    ? new Date(d).toLocaleDateString('en-US', {
        weekday: 'short',
      })
    : '';

const formatCountdown = (ms) => {
  if (ms <= 0) return '00:00:00';
  const totalSec = Math.floor(ms / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, '0')).join(':');
};

const isRoomServiceEligible = (booking) => {
  if (!booking?.room) return false;
  const roomType = String(booking.room.type || '').trim().toLowerCase();
  if (roomType === 'solo' || roomType === 'solo sanctuary') return false;
  if (Array.isArray(booking.room.amenities) && booking.room.amenities.length > 0) {
    return booking.room.amenities.some(
      (item) => String(item || '').trim().toLowerCase() === 'room service'
    );
  }
  return true;
};

const computeInvoiceFinancials = (
  b,
  defaultTax = DEFAULT_HOTEL_TAX_PERCENT,
  minAdvancePercent = 50
) => {
  const roomCharges = Number(b?.totalAmount || 0);
  const keyFine = Number(b?.roomKey?.replacementFee || 0);
  const servicesList = (Array.isArray(b?.serviceCharges) ? b.serviceCharges : []).filter(
    (item) => String(item.category || '').toLowerCase() !== 'airport transfer'
  );
  const servicesTotal = servicesList.reduce((sum, item) => sum + (Number(item.total) || 0), 0);

  const taxPercent =
    b?.taxPercent !== undefined && b?.taxPercent !== null && Number(b.taxPercent) > 0
      ? Number(b.taxPercent)
      : defaultTax;

  const subtotal = roomCharges + keyFine + servicesTotal;
  const taxAmount = Math.round((subtotal * taxPercent) / 100);
  const discountAmount = Math.max(0, Number(b?.discountAmount || 0));
  const grandTotal = Math.max(0, subtotal + taxAmount - discountAmount);

  const initialRoomBillWithTax = roomCharges + Math.round((roomCharges * taxPercent) / 100);
  const minAdvanceAmount = Math.round((grandTotal * Number(minAdvancePercent || 50)) / 100);
  const verifiedPaid = Math.max(0, Number(b?.verifiedPaidAmount || 0));

  const paidAmount =
    b?.paymentStatus === 'Paid'
      ? grandTotal
      : b?.paymentStatus === 'Partial'
      ? verifiedPaid > 0
        ? Math.min(grandTotal, verifiedPaid)
        : Math.round((initialRoomBillWithTax * Number(minAdvancePercent || 50)) / 100)
      : 0;

  const balanceDue = Math.max(0, grandTotal - paidAmount);
  const invoiceNumber = `INV-${String(b?.bookingCode || '0000').replace(/^LS-?/i, '')}`;

  return {
    invoiceNumber,
    roomCharges,
    keyFine,
    servicesList,
    servicesTotal,
    taxPercent,
    taxAmount,
    discountAmount,
    subtotal,
    grandTotal,
    minAdvanceAmount,
    paidAmount,
    balanceDue,
  };
};

const STATUS_FILTERS = ['All', 'Reserved', 'Checked-In', 'Checked-Out', 'Cancelled'];
const INVOICE_PAY_FILTERS = ['All', 'Paid', 'Partial', 'Pending'];
const PAYMENT_HUB_FILTERS = ['All', 'Pending', 'Verifying', 'Approved', 'Rejected'];

export default function GuestPortal() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();

  const [activeTab, setActiveTab] = useState(
    location.state?.tab === 'bookings'
      ? 'bookings'
      : location.state?.tab === 'invoices'
      ? 'invoices'
      : location.state?.tab === 'payments'
      ? 'payments'
      : location.state?.tab === 'room-care'
      ? 'room-care'
      : location.state?.tab === 'concierge'
      ? 'concierge'
      : 'overview'
  );
  const [roomCareBookingId, setRoomCareBookingId] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [bookingSearch, setBookingSearch] = useState('');

  const [invoicePayFilter, setInvoicePayFilter] = useState('All');
  const [invoiceSearch, setInvoiceSearch] = useState('');


  const [payHubFilter, setPayHubFilter] = useState('All');
  const [payHubSearch, setPayHubSearch] = useState('');
  const [payModalBookingId, setPayModalBookingId] = useState('');

  const [bookings, setBookings] = useState([]);
  const [paymentAccounts, setPaymentAccounts] = useState(DEFAULT_BANK_ACCOUNTS);
  const [paymentPolicy, setPaymentPolicy] = useState({
    minAdvancePercent: 50,
    onlinePaymentExpiryHours: 3,
    taxPercent: DEFAULT_HOTEL_TAX_PERCENT,
  });

  const [nowTick, setNowTick] = useState(() => Date.now());

  const [copiedKey, setCopiedKey] = useState('');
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


  const [lightbox, setLightbox] = useState({
    open: false,
    src: '',
    title: '',
    subtitle: '',
    zoom: 1,
  });

  const [voucherBooking, setVoucherBooking] = useState(null);
  const [invoiceBooking, setInvoiceBooking] = useState(null);
  const [myFeedbacks, setMyFeedbacks] = useState({});
  const [feedbackBooking, setFeedbackBooking] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState({ message: '', type: 'success' });

  const [profile, setProfile] = useState({
    firstName: '',
    lastName: '',
    email: '',
    contact: '',
    cnic: '',
    gender: '',
    country: '',
    city: '',
    address: '',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const [pwdForm, setPwdForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [showPwd, setShowPwd] = useState({
    current: false,
    next: false,
    confirm: false,
  });
  const [savingPwd, setSavingPwd] = useState(false);

  const hasActiveCountdown = useMemo(
    () =>
      bookings.some(
        (b) =>
          b.status === 'Reserved' &&
          b.paymentStatus === 'Pending' &&
          b.paymentVerificationStatus !== 'Pending Verification' &&
          Boolean(b.paymentExpiresAt)
      ),
    [bookings]
  );

  useEffect(() => {
    if (!hasActiveCountdown) return;
    const t = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(t);
  }, [hasActiveCountdown]);

  useEffect(() => {
    return () => {
      if (screenshotPreview) URL.revokeObjectURL(screenshotPreview);
    };
  }, [screenshotPreview]);


  useEffect(() => {
    if (!lightbox.open && !payModalBookingId) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (lightbox.open) {
          setLightbox({ open: false, src: '', title: '', subtitle: '', zoom: 1 });
        } else if (payModalBookingId && !uploadingProof) {
          setPayModalBookingId('');
        }
      } else if (lightbox.open && (e.key === '+' || e.key === '=')) {
        setLightbox((prev) => ({
          ...prev,
          zoom: Math.min(3, +(prev.zoom + 0.25).toFixed(2)),
        }));
      } else if (lightbox.open && e.key === '-') {
        setLightbox((prev) => ({
          ...prev,
          zoom: Math.max(0.5, +(prev.zoom - 0.25).toFixed(2)),
        }));
      } else if (lightbox.open && e.key === '0') {
        setLightbox((prev) => ({ ...prev, zoom: 1 }));
      }
    };

    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [lightbox.open, payModalBookingId, uploadingProof]);

  const roomServiceBookings = useMemo(
    () => bookings.filter((b) => isRoomServiceEligible(b)),
    [bookings]
  );

  const canAccessRoomCareTab = useMemo(() => {
    const nonCancelled = bookings.filter((b) => b.status !== 'Cancelled');
    if (nonCancelled.length === 0) return true;
    return nonCancelled.some((b) => isRoomServiceEligible(b));
  }, [bookings]);

  const showBannerRoomCareBtn = useMemo(() => {
    if (!canAccessRoomCareTab) return false;
    const nonCancelled = bookings.filter((b) => b.status !== 'Cancelled');
    if (nonCancelled.length === 0) return true;
    return nonCancelled.some(
      (b) => ['Reserved', 'Checked-In'].includes(b.status) && isRoomServiceEligible(b)
    );
  }, [bookings, canAccessRoomCareTab]);

  useEffect(() => {
    if (location.state?.tab === 'bookings') {
      setActiveTab('bookings');
    } else if (location.state?.tab === 'invoices') {
      setActiveTab('invoices');
    } else if (location.state?.tab === 'payments') {
      setActiveTab('payments');
    } else if (location.state?.tab === 'room-care') {
      setActiveTab(canAccessRoomCareTab ? 'room-care' : 'overview');
    } else if (location.state?.tab === 'concierge') {
      setActiveTab('concierge');
    } else if (location.state?.tab === 'overview') {
      setActiveTab('overview');
    }
  }, [location.state, canAccessRoomCareTab]);

  useEffect(() => {
    if (!loading && !canAccessRoomCareTab && activeTab === 'room-care') {
      setActiveTab('overview');
    }
  }, [loading, canAccessRoomCareTab, activeTab]);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast({ message: '', type: 'success' }), 3800);
  }, []);

  const syncFormForBooking = useCallback(
    (b) => {
      if (!b) return;
      const fin = computeInvoiceFinancials(
        b,
        paymentPolicy.taxPercent,
        paymentPolicy.minAdvancePercent
      );
      setScreenshotFile(null);
      setScreenshotPreview((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return '';
      });
      setProofError('');
      setProofForm({
        paymentMethod: 'Bank Transfer',
        bankName: paymentAccounts[0]?.bankName || 'Meezan Bank Limited',
        claimedAmount: String(fin.minAdvanceAmount),
        transactionId: '',
        senderName: `${profile.firstName || user?.firstName || ''} ${
          profile.lastName || user?.lastName || ''
        }`.trim(),
        notes: '',
      });
    },
    [paymentPolicy, paymentAccounts, profile, user]
  );

  const refreshPortalData = useCallback(
    async (silent = true) => {
      try {
        const [bRes, pRes, fbRes] = await Promise.all([
          api.get('/bookings/my-bookings'),
          api.get('/bookings/my-profile'),
          api.get('/analytics/my-feedback').catch(() => ({ data: { feedbacks: [] } })),
        ]);
        const freshBookings = bRes.data?.bookings || [];
        setBookings(freshBookings);

        if (
          Array.isArray(bRes.data?.paymentAccounts) &&
          bRes.data.paymentAccounts.length > 0
        ) {
          setPaymentAccounts(bRes.data.paymentAccounts);
        }
        if (bRes.data?.paymentPolicy) {
          setPaymentPolicy({
            minAdvancePercent: Number(bRes.data.paymentPolicy.minAdvancePercent ?? 50),
            onlinePaymentExpiryHours: Number(
              bRes.data.paymentPolicy.onlinePaymentExpiryHours ?? 3
            ),
            taxPercent: Number(
              bRes.data.paymentPolicy.taxPercent ?? DEFAULT_HOTEL_TAX_PERCENT
            ),
          });
        }

        if (pRes.data?.profile) setProfile(pRes.data.profile);

        const fbMap = {};
        (fbRes.data?.feedbacks || []).forEach((item) => {
          if (item.booking) fbMap[String(item.booking)] = item;
        });
        setMyFeedbacks(fbMap);
      } catch (err) {
        if (!silent) {
          showToast(err.response?.data?.message || 'Failed to load portal data', 'error');
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    refreshPortalData(false);
  }, [user, navigate, refreshPortalData]);

  const handleOpenRoomCare = (bookingObj) => {
    if (bookingObj && !isRoomServiceEligible(bookingObj)) {
      showToast('Room Service is not included with Solo room bookings.', 'error');
      return;
    }
    setRoomCareBookingId(bookingObj?._id || '');
    setActiveTab('room-care');
  };

  const openPaymentDetailModal = (bookingObj) => {
    if (!bookingObj?._id) return;
    syncFormForBooking(bookingObj);
    setPayModalBookingId(String(bookingObj._id));
  };

  const handleCopyBankField = (text, key) => {
    if (!text) return;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1800);
  };

  const handleScreenshotSelect = (e) => {
    const file = e.target.files?.[0];
    setProofError('');
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setProofError('Please upload a valid image screenshot (JPG, PNG, WebP).');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setProofError('Screenshot file size must be under 10 MB.');
      return;
    }
    setScreenshotPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
    setScreenshotFile(file);
  };

  const handleSubmitPaymentProof = async (e, bookingId) => {
    e.preventDefault();
    if (!bookingId) return;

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
      fd.append('paymentType', `${paymentPolicy.minAdvancePercent}% Advance`);
      fd.append('transactionId', proofForm.transactionId);
      fd.append('senderName', proofForm.senderName);
      fd.append('notes', proofForm.notes);

      const res = await api.post(
        `/bookings/my-bookings/${bookingId}/payment-proof`,
        fd,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );

      if (res.data?.booking) {
        setBookings((prev) =>
          prev.map((b) => (String(b._id) === String(bookingId) ? res.data.booking : b))
        );
      }

      setScreenshotFile(null);
      setScreenshotPreview((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return '';
      });
      setPayModalBookingId('');
      showToast(
        res.data?.message ||
          '50% advance screenshot uploaded! Front desk will verify and approve shortly.'
      );
    } catch (err) {
      setProofError(err.response?.data?.message || 'Failed to upload payment screenshot.');
    } finally {
      setUploadingProof(false);
    }
  };

  const handleCancelBooking = async (booking) => {
    const confirmed = window.confirm(
      `Are you sure you want to cancel reservation ${booking.bookingCode}?`
    );
    if (!confirmed) return;

    setCancellingId(booking._id);
    try {
      const res = await api.patch(`/bookings/my-bookings/${booking._id}/cancel`);
      showToast(res.data?.message || 'Reservation cancelled successfully');
      setBookings((prev) =>
        prev.map((b) => (b._id === booking._id ? { ...b, status: 'Cancelled' } : b))
      );
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not cancel booking', 'error');
    } finally {
      setCancellingId(null);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await api.put('/bookings/my-profile', {
        firstName: profile.firstName,
        lastName: profile.lastName,
        contact: profile.contact,
        gender: profile.gender,
        country: profile.country,
        city: profile.city,
        address: profile.address,
      });
      if (res.data?.profile) setProfile(res.data.profile);
      showToast('Profile details saved successfully');
    } catch (err) {
      showToast(err.response?.data?.message || 'Profile update failed', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (pwdForm.newPassword.length < 6) {
      return showToast('New password must be at least 6 characters', 'error');
    }
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      return showToast('New passwords do not match', 'error');
    }
    setSavingPwd(true);
    try {
      const res = await api.patch('/bookings/change-password', {
        currentPassword: pwdForm.currentPassword,
        newPassword: pwdForm.newPassword,
      });
      showToast(res.data?.message || 'Password updated successfully');
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      showToast(err.response?.data?.message || 'Password change failed', 'error');
    } finally {
      setSavingPwd(false);
    }
  };

  const handleLogout = async () => {
    if (logout) await logout();
    navigate('/login');
  };

  const getBookingProofState = useCallback(
    (b) => {
      const proofs = Array.isArray(b?.paymentProofs) ? b.paymentProofs : [];
      const pendingProof = proofs.find((p) => p.status === 'Pending') || null;
      const latestProof = proofs.length > 0 ? proofs[proofs.length - 1] : null;
      const isRejectedLatest = latestProof?.status === 'Rejected' && !pendingProof;
      const expiryMs =
        b?.status === 'Reserved' &&
        b?.paymentStatus === 'Pending' &&
        !pendingProof &&
        b?.paymentExpiresAt
          ? Math.max(0, new Date(b.paymentExpiresAt).getTime() - nowTick)
          : null;

      let stateKey = 'Pending';
      if (b?.status === 'Cancelled') {
        stateKey = 'Cancelled';
      } else if (b?.paymentStatus === 'Partial' || b?.paymentStatus === 'Paid') {
        stateKey = 'Approved';
      } else if (pendingProof) {
        stateKey = 'Verifying';
      } else if (isRejectedLatest) {
        stateKey = 'Rejected';
      }

      return { proofs, pendingProof, latestProof, isRejectedLatest, expiryMs, stateKey };
    },
    [nowTick]
  );

  const activeBookings = useMemo(
    () => bookings.filter((b) => ['Reserved', 'Checked-In'].includes(b.status)),
    [bookings]
  );

  const completedCount = useMemo(
    () => bookings.filter((b) => b.status === 'Checked-Out').length,
    [bookings]
  );

  const reviewsSubmittedCount = useMemo(() => Object.keys(myFeedbacks).length, [myFeedbacks]);

  const totalSpend = useMemo(
    () =>
      bookings
        .filter((b) => b.status !== 'Cancelled')
        .reduce(
          (sum, b) =>
            sum +
            computeInvoiceFinancials(
              b,
              paymentPolicy.taxPercent,
              paymentPolicy.minAdvancePercent
            ).grandTotal,
          0
        ),
    [bookings, paymentPolicy]
  );

  const statusCounts = useMemo(() => {
    const counts = { All: bookings.length };
    STATUS_FILTERS.slice(1).forEach((st) => {
      counts[st] = bookings.filter((b) => b.status === st).length;
    });
    return counts;
  }, [bookings]);

  const invoiceRecords = useMemo(
    () =>
      bookings.map((b) => ({
        booking: b,
        fin: computeInvoiceFinancials(
          b,
          paymentPolicy.taxPercent,
          paymentPolicy.minAdvancePercent
        ),
      })),
    [bookings, paymentPolicy]
  );

  const invoiceSummary = useMemo(() => {
    const valid = invoiceRecords.filter((r) => r.booking.status !== 'Cancelled');
    const totalBilled = valid.reduce((sum, r) => sum + r.fin.grandTotal, 0);
    const totalPaid = valid.reduce((sum, r) => sum + r.fin.paidAmount, 0);
    const totalDue = valid.reduce((sum, r) => sum + r.fin.balanceDue, 0);
    const payCounts = {
      All: invoiceRecords.length,
      Paid: invoiceRecords.filter((r) => r.booking.paymentStatus === 'Paid').length,
      Partial: invoiceRecords.filter((r) => r.booking.paymentStatus === 'Partial').length,
      Pending: invoiceRecords.filter((r) => r.booking.paymentStatus === 'Pending').length,
    };
    return { totalBilled, totalPaid, totalDue, payCounts };
  }, [invoiceRecords]);


  const paymentHubRecords = useMemo(
    () =>
      bookings.map((b) => ({
        booking: b,
        fin: computeInvoiceFinancials(
          b,
          paymentPolicy.taxPercent,
          paymentPolicy.minAdvancePercent
        ),
        proofState: getBookingProofState(b),
      })),
    [bookings, paymentPolicy, getBookingProofState]
  );

  const activePayModalRecord = useMemo(
    () =>
      paymentHubRecords.find((r) => String(r.booking._id) === String(payModalBookingId)) || null,
    [paymentHubRecords, payModalBookingId]
  );

  const payHubCounts = useMemo(
    () => ({
      All: paymentHubRecords.length,
      Pending: paymentHubRecords.filter((r) => r.proofState.stateKey === 'Pending').length,
      Verifying: paymentHubRecords.filter((r) => r.proofState.stateKey === 'Verifying').length,
      Approved: paymentHubRecords.filter((r) => r.proofState.stateKey === 'Approved').length,
      Rejected: paymentHubRecords.filter((r) => r.proofState.stateKey === 'Rejected').length,
    }),
    [paymentHubRecords]
  );

  const filteredPaymentHubRecords = useMemo(() => {
    const q = payHubSearch.trim().toLowerCase();
    return paymentHubRecords.filter(({ booking: b, proofState }) => {
      if (payHubFilter !== 'All' && proofState.stateKey !== payHubFilter) return false;
      if (!q) return true;
      return (
        (b.bookingCode || '').toLowerCase().includes(q) ||
        (b.room?.type || '').toLowerCase().includes(q) ||
        String(b.room?.roomNumber || '').toLowerCase().includes(q) ||
        proofState.stateKey.toLowerCase().includes(q)
      );
    });
  }, [paymentHubRecords, payHubFilter, payHubSearch]);

  const filteredInvoices = useMemo(() => {
    const q = invoiceSearch.trim().toLowerCase();
    return invoiceRecords.filter(({ booking: b, fin }) => {
      if (invoicePayFilter !== 'All' && b.paymentStatus !== invoicePayFilter) return false;
      if (!q) return true;
      return (
        fin.invoiceNumber.toLowerCase().includes(q) ||
        (b.bookingCode || '').toLowerCase().includes(q) ||
        (b.room?.type || '').toLowerCase().includes(q) ||
        String(b.room?.roomNumber || '').toLowerCase().includes(q) ||
        (b.status || '').toLowerCase().includes(q)
      );
    });
  }, [invoiceRecords, invoicePayFilter, invoiceSearch]);

  const featuredStay = activeBookings[0] || bookings[0] || null;
  const isFeaturedUpcoming = Boolean(activeBookings[0]);

  const filteredBookings = useMemo(() => {
    const q = bookingSearch.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter !== 'All' && b.status !== statusFilter) return false;
      if (!q) return true;
      const code = (b.bookingCode || '').toLowerCase();
      const roomType = (b.room?.type || '').toLowerCase();
      const roomNum = String(b.room?.roomNumber || '').toLowerCase();
      const status = (b.status || '').toLowerCase();
      return (
        code.includes(q) ||
        roomType.includes(q) ||
        roomNum.includes(q) ||
        status.includes(q)
      );
    });
  }, [bookings, statusFilter, bookingSearch]);

  const displayName = `${profile.firstName || user?.firstName || 'Guest'} ${
    profile.lastName || user?.lastName || ''
  }`.trim();

  const initials = `${(profile.firstName || user?.firstName || 'G')[0]}${
    (profile.lastName || user?.lastName || '')[0] || ''
  }`.toUpperCase();

  const greetingText = useMemo(() => {
    const hr = new Date().getHours();
    if (hr < 12) return 'Good Morning';
    if (hr < 18) return 'Good Afternoon';
    return 'Good Evening';
  }, []);

  const pwdStrength = useMemo(() => {
    const p = pwdForm.newPassword || '';
    if (!p) return { score: 0, label: '', color: '#e2e8f0', pct: 0 };
    let score = 0;
    if (p.length >= 6) score += 1;
    if (p.length >= 8 && /[A-Z]/.test(p)) score += 1;
    if (/[0-9]/.test(p) && /[^A-Za-z0-9]/.test(p)) score += 1;
    if (score <= 1)
      return { score: 1, label: 'Fair — add numbers & symbols', color: '#dca442', pct: 38 };
    if (score === 2)
      return { score: 2, label: 'Good — almost rock-solid', color: '#0c907e', pct: 72 };
    return { score: 3, label: 'Strong luxury-grade password', color: '#059669', pct: 100 };
  }, [pwdForm.newPassword]);

  const tabMeta = {
    overview: {
      eyebrow: 'Guest Sanctuary',
      title: 'Guest Dashboard',
    },
    bookings: {
      eyebrow: 'Stay History & Upcoming',
      title: 'My Reservations',
    },
    invoices: {
      eyebrow: 'Financial Ledger & Tax Folios',
      title: 'Billing & Invoices',
    },
    payments: {
      eyebrow: '50% Advance Verification & Bank Transfers',
      title: 'Payment Status',
    },
    'room-care': {
      eyebrow: 'In-Room Concierge & Engineering',
      title: 'Room Care & Support',
    },
    concierge: {
      eyebrow: 'Wake-Up Calls & Private Transfers',
      title: 'Concierge & Travel',
    },
    profile: {
      eyebrow: 'Account & Member Security',
      title: 'Profile & Security',
    },
  };

  useEffect(() => {
    const browserTitles = {
      overview: 'Overview',
      bookings: 'My Bookings',
      invoices: 'Billing & Invoices',
      payments: 'Payment Status',
      'room-care': 'Room Care & Support',
      concierge: 'Concierge & Travel',
      profile: 'Profile & Security',
    };

    const pageName = browserTitles[activeTab] || 'Guest Portal';
    document.title = `${pageName} | LuxuryStay`;
  }, [activeTab]);

  const getStatusClass = (status) => {
    if (status === 'Reserved') return styles.statusReserved;
    if (status === 'Checked-In') return styles.statusCheckedIn;
    if (status === 'Checked-Out') return styles.statusCheckedOut;
    return styles.statusCancelled;
  };

  const getPayClass = (payStatus) => {
    if (payStatus === 'Paid') return styles.payPaid;
    if (payStatus === 'Partial') return styles.payPartial;
    return styles.payPending;
  };

  const hasActiveKey = (b) =>
    b?.status === 'Checked-In' && b?.roomKey?.status === 'Active' && Boolean(b?.roomKey?.cardCode);

  const openReceiptLightbox = (proof, booking) => {
    const url = toProofUrl(proof?.screenshotUrl);
    if (!url) return;
    setLightbox({
      open: true,
      src: url,
      title: `${booking.bookingCode} • ${booking.room?.type || 'Suite'} #${
        booking.room?.roomNumber || '—'
      }`,
      subtitle: `PKR ${Number(proof.claimedAmount || 0).toLocaleString()} • ${
        proof.paymentMethod
      }${proof.bankName ? ` (${proof.bankName})` : ''} • ${proof.status}`,
      zoom: 1,
    });
  };

  const renderPaymentStatusNote = (b, fin) => {
    if (!b || b.status === 'Cancelled') return null;
    const { pendingProof, latestProof, isRejectedLatest, expiryMs } = getBookingProofState(b);

    if (b.paymentStatus === 'Partial' || b.paymentStatus === 'Paid') {
      return (
        <div
          style={{
            marginTop: '10px',
            padding: '8px 13px',
            borderRadius: '10px',
            background: '#f0fdfa',
            border: '1px solid #99f6e4',
            display: 'flex',
            alignItems: 'center',
            gap: '7px',
            fontSize: '0.76rem',
            color: '#0f766e',
            fontWeight: 700,
          }}
        >
          <CheckCircle2 size={14} color="#0c907e" />
          <span>
            Payment Status: Approved ({b.paymentStatus}) • PKR {fin.paidAmount.toLocaleString()}
          </span>
        </div>
      );
    }

    if (b.status === 'Reserved' && b.paymentStatus === 'Pending') {
      if (pendingProof) {
        return (
          <div
            style={{
              marginTop: '10px',
              padding: '8px 13px',
              borderRadius: '10px',
              background: '#f0fdfa',
              border: '1px solid #99f6e4',
              display: 'flex',
              alignItems: 'center',
              gap: '7px',
              fontSize: '0.76rem',
              color: '#0f766e',
              fontWeight: 700,
            }}
          >
            <Clock size={14} />
            <span>
              Payment Status: Pending Approval • PKR{' '}
              {Number(pendingProof.claimedAmount || 0).toLocaleString()}
            </span>
          </div>
        );
      }

      if (isRejectedLatest) {
        return (
          <div
            style={{
              marginTop: '10px',
              padding: '8px 13px',
              borderRadius: '10px',
              background: '#fef2f2',
              border: '1px solid #fecaca',
              display: 'flex',
              alignItems: 'center',
              gap: '7px',
              fontSize: '0.76rem',
              color: '#991b1b',
              fontWeight: 700,
            }}
          >
            <AlertCircle size={14} />
            <span>
              Payment Status: Rejected — {latestProof.rejectionReason || 'Re-upload receipt'}
            </span>
          </div>
        );
      }

      return (
        <div
          style={{
            marginTop: '10px',
            padding: '8px 13px',
            borderRadius: '10px',
            background: '#fffbeb',
            border: '1px solid #fde68a',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px',
            fontSize: '0.76rem',
            color: '#92400e',
            fontWeight: 700,
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <Clock size={14} color="#d97706" />
            Payment Status: Pending (50% Advance: PKR {fin.minAdvanceAmount.toLocaleString()})
          </span>
          {expiryMs !== null && (
            <span
              style={{
                padding: '2px 8px',
                borderRadius: '6px',
                background: '#0b161e',
                color: '#f3d48c',
                fontSize: '0.72rem',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {formatCountdown(expiryMs)}
            </span>
          )}
        </div>
      );
    }

    return null;
  };

  const renderKeyStatusBadge = (b) => {
    if (!b) return null;

    if (b.status === 'Checked-In') {
      const keyCount = b.roomKey?.cardsIssued || 2;
      const roomLabel = b.room?.roomNumber ? ` • Room ${b.room.roomNumber}` : '';
      return (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            padding: '4px 11px',
            borderRadius: '999px',
            background: '#fdf8ee',
            border: '1px solid rgba(212, 163, 75, 0.62)',
            color: '#8a5a10',
            fontSize: '0.73rem',
            fontWeight: 700,
            letterSpacing: '0.2px',
            whiteSpace: 'nowrap',
          }}
        >
          <KeyRound size={12} strokeWidth={2.2} />
          <span>
            {keyCount} Key(s) Issued{roomLabel}
          </span>
        </span>
      );
    }

    if (b.status === 'Checked-Out') {
      return (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            padding: '4px 11px',
            borderRadius: '999px',
            background: '#f1f5f9',
            border: '1px solid #cbd5e1',
            color: '#475569',
            fontSize: '0.73rem',
            fontWeight: 600,
            letterSpacing: '0.2px',
            whiteSpace: 'nowrap',
          }}
        >
          <KeyRound size={12} strokeWidth={2.1} />
          <span>Keys Returned</span>
        </span>
      );
    }

    return null;
  };

  const renderStayRatingWidget = (b) => {
    if (b?.status !== 'Checked-Out') return null;
    const existing = myFeedbacks[String(b._id)];

    if (existing) {
      return (
        <div className={styles.ratedStaticBadge} title={`Rated ${existing.overallRating}.0 / 5`}>
          <span className={styles.rateStarsMini}>
            {[1, 2, 3, 4, 5].map((s) => (
              <Star
                key={s}
                size={13}
                fill={s <= existing.overallRating ? '#dca442' : 'none'}
                color={s <= existing.overallRating ? '#dca442' : '#cbd5e1'}
              />
            ))}
          </span>
          <strong className={styles.rateScoreNum}>{existing.overallRating}.0</strong>
        </div>
      );
    }

    return (
      <button
        type="button"
        className={styles.ratePillBtn}
        onClick={() => setFeedbackBooking(b)}
      >
        <Star size={13} fill="#dca442" color="#dca442" />
        <span>Rate This Stay</span>
      </button>
    );
  };

  return (
    <div className={styles.portalShell}>
      {/* ==================== SIDEBAR ==================== */}
      <aside className={styles.sidebar}>
        <div className={styles.brandBox} onClick={() => navigate('/')}>
          <div className={styles.brandIconBox}>
            <Crown size={20} />
          </div>
          <div>
            <div className={styles.brandTitle}>
              LUXURY<span>STAY</span>
            </div>
            <span className={styles.brandSub}>GUEST PORTAL</span>
          </div>
        </div>

        <div className={styles.navSectionLabel}>GUEST MENU</div>
        <nav className={styles.navMenu}>
          <button
            type="button"
            className={`${styles.navBtn} ${activeTab === 'overview' ? styles.navBtnActive : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            <span className={styles.navBtnLeft}>
              <LayoutDashboard size={18} className={styles.navIcon} />
              <span>Overview</span>
            </span>
          </button>

          <button
            type="button"
            className={`${styles.navBtn} ${activeTab === 'bookings' ? styles.navBtnActive : ''}`}
            onClick={() => setActiveTab('bookings')}
          >
            <span className={styles.navBtnLeft}>
              <CalendarCheck size={18} className={styles.navIcon} />
              <span>My Bookings</span>
            </span>
          </button>

          <button
            type="button"
            className={`${styles.navBtn} ${activeTab === 'invoices' ? styles.navBtnActive : ''}`}
            onClick={() => setActiveTab('invoices')}
          >
            <span className={styles.navBtnLeft}>
              <FileText size={18} className={styles.navIcon} />
              <span>Billing &amp; Invoices</span>
            </span>
          </button>

          <button
            type="button"
            className={`${styles.navBtn} ${activeTab === 'payments' ? styles.navBtnActive : ''}`}
            onClick={() => setActiveTab('payments')}
          >
            <span className={styles.navBtnLeft}>
              <Landmark size={18} className={styles.navIcon} />
              <span>Payment Status</span>
            </span>
          </button>

          {canAccessRoomCareTab && (
            <button
              type="button"
              className={`${styles.navBtn} ${
                activeTab === 'room-care' ? styles.navBtnActive : ''
              }`}
              onClick={() => setActiveTab('room-care')}
            >
              <span className={styles.navBtnLeft}>
                <Wrench size={18} className={styles.navIcon} />
                <span>Room Care &amp; Support</span>
              </span>
            </button>
          )}

          <button
            type="button"
            className={`${styles.navBtn} ${activeTab === 'concierge' ? styles.navBtnActive : ''}`}
            onClick={() => setActiveTab('concierge')}
          >
            <span className={styles.navBtnLeft}>
              <Car size={18} className={styles.navIcon} />
              <span>Concierge &amp; Travel</span>
            </span>
          </button>

          <button
            type="button"
            className={`${styles.navBtn} ${activeTab === 'profile' ? styles.navBtnActive : ''}`}
            onClick={() => setActiveTab('profile')}
          >
            <span className={styles.navBtnLeft}>
              <User size={18} className={styles.navIcon} />
              <span>Profile &amp; Security</span>
            </span>
          </button>
        </nav>

        <div className={styles.sidebarFooter}>
          <button type="button" className={styles.sideWebsiteLink} onClick={() => navigate('/')}>
            <span>Back to Home</span>
            <ArrowUpRight size={15} className={styles.sideWebsiteArrow} />
          </button>

          <div className={styles.sideUserCard}>
            <div className={styles.sideUserAvatar}>{initials}</div>
            <div className={styles.sideUserMeta}>
              <div className={styles.sideUserName}>{displayName}</div>
              <span className={styles.sideUserRole}>REGISTERED GUEST</span>
            </div>
            <button
              type="button"
              className={styles.sideLogoutIconBtn}
              title="Sign Out"
              aria-label="Sign Out"
              onClick={handleLogout}
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* ==================== MAIN WORKSPACE ==================== */}
      <div className={styles.mainArea}>
        <header className={styles.topBar}>
          <div className={styles.topBarHeading}>
            <span className={styles.topBarEyebrow}>{tabMeta[activeTab].eyebrow}</span>
            <h1 className={styles.topBarTitle}>{tabMeta[activeTab].title}</h1>
          </div>

          <div className={styles.topBarActions}>
            <div className={styles.liveChip}>
              <span className={styles.liveDot} />
              <span>
                {activeBookings.length} Active Stay{activeBookings.length === 1 ? '' : 's'}
              </span>
            </div>

            <GuestNotificationBell
              bookings={bookings}
              myFeedbacks={myFeedbacks}
              onOpenInvoice={(bookingObj) => setInvoiceBooking(bookingObj)}
              onOpenFeedback={(bookingObj) => {
                if (bookingObj && !myFeedbacks[String(bookingObj._id)]) {
                  setFeedbackBooking(bookingObj);
                }
              }}
              onGoToTab={(tab, bookingId) => {
                if (tab === 'room-care') {
                  const targetBooking = bookingId
                    ? bookings.find((b) => String(b._id) === String(bookingId))
                    : null;
                  if (
                    !canAccessRoomCareTab ||
                    (targetBooking && !isRoomServiceEligible(targetBooking))
                  ) {
                    setActiveTab('bookings');
                    return;
                  }
                }
                if (bookingId) setRoomCareBookingId(bookingId);
                setActiveTab(tab);
              }}
              onNewActivity={() => refreshPortalData(true)}
            />

            <button
              type="button"
              className={styles.bookSuiteBtn}
              onClick={() => navigate('/all-rooms')}
            >
              <Sparkles size={15} />
              <span>Book a New Suite</span>
              <ArrowRight size={15} className={styles.btnArrow} />
            </button>
          </div>
        </header>

        <main className={styles.contentWrap}>
          {/* ==================== TAB 1: OVERVIEW ==================== */}
          {activeTab === 'overview' && (
            <div className={styles.tabStage}>
              <section className={styles.welcomeBanner}>
                <div className={styles.bannerDecorTeal} />
                <div className={styles.bannerDecorGold} />

                <div className={styles.bannerLeft}>
                  <span className={styles.welcomeEyebrow}>
                    <Sparkles size={12} /> {greetingText} • LuxuryStay Concierge
                  </span>
                  <h2 className={styles.welcomeHeading}>{displayName}</h2>
                  <p className={styles.welcomeSub}>
                    {showBannerRoomCareBtn
                      ? 'Track your suite reservations, check 50% advance payment status in the sidebar, request housekeeping or maintenance, schedule wake-up calls or transfers, and access official tax invoices.'
                      : 'Track your suite reservations, check 50% advance payment status in the sidebar, schedule wake-up calls or airport transfers, access official tax invoices & vouchers, and share your stay feedback.'}
                  </p>
                </div>

                <div className={styles.bannerActions}>
                  {showBannerRoomCareBtn ? (
                    <button
                      type="button"
                      className={styles.tealActionBtn}
                      onClick={() => setActiveTab('room-care')}
                    >
                      <Sparkles size={16} />
                      <span>Room Care &amp; Support</span>
                      <ArrowRight size={15} className={styles.btnArrow} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={styles.tealActionBtn}
                      onClick={() => setActiveTab('concierge')}
                    >
                      <Car size={16} />
                      <span>Concierge &amp; Travel</span>
                      <ArrowRight size={15} className={styles.btnArrow} />
                    </button>
                  )}
                  <button
                    type="button"
                    className={styles.goldOutlineBtn}
                    onClick={() => setActiveTab('invoices')}
                  >
                    <FileText size={15} />
                    <span>All Invoices</span>
                  </button>
                </div>
              </section>

              <section className={styles.kpiGrid}>
                <div
                  className={`${styles.kpiCard} ${styles.kpiGold}`}
                  style={{ animationDelay: '40ms' }}
                >
                  <div>
                    <span className={styles.kpiLabel}>Total Reservations</span>
                    <div className={styles.kpiValue}>{bookings.length}</div>
                    <span className={styles.kpiHint}>Lifetime stays booked</span>
                  </div>
                  <div className={styles.kpiIconGold}>
                    <CalendarCheck size={21} />
                  </div>
                </div>

                <div
                  className={`${styles.kpiCard} ${styles.kpiTeal}`}
                  style={{ animationDelay: '100ms' }}
                >
                  <div>
                    <span className={styles.kpiLabel}>Upcoming / Active</span>
                    <div className={styles.kpiValue}>{activeBookings.length}</div>
                    <span className={styles.kpiHint}>Reserved &amp; in-house</span>
                  </div>
                  <div className={styles.kpiIconTeal}>
                    <Clock size={21} />
                  </div>
                </div>

                <div
                  className={`${styles.kpiCard} ${styles.kpiNavy}`}
                  style={{ animationDelay: '160ms' }}
                >
                  <div>
                    <span className={styles.kpiLabel}>Completed Stays</span>
                    <div className={styles.kpiValue}>{completedCount}</div>
                    <span className={styles.kpiHint}>Checked-out history</span>
                  </div>
                  <div className={styles.kpiIconNavy}>
                    <CheckCircle2 size={21} />
                  </div>
                </div>

                <div
                  className={`${styles.kpiCard} ${styles.kpiTealGold}`}
                  style={{ animationDelay: '220ms' }}
                >
                  <div>
                    <span className={styles.kpiLabel}>Total Stay Value</span>
                    <div className={styles.kpiValue}>PKR {totalSpend.toLocaleString()}</div>
                    <span className={styles.kpiHint}>Incl. GST &amp; services</span>
                  </div>
                  <div className={styles.kpiIconGold}>
                    <Wallet size={21} />
                  </div>
                </div>
              </section>

              <section className={styles.overviewGrid}>
                <div className={styles.panelCard}>
                  <div className={styles.panelHeader}>
                    <div>
                      <span className={styles.panelEyebrow}>
                        {isFeaturedUpcoming ? 'Upcoming Itinerary' : 'Recent Hospitality Experience'}
                      </span>
                      <h3 className={styles.panelTitle}>
                        {isFeaturedUpcoming ? 'Next Upcoming Stay' : 'Your Latest Stay'}
                      </h3>
                    </div>
                    {featuredStay && (
                      <button
                        type="button"
                        className={styles.textLinkBtn}
                        onClick={() => setActiveTab('bookings')}
                      >
                        All Bookings <ArrowRight size={14} />
                      </button>
                    )}
                  </div>

                  {loading ? (
                    <div className={styles.loadingState}>Loading your stay details...</div>
                  ) : featuredStay ? (
                    (() => {
                      const featFin = computeInvoiceFinancials(
                        featuredStay,
                        paymentPolicy.taxPercent,
                        paymentPolicy.minAdvancePercent
                      );

                      return (
                        <div className={styles.featuredCard}>
                          <div className={styles.featuredImgBox}>
                            <img
                              src={toMediaUrl(featuredStay.room?.images?.[0])}
                              alt={featuredStay.room?.type || 'Luxury Suite'}
                              className={styles.featuredImg}
                            />
                            <span className={styles.featuredCodeTag}>
                              {featuredStay.bookingCode}
                            </span>
                            <span
                              className={`${styles.statusBadge} ${getStatusClass(
                                featuredStay.status
                              )} ${styles.featuredStatusFloat}`}
                            >
                              <span className={styles.statusDot} />
                              {featuredStay.status}
                            </span>
                          </div>

                          <div className={styles.featuredBody}>
                            <div className={styles.featuredHeadRow}>
                              <div>
                                <h4 className={styles.featuredTitle}>
                                  {featuredStay.room
                                    ? `${featuredStay.room.type} — Suite #${featuredStay.room.roomNumber}`
                                    : 'Luxury Suite'}
                                </h4>
                                <p className={styles.featuredSub}>
                                  <BedDouble size={14} /> {featuredStay.room?.bedType || 'King Bed'}{' '}
                                  • {featuredStay.adults || 1} Adult
                                  {featuredStay.adults > 1 ? 's' : ''}
                                  {featuredStay.children ? `, ${featuredStay.children} Child` : ''}
                                </p>
                                <div className={styles.featuredMetaChips}>
                                  {renderKeyStatusBadge(featuredStay)}
                                  {renderStayRatingWidget(featuredStay)}
                                </div>
                              </div>
                              <div className={styles.featuredPriceWrap}>
                                <span className={styles.featuredPrice}>
                                  PKR {featFin.grandTotal.toLocaleString()}
                                </span>
                                <span
                                  className={`${styles.payPill} ${getPayClass(
                                    featuredStay.paymentStatus
                                  )}`}
                                >
                                  {featuredStay.paymentStatus}
                                </span>
                              </div>
                            </div>

                            {renderPaymentStatusNote(featuredStay, featFin)}

                            <div className={styles.featuredDatesStrip}>
                              <div className={styles.dateBox}>
                                <span>Check-In</span>
                                <strong>{formatDate(featuredStay.checkInDate)}</strong>
                                <small>{formatDayName(featuredStay.checkInDate)}</small>
                              </div>
                              <div className={styles.dateDivider}>
                                <span className={styles.nightsPill}>
                                  {featuredStay.nights || 1}{' '}
                                  {featuredStay.nights === 1 ? 'Night' : 'Nights'}
                                </span>
                              </div>
                              <div className={styles.dateBox}>
                                <span>Check-Out</span>
                                <strong>{formatDate(featuredStay.checkOutDate)}</strong>
                                <small>{formatDayName(featuredStay.checkOutDate)}</small>
                              </div>
                            </div>

                            <div className={styles.featuredActions}>
                              {['Reserved', 'Checked-In'].includes(featuredStay.status) && (
                                <button
                                  type="button"
                                  className={styles.voucherActionBtn}
                                  onClick={() => setActiveTab('concierge')}
                                >
                                  <Car size={14} /> Concierge
                                </button>
                              )}
                              {featuredStay.status === 'Checked-In' &&
                                isRoomServiceEligible(featuredStay) && (
                                  <button
                                    type="button"
                                    className={styles.voucherActionBtn}
                                    onClick={() => handleOpenRoomCare(featuredStay)}
                                  >
                                    <Wrench size={14} /> Room Care
                                  </button>
                                )}
                              <button
                                type="button"
                                className={styles.voucherActionBtn}
                                onClick={() => setInvoiceBooking(featuredStay)}
                              >
                                <FileText size={14} /> View Invoice
                              </button>
                              <button
                                type="button"
                                className={styles.voucherActionBtn}
                                onClick={() => setVoucherBooking(featuredStay)}
                              >
                                <Receipt size={14} /> Voucher
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })()
                  ) : (
                    <div className={styles.emptyHeroBox}>
                      <div className={styles.emptyIconCircle}>
                        <BedDouble size={26} />
                      </div>
                      <h4>No Reservations Yet</h4>
                      <p>
                        Discover handcrafted suites, ocean views, and royal comfort tailored for
                        your next getaway.
                      </p>
                      <button
                        type="button"
                        className={styles.tealActionBtn}
                        onClick={() => navigate('/all-rooms')}
                      >
                        Explore Luxury Suites <ArrowRight size={15} className={styles.btnArrow} />
                      </button>
                    </div>
                  )}
                </div>

                <div className={styles.panelCard}>
                  <div className={styles.panelHeader}>
                    <div>
                      <span className={styles.panelEyebrow}>Digital Concierge</span>
                      <h3 className={styles.panelTitle}>Guest Pass</h3>
                    </div>
                    <button
                      type="button"
                      className={styles.textLinkBtn}
                      onClick={() => setActiveTab('profile')}
                    >
                      Edit <ArrowRight size={14} />
                    </button>
                  </div>

                  <div className={styles.virtualCard}>
                    <div className={styles.virtualCardTop}>
                      <div>
                        <span className={styles.virtualCardBrand}>LUXURYSTAY</span>
                        <span className={styles.virtualCardTier}>REGISTERED GUEST</span>
                      </div>
                      <div className={styles.virtualChip} />
                    </div>

                    <div className={styles.virtualCardName}>{displayName}</div>
                    <div className={styles.virtualCardEmail}>{profile.email || user?.email}</div>

                    <div className={styles.virtualCardFooter}>
                      <div>
                        <span>CNIC Verified</span>
                        <strong>{profile.cnic || 'On File'}</strong>
                      </div>
                      <div>
                        <span>Stays</span>
                        <strong>{bookings.length}</strong>
                      </div>
                    </div>
                  </div>

                  <div className={styles.quickInfoList}>
                    <div className={styles.quickInfoRow}>
                      <span className={styles.quickInfoIcon}>
                        <Phone size={14} />
                      </span>
                      <div>
                        <small>Contact Number</small>
                        <strong>{profile.contact || 'Not added yet'}</strong>
                      </div>
                    </div>

                    <div className={styles.quickInfoRow}>
                      <span className={styles.quickInfoIcon}>
                        <MapPin size={14} />
                      </span>
                      <div>
                        <small>Location</small>
                        <strong>
                          {profile.city && profile.country
                            ? `${profile.city}, ${profile.country}`
                            : profile.country || profile.city || 'Not added yet'}
                        </strong>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* ==================== TAB 2: MY BOOKINGS ==================== */}
          {activeTab === 'bookings' && (
            <div className={styles.tabStage}>
              <div className={styles.bookingsToolbar}>
                <div className={styles.filterRow}>
                  {STATUS_FILTERS.map((st) => (
                    <button
                      key={st}
                      type="button"
                      className={`${styles.filterPill} ${
                        statusFilter === st ? styles.filterPillActive : ''
                      }`}
                      onClick={() => setStatusFilter(st)}
                    >
                      <span>{st}</span>
                      <span className={styles.filterPillCount}>{statusCounts[st] ?? 0}</span>
                    </button>
                  ))}
                </div>

                <div className={styles.bookingSearchBox}>
                  <Search size={16} className={styles.bookingSearchIcon} />
                  <input
                    type="text"
                    placeholder="Search code, suite type, room #..."
                    value={bookingSearch}
                    onChange={(e) => setBookingSearch(e.target.value)}
                  />
                  {bookingSearch && (
                    <button
                      type="button"
                      className={styles.clearSearchBtn}
                      onClick={() => setBookingSearch('')}
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
              </div>

              {loading ? (
                <div className={styles.loadingState}>Loading your reservations...</div>
              ) : filteredBookings.length === 0 ? (
                <div className={styles.emptyHeroBox}>
                  <div className={styles.emptyIconCircle}>
                    <CalendarCheck size={26} />
                  </div>
                  <h4>No Matching Reservations</h4>
                  <p>
                    {bookings.length === 0
                      ? 'You have not booked any luxury suites yet.'
                      : 'No bookings match the selected status filter or search query.'}
                  </p>
                  {bookings.length === 0 ? (
                    <button
                      type="button"
                      className={styles.tealActionBtn}
                      onClick={() => navigate('/all-rooms')}
                    >
                      Browse Suites <ArrowRight size={15} className={styles.btnArrow} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={styles.goldOutlineBtnDark}
                      onClick={() => {
                        setStatusFilter('All');
                        setBookingSearch('');
                      }}
                    >
                      <RotateCcw size={14} /> Reset Filters
                    </button>
                  )}
                </div>
              ) : (
                <div className={styles.bookingsList}>
                  {filteredBookings.map((b, idx) => {
                    const fin = computeInvoiceFinancials(
                      b,
                      paymentPolicy.taxPercent,
                      paymentPolicy.minAdvancePercent
                    );
                    const { pendingProof } = getBookingProofState(b);
                    const nightlyRate =
                      b.room?.pricePerNight ||
                      (b.nights ? Math.round(fin.roomCharges / b.nights) : fin.roomCharges);
                    const roomServiceAllowed = isRoomServiceEligible(b);

                    return (
                      <article
                        key={b._id}
                        className={styles.bookingDetailCard}
                        style={{ animationDelay: `${idx * 65}ms` }}
                      >
                        <div className={styles.bookingThumbWrap}>
                          <img
                            src={toMediaUrl(b.room?.images?.[0])}
                            alt={b.room?.type || 'Suite'}
                            className={styles.bookingThumb}
                          />
                          <span className={styles.thumbCategoryBadge}>
                            {b.room?.type || 'Luxury Suite'}
                          </span>
                          <span className={styles.thumbNightsBadge}>
                            {b.nights || 1} {b.nights === 1 ? 'Night' : 'Nights'}
                          </span>
                        </div>

                        <div className={styles.bookingContent}>
                          <div className={styles.bookingTopRow}>
                            <div className={styles.bookingBadgesGroup}>
                              <span className={styles.codePill}>{b.bookingCode}</span>
                              <span className={`${styles.statusBadge} ${getStatusClass(b.status)}`}>
                                <span className={styles.statusDot} />
                                {b.status}
                              </span>
                              <span
                                className={`${styles.payPill} ${getPayClass(b.paymentStatus)}`}
                              >
                                Payment: {b.paymentStatus}
                              </span>
                              {pendingProof && (
                                <span
                                  style={{
                                    padding: '3px 9px',
                                    borderRadius: '999px',
                                    background: '#f0fdfa',
                                    border: '1px solid #99f6e4',
                                    color: '#0f766e',
                                    fontSize: '0.71rem',
                                    fontWeight: 700,
                                  }}
                                >
                                  Verifying 50% Slip
                                </span>
                              )}
                              {renderKeyStatusBadge(b)}
                            </div>

                            {b.createdAt && (
                              <span className={styles.bookedOnText}>
                                Booked on {formatDate(b.createdAt)}
                              </span>
                            )}
                          </div>

                          <div className={styles.bookingTitleRow}>
                            <div>
                              <h3 className={styles.roomTitle}>
                                {b.room
                                  ? `${b.room.type} — Suite #${b.room.roomNumber}`
                                  : 'Luxury Suite Reservation'}
                              </h3>
                              <div className={styles.roomQuickSpecs}>
                                <span>
                                  <BedDouble size={14} /> {b.room?.bedType || 'King Bed'}
                                </span>
                                {b.room?.floor && (
                                  <span>
                                    <Building2 size={14} /> Floor{' '}
                                    {String(b.room.floor).toUpperCase()}
                                  </span>
                                )}
                                <span>
                                  <Users size={14} /> {b.adults || 1} Adult
                                  {b.adults > 1 ? 's' : ''}
                                  {b.children > 0
                                    ? `, ${b.children} Child${b.children > 1 ? 'ren' : ''}`
                                    : ''}
                                </span>
                              </div>
                            </div>

                            <div className={styles.ratingCornerSlot}>
                              {renderStayRatingWidget(b)}
                            </div>
                          </div>

                          {renderPaymentStatusNote(b, fin)}

                          <div className={styles.detailGrid}>
                            <div className={styles.detailCell}>
                              <span className={styles.detailLabel}>
                                <Calendar size={12} /> Check-In Date
                              </span>
                              <strong className={styles.detailVal}>
                                {formatDate(b.checkInDate)}
                              </strong>
                              <span className={styles.detailSub}>
                                {formatDayName(b.checkInDate)} • From 2:00 PM
                              </span>
                            </div>

                            <div className={styles.detailCell}>
                              <span className={styles.detailLabel}>
                                <Calendar size={12} /> Check-Out Date
                              </span>
                              <strong className={styles.detailVal}>
                                {formatDate(b.checkOutDate)}
                              </strong>
                              <span className={styles.detailSub}>
                                {formatDayName(b.checkOutDate)} • Until 12:00 PM
                              </span>
                            </div>

                            <div className={styles.detailCell}>
                              <span className={styles.detailLabel}>
                                <Wallet size={12} /> Nightly Tariff
                              </span>
                              <strong className={styles.detailVal}>
                                PKR {Number(nightlyRate || 0).toLocaleString()}
                              </strong>
                              <span className={styles.detailSub}>
                                × {b.nights || 1} {b.nights === 1 ? 'Night' : 'Nights'} (+
                                {fin.taxPercent}% GST)
                              </span>
                            </div>

                            <div className={styles.detailCell}>
                              <span className={styles.detailLabel}>
                                <ShieldCheck size={12} /> Payment Summary
                              </span>
                              <strong className={styles.detailVal}>
                                Paid: PKR {fin.paidAmount.toLocaleString()}
                              </strong>
                              <span className={styles.detailSub}>
                                {fin.balanceDue > 0
                                  ? `Due: PKR ${fin.balanceDue.toLocaleString()}`
                                  : 'Settled in full'}
                              </span>
                            </div>
                          </div>

                          {(b.specialNotes || b.cancellationReason) && (
                            <div
                              className={`${styles.noteStrip} ${
                                b.cancellationReason ? styles.noteStripDanger : ''
                              }`}
                            >
                              <FileText size={14} />
                              <span>
                                {b.cancellationReason
                                  ? `Cancellation Note: ${b.cancellationReason}`
                                  : `Special Request: ${b.specialNotes}`}
                              </span>
                            </div>
                          )}

                          <div className={styles.bookingFooterRow}>
                            <div className={styles.totalTariffBox}>
                              <span>Grand Total (Incl. {fin.taxPercent}% GST)</span>
                              <strong>PKR {fin.grandTotal.toLocaleString()}</strong>
                              {fin.keyFine > 0 && (
                                <small
                                  style={{
                                    display: 'block',
                                    fontSize: '0.72rem',
                                    color: '#b45309',
                                    fontWeight: 700,
                                  }}
                                >
                                  Incl. Key Replacement Fee: +PKR {fin.keyFine.toLocaleString()}
                                </small>
                              )}
                            </div>

                            <div className={styles.bookingBtnGroup}>
                              {['Reserved', 'Checked-In'].includes(b.status) && (
                                <button
                                  type="button"
                                  className={styles.voucherActionBtn}
                                  onClick={() => setActiveTab('concierge')}
                                >
                                  <Car size={14} /> Concierge
                                </button>
                              )}

                              {b.status === 'Checked-In' && roomServiceAllowed && (
                                <button
                                  type="button"
                                  className={styles.voucherActionBtn}
                                  onClick={() => handleOpenRoomCare(b)}
                                >
                                  <Wrench size={14} /> Room Care
                                </button>
                              )}

                              <button
                                type="button"
                                className={styles.voucherActionBtn}
                                onClick={() => setInvoiceBooking(b)}
                              >
                                <FileText size={14} /> Invoice
                              </button>

                              <button
                                type="button"
                                className={styles.voucherActionBtn}
                                onClick={() => setVoucherBooking(b)}
                              >
                                <Receipt size={14} /> View Voucher
                              </button>

                              {b.status === 'Reserved' && (
                                <button
                                  type="button"
                                  className={styles.cancelActionBtn}
                                  disabled={cancellingId === b._id}
                                  onClick={() => handleCancelBooking(b)}
                                >
                                  <XCircle size={14} />
                                  {cancellingId === b._id ? 'Cancelling...' : 'Cancel Booking'}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ==================== TAB 3: BILLING & INVOICES ==================== */}
          {activeTab === 'invoices' && (
            <div className={styles.tabStage}>
              <section className={styles.kpiGrid}>
                <div
                  className={`${styles.kpiCard} ${styles.kpiGold}`}
                  style={{ animationDelay: '40ms' }}
                >
                  <div>
                    <span className={styles.kpiLabel}>Total Invoices</span>
                    <div className={styles.kpiValue}>{invoiceRecords.length}</div>
                    <span className={styles.kpiHint}>All room tax folios</span>
                  </div>
                  <div className={styles.kpiIconGold}>
                    <FileText size={21} />
                  </div>
                </div>

                <div
                  className={`${styles.kpiCard} ${styles.kpiNavy}`}
                  style={{ animationDelay: '100ms' }}
                >
                  <div>
                    <span className={styles.kpiLabel}>Total Billed (Incl. GST)</span>
                    <div className={styles.kpiValue}>
                      PKR {invoiceSummary.totalBilled.toLocaleString()}
                    </div>
                    <span className={styles.kpiHint}>Rooms, services &amp; tax</span>
                  </div>
                  <div className={styles.kpiIconNavy}>
                    <Receipt size={21} />
                  </div>
                </div>

                <div
                  className={`${styles.kpiCard} ${styles.kpiTeal}`}
                  style={{ animationDelay: '160ms' }}
                >
                  <div>
                    <span className={styles.kpiLabel}>Total Amount Settled</span>
                    <div className={styles.kpiValue}>
                      PKR {invoiceSummary.totalPaid.toLocaleString()}
                    </div>
                    <span className={styles.kpiHint}>Paid &amp; advances received</span>
                  </div>
                  <div className={styles.kpiIconTeal}>
                    <CheckCircle2 size={21} />
                  </div>
                </div>

                <div
                  className={`${styles.kpiCard} ${styles.kpiTealGold}`}
                  style={{ animationDelay: '220ms' }}
                >
                  <div>
                    <span className={styles.kpiLabel}>Outstanding Balance</span>
                    <div
                      className={styles.kpiValue}
                      style={{
                        color: invoiceSummary.totalDue > 0 ? '#b91c1c' : '#0c907e',
                      }}
                    >
                      PKR {invoiceSummary.totalDue.toLocaleString()}
                    </div>
                    <span className={styles.kpiHint}>
                      {invoiceSummary.totalDue > 0
                        ? 'Payable at front desk'
                        : 'All folios settled'}
                    </span>
                  </div>
                  <div className={styles.kpiIconGold}>
                    <Wallet size={21} />
                  </div>
                </div>
              </section>

              <div className={styles.bookingsToolbar}>
                <div className={styles.filterRow}>
                  {INVOICE_PAY_FILTERS.map((st) => (
                    <button
                      key={st}
                      type="button"
                      className={`${styles.filterPill} ${
                        invoicePayFilter === st ? styles.filterPillActive : ''
                      }`}
                      onClick={() => setInvoicePayFilter(st)}
                    >
                      <span>{st === 'All' ? 'All Invoices' : st}</span>
                      <span className={styles.filterPillCount}>
                        {invoiceSummary.payCounts[st] ?? 0}
                      </span>
                    </button>
                  ))}
                </div>

                <div className={styles.bookingSearchBox}>
                  <Search size={16} className={styles.bookingSearchIcon} />
                  <input
                    type="text"
                    placeholder="Search INV #, booking ref, room # or suite..."
                    value={invoiceSearch}
                    onChange={(e) => setInvoiceSearch(e.target.value)}
                  />
                  {invoiceSearch && (
                    <button
                      type="button"
                      className={styles.clearSearchBtn}
                      onClick={() => setInvoiceSearch('')}
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
              </div>

              {loading ? (
                <div className={styles.loadingState}>Loading your billing invoices...</div>
              ) : filteredInvoices.length === 0 ? (
                <div className={styles.emptyHeroBox}>
                  <div className={styles.emptyIconCircle}>
                    <FileText size={26} />
                  </div>
                  <h4>No Matching Invoices Found</h4>
                  <p>
                    {invoiceRecords.length === 0
                      ? 'Your official tax invoices will appear here automatically once you reserve a suite.'
                      : 'No room invoices match the selected payment filter or search query.'}
                  </p>
                  {invoiceRecords.length === 0 ? (
                    <button
                      type="button"
                      className={styles.tealActionBtn}
                      onClick={() => navigate('/all-rooms')}
                    >
                      Browse Suites <ArrowRight size={15} className={styles.btnArrow} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={styles.goldOutlineBtnDark}
                      onClick={() => {
                        setInvoicePayFilter('All');
                        setInvoiceSearch('');
                      }}
                    >
                      <RotateCcw size={14} /> Reset Filters
                    </button>
                  )}
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                  {filteredInvoices.map(({ booking: b, fin }) => {
                    const isCancelled = b.status === 'Cancelled';
                    const roomServiceAllowed = isRoomServiceEligible(b);

                    return (
                      <article
                        key={b._id}
                        style={{
                          background: '#ffffff',
                          borderRadius: '16px',
                          border: '1px solid #e2e8f0',
                          boxShadow: '0 2px 10px rgba(15, 23, 42, 0.03)',
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            padding: '13px 22px',
                            background: '#f8fafc',
                            borderBottom: '1px solid #e2e8f0',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            flexWrap: 'wrap',
                            gap: '12px',
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              flexWrap: 'wrap',
                              gap: '10px',
                            }}
                          >
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '7px',
                                padding: '5px 12px',
                                borderRadius: '999px',
                                background: '#fdf8ee',
                                border: '1px solid rgba(220, 164, 66, 0.5)',
                                color: '#926619',
                                fontSize: '0.78rem',
                                fontWeight: 800,
                                letterSpacing: '0.5px',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              <FileText size={13} color="#b48228" />
                              {fin.invoiceNumber}
                            </span>

                            <span
                              style={{
                                fontSize: '0.78rem',
                                color: '#475569',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              Booking Ref:{' '}
                              <strong style={{ color: '#0b161e' }}>{b.bookingCode}</strong>
                            </span>

                            <span
                              style={{
                                fontSize: '0.75rem',
                                color: '#64748b',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              • Issued {formatDate(b.updatedAt || b.createdAt)}
                            </span>
                          </div>

                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              flexWrap: 'wrap',
                              gap: '8px',
                              flexShrink: 0,
                            }}
                          >
                            {renderKeyStatusBadge(b)}
                            <span
                              className={`${styles.payPill} ${getPayClass(b.paymentStatus)}`}
                              style={{ whiteSpace: 'nowrap' }}
                            >
                              {b.paymentStatus}
                            </span>
                            <span
                              className={`${styles.statusBadge} ${getStatusClass(b.status)}`}
                              style={{ whiteSpace: 'nowrap' }}
                            >
                              <span className={styles.statusDot} />
                              {b.status}
                            </span>
                          </div>
                        </div>

                        <div
                          style={{
                            padding: '20px 22px',
                            display: 'grid',
                            gridTemplateColumns: 'minmax(0, 1.35fr) minmax(290px, 0.95fr)',
                            gap: '20px',
                            alignItems: 'stretch',
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              justifyContent: 'space-between',
                              gap: '16px',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                              <img
                                src={toMediaUrl(b.room?.images?.[0])}
                                alt={b.room?.type || 'Suite'}
                                style={{
                                  width: '74px',
                                  height: '74px',
                                  borderRadius: '13px',
                                  objectFit: 'cover',
                                  border: '1px solid #e2e8f0',
                                  flexShrink: 0,
                                }}
                              />
                              <div style={{ minWidth: 0 }}>
                                <div
                                  style={{
                                    fontFamily: 'Cormorant Garamond, Playfair Display, Georgia, serif',
                                    fontSize: '1.16rem',
                                    fontWeight: 800,
                                    color: '#0b161e',
                                    lineHeight: 1.2,
                                  }}
                                >
                                  {b.room
                                    ? `${b.room.type} — Suite #${b.room.roomNumber}`
                                    : 'Luxury Suite'}
                                </div>

                                <div
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    flexWrap: 'wrap',
                                    gap: '12px',
                                    marginTop: '6px',
                                    fontSize: '0.8rem',
                                    color: '#475569',
                                  }}
                                >
                                  <span
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '5px',
                                      whiteSpace: 'nowrap',
                                    }}
                                  >
                                    <Calendar size={13} color="#0c907e" />
                                    <strong>{formatDate(b.checkInDate)}</strong> →{' '}
                                    <strong>{formatDate(b.checkOutDate)}</strong> ({b.nights || 1}{' '}
                                    {b.nights === 1 ? 'Night' : 'Nights'})
                                  </span>
                                  <span
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '5px',
                                      whiteSpace: 'nowrap',
                                    }}
                                  >
                                    <Building2 size={13} color="#b48228" />
                                    Floor {b.room?.floor || 1} • {b.room?.bedType || 'King Bed'}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {renderPaymentStatusNote(b, fin)}

                            <div
                              style={{
                                padding: '12px 14px',
                                borderRadius: '12px',
                                background: '#f8fafc',
                                border: '1px solid #e2e8f0',
                              }}
                            >
                              <div
                                style={{
                                  fontSize: '0.66rem',
                                  fontWeight: 800,
                                  letterSpacing: '1.1px',
                                  textTransform: 'uppercase',
                                  color: '#64748b',
                                  marginBottom: '8px',
                                }}
                              >
                                Included Charges Summary
                              </div>

                              <div
                                style={{
                                  display: 'flex',
                                  flexWrap: 'wrap',
                                  gap: '8px',
                                }}
                              >
                                <span
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    padding: '5px 10px',
                                    borderRadius: '8px',
                                    background: '#ffffff',
                                    border: '1px solid #e2e8f0',
                                    fontSize: '0.76rem',
                                    color: '#0b161e',
                                    fontWeight: 600,
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  <BedDouble size={13} color="#b48228" />
                                  Room ({b.nights || 1}n): PKR {fin.roomCharges.toLocaleString()}
                                </span>

                                {fin.servicesTotal > 0 && (
                                  <span
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '6px',
                                      padding: '5px 10px',
                                      borderRadius: '8px',
                                      background: '#f0fdfa',
                                      border: '1px solid #ccfbf1',
                                      fontSize: '0.76rem',
                                      color: '#0c907e',
                                      fontWeight: 700,
                                      whiteSpace: 'nowrap',
                                    }}
                                  >
                                    <UtensilsCrossed size={13} />
                                    Services ({fin.servicesList.length}): +PKR{' '}
                                    {fin.servicesTotal.toLocaleString()}
                                  </span>
                                )}

                                {fin.keyFine > 0 && (
                                  <span
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '6px',
                                      padding: '5px 10px',
                                      borderRadius: '8px',
                                      background: '#fef2f2',
                                      border: '1px solid #fecaca',
                                      fontSize: '0.76rem',
                                      color: '#b91c1c',
                                      fontWeight: 700,
                                      whiteSpace: 'nowrap',
                                    }}
                                  >
                                    <KeyRound size={13} />
                                    Key Fine: +PKR {fin.keyFine.toLocaleString()}
                                  </span>
                                )}

                                <span
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '5px',
                                    padding: '5px 10px',
                                    borderRadius: '8px',
                                    background: '#fdf8ee',
                                    border: '1px solid rgba(220, 164, 66, 0.42)',
                                    fontSize: '0.76rem',
                                    color: '#926619',
                                    fontWeight: 600,
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  GST ({fin.taxPercent}%): +PKR {fin.taxAmount.toLocaleString()}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div
                            style={{
                              background: 'linear-gradient(145deg, #fdfbf6 0%, #f8fafc 100%)',
                              border: '1px solid rgba(220, 164, 66, 0.42)',
                              borderRadius: '14px',
                              padding: '15px 18px',
                              color: '#334155',
                              display: 'flex',
                              flexDirection: 'column',
                              justifyContent: 'center',
                              gap: '6px',
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                fontSize: '0.8rem',
                                color: '#475569',
                              }}
                            >
                              <span>Room Charges ({b.nights || 1}n):</span>
                              <strong style={{ color: '#0b161e' }}>
                                PKR {fin.roomCharges.toLocaleString()}
                              </strong>
                            </div>

                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                fontSize: '0.8rem',
                                color: '#475569',
                              }}
                            >
                              <span>Additional Services ({fin.servicesList.length}):</span>
                              <strong style={{ color: '#0b161e' }}>
                                PKR {fin.servicesTotal.toLocaleString()}
                              </strong>
                            </div>

                            {fin.keyFine > 0 && (
                              <div
                                style={{
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  fontSize: '0.8rem',
                                  fontWeight: 700,
                                  color: '#b91c1c',
                                }}
                              >
                                <span>Key Replacement Fee:</span>
                                <span>PKR {fin.keyFine.toLocaleString()}</span>
                              </div>
                            )}

                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                fontSize: '0.8rem',
                                color: '#475569',
                              }}
                            >
                              <span>Hotel GST ({fin.taxPercent}% Auto):</span>
                              <strong style={{ color: '#0b161e' }}>
                                + PKR {fin.taxAmount.toLocaleString()}
                              </strong>
                            </div>

                            {fin.discountAmount > 0 && (
                              <div
                                style={{
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  fontSize: '0.8rem',
                                  fontWeight: 700,
                                  color: '#0c907e',
                                }}
                              >
                                <span>Courtesy Discount:</span>
                                <span>- PKR {fin.discountAmount.toLocaleString()}</span>
                              </div>
                            )}

                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                marginTop: '5px',
                                paddingTop: '9px',
                                borderTop: '1px solid #e2e8f0',
                              }}
                            >
                              <span
                                style={{
                                  fontSize: '0.9rem',
                                  fontWeight: 800,
                                  color: '#0b161e',
                                }}
                              >
                                Grand Total:
                              </span>
                              <span
                                style={{
                                  fontSize: '1.16rem',
                                  fontWeight: 800,
                                  color: isCancelled ? '#94a3b8' : '#b48228',
                                  textDecoration: isCancelled ? 'line-through' : 'none',
                                }}
                              >
                                PKR {fin.grandTotal.toLocaleString()}
                              </span>
                            </div>

                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                fontSize: '0.78rem',
                                color: '#64748b',
                              }}
                            >
                              <span>Advance Paid ({b.paymentStatus}):</span>
                              <span>PKR {fin.paidAmount.toLocaleString()}</span>
                            </div>

                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                fontSize: '0.83rem',
                                fontWeight: 800,
                                color: fin.balanceDue === 0 ? '#0c907e' : '#b91c1c',
                              }}
                            >
                              <span>Remaining Balance Due:</span>
                              <span>PKR {fin.balanceDue.toLocaleString()}</span>
                            </div>
                          </div>
                        </div>

                        <div
                          style={{
                            padding: '12px 22px',
                            background: '#f8fafc',
                            borderTop: '1px solid #e2e8f0',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            flexWrap: 'wrap',
                            gap: '12px',
                          }}
                        >
                          <div
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '7px',
                              fontSize: '0.77rem',
                              color: '#475569',
                              fontWeight: 700,
                            }}
                          >
                            {fin.balanceDue === 0 && !isCancelled ? (
                              <>
                                <CheckCircle2 size={15} color="#0c907e" />
                                <span style={{ color: '#0c907e' }}>
                                  Official Tax Folio Settled in Full
                                </span>
                              </>
                            ) : isCancelled ? (
                              <>
                                <XCircle size={15} color="#b91c1c" />
                                <span style={{ color: '#b91c1c' }}>Reservation Cancelled</span>
                              </>
                            ) : (
                              <>
                                <AlertCircle size={15} color="#b48228" />
                                <span style={{ color: '#926619' }}>
                                  Balance Due at Front Desk: PKR {fin.balanceDue.toLocaleString()}
                                </span>
                              </>
                            )}
                          </div>

                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '10px',
                              flexWrap: 'wrap',
                            }}
                          >
                            {b.status === 'Checked-In' && roomServiceAllowed && (
                              <button
                                type="button"
                                className={styles.voucherActionBtn}
                                style={{ whiteSpace: 'nowrap' }}
                                onClick={() => handleOpenRoomCare(b)}
                              >
                                <Wrench size={14} /> Room Care
                              </button>
                            )}

                            {renderStayRatingWidget(b)}

                            <button
                              type="button"
                              className={styles.voucherActionBtn}
                              style={{ whiteSpace: 'nowrap' }}
                              onClick={() => setVoucherBooking(b)}
                            >
                              <Receipt size={14} /> View Voucher
                            </button>

                            <button
                              type="button"
                              onClick={() => setInvoiceBooking(b)}
                              style={{
                                height: '38px',
                                padding: '0 18px',
                                borderRadius: '999px',
                                border: 'none',
                                background: '#0c907e',
                                color: '#ffffff',
                                fontFamily: 'inherit',
                                fontSize: '0.82rem',
                                fontWeight: 700,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '7px',
                                whiteSpace: 'nowrap',
                                cursor: 'pointer',
                                boxShadow: '0 6px 16px rgba(12, 144, 126, 0.24)',
                              }}
                            >
                              <Printer size={15} />
                              <span>Open &amp; Print Invoice</span>
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ==================== TAB 4: COMPACT VIP PAYMENT STATUS HUB ==================== */}
          {activeTab === 'payments' && (
            <div className={styles.tabStage}>
              {/* 4 KPI Summary Cards */}
              <section className={styles.kpiGrid}>
                <div
                  className={`${styles.kpiCard} ${styles.kpiTeal}`}
                  style={{ animationDelay: '40ms' }}
                >
                  <div>
                    <span className={styles.kpiLabel}>Total Bookings</span>
                    <div className={styles.kpiValue}>{payHubCounts.All}</div>
                    <span className={styles.kpiHint}>50% advance tracker</span>
                  </div>
                  <div className={styles.kpiIconTeal}>
                    <Landmark size={21} />
                  </div>
                </div>

                <div
                  className={`${styles.kpiCard} ${styles.kpiGold}`}
                  style={{ animationDelay: '90ms' }}
                >
                  <div>
                    <span className={styles.kpiLabel}>Pending / Verifying</span>
                    <div className={styles.kpiValue}>
                      {payHubCounts.Pending + payHubCounts.Verifying}
                    </div>
                    <span className={styles.kpiHint}>Awaiting upload or approval</span>
                  </div>
                  <div className={styles.kpiIconGold}>
                    <Clock size={21} />
                  </div>
                </div>

                <div
                  className={`${styles.kpiCard} ${styles.kpiTeal}`}
                  style={{ animationDelay: '140ms' }}
                >
                  <div>
                    <span className={styles.kpiLabel}>Approved</span>
                    <div className={styles.kpiValue}>{payHubCounts.Approved}</div>
                    <span className={styles.kpiHint}>50% advance verified</span>
                  </div>
                  <div className={styles.kpiIconTeal}>
                    <CheckCircle2 size={21} />
                  </div>
                </div>

                <div
                  className={`${styles.kpiCard} ${styles.kpiDanger}`}
                  style={{ animationDelay: '190ms' }}
                >
                  <div>
                    <span className={styles.kpiLabel}>Rejected</span>
                    <div className={styles.kpiValue}>{payHubCounts.Rejected}</div>
                    <span className={styles.kpiHint}>Re-upload required</span>
                  </div>
                  <div className={styles.kpiIconDanger}>
                    <XCircle size={21} />
                  </div>
                </div>
              </section>

              {/* Clean Filter & Search Toolbar — "All" First */}
              <div className={styles.bookingsToolbar}>
                <div className={styles.payFilterGroup}>
                  {PAYMENT_HUB_FILTERS.map((st) => (
                    <button
                      key={st}
                      type="button"
                      className={
                        payHubFilter === st ? styles.payFilterTabActive : styles.payFilterTab
                      }
                      onClick={() => setPayHubFilter(st)}
                    >
                      <span>{st}</span>
                      <span className={styles.payFilterCount}>{payHubCounts[st] ?? 0}</span>
                    </button>
                  ))}
                </div>

                <div className={styles.bookingSearchBox}>
                  <Search size={16} className={styles.bookingSearchIcon} />
                  <input
                    type="text"
                    placeholder="Search booking code, room #, suite..."
                    value={payHubSearch}
                    onChange={(e) => setPayHubSearch(e.target.value)}
                  />
                  {payHubSearch && (
                    <button
                      type="button"
                      className={styles.clearSearchBtn}
                      onClick={() => setPayHubSearch('')}
                      aria-label="Clear search"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
              </div>

              {loading ? (
                <div className={styles.loadingState}>Loading payment records...</div>
              ) : filteredPaymentHubRecords.length === 0 ? (
                <div className={styles.emptyHeroBox}>
                  <div className={styles.emptyIconCircle}>
                    <Landmark size={26} />
                  </div>
                  <h4>No Matching Payment Records</h4>
                  <p>
                    {bookings.length === 0
                      ? 'Reserve a luxury suite first to track your 50% advance transfer and receipts.'
                      : 'No reservations match the selected payment status filter or search query.'}
                  </p>
                  {bookings.length === 0 ? (
                    <button
                      type="button"
                      className={styles.tealActionBtn}
                      onClick={() => navigate('/all-rooms')}
                    >
                      Browse Suites <ArrowRight size={15} className={styles.btnArrow} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={styles.paySecondaryBtn}
                      onClick={() => {
                        setPayHubFilter('All');
                        setPayHubSearch('');
                      }}
                    >
                      <RotateCcw size={14} /> Reset Filters
                    </button>
                  )}
                </div>
              ) : (
                <div className={styles.payHubList}>
                  {filteredPaymentHubRecords.map(({ booking: b, fin, proofState }, idx) => {
                    const { proofs, pendingProof, latestProof, expiryMs, stateKey } = proofState;
                    const canUploadFifty =
                      b.status === 'Reserved' && b.paymentStatus === 'Pending' && !pendingProof;

                    const cardAccentClass =
                      stateKey === 'Approved'
                        ? styles.payCardApproved
                        : stateKey === 'Verifying'
                        ? styles.payCardVerifying
                        : stateKey === 'Rejected'
                        ? styles.payCardRejected
                        : styles.payCardPending;

                    const stateChip =
                      stateKey === 'Approved'
                        ? { label: 'Approved', cls: styles.payStateChipApproved }
                        : stateKey === 'Verifying'
                        ? { label: 'Pending Approval', cls: styles.payStateChipVerifying }
                        : stateKey === 'Rejected'
                        ? { label: 'Rejected', cls: styles.payStateChipRejected }
                        : stateKey === 'Cancelled'
                        ? { label: 'Cancelled', cls: styles.payStateChipCancelled }
                        : { label: 'Pending', cls: styles.payStateChipPending };

                    return (
                      <article
                        key={b._id}
                        className={`${styles.payCard} ${cardAccentClass}`}
                        style={{ animationDelay: `${idx * 45}ms` }}
                      >
                        {/* Clean Top Bar */}
                        <div className={styles.payCardHeader}>
                          <div className={styles.payCardHeaderLeft}>
                            <span className={styles.payCodePill}>{b.bookingCode}</span>
                            <span className={styles.payRoomMiniTag}>
                              Room #{b.room?.roomNumber || '—'} • {b.room?.type || 'Suite'}
                            </span>
                            <span className={`${styles.statusBadge} ${getStatusClass(b.status)}`}>
                              <span className={styles.statusDot} />
                              {b.status}
                            </span>
                          </div>

                          <div className={styles.payCardHeaderRight}>
                            {expiryMs !== null && b.status !== 'Cancelled' && (
                              <span className={styles.payCountdownChip}>
                                <Clock size={12} /> {formatCountdown(expiryMs)}
                              </span>
                            )}
                            <span className={stateChip.cls}>{stateChip.label}</span>
                          </div>
                        </div>

                        {/* Compact 3-Section Row: Room Details | Payment Status | Small Screenshot & Action */}
                        <div className={styles.payCompactGrid}>
                          {/* 1. Room Details */}
                          <div className={styles.payRoomCell}>
                            <img
                              src={toMediaUrl(b.room?.images?.[0])}
                              alt={b.room?.type || 'Suite'}
                              className={styles.payRoomThumbSm}
                            />
                            <div className={styles.payRoomMeta}>
                              <div className={styles.payRoomName}>
                                {b.room
                                  ? `${b.room.type} — Suite #${b.room.roomNumber}`
                                  : 'Luxury Suite'}
                              </div>
                              <div className={styles.payMetaLine}>
                                <Building2 size={12} /> Floor {b.room?.floor || 1} •{' '}
                                <BedDouble size={12} /> {b.room?.bedType || 'King Bed'}
                              </div>
                              <div className={styles.payMetaLine}>
                                <Calendar size={12} /> {formatDate(b.checkInDate)} →{' '}
                                {formatDate(b.checkOutDate)} ({b.nights || 1}N) •{' '}
                                <Users size={12} /> {b.adults || 1} Adult
                                {b.adults > 1 ? 's' : ''}
                              </div>
                            </div>
                          </div>

                          {/* 2. 50% Payment Status */}
                          <div className={styles.payStatusCell}>
                            <div className={styles.payCellEyebrow}>
                              <Wallet size={12} /> {paymentPolicy.minAdvancePercent}% Advance
                              Status
                            </div>
                            <div className={styles.payAmountMain}>
                              PKR {fin.minAdvanceAmount.toLocaleString()}
                              <span className={styles.payTotalSub}>
                                {' '}
                                / Total PKR {fin.grandTotal.toLocaleString()}
                              </span>
                            </div>

                            {stateKey === 'Approved' && (
                              <div className={styles.payMetaOk}>
                                <CheckCircle2 size={13} /> Approved • Paid PKR{' '}
                                {fin.paidAmount.toLocaleString()}
                              </div>
                            )}

                            {stateKey === 'Verifying' && pendingProof && (
                              <div className={styles.payMetaInfo}>
                                <Clock size={13} /> Under review ({pendingProof.paymentMethod})
                              </div>
                            )}

                            {stateKey === 'Rejected' && latestProof && (
                              <div className={styles.payMetaErr}>
                                <AlertCircle size={13} />{' '}
                                {latestProof.rejectionReason ||
                                  'Receipt rejected — re-upload required'}
                              </div>
                            )}

                            {stateKey === 'Pending' && (
                              <div className={styles.payMetaWarn}>
                                <Clock size={13} /> Transfer {paymentPolicy.minAdvancePercent}% &amp;
                                upload screenshot
                              </div>
                            )}
                          </div>

                          {/* 3. Small Clickable Screenshot + Modal Action Button */}
                          <div className={styles.payActionCell}>
                            {latestProof ? (
                              <button
                                type="button"
                                className={styles.paySmallThumbBtn}
                                title="Click screenshot to view & zoom"
                                onClick={() => openReceiptLightbox(latestProof, b)}
                              >
                                <img
                                  src={toProofUrl(latestProof.screenshotUrl)}
                                  alt="Submitted payment screenshot"
                                  className={styles.paySmallThumbImg}
                                />
                              </button>
                            ) : (
                              <div className={styles.payNoSlipThumb} title="No screenshot yet">
                                <ImageIcon size={17} />
                              </div>
                            )}

                            <button
                              type="button"
                              className={
                                canUploadFifty ? styles.payPrimaryBtn : styles.paySecondaryBtn
                              }
                              onClick={() => openPaymentDetailModal(b)}
                            >
                              {canUploadFifty ? (
                                <>
                                  <Upload size={14} />
                                  <span>
                                    {stateKey === 'Rejected' ? 'Re-upload Slip' : 'Upload 50% Slip'}
                                  </span>
                                </>
                              ) : (
                                <>
                                  <FileText size={14} />
                                  <span>
                                    {proofs.length > 1
                                      ? `Receipts (${proofs.length})`
                                      : 'View Details'}
                                  </span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ==================== TAB 5: ROOM CARE & SUPPORT ==================== */}
          {activeTab === 'room-care' && canAccessRoomCareTab && (
            <div className={styles.tabStage}>
              <GuestRoomCareHub
                bookings={roomServiceBookings}
                initialBookingId={roomCareBookingId}
                onNotify={showToast}
              />
            </div>
          )}

          {/* ==================== TAB 6: CONCIERGE & TRAVEL ==================== */}
          {activeTab === 'concierge' && (
            <div className={styles.tabStage}>
              <GuestConciergeHub
                bookings={bookings}
                onNotify={showToast}
                onBillingUpdated={() => refreshPortalData(true)}
              />
            </div>
          )}

          {/* ==================== TAB 7: EXECUTIVE PROFILE & SECURITY ==================== */}
          {activeTab === 'profile' && (
            <div className={`${styles.tabStage} ${styles.profileStack}`}>
              <section className={styles.profileHeroCard}>
                <div className={styles.bannerDecorTeal} />
                <div className={styles.bannerDecorGold} />

                <div className={styles.profileHeroLeft}>
                  <div className={styles.profileAvatarLg}>{initials}</div>
                  <div className={styles.profileHeroMeta}>
                    <div className={styles.profileHeroBadges}>
                      <span className={styles.profileHeroBadgeGold}>
                        <Crown size={11} /> Registered Guest
                      </span>
                      <span className={styles.profileHeroBadgeTeal}>
                        <ShieldCheck size={11} /> Identity Verified
                      </span>
                    </div>
                    <h2 className={styles.profileHeroName}>{displayName}</h2>
                    <p className={styles.profileHeroSub}>
                      <span>
                        <Mail size={13} /> {profile.email || user?.email || '—'}
                      </span>
                      {profile.cnic && (
                        <span>
                          <Lock size={12} /> CNIC: {profile.cnic}
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                <div className={styles.profileHeroStats}>
                  <div className={styles.profileHeroStatBox}>
                    <span>Total Stays</span>
                    <strong>{bookings.length}</strong>
                  </div>
                  <div className={styles.profileHeroStatBox}>
                    <span>Completed</span>
                    <strong>{completedCount}</strong>
                  </div>
                  <div className={styles.profileHeroStatBox}>
                    <span>Reviews</span>
                    <strong>{reviewsSubmittedCount}</strong>
                  </div>
                </div>
              </section>

              <div className={styles.profileGrid}>
                <form className={styles.panelCard} onSubmit={handleSaveProfile}>
                  <div className={styles.panelHeader}>
                    <div>
                      <span className={styles.panelEyebrow}>Guest Identity</span>
                      <h2 className={styles.panelTitle}>Personal Information</h2>
                    </div>
                    <span className={styles.verifiedPill}>
                      <ShieldCheck size={14} /> Verified Profile
                    </span>
                  </div>
                  <p className={styles.panelSubText}>
                    Keep your contact and residential details current for express front-desk
                    check-ins. Verified email and CNIC are locked for account safety.
                  </p>

                  <div className={styles.profileSectionDivider}>Basic Details</div>
                  <div className={styles.grid2}>
                    <div className={styles.field}>
                      <label>
                        <User size={11} /> First Name
                      </label>
                      <input
                        value={profile.firstName}
                        onChange={(e) => setProfile({ ...profile, firstName: e.target.value })}
                        required
                      />
                    </div>
                    <div className={styles.field}>
                      <label>
                        <User size={11} /> Last Name
                      </label>
                      <input
                        value={profile.lastName}
                        onChange={(e) => setProfile({ ...profile, lastName: e.target.value })}
                        required
                      />
                    </div>
                  </div>

                  <div className={styles.grid2}>
                    <div className={styles.field}>
                      <label>
                        <Phone size={11} /> Contact Number
                      </label>
                      <input
                        value={profile.contact}
                        onChange={(e) => setProfile({ ...profile, contact: e.target.value })}
                        required
                      />
                    </div>
                    <div className={styles.field}>
                      <label>Gender</label>
                      <select
                        value={profile.gender}
                        onChange={(e) => setProfile({ ...profile, gender: e.target.value })}
                      >
                        <option value="">Select Gender</option>
                        <option value="male">Male</option>
                        <option value="female">Female</option>
                        <option value="other">Other</option>
                      </select>
                    </div>
                  </div>

                  <div className={styles.profileSectionDivider}>Verified Credentials (Locked)</div>
                  <div className={styles.grid2}>
                    <div className={styles.field}>
                      <label>
                        <Lock size={11} /> Email Address
                      </label>
                      <div className={styles.lockedWrap}>
                        <input value={profile.email} disabled className={styles.lockedInput} />
                        <Mail size={14} className={styles.lockedIcon} />
                      </div>
                    </div>
                    <div className={styles.field}>
                      <label>
                        <Lock size={11} /> CNIC / National ID
                      </label>
                      <div className={styles.lockedWrap}>
                        <input
                          value={profile.cnic || 'Not on file'}
                          disabled
                          className={styles.lockedInput}
                        />
                        <Lock size={14} className={styles.lockedIcon} />
                      </div>
                    </div>
                  </div>

                  <div className={styles.profileSectionDivider}>Residence &amp; Address</div>
                  <div className={styles.grid2}>
                    <div className={styles.field}>
                      <label>
                        <Globe size={11} /> Country
                      </label>
                      <input
                        value={profile.country}
                        placeholder="e.g. Pakistan"
                        onChange={(e) => setProfile({ ...profile, country: e.target.value })}
                      />
                    </div>
                    <div className={styles.field}>
                      <label>
                        <MapPin size={11} /> City
                      </label>
                      <input
                        value={profile.city}
                        placeholder="e.g. Karachi"
                        onChange={(e) => setProfile({ ...profile, city: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className={styles.field}>
                    <label>
                      <Home size={11} /> Full Residential Address
                    </label>
                    <input
                      value={profile.address}
                      placeholder="Street, Area, City"
                      onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                    />
                  </div>

                  <div className={styles.formFooter}>
                    <button type="submit" className={styles.tealActionBtn} disabled={savingProfile}>
                      <Save size={16} />
                      <span>{savingProfile ? 'Saving Changes...' : 'Save Profile Changes'}</span>
                    </button>
                  </div>
                </form>

                <div className={styles.securityCol}>
                  <form className={styles.panelCard} onSubmit={handleChangePassword}>
                    <div className={styles.panelHeader}>
                      <div>
                        <span className={styles.panelEyebrow}>Account Protection</span>
                        <h2 className={styles.panelTitle}>Change Password</h2>
                      </div>
                      <span className={styles.securityIconBox}>
                        <KeyRound size={17} />
                      </span>
                    </div>
                    <p className={styles.panelSubText}>
                      Protect your reservations and billing records with a strong password.
                    </p>

                    <div className={styles.field}>
                      <label>Current Password</label>
                      <div className={styles.pwdWrap}>
                        <input
                          type={showPwd.current ? 'text' : 'password'}
                          value={pwdForm.currentPassword}
                          placeholder="Enter current password"
                          onChange={(e) =>
                            setPwdForm({ ...pwdForm, currentPassword: e.target.value })
                          }
                          required
                        />
                        <button
                          type="button"
                          className={styles.eyeBtn}
                          onClick={() => setShowPwd((p) => ({ ...p, current: !p.current }))}
                        >
                          {showPwd.current ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      </div>
                    </div>

                    <div className={styles.field}>
                      <label>New Password</label>
                      <div className={styles.pwdWrap}>
                        <input
                          type={showPwd.next ? 'text' : 'password'}
                          value={pwdForm.newPassword}
                          placeholder="Minimum 6 characters"
                          onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
                          required
                        />
                        <button
                          type="button"
                          className={styles.eyeBtn}
                          onClick={() => setShowPwd((p) => ({ ...p, next: !p.next }))}
                        >
                          {showPwd.next ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      </div>

                      {pwdForm.newPassword && (
                        <div className={styles.pwdStrengthWrap}>
                          <div className={styles.pwdStrengthBar}>
                            <div
                              className={styles.pwdStrengthFill}
                              style={{
                                width: `${pwdStrength.pct}%`,
                                background: pwdStrength.color,
                              }}
                            />
                          </div>
                          <span
                            className={styles.pwdStrengthMeta}
                            style={{ color: pwdStrength.color }}
                          >
                            {pwdStrength.label}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className={styles.field}>
                      <label>Confirm New Password</label>
                      <div className={styles.pwdWrap}>
                        <input
                          type={showPwd.confirm ? 'text' : 'password'}
                          value={pwdForm.confirmPassword}
                          placeholder="Re-enter new password"
                          onChange={(e) =>
                            setPwdForm({ ...pwdForm, confirmPassword: e.target.value })
                          }
                          required
                        />
                        <button
                          type="button"
                          className={styles.eyeBtn}
                          onClick={() => setShowPwd((p) => ({ ...p, confirm: !p.confirm }))}
                        >
                          {showPwd.confirm ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      </div>

                      {pwdForm.confirmPassword && (
                        <span
                          className={
                            pwdForm.newPassword === pwdForm.confirmPassword
                              ? styles.pwdMatchOk
                              : styles.pwdMatchErr
                          }
                        >
                          {pwdForm.newPassword === pwdForm.confirmPassword
                            ? '✓ Passwords match'
                            : '✕ Passwords do not match'}
                        </span>
                      )}
                    </div>

                    <div className={styles.formFooter}>
                      <button type="submit" className={styles.navyGoldBtn} disabled={savingPwd}>
                        <KeyRound size={15} />
                        <span>{savingPwd ? 'Updating...' : 'Update Password'}</span>
                      </button>
                    </div>
                  </form>

                  <div className={styles.securityChecksBox}>
                    <div className={styles.securityChecksHead}>
                      <ShieldCheck size={16} color="#0c907e" />
                      <strong>Account Protection Summary</strong>
                    </div>
                    <div className={styles.securityCheckItem}>
                      <CheckCircle2 size={14} color="#059669" />
                      <span>Email address verified &amp; locked against unauthorized edits</span>
                    </div>
                    <div className={styles.securityCheckItem}>
                      <CheckCircle2 size={14} color="#059669" />
                      <span>CNIC / ID stored securely for priority suite check-in</span>
                    </div>
                    <div className={styles.securityCheckItem}>
                      <CheckCircle2 size={14} color="#059669" />
                      <span>Encrypted HTTP-only session authentication active</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ==================== PAYMENT DETAILS / 50% UPLOAD MODAL ==================== */}
      {activePayModalRecord && (
        <div
          className={styles.payModalBackdrop}
          role="dialog"
          aria-modal="true"
          onClick={() => !uploadingProof && setPayModalBookingId('')}
        >
          <div className={styles.payModalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.payModalHeader}>
              <div>
                <span className={styles.payModalEyebrow}>
                  {activePayModalRecord.booking.bookingCode} • Suite #
                  {activePayModalRecord.booking.room?.roomNumber || '—'} (
                  {activePayModalRecord.booking.room?.type || 'Suite'})
                </span>
                <h3 className={styles.payModalTitle}>50% Advance Payment &amp; Receipts</h3>
              </div>

              <button
                type="button"
                className={styles.payIconCloseBtn}
                disabled={uploadingProof}
                aria-label="Close modal"
                onClick={() => setPayModalBookingId('')}
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.payModalBody}>
              <div className={styles.payModalSummaryStrip}>
                <div>
                  <span>Stay Schedule</span>
                  <strong>
                    {formatDate(activePayModalRecord.booking.checkInDate)} →{' '}
                    {formatDate(activePayModalRecord.booking.checkOutDate)}
                  </strong>
                  <small>
                    Floor {activePayModalRecord.booking.room?.floor || 1} •{' '}
                    {activePayModalRecord.booking.nights || 1} Night(s)
                  </small>
                </div>
                <div>
                  <span>{paymentPolicy.minAdvancePercent}% Advance</span>
                  <strong style={{ color: '#0c907e' }}>
                    PKR {activePayModalRecord.fin.minAdvanceAmount.toLocaleString()}
                  </strong>
                  <small>
                    Total: PKR {activePayModalRecord.fin.grandTotal.toLocaleString()}
                  </small>
                </div>
                <div>
                  <span>Payment Status</span>
                  <strong>{activePayModalRecord.proofState.stateKey}</strong>
                  <small>
                    Paid: PKR {activePayModalRecord.fin.paidAmount.toLocaleString()}
                  </small>
                </div>
              </div>

              {/* Upload Section (Only When Pending / Rejected & Reserved) */}
              {activePayModalRecord.booking.status === 'Reserved' &&
                activePayModalRecord.booking.paymentStatus === 'Pending' &&
                !activePayModalRecord.proofState.pendingProof && (
                  <>
                    <div className={styles.payModalSectionTitle}>
                      <Landmark size={14} /> Official Hotel Bank &amp; Raast Accounts
                    </div>

                    <div className={styles.payBankGrid}>
                      {paymentAccounts.map((acc) => {
                        const accKey = `mod-acc-${acc.id}`;
                        const ibanKey = `mod-iban-${acc.id}`;
                        return (
                          <div key={acc.id || acc.accountNumber} className={styles.payBankCard}>
                            <div>
                              <div className={styles.payBankTitle}>{acc.bankName}</div>
                              <div className={styles.payBankSubtitle}>{acc.accountTitle}</div>
                            </div>

                            <div className={styles.payBankFieldRow}>
                              <div>
                                <small>Account / Mobile #</small>
                                <strong>{acc.accountNumber}</strong>
                              </div>
                              <button
                                type="button"
                                className={`${styles.payCopyBtn} ${
                                  copiedKey === accKey ? styles.payCopyBtnCopied : ''
                                }`}
                                onClick={() => handleCopyBankField(acc.accountNumber, accKey)}
                              >
                                {copiedKey === accKey ? (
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
                              <div className={styles.payBankFieldRow}>
                                <div style={{ minWidth: 0 }}>
                                  <small>IBAN / Raast ID</small>
                                  <strong>{acc.iban}</strong>
                                </div>
                                <button
                                  type="button"
                                  className={`${styles.payCopyBtn} ${
                                    copiedKey === ibanKey ? styles.payCopyBtnCopied : ''
                                  }`}
                                  onClick={() => handleCopyBankField(acc.iban, ibanKey)}
                                >
                                  {copiedKey === ibanKey ? (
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
                          </div>
                        );
                      })}
                    </div>

                    <form
                      className={styles.payFormCard}
                      onSubmit={(e) =>
                        handleSubmitPaymentProof(e, activePayModalRecord.booking._id)
                      }
                    >
                      <div className={styles.payModalSectionTitle} style={{ marginBottom: 2 }}>
                        <Upload size={14} /> Upload {paymentPolicy.minAdvancePercent}% Advance
                        Screenshot
                      </div>

                      {proofError && <div className={styles.payFormError}>{proofError}</div>}

                      <div className={styles.grid2}>
                        <div className={styles.field} style={{ marginBottom: 0 }}>
                          <label>Payment Method</label>
                          <select
                            value={proofForm.paymentMethod}
                            onChange={(e) =>
                              setProofForm((prev) => ({ ...prev, paymentMethod: e.target.value }))
                            }
                          >
                            <option value="Bank Transfer">Bank Transfer</option>
                            <option value="Raast">Raast Instant</option>
                            <option value="EasyPaisa">EasyPaisa</option>
                            <option value="JazzCash">JazzCash</option>
                          </select>
                        </div>

                        <div className={styles.field} style={{ marginBottom: 0 }}>
                          <label>50% Advance Amount (PKR) *</label>
                          <input
                            type="number"
                            min={1}
                            required
                            value={proofForm.claimedAmount}
                            onChange={(e) =>
                              setProofForm((prev) => ({ ...prev, claimedAmount: e.target.value }))
                            }
                          />
                        </div>
                      </div>

                      <div className={styles.grid2}>
                        <div className={styles.field} style={{ marginBottom: 0 }}>
                          <label>Paid To Account</label>
                          <select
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

                        <div className={styles.field} style={{ marginBottom: 0 }}>
                          <label>Transaction ID / TID (Optional)</label>
                          <input
                            type="text"
                            placeholder="e.g. RAAST-782341"
                            value={proofForm.transactionId}
                            onChange={(e) =>
                              setProofForm((prev) => ({ ...prev, transactionId: e.target.value }))
                            }
                          />
                        </div>
                      </div>

                      <div className={styles.field} style={{ marginBottom: 0 }}>
                        <label>Receipt Screenshot (JPG / PNG) *</label>
                        <label className={styles.payDropZone}>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleScreenshotSelect}
                            style={{ display: 'none' }}
                          />
                          <div className={styles.payDropZoneInner}>
                            {screenshotPreview ? (
                              <>
                                <img
                                  src={screenshotPreview}
                                  alt="Receipt preview"
                                  className={styles.payDropPreviewImg}
                                />
                                <div>
                                  <strong>{screenshotFile?.name}</strong>
                                  <span style={{ color: '#0c907e', fontWeight: 700 }}>
                                    Click to change screenshot
                                  </span>
                                </div>
                              </>
                            ) : (
                              <>
                                <ImageIcon size={22} color="#0c907e" />
                                <div>
                                  <strong>Click to choose 50% advance screenshot</strong>
                                  <span>
                                    Clear receipt showing amount &amp; reference (max 10 MB)
                                  </span>
                                </div>
                              </>
                            )}
                          </div>
                        </label>
                      </div>

                      <button
                        type="submit"
                        className={styles.paySubmitBtn}
                        disabled={uploadingProof}
                      >
                        {uploadingProof ? (
                          <>
                            <Loader2 size={16} className={styles.spinIcon} />
                            <span>Uploading...</span>
                          </>
                        ) : (
                          <>
                            <Upload size={15} />
                            <span>Submit 50% Advance Proof</span>
                          </>
                        )}
                      </button>
                    </form>
                  </>
                )}

              {/* Submitted Receipts History Inside Modal */}
              {activePayModalRecord.proofState.proofs.length > 0 && (
                <div>
                  <div className={styles.payModalSectionTitle}>
                    <ImageIcon size={14} /> Submitted Screenshots (
                    {activePayModalRecord.proofState.proofs.length})
                  </div>

                  <div className={styles.payModalReceiptsList}>
                    {[...activePayModalRecord.proofState.proofs].reverse().map((p) => {
                      const chipCls =
                        p.status === 'Approved'
                          ? styles.payStateChipApproved
                          : p.status === 'Rejected'
                          ? styles.payStateChipRejected
                          : styles.payStateChipVerifying;

                      return (
                        <div key={p._id} className={styles.payModalReceiptRow}>
                          <div className={styles.payModalReceiptLeft}>
                            <button
                              type="button"
                              className={styles.paySmallThumbBtn}
                              title="Click screenshot to view & zoom"
                              onClick={() => openReceiptLightbox(p, activePayModalRecord.booking)}
                            >
                              <img
                                src={toProofUrl(p.screenshotUrl)}
                                alt="Uploaded receipt"
                                className={styles.paySmallThumbImg}
                              />
                            </button>

                            <div className={styles.payReceiptInfo}>
                              <div className={styles.payReceiptAmount}>
                                PKR {Number(p.claimedAmount || 0).toLocaleString()} •{' '}
                                {p.paymentMethod}
                              </div>
                              <div className={styles.payReceiptDate}>
                                {formatDateTime(p.submittedAt)}
                                {p.transactionId ? ` • TID: ${p.transactionId}` : ''}
                              </div>
                              {p.status === 'Approved' && p.approvedAmount > 0 && (
                                <div className={styles.payReceiptMetaOk}>
                                  Approved PKR {Number(p.approvedAmount).toLocaleString()} by{' '}
                                  {p.reviewedByName || 'Front Desk'}
                                </div>
                              )}
                              {p.status === 'Rejected' && p.rejectionReason && (
                                <div className={styles.payReceiptMetaErr}>
                                  Rejected: {p.rejectionReason}
                                </div>
                              )}
                            </div>
                          </div>

                          <span className={chipCls}>{p.status}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== CLEAN LIGHT ZOOMABLE SCREENSHOT LIGHTBOX ==================== */}
      {lightbox.open && (
        <div
          className={styles.payLightboxOverlay}
          role="dialog"
          aria-modal="true"
          onClick={() => setLightbox({ open: false, src: '', title: '', subtitle: '', zoom: 1 })}
        >
          <div className={styles.payLightboxModal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.payLightboxHeader}>
              <div className={styles.payLightboxTitleGroup}>
                <div className={styles.payLightboxTitle}>{lightbox.title}</div>
                <div className={styles.payLightboxSub}>{lightbox.subtitle}</div>
              </div>

              <div className={styles.payLightboxControls}>
                <button
                  type="button"
                  className={styles.payLbBtn}
                  title="Zoom Out (-)"
                  onClick={() =>
                    setLightbox((prev) => ({
                      ...prev,
                      zoom: Math.max(0.5, +(prev.zoom - 0.25).toFixed(2)),
                    }))
                  }
                >
                  <ZoomOut size={15} />
                </button>
                <button
                  type="button"
                  className={styles.payLbBtn}
                  title="Reset Zoom (0)"
                  onClick={() => setLightbox((prev) => ({ ...prev, zoom: 1 }))}
                >
                  {Math.round(lightbox.zoom * 100)}%
                </button>
                <button
                  type="button"
                  className={styles.payLbBtn}
                  title="Zoom In (+)"
                  onClick={() =>
                    setLightbox((prev) => ({
                      ...prev,
                      zoom: Math.min(3, +(prev.zoom + 0.25).toFixed(2)),
                    }))
                  }
                >
                  <ZoomIn size={15} />
                </button>
                <a
                  href={lightbox.src}
                  target="_blank"
                  rel="noreferrer"
                  className={styles.payLbBtn}
                  title="Open Original Image in New Tab"
                >
                  <ExternalLink size={15} />
                </a>
                <button
                  type="button"
                  className={styles.payIconCloseBtn}
                  aria-label="Close receipt viewer"
                  onClick={() =>
                    setLightbox({ open: false, src: '', title: '', subtitle: '', zoom: 1 })
                  }
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className={styles.payLightboxStage}>
              <img
                src={lightbox.src}
                alt="Zoomed payment receipt"
                className={`${styles.payLightboxImg} ${
                  lightbox.zoom > 1 ? styles.payLightboxImgZoomed : ''
                }`}
                style={{ transform: `scale(${lightbox.zoom})` }}
                onClick={() =>
                  setLightbox((prev) => ({ ...prev, zoom: prev.zoom > 1 ? 1 : 1.75 }))
                }
              />
            </div>
          </div>
        </div>
      )}

      {/* ==================== 1-TIME GUEST FEEDBACK MODAL ==================== */}
      {feedbackBooking && !myFeedbacks[String(feedbackBooking._id)] && (
        <GuestFeedbackModal
          booking={feedbackBooking}
          existingFeedback={null}
          onClose={() => setFeedbackBooking(null)}
          onSaved={(savedFb, msg) => {
            setMyFeedbacks((prev) => ({
              ...prev,
              [String(feedbackBooking._id)]: savedFb,
            }));
            showToast(msg || 'Thank you for rating your stay!');
          }}
        />
      )}

      {/* ==================== OFFICIAL LUXURY VOUCHER MODAL ==================== */}
      {voucherBooking && (
        <div className={styles.modalOverlay} onClick={() => setVoucherBooking(null)}>
          <div className={styles.voucherModal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.voucherHeader}>
              <div>
                <span className={styles.voucherBrand}>LUXURYSTAY • OFFICIAL VOUCHER</span>
                <h3 className={styles.voucherCode}>{voucherBooking.bookingCode}</h3>
              </div>
              <button
                type="button"
                className={styles.modalCloseBtn}
                onClick={() => setVoucherBooking(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.voucherBody}>
              <div className={styles.voucherSuiteBanner}>
                <img
                  src={toMediaUrl(voucherBooking.room?.images?.[0])}
                  alt="Suite"
                  className={styles.voucherThumb}
                />
                <div>
                  <span className={styles.voucherSuiteTag}>
                    {voucherBooking.room?.type || 'Luxury Suite'}
                  </span>
                  <h4>
                    {voucherBooking.room
                      ? `Suite #${voucherBooking.room.roomNumber}`
                      : 'Reserved Suite'}
                  </h4>
                  <p>
                    {voucherBooking.room?.bedType || 'King Bed'}
                    {voucherBooking.room?.floor
                      ? ` • Floor ${String(voucherBooking.room.floor).toUpperCase()}`
                      : ''}
                  </p>
                </div>
              </div>

              <div className={styles.voucherDatesRow}>
                <div>
                  <span>Check-In</span>
                  <strong>{formatDate(voucherBooking.checkInDate)}</strong>
                  <small>From 2:00 PM</small>
                </div>
                <div className={styles.voucherNightsBadge}>
                  {voucherBooking.nights || 1}{' '}
                  {voucherBooking.nights === 1 ? 'Night' : 'Nights'}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span>Check-Out</span>
                  <strong>{formatDate(voucherBooking.checkOutDate)}</strong>
                  <small>Until 12:00 PM</small>
                </div>
              </div>

              <div className={styles.voucherDetailsList}>
                <div className={styles.voucherRow}>
                  <span>Guest Name</span>
                  <strong>{displayName}</strong>
                </div>
                <div className={styles.voucherRow}>
                  <span>Contact / Email</span>
                  <strong>{profile.contact || profile.email || '—'}</strong>
                </div>
                <div className={styles.voucherRow}>
                  <span>Occupancy</span>
                  <strong>
                    {voucherBooking.adults || 1} Adults
                    {voucherBooking.children ? `, ${voucherBooking.children} Children` : ''}
                  </strong>
                </div>
                <div className={styles.voucherRow}>
                  <span>Reservation Status</span>
                  <strong>{voucherBooking.status}</strong>
                </div>
                <div className={styles.voucherRow}>
                  <span>Payment Status</span>
                  <strong>{voucherBooking.paymentStatus}</strong>
                </div>
                {voucherBooking.status === 'Checked-In' && (
                  <div className={styles.voucherRow}>
                    <span>Room Keys</span>
                    <strong style={{ color: '#8a5a10' }}>
                      {voucherBooking.roomKey?.cardsIssued || 2} Key(s) Issued • Room{' '}
                      {voucherBooking.room?.roomNumber || '—'}
                      {hasActiveKey(voucherBooking) && voucherBooking.roomKey?.digitalPin
                        ? ` (PIN: ${voucherBooking.roomKey.digitalPin})`
                        : ''}
                    </strong>
                  </div>
                )}
                {voucherBooking.status === 'Checked-Out' && (
                  <div className={styles.voucherRow}>
                    <span>Room Keys</span>
                    <strong style={{ color: '#475569' }}>Keys Returned</strong>
                  </div>
                )}
                {Number(voucherBooking.roomKey?.replacementFee || 0) > 0 && (
                  <div className={styles.voucherRow}>
                    <span>Key Replacement Charges</span>
                    <strong style={{ color: '#b45309' }}>
                      +PKR {Number(voucherBooking.roomKey.replacementFee).toLocaleString()}
                    </strong>
                  </div>
                )}
                {voucherBooking.specialNotes && (
                  <div className={styles.voucherRow}>
                    <span>Special Request</span>
                    <strong>{voucherBooking.specialNotes}</strong>
                  </div>
                )}
              </div>

              <div className={styles.voucherTotalBar}>
                <div>
                  <span>Total Tariff (Incl. GST)</span>
                  <small>Taxes &amp; concierge included</small>
                </div>
                <strong>
                  PKR{' '}
                  {computeInvoiceFinancials(
                    voucherBooking,
                    paymentPolicy.taxPercent,
                    paymentPolicy.minAdvancePercent
                  ).grandTotal.toLocaleString()}
                </strong>
              </div>

              <div className={styles.voucherFooterBtns}>
                <button
                  type="button"
                  className={styles.goldOutlineBtnDark}
                  onClick={() => window.print()}
                >
                  <Printer size={15} /> Print Voucher
                </button>
                <button
                  type="button"
                  className={styles.tealActionBtnSm}
                  onClick={() => setVoucherBooking(null)}
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== OFFICIAL PRINTABLE TAX INVOICE MODAL ==================== */}
      {invoiceBooking && (
        <InvoiceModal
          booking={invoiceBooking}
          guestOverride={profile}
          onClose={() => setInvoiceBooking(null)}
        />
      )}

      {/* ANIMATED TOAST */}
      {toast.message && (
        <div
          className={`${styles.toast} ${
            toast.type === 'error' ? styles.toastError : styles.toastSuccess
          }`}
        >
          {toast.type === 'error' ? <XCircle size={17} /> : <CheckCircle2 size={17} />}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
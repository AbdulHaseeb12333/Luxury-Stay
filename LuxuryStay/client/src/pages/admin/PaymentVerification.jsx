import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import {
  Landmark,
  CheckCircle2,
  XCircle,
  Clock,
  Building2,
  BedDouble,
  Users,
  User,
  Phone,
  Mail,
  CreditCard,
  ArrowLeft,
  ZoomIn,
  ZoomOut,
  X,
  ExternalLink,
  Loader2,
  Search,
  Wallet,
  Calendar,
  AlertCircle,
  FileCheck2,
} from 'lucide-react';
import api from '../../services/api';
import LuxuryLoader from '../../components/common/LuxuryLoader';
import styles from './PaymentVerification.module.css';

const API_ORIGIN = (
  import.meta.env?.VITE_API_URL || 'http://localhost:5000/api'
).replace(/\/api\/?$/, '');

const FALLBACK_ROOM_IMAGE =
  'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=800&q=80';

const DEFAULT_MIN_ADVANCE_PERCENT = 50;
const DEFAULT_TAX_PERCENT = 15;

const REJECT_PRESETS = [
  'Screenshot is blurry or cropped — please upload full 50% advance receipt.',
  'Transferred amount does not match the 50% advance amount.',
  'Payment not received in hotel bank/Raast account yet.',
  'Invalid or duplicate transaction reference.',
];

const toMediaUrl = (path) => {
  if (!path) return FALLBACK_ROOM_IMAGE;
  return path.startsWith('http') ? path : `${API_ORIGIN}${path}`;
};

const toProofUrl = (path) => {
  if (!path) return '';
  return path.startsWith('http') ? path : `${API_ORIGIN}${path}`;
};

const formatDate = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '—';

const formatDateTime = (iso) =>
  iso
    ? new Date(iso).toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';

const PaymentVerification = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const focusBookingId = searchParams.get('bookingId') || '';

  const [loading, setLoading] = useState(true);
  const [bookings, setBookings] = useState([]);
  const [liveConfig, setLiveConfig] = useState({
    taxPercent: DEFAULT_TAX_PERCENT,
    minAdvancePercent: DEFAULT_MIN_ADVANCE_PERCENT,
  });

  // "All" first & default
  const [filterTab, setFilterTab] = useState('All');
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState({ text: '', isError: false });

  // Review & Approve/Reject Form Modal state
  const [reviewModal, setReviewModal] = useState(null);
  const [approvedAmountInput, setApprovedAmountInput] = useState('');
  const [rejectReasonInput, setRejectReasonInput] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // Same-tab zoomable screenshot lightbox
  const [viewer, setViewer] = useState({
    open: false,
    src: '',
    title: '',
    subtitle: '',
    zoom: 1,
  });

  const showToast = useCallback((text, isError = false) => {
    setToast({ text, isError });
    setTimeout(() => setToast({ text: '', isError: false }), 4200);
  }, []);

  const loadVerificationQueue = useCallback(async () => {
    try {
      const res = await api.get('/bookings');
      const list = res.data?.bookings || [];
      setBookings(list);
      if (res.data?.liveConfig) {
        setLiveConfig((prev) => ({ ...prev, ...res.data.liveConfig }));
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load payment verification queue', true);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadVerificationQueue();
  }, [loadVerificationQueue]);

  // Keyboard shortcuts & background scroll lock for modals
  useEffect(() => {
    if (!viewer.open && !reviewModal) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (viewer.open) {
          setViewer({ open: false, src: '', title: '', subtitle: '', zoom: 1 });
        } else if (reviewModal && !submittingReview) {
          setReviewModal(null);
        }
      } else if (viewer.open && (e.key === '+' || e.key === '=')) {
        setViewer((v) => ({ ...v, zoom: Math.min(3, +(v.zoom + 0.25).toFixed(2)) }));
      } else if (viewer.open && e.key === '-') {
        setViewer((v) => ({ ...v, zoom: Math.max(0.5, +(v.zoom - 0.25).toFixed(2)) }));
      } else if (viewer.open && e.key === '0') {
        setViewer((v) => ({ ...v, zoom: 1 }));
      }
    };

    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [viewer.open, reviewModal, submittingReview]);

  const taxPct = Number(liveConfig.taxPercent ?? DEFAULT_TAX_PERCENT);
  const advancePct = Number(liveConfig.minAdvancePercent ?? DEFAULT_MIN_ADVANCE_PERCENT);

  const getGrandTotal = useCallback(
    (b) => {
      const base = Number(b.totalAmount || 0);
      const keyFine = Number(b.roomKey?.replacementFee || 0);
      const services = Array.isArray(b.serviceCharges)
        ? b.serviceCharges
            .filter((s) => String(s.category || '').toLowerCase() !== 'airport transfer')
            .reduce((acc, s) => acc + (Number(s.total) || 0), 0)
        : Number(b.extraServicesTotal || 0);
      const subtotal = base + keyFine + services;
      const appliedTax =
        b.taxPercent !== undefined && b.taxPercent !== null && Number(b.taxPercent) > 0
          ? Number(b.taxPercent)
          : taxPct;
      const taxAmt = Math.round((subtotal * appliedTax) / 100);
      const discount = Number(b.discountAmount || 0);
      return Math.max(0, subtotal + taxAmt - discount);
    },
    [taxPct]
  );

  const focusedAwaitingBooking = useMemo(() => {
    if (!focusBookingId) return null;
    const match = bookings.find((b) => String(b._id) === String(focusBookingId));
    if (!match || match.status === 'Cancelled') return null;
    const proofs = Array.isArray(match.paymentProofs) ? match.paymentProofs : [];
    return proofs.length === 0 ? match : null;
  }, [bookings, focusBookingId]);

  const verificationItems = useMemo(() => {
    const items = [];
    bookings.forEach((b) => {
      if (b.status === 'Cancelled') return;
      const proofs = Array.isArray(b.paymentProofs) ? b.paymentProofs : [];
      if (proofs.length === 0) return;

      const sorted = [...proofs].sort(
        (a, c) => new Date(c.submittedAt || 0) - new Date(a.submittedAt || 0)
      );

      sorted.forEach((proof) => {
        items.push({
          booking: b,
          proof,
          grandTotal: getGrandTotal(b),
        });
      });
    });

    items.sort((a, b) => {
      if (focusBookingId) {
        const aFocus = String(a.booking._id) === String(focusBookingId) ? 1 : 0;
        const bFocus = String(b.booking._id) === String(focusBookingId) ? 1 : 0;
        if (aFocus !== bFocus) return bFocus - aFocus;
      }
      return new Date(b.proof.submittedAt || 0) - new Date(a.proof.submittedAt || 0);
    });

    return items;
  }, [bookings, focusBookingId, getGrandTotal]);

  const counts = useMemo(
    () => ({
      All: verificationItems.length,
      Pending: verificationItems.filter((x) => x.proof.status === 'Pending').length,
      Approved: verificationItems.filter((x) => x.proof.status === 'Approved').length,
      Rejected: verificationItems.filter((x) => x.proof.status === 'Rejected').length,
    }),
    [verificationItems]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return verificationItems.filter(({ booking: b, proof: p }) => {
      if (filterTab !== 'All' && p.status !== filterTab) return false;
      if (!q) return true;
      const code = (b.bookingCode || '').toLowerCase();
      const guest = `${b.guest?.firstName || ''} ${b.guest?.lastName || ''}`.toLowerCase();
      const contact = (b.guest?.contact || '').toLowerCase();
      const roomNum = String(b.room?.roomNumber || '').toLowerCase();
      const roomType = (b.room?.type || '').toLowerCase();
      const tid = (p.transactionId || '').toLowerCase();
      return (
        code.includes(q) ||
        guest.includes(q) ||
        contact.includes(q) ||
        roomNum.includes(q) ||
        roomType.includes(q) ||
        tid.includes(q)
      );
    });
  }, [verificationItems, filterTab, search]);

  const openProofViewer = (booking, proof) => {
    const url = toProofUrl(proof?.screenshotUrl);
    if (!url) return;
    const guestName =
      `${booking.guest?.firstName || ''} ${booking.guest?.lastName || ''}`.trim() ||
      'Online Guest';
    setViewer({
      open: true,
      src: url,
      title: `${booking.bookingCode} • ${guestName} • Room #${booking.room?.roomNumber || '—'}`,
      subtitle: `PKR ${Number(proof.claimedAmount || 0).toLocaleString()} • ${
        proof.paymentMethod
      }${proof.bankName ? ` (${proof.bankName})` : ''} • ${proof.status}`,
      zoom: 1,
    });
  };

  const openReviewModal = (item) => {
    setApprovedAmountInput(String(item.proof.claimedAmount || ''));
    setRejectReasonInput('');
    setReviewModal(item);
  };

  const handleSubmitReview = async (action) => {
    if (!reviewModal) return;
    const { booking, proof } = reviewModal;

    if (action === 'approve') {
      const numAmt = Math.round(Number(approvedAmountInput) || 0);
      if (numAmt <= 0) {
        showToast('Please enter a valid 50% advance amount in PKR.', true);
        return;
      }

      setSubmittingReview(true);
      try {
        const res = await api.patch(
          `/bookings/${booking._id}/payment-proofs/${proof._id}/review`,
          { action: 'approve', approvedAmount: numAmt }
        );
        showToast(res.data?.message || '50% advance payment approved successfully.');
        setReviewModal(null);
        await loadVerificationQueue();
      } catch (err) {
        showToast(err.response?.data?.message || 'Failed to approve payment proof', true);
      } finally {
        setSubmittingReview(false);
      }
      return;
    }

    const reason =
      rejectReasonInput.trim() ||
      'Receipt could not be verified. Please upload a clear, valid 50% advance screenshot.';

    setSubmittingReview(true);
    try {
      const res = await api.patch(
        `/bookings/${booking._id}/payment-proofs/${proof._id}/review`,
        { action: 'reject', rejectionReason: reason }
      );
      showToast(res.data?.message || 'Payment receipt rejected. Guest has been notified.');
      setReviewModal(null);
      await loadVerificationQueue();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to reject payment proof', true);
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) return <LuxuryLoader message="Loading Payment Verification..." />;

  return (
    <div className={styles.pageWrap}>
      {/* Page Header */}
      <div className={styles.pageHeader}>
        <div>
          <div className={styles.eyebrow}>
            <span className={styles.eyebrowLine} />
            <span>Front-Desk Treasury &amp; Audit</span>
          </div>
          <h1 className={styles.pageTitle}>
            Payment <span>Verification</span>
          </h1>
          <p className={styles.pageSub}>
            Review guest &amp; room reservations with submitted 50% advance receipts. Click any
            screenshot to inspect or open the verification form to approve or reject.
          </p>
        </div>

        <button
          type="button"
          className={styles.backToResBtn}
          onClick={() => navigate('/admin/reservations')}
        >
          <ArrowLeft size={15} />
          <span>Back to Reservations</span>
        </button>
      </div>

      {/* 4-Card KPI Strip */}
      <div className={styles.statsStrip}>
        <div className={`${styles.statCell} ${styles.statTeal}`}>
          <div>
            <div className={styles.statLabel}>Total Receipts</div>
            <div className={styles.statValue}>{counts.All}</div>
            <div className={styles.statHint}>All submitted slips</div>
          </div>
          <div className={styles.statIconTeal}>
            <Landmark size={20} />
          </div>
        </div>

        <div className={`${styles.statCell} ${styles.statAmber}`}>
          <div>
            <div className={styles.statLabel}>Pending Review</div>
            <div className={styles.statValue}>{counts.Pending}</div>
            <div className={styles.statHint}>Awaiting verification</div>
          </div>
          <div className={styles.statIconAmber}>
            <Clock size={20} />
          </div>
        </div>

        <div className={`${styles.statCell} ${styles.statGreen}`}>
          <div>
            <div className={styles.statLabel}>Approved</div>
            <div className={styles.statValue}>{counts.Approved}</div>
            <div className={styles.statHint}>{advancePct}% advance verified</div>
          </div>
          <div className={styles.statIconGreen}>
            <CheckCircle2 size={20} />
          </div>
        </div>

        <div className={`${styles.statCell} ${styles.statDanger}`}>
          <div>
            <div className={styles.statLabel}>Rejected</div>
            <div className={styles.statValue}>{counts.Rejected}</div>
            <div className={styles.statHint}>Returned to guest</div>
          </div>
          <div className={styles.statIconDanger}>
            <XCircle size={20} />
          </div>
        </div>
      </div>

      {toast.text && (
        <div
          className={`${styles.toastBanner} ${
            toast.isError ? styles.toastBannerError : ''
          }`}
        >
          {toast.isError ? <XCircle size={17} /> : <CheckCircle2 size={17} />}
          <span>{toast.text}</span>
        </div>
      )}

      {focusedAwaitingBooking && (
        <div className={`${styles.toastBanner} ${styles.toastBannerWarn}`}>
          <AlertCircle size={17} />
          <span>
            Booking <strong>{focusedAwaitingBooking.bookingCode}</strong> (
            {focusedAwaitingBooking.guest?.firstName} {focusedAwaitingBooking.guest?.lastName} •
            Room #{focusedAwaitingBooking.room?.roomNumber || '—'}) has not uploaded a 50% advance
            screenshot yet.
          </span>
        </div>
      )}

      {/* Filter & Search Bar — "All" First */}
      <section className={styles.toolbarCard}>
        <div className={styles.filterGroup}>
          {['All', 'Pending', 'Approved', 'Rejected'].map((tab) => (
            <button
              key={tab}
              type="button"
              className={filterTab === tab ? styles.filterTabActive : styles.filterTab}
              onClick={() => setFilterTab(tab)}
            >
              <span>{tab}</span>
              <span className={styles.filterCount}>{counts[tab] ?? 0}</span>
            </button>
          ))}
        </div>

        <div className={styles.searchWrap}>
          <Search size={15} className={styles.searchIcon} />
          <input
            type="text"
            className={styles.searchInput}
            placeholder="Search booking code, guest, room #, TID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              type="button"
              className={styles.clearSearchBtn}
              onClick={() => setSearch('')}
              aria-label="Clear search"
            >
              <X size={13} />
            </button>
          )}
        </div>
      </section>

      {/* Compact Executive Cards List */}
      {filteredItems.length === 0 ? (
        <div className={styles.emptyCard}>
          <div className={styles.emptyIconWrap}>
            <Landmark size={26} />
          </div>
          <h3>No {filterTab === 'All' ? '' : filterTab} Payment Receipts</h3>
          <p>
            {filterTab === 'Pending'
              ? 'All submitted 50% advance payment screenshots have been reviewed.'
              : 'No payment records match the selected filter or search query.'}
          </p>
        </div>
      ) : (
        <div className={styles.cardsStack}>
          {filteredItems.map((item, idx) => {
            const { booking: b, proof: p, grandTotal } = item;
            const isHighlighted = focusBookingId && String(b._id) === String(focusBookingId);
            const isPending = p.status === 'Pending' && b.status !== 'Cancelled';
            const targetAdvance = Math.round((grandTotal * advancePct) / 100);
            const guestName =
              `${b.guest?.firstName || ''} ${b.guest?.lastName || ''}`.trim() || 'Online Guest';

            const cardAccent =
              p.status === 'Approved'
                ? styles.cardApproved
                : p.status === 'Rejected'
                ? styles.cardRejected
                : styles.cardPending;

            const statusChipClass =
              p.status === 'Approved'
                ? styles.statusApproved
                : p.status === 'Rejected'
                ? styles.statusRejected
                : styles.statusPending;

            return (
              <article
                key={p._id}
                className={`${styles.verifyCard} ${cardAccent} ${
                  isHighlighted ? styles.cardHighlight : ''
                }`}
                style={{ animationDelay: `${idx * 45}ms` }}
              >
                {/* Compact Header Bar */}
                <div className={styles.cardTopBar}>
                  <div className={styles.cardTopLeft}>
                    <span className={styles.codePill}>{b.bookingCode}</span>
                    <span className={styles.roomMiniTag}>
                      Room #{b.room?.roomNumber || '—'} • {b.room?.type || 'Suite'}
                    </span>
                    <span className={styles.submittedTime}>
                      Uploaded {formatDateTime(p.submittedAt)}
                    </span>
                  </div>

                  <span className={statusChipClass}>{p.status}</span>
                </div>

                {/* Clean 4-Part Horizontal Row: Room Info | Guest Info | Payment Info | Small Screenshot & Action */}
                <div className={styles.compactGrid}>
                  {/* 1. Room Info */}
                  <div className={styles.roomCell}>
                    <img
                      src={toMediaUrl(b.room?.images?.[0])}
                      alt={b.room?.type || 'Suite'}
                      className={styles.roomThumb}
                    />
                    <div className={styles.roomMeta}>
                      <div className={styles.roomName}>
                        {b.room?.type || 'Suite'} — #{b.room?.roomNumber || '—'}
                      </div>
                      <div className={styles.metaLine}>
                        <Building2 size={12} /> Floor {b.room?.floor || 1} •{' '}
                        <BedDouble size={12} /> {b.room?.bedType || 'King Bed'}
                      </div>
                      <div className={styles.metaLine}>
                        <Calendar size={12} /> {formatDate(b.checkInDate)} →{' '}
                        {formatDate(b.checkOutDate)} ({b.nights || 1}N)
                      </div>
                    </div>
                  </div>

                  {/* 2. Guest Info */}
                  <div className={styles.infoCell}>
                    <div className={styles.cellEyebrow}>
                      <User size={12} /> Guest Info
                    </div>
                    <div className={styles.guestName}>{guestName}</div>
                    <div className={styles.metaLine}>
                      <Phone size={12} /> {b.guest?.contact || '—'}
                    </div>
                    <div className={styles.metaLine}>
                      <Mail size={12} /> {b.guest?.email || '—'}
                    </div>
                    <div className={styles.metaLine}>
                      <Users size={12} /> {b.adults || 1} Guest{b.adults > 1 ? 's' : ''} • Status:{' '}
                      <strong>{b.status}</strong>
                    </div>
                  </div>

                  {/* 3. Payment Info */}
                  <div className={styles.infoCell}>
                    <div className={styles.cellEyebrow}>
                      <Wallet size={12} /> Payment Summary
                    </div>
                    <div className={styles.payAmountMain}>
                      PKR {Number(p.claimedAmount || 0).toLocaleString()}
                    </div>
                    <div className={styles.metaLine}>
                      {p.paymentMethod}
                      {p.bankName ? ` • ${p.bankName}` : ''}
                    </div>
                    <div className={styles.metaLine}>
                      Total: <strong>PKR {grandTotal.toLocaleString()}</strong> • {advancePct}%:{' '}
                      <strong>PKR {targetAdvance.toLocaleString()}</strong>
                    </div>
                    {p.status === 'Approved' && (
                      <div className={styles.metaOk}>
                        Approved by {p.reviewedByName || 'Front Desk'}
                      </div>
                    )}
                    {p.status === 'Rejected' && p.rejectionReason && (
                      <div className={styles.metaErr}>{p.rejectionReason}</div>
                    )}
                  </div>

                  {/* 4. Small Screenshot Thumbnail + Review Action */}
                  <div className={styles.actionCell}>
                    <button
                      type="button"
                      className={styles.smallThumbBtn}
                      title="Click screenshot to view & zoom"
                      onClick={() => openProofViewer(b, p)}
                    >
                      <img
                        src={toProofUrl(p.screenshotUrl)}
                        alt="Payment receipt thumbnail"
                        className={styles.smallThumbImg}
                      />
                    </button>

                    <button
                      type="button"
                      className={isPending ? styles.reviewPrimaryBtn : styles.reviewSecondaryBtn}
                      onClick={() => openReviewModal(item)}
                    >
                      <FileCheck2 size={14} />
                      <span>{isPending ? 'Review & Verify' : 'View Details'}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* ==================== REVIEW & APPROVE / REJECT FORM MODAL ==================== */}
      {reviewModal && (
        <div
          className={styles.modalBackdrop}
          role="dialog"
          aria-modal="true"
          onClick={() => !submittingReview && setReviewModal(null)}
        >
          <div className={styles.reviewModalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div>
                <span className={styles.modalEyebrow}>
                  {reviewModal.booking.bookingCode} • Room #
                  {reviewModal.booking.room?.roomNumber || '—'} (
                  {reviewModal.booking.room?.type || 'Suite'})
                </span>
                <h3 className={styles.modalTitle}>
                  {reviewModal.proof.status === 'Pending'
                    ? 'Verify 50% Advance Payment'
                    : 'Payment Verification Details'}
                </h3>
              </div>

              <button
                type="button"
                className={styles.iconCloseBtn}
                disabled={submittingReview}
                aria-label="Close modal"
                onClick={() => setReviewModal(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.modalBody}>
              {/* Left: Guest, Room & Clickable Receipt Preview */}
              <div className={styles.modalLeftCol}>
                <div className={styles.modalInfoStrip}>
                  <div>
                    <span>Guest</span>
                    <strong>
                      {reviewModal.booking.guest?.firstName}{' '}
                      {reviewModal.booking.guest?.lastName}
                    </strong>
                    <small>{reviewModal.booking.guest?.contact || '—'}</small>
                  </div>
                  <div>
                    <span>Stay</span>
                    <strong>
                      {formatDate(reviewModal.booking.checkInDate)} →{' '}
                      {formatDate(reviewModal.booking.checkOutDate)}
                    </strong>
                    <small>
                      Floor {reviewModal.booking.room?.floor || 1} •{' '}
                      {reviewModal.booking.nights || 1} Night(s)
                    </small>
                  </div>
                </div>

                <div
                  className={styles.modalReceiptBox}
                  title="Click image to zoom"
                  onClick={() => openProofViewer(reviewModal.booking, reviewModal.proof)}
                >
                  <img
                    src={toProofUrl(reviewModal.proof.screenshotUrl)}
                    alt="Uploaded receipt"
                    className={styles.modalReceiptImg}
                  />
                </div>

                <div className={styles.modalReceiptMeta}>
                  <div>
                    <span>Claimed Amount</span>
                    <strong>
                      PKR {Number(reviewModal.proof.claimedAmount || 0).toLocaleString()}
                    </strong>
                  </div>
                  <div>
                    <span>Method</span>
                    <strong>
                      {reviewModal.proof.paymentMethod}
                      {reviewModal.proof.bankName ? ` • ${reviewModal.proof.bankName}` : ''}
                    </strong>
                  </div>
                  {reviewModal.proof.transactionId && (
                    <div>
                      <span>TID / Ref</span>
                      <strong>{reviewModal.proof.transactionId}</strong>
                    </div>
                  )}
                  <div>
                    <span>Grand Total</span>
                    <strong>PKR {reviewModal.grandTotal.toLocaleString()}</strong>
                  </div>
                </div>
              </div>

              {/* Right: Approve / Reject Form OR Reviewed Summary */}
              <div className={styles.modalRightCol}>
                {reviewModal.proof.status === 'Pending' &&
                reviewModal.booking.status !== 'Cancelled' ? (
                  <div className={styles.decisionStack}>
                    <div className={styles.approvePanel}>
                      <label className={styles.panelLabelTeal}>
                        Verified 50% Advance Amount (PKR)
                      </label>
                      <input
                        type="number"
                        min={1}
                        className={styles.decisionInput}
                        disabled={submittingReview}
                        value={approvedAmountInput}
                        onChange={(e) => setApprovedAmountInput(e.target.value)}
                      />
                      <button
                        type="button"
                        className={styles.approveBtn}
                        disabled={submittingReview}
                        onClick={() => handleSubmitReview('approve')}
                      >
                        {submittingReview ? (
                          <>
                            <Loader2 size={15} className={styles.spin} />
                            <span>Processing...</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 size={15} />
                            <span>Approve 50% Payment</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className={styles.rejectPanel}>
                      <label className={styles.panelLabelRed}>
                        Reject Receipt (Reason Sent to Guest)
                      </label>
                      <div className={styles.presetsWrap}>
                        {REJECT_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            className={styles.presetChip}
                            onClick={() => setRejectReasonInput(preset)}
                          >
                            {preset.split('—')[0].trim().slice(0, 28)}
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        className={styles.decisionInput}
                        placeholder="Write rejection reason..."
                        disabled={submittingReview}
                        value={rejectReasonInput}
                        onChange={(e) => setRejectReasonInput(e.target.value)}
                      />
                      <button
                        type="button"
                        className={styles.rejectBtn}
                        disabled={submittingReview}
                        onClick={() => handleSubmitReview('reject')}
                      >
                        {submittingReview ? (
                          <>
                            <Loader2 size={15} className={styles.spin} />
                            <span>Processing...</span>
                          </>
                        ) : (
                          <>
                            <XCircle size={15} />
                            <span>Reject Receipt</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    className={`${styles.auditBox} ${
                      reviewModal.proof.status === 'Approved'
                        ? styles.auditBoxOk
                        : styles.auditBoxErr
                    }`}
                  >
                    <div
                      className={`${styles.auditHeader} ${
                        reviewModal.proof.status === 'Approved'
                          ? styles.auditHeaderOk
                          : styles.auditHeaderErr
                      }`}
                    >
                      <span className={styles.auditHeaderLeft}>
                        {reviewModal.proof.status === 'Approved' ? (
                          <CheckCircle2 size={17} />
                        ) : (
                          <XCircle size={17} />
                        )}
                        Status: {reviewModal.proof.status}
                      </span>
                    </div>

                    <div className={styles.auditRows}>
                      <div>
                        <span>Reviewed By</span>
                        <strong>{reviewModal.proof.reviewedByName || 'Front Desk'}</strong>
                      </div>
                      <div>
                        <span>Reviewed At</span>
                        <strong>{formatDateTime(reviewModal.proof.reviewedAt)}</strong>
                      </div>
                      <div>
                        <span>
                          {reviewModal.proof.status === 'Approved'
                            ? 'Approved Amount'
                            : 'Claimed Amount'}
                        </span>
                        <strong>
                          PKR{' '}
                          {Number(
                            reviewModal.proof.status === 'Approved'
                              ? reviewModal.proof.approvedAmount ||
                                  reviewModal.proof.claimedAmount ||
                                  0
                              : reviewModal.proof.claimedAmount || 0
                          ).toLocaleString()}
                        </strong>
                      </div>
                      {reviewModal.booking.guest?.cnic && (
                        <div>
                          <span>Guest CNIC</span>
                          <strong>
                            <CreditCard size={12} /> {reviewModal.booking.guest.cnic}
                          </strong>
                        </div>
                      )}
                    </div>

                    {reviewModal.proof.status === 'Rejected' &&
                      reviewModal.proof.rejectionReason && (
                        <div className={styles.rejectReasonNote}>
                          <strong>Reason:</strong> {reviewModal.proof.rejectionReason}
                        </div>
                      )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== CLEAN LIGHT ZOOMABLE SCREENSHOT LIGHTBOX ==================== */}
      {viewer.open && (
        <div
          className={styles.viewerOverlay}
          role="dialog"
          aria-modal="true"
          onClick={() => setViewer({ open: false, src: '', title: '', subtitle: '', zoom: 1 })}
        >
          <div className={styles.viewerModal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.viewerHeader}>
              <div>
                <div className={styles.viewerTitle}>{viewer.title}</div>
                <div className={styles.viewerSub}>{viewer.subtitle}</div>
              </div>

              <div className={styles.viewerControls}>
                <button
                  type="button"
                  className={styles.viewerBtn}
                  title="Zoom Out (-)"
                  onClick={() =>
                    setViewer((v) => ({
                      ...v,
                      zoom: Math.max(0.5, +(v.zoom - 0.25).toFixed(2)),
                    }))
                  }
                >
                  <ZoomOut size={15} />
                </button>
                <button
                  type="button"
                  className={styles.viewerBtn}
                  title="Reset Zoom (0)"
                  onClick={() => setViewer((v) => ({ ...v, zoom: 1 }))}
                >
                  {Math.round(viewer.zoom * 100)}%
                </button>
                <button
                  type="button"
                  className={styles.viewerBtn}
                  title="Zoom In (+)"
                  onClick={() =>
                    setViewer((v) => ({
                      ...v,
                      zoom: Math.min(3, +(v.zoom + 0.25).toFixed(2)),
                    }))
                  }
                >
                  <ZoomIn size={15} />
                </button>
                <a
                  href={viewer.src}
                  target="_blank"
                  rel="noreferrer"
                  className={styles.viewerBtn}
                  title="Open Original Image in New Tab"
                >
                  <ExternalLink size={15} />
                </a>
                <button
                  type="button"
                  className={styles.viewerIconClose}
                  aria-label="Close image viewer"
                  onClick={() =>
                    setViewer({ open: false, src: '', title: '', subtitle: '', zoom: 1 })
                  }
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className={styles.viewerStage}>
              <img
                src={viewer.src}
                alt="Zoomed payment receipt"
                className={`${styles.viewerImg} ${
                  viewer.zoom > 1 ? styles.viewerImgZoomed : ''
                }`}
                style={{ transform: `scale(${viewer.zoom})` }}
                onClick={() =>
                  setViewer((v) => ({ ...v, zoom: v.zoom > 1 ? 1 : 1.75 }))
                }
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PaymentVerification;
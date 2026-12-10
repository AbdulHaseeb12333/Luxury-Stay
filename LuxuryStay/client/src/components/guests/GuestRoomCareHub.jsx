import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Sparkles,
  Wrench,
  RefreshCw,
  CheckCircle2,
  Clock,
  BedDouble,
  UserCheck,
  ClipboardCheck,
  X,
  Send,
  ArrowRight,
  Info,
  AlertCircle,
  Crown,
  ChevronDown,
  Check,
} from 'lucide-react';
import api from '../../services/api';
import styles from './GuestRoomCareHub.module.css';

const API_ORIGIN = (
  import.meta.env?.VITE_API_URL || 'http://localhost:5000/api'
).replace(/\/api\/?$/, '');

const FALLBACK_ROOM_IMAGE =
  'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=600&q=80';

const toMediaUrl = (path) => {
  if (!path) return FALLBACK_ROOM_IMAGE;
  return path.startsWith('http') ? path : `${API_ORIGIN}${path}`;
};

// Solo rooms (or any room without 'Room Service' amenity) are blocked from Room Care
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

const CLEANING_TYPES = [
  'Linen & Towels Refresh',
  'Turnover Cleaning',
  'Deep Sanitization',
  'VIP Pre-Arrival Inspection',
];

const MAINTENANCE_CATEGORIES = [
  'AC / Cooling',
  'Plumbing / Water',
  'Electrical / Lights',
  'Wi-Fi / TV',
  'Door Lock / Key',
  'Furniture / Fixture',
  'Other',
];

const PRIORITIES = ['Normal', 'High', 'Urgent'];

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

/* ==================== CUSTOM SUITE DROPDOWN WITH ROOM PHOTO ==================== */
const SuiteImageDropdown = ({ bookings = [], value, onChange, disabled = false }) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  const selected = useMemo(
    () => bookings.find((b) => b._id === value) || bookings[0] || null,
    [bookings, value]
  );

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  if (!selected) return null;

  return (
    <div className={styles.suiteDropWrap} ref={wrapRef}>
      <button
        type="button"
        disabled={disabled}
        className={`${styles.suiteDropTrigger} ${open ? styles.suiteDropTriggerOpen : ''}`}
        onClick={() => setOpen((prev) => !prev)}
      >
        <div className={styles.suiteDropLeft}>
          <img
            src={toMediaUrl(selected.room?.images?.[0])}
            alt={selected.room?.type || 'Suite'}
            className={styles.suiteDropThumb}
            onError={(e) => {
              e.currentTarget.src = FALLBACK_ROOM_IMAGE;
            }}
          />
          <div className={styles.suiteDropText}>
            <strong>
              Suite #{selected.room?.roomNumber} — {selected.room?.type}
            </strong>
            <span>
              Floor {selected.room?.floor || 1} • {selected.bookingCode}
            </span>
          </div>
        </div>

        <ChevronDown
          size={17}
          className={`${styles.suiteDropChevron} ${open ? styles.suiteDropChevronOpen : ''}`}
        />
      </button>

      {open && (
        <div className={styles.suiteDropMenu} role="listbox">
          {bookings.map((b) => {
            const isSelected = b._id === selected._id;
            return (
              <button
                key={b._id}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`${styles.suiteDropOption} ${
                  isSelected ? styles.suiteDropOptionActive : ''
                }`}
                onClick={() => {
                  onChange(b._id);
                  setOpen(false);
                }}
              >
                <div className={styles.suiteDropLeft}>
                  <img
                    src={toMediaUrl(b.room?.images?.[0])}
                    alt={b.room?.type || 'Suite'}
                    className={styles.suiteDropThumb}
                    onError={(e) => {
                      e.currentTarget.src = FALLBACK_ROOM_IMAGE;
                    }}
                  />
                  <div className={styles.suiteDropText}>
                    <strong>
                      Suite #{b.room?.roomNumber} — {b.room?.type}
                    </strong>
                    <span>
                      Floor {b.room?.floor || 1} • {b.bookingCode}
                    </span>
                  </div>
                </div>

                {isSelected && (
                  <span className={styles.suiteDropCheck}>
                    <Check size={14} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

const GuestRoomCareHub = ({ bookings = [], initialBookingId = '', onNotify }) => {
  // Only Checked-In bookings whose room includes 'Room Service' (excludes Solo rooms)
  const checkedInBookings = useMemo(
    () =>
      bookings.filter(
        (b) => b.status === 'Checked-In' && b.room && isRoomServiceEligible(b)
      ),
    [bookings]
  );

  // Auto-resolve the specific eligible Checked-In suite clicked from Overview / Bookings / Invoices
  const primarySuite = useMemo(() => {
    if (!checkedInBookings.length) return null;
    if (initialBookingId) {
      const matched = checkedInBookings.find((b) => String(b._id) === String(initialBookingId));
      if (matched) return matched;
    }
    return checkedInBookings[0];
  }, [checkedInBookings, initialBookingId]);

  const preferredBookingId = primarySuite?._id || '';

  // Map each room (_id & roomNumber) to its photo from guest bookings
  const roomPhotoMap = useMemo(() => {
    const map = {};
    bookings.forEach((b) => {
      const img = b.room?.images?.[0];
      if (!img) return;
      if (b.room?._id) map[String(b.room._id)] = img;
      if (b.room?.roomNumber !== undefined && b.room?.roomNumber !== null) {
        map[`num:${b.room.roomNumber}`] = img;
      }
    });
    return map;
  }, [bookings]);

  const resolveRoomImage = (room) => {
    if (!room) return FALLBACK_ROOM_IMAGE;
    const direct = room.images?.[0];
    if (direct) return toMediaUrl(direct);
    const byId = room._id ? roomPhotoMap[String(room._id)] : null;
    if (byId) return toMediaUrl(byId);
    const byNum =
      room.roomNumber !== undefined && room.roomNumber !== null
        ? roomPhotoMap[`num:${room.roomNumber}`]
        : null;
    return toMediaUrl(byNum);
  };

  const [hkTasks, setHkTasks] = useState([]);
  const [mntTickets, setMntTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filterType, setFilterType] = useState('All');

  // Housekeeping Modal State
  const [showHkModal, setShowHkModal] = useState(false);
  const [hkSubmitting, setHkSubmitting] = useState(false);
  const [hkError, setHkError] = useState('');
  const [hkForm, setHkForm] = useState({
    bookingId: '',
    taskType: 'Linen & Towels Refresh',
    priority: 'Normal',
    notes: '',
  });

  // Maintenance Modal State
  const [showMntModal, setShowMntModal] = useState(false);
  const [mntSubmitting, setMntSubmitting] = useState(false);
  const [mntError, setMntError] = useState('');
  const [mntForm, setMntForm] = useState({
    bookingId: '',
    category: 'AC / Cooling',
    priority: 'High',
    description: '',
  });

  const loadRequests = async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);

    try {
      const [hkRes, mntRes] = await Promise.allSettled([
        api.get('/housekeeping/my-requests'),
        api.get('/maintenance/my-requests'),
      ]);

      if (hkRes.status === 'fulfilled') {
        setHkTasks(hkRes.value.data?.tasks || []);
      }
      if (mntRes.status === 'fulfilled') {
        setMntTickets(mntRes.value.data?.requests || []);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadRequests(false);
  }, []);

  const openHousekeepingModal = () => {
    if (checkedInBookings.length === 0) {
      if (onNotify) {
        onNotify(
          'Housekeeping requests are only available for Checked-In suites with Room Service included (not included with Solo rooms).',
          'error'
        );
      }
      return;
    }
    setHkError('');
    setHkForm({
      bookingId: preferredBookingId,
      taskType: 'Linen & Towels Refresh',
      priority: 'Normal',
      notes: '',
    });
    setShowHkModal(true);
  };

  const openMaintenanceModal = () => {
    if (checkedInBookings.length === 0) {
      if (onNotify) {
        onNotify(
          'In-suite service requests are only available for Checked-In suites with Room Service included (not included with Solo rooms).',
          'error'
        );
      }
      return;
    }
    setMntError('');
    setMntForm({
      bookingId: preferredBookingId,
      category: 'AC / Cooling',
      priority: 'High',
      description: '',
    });
    setShowMntModal(true);
  };

  const handleSubmitHousekeeping = async (e) => {
    e.preventDefault();
    setHkError('');

    const effectiveBookingId = hkForm.bookingId || preferredBookingId;
    if (!effectiveBookingId) {
      setHkError('No eligible Checked-In suite with Room Service found for your account.');
      return;
    }

    setHkSubmitting(true);
    try {
      const res = await api.post('/housekeeping/guest-request', {
        ...hkForm,
        bookingId: effectiveBookingId,
      });
      setShowHkModal(false);
      if (onNotify) {
        const code = res.data?.task?.taskCode ? ` (${res.data.task.taskCode})` : '';
        onNotify(`Housekeeping request submitted${code}. Our team will attend shortly.`, 'success');
      }
      await loadRequests(true);
    } catch (err) {
      const errMsg =
        err.response?.data?.message ||
        (err.response?.status === 404
          ? 'API route /api/housekeeping/guest-request not found. Restart backend server.'
          : err.message || 'Could not submit housekeeping request');
      setHkError(errMsg);
      if (onNotify) onNotify(errMsg, 'error');
    } finally {
      setHkSubmitting(false);
    }
  };

  const handleSubmitMaintenance = async (e) => {
    e.preventDefault();
    setMntError('');

    const effectiveBookingId = mntForm.bookingId || preferredBookingId;
    if (!effectiveBookingId) {
      setMntError('No eligible Checked-In suite with Room Service found for your account.');
      return;
    }
    if (!mntForm.description.trim()) {
      setMntError('Please enter a description of the maintenance issue.');
      return;
    }

    setMntSubmitting(true);
    try {
      const res = await api.post('/maintenance/guest-report', {
        ...mntForm,
        bookingId: effectiveBookingId,
      });
      setShowMntModal(false);
      if (onNotify) {
        const code = res.data?.request?.ticketCode ? ` (${res.data.request.ticketCode})` : '';
        onNotify(`Maintenance ticket submitted${code}. Engineering has been notified.`, 'success');
      }
      await loadRequests(true);
    } catch (err) {
      const errMsg =
        err.response?.data?.message ||
        (err.response?.status === 404
          ? 'API route /api/maintenance/guest-report not found. Restart backend server.'
          : err.message || 'Could not submit maintenance ticket');
      setMntError(errMsg);
      if (onNotify) onNotify(errMsg, 'error');
    } finally {
      setMntSubmitting(false);
    }
  };

  const unifiedFeed = useMemo(() => {
    const hkMapped = hkTasks.map((t) => ({
      id: t._id,
      kind: 'Housekeeping',
      code: t.taskCode,
      room: t.room,
      bookingCode: t.booking?.bookingCode || '',
      title: t.taskType,
      details: t.notes || 'Standard room care service requested',
      priority: t.priority || 'Normal',
      status: t.status,
      assignedTo: t.assignedTo,
      checklist: Array.isArray(t.checklist) ? t.checklist : [],
      resolutionNotes: '',
      createdAt: t.createdAt,
      completedAt: t.completedAt,
    }));

    const mntMapped = mntTickets.map((r) => ({
      id: r._id,
      kind: 'Maintenance',
      code: r.ticketCode,
      room: r.room,
      bookingCode: r.booking?.bookingCode || '',
      title: r.category,
      details: r.description,
      priority: r.priority || 'High',
      status: r.status,
      assignedTo: r.assignedTo,
      checklist: [],
      resolutionNotes: r.resolutionNotes || '',
      createdAt: r.createdAt,
      completedAt: r.resolvedAt,
    }));

    return [...hkMapped, ...mntMapped].sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );
  }, [hkTasks, mntTickets]);

  const filteredFeed = useMemo(() => {
    if (filterType === 'All') return unifiedFeed;
    return unifiedFeed.filter((item) => item.kind === filterType);
  }, [unifiedFeed, filterType]);

  const openHkCount = hkTasks.filter((t) => t.status === 'Pending').length;
  const openMntCount = mntTickets.filter((r) => r.status !== 'Resolved').length;
  const completedCount =
    hkTasks.filter((t) => t.status === 'Completed').length +
    mntTickets.filter((r) => r.status === 'Resolved').length;

  const hasCheckedInSuite = checkedInBookings.length > 0;

  return (
    <div className={styles.hubWrap}>
      {/* ==================== EXECUTIVE CONCIERGE HEADER ==================== */}
      <section className={styles.conciergeHeader}>
        <div className={styles.headerContent}>
          <span className={styles.eyebrow}>
            <Crown size={12} /> Private Concierge Desk
          </span>
          <h2 className={styles.mainTitle}>In-Suite Care &amp; Technical Assistance</h2>
          <p className={styles.mainSub}>
            Arrange discreet suite housekeeping or request prompt engineering support at your
            convenience, available 24 hours a day.
          </p>
        </div>

        <div className={styles.headerStatusCol}>
          {hasCheckedInSuite && primarySuite ? (
            <div className={styles.activeSuitePill}>
              <span className={styles.activeDot} />
              <div>
                <small>Checked-In Suite</small>
                <strong>
                  Suite #{primarySuite.room.roomNumber}
                  {checkedInBookings.length > 1
                    ? ` +${checkedInBookings.length - 1} more`
                    : ` • ${primarySuite.room.type}`}
                </strong>
              </div>
            </div>
          ) : (
            <div className={styles.standbySuitePill}>
              <Clock size={14} />
              <span>Available Upon Eligible Check-In</span>
            </div>
          )}
        </div>
      </section>

      {/* ==================== TWO VIP SERVICE CARDS ==================== */}
      <section className={styles.serviceGrid}>
        <div className={`${styles.serviceCard} ${styles.serviceCardTeal}`}>
          <div className={styles.serviceCardTop}>
            <div className={styles.serviceIconTeal}>
              <Sparkles size={20} />
            </div>
            <span className={styles.serviceTag}>Suite Care</span>
          </div>

          <h3 className={styles.serviceTitle}>Housekeeping &amp; Amenities</h3>
          <p className={styles.serviceDesc}>
            Schedule fresh linens, bath towels, full suite cleaning, deep sanitization, or evening
            turndown service tailored to your preferred time.
          </p>

          <div className={styles.serviceFooter}>
            <button
              type="button"
              className={styles.primaryTealBtn}
              onClick={openHousekeepingModal}
            >
              <span>Request Housekeeping</span>
              <ArrowRight size={15} />
            </button>
          </div>
        </div>

        <div className={`${styles.serviceCard} ${styles.serviceCardGold}`}>
          <div className={styles.serviceCardTop}>
            <div className={styles.serviceIconGold}>
              <Wrench size={20} />
            </div>
            <span className={styles.serviceTagGold}>Engineering</span>
          </div>

          <h3 className={styles.serviceTitle}>Maintenance &amp; Suite Support</h3>
          <p className={styles.serviceDesc}>
            Report any issue with air conditioning, plumbing, lighting, Wi-Fi, television, or
            digital door access for immediate specialist attention.
          </p>

          <div className={styles.serviceFooter}>
            <button
              type="button"
              className={styles.primaryObsidianBtn}
              onClick={openMaintenanceModal}
            >
              <span>Report Maintenance Issue</span>
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </section>

      {/* QUIET NOTICE IF NO ELIGIBLE CHECKED-IN SUITE */}
      {!hasCheckedInSuite && (
        <div className={styles.noticeBar}>
          <Info size={16} />
          <span>
            New service requests open automatically once Front Desk checks you into an eligible
            suite with Room Service included (Solo rooms do not include in-suite Room Service).
            Your past service history remains accessible below.
          </span>
        </div>
      )}

      {/* ==================== ARCHITECTURAL METRICS STRIP ==================== */}
      <section className={styles.metricsBar}>
        <div className={styles.metricCell}>
          <span className={styles.metricLabel}>Eligible Checked-In</span>
          <strong className={styles.metricNum}>{checkedInBookings.length}</strong>
        </div>
        <div className={styles.metricCell}>
          <span className={styles.metricLabel}>Active Housekeeping</span>
          <strong className={styles.metricNum}>{openHkCount}</strong>
        </div>
        <div className={styles.metricCell}>
          <span className={styles.metricLabel}>Open Maintenance</span>
          <strong className={styles.metricNum}>{openMntCount}</strong>
        </div>
        <div className={styles.metricCell}>
          <span className={styles.metricLabel}>Completed Services</span>
          <strong className={styles.metricNum}>{completedCount}</strong>
        </div>
      </section>

      {/* ==================== LIVE SERVICE TRACKER ==================== */}
      <section className={styles.ledgerCard}>
        <div className={styles.ledgerTop}>
          <div>
            <span className={styles.ledgerEyebrow}>Live Concierge Log</span>
            <h3 className={styles.ledgerTitle}>Your Service Requests</h3>
          </div>

          <div className={styles.ledgerControls}>
            <div className={styles.segmentedTabs}>
              {[
                { key: 'All', label: 'All', count: unifiedFeed.length },
                { key: 'Housekeeping', label: 'Housekeeping', count: hkTasks.length },
                { key: 'Maintenance', label: 'Maintenance', count: mntTickets.length },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  className={`${styles.segTab} ${
                    filterType === tab.key ? styles.segTabActive : ''
                  }`}
                  onClick={() => setFilterType(tab.key)}
                >
                  <span>{tab.label}</span>
                  <span className={styles.segCount}>{tab.count}</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              className={styles.refreshBtn}
              disabled={refreshing}
              onClick={() => loadRequests(true)}
            >
              <RefreshCw size={14} className={refreshing ? styles.spinIcon : ''} />
              <span>{refreshing ? 'Updating' : 'Refresh'}</span>
            </button>
          </div>
        </div>

        {loading ? (
          <div className={styles.emptyState}>Loading your concierge requests...</div>
        ) : filteredFeed.length === 0 ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyEmblem}>
              <ClipboardCheck size={22} />
            </div>
            <h4>No Service Requests on File</h4>
            <p>
              {hasCheckedInSuite
                ? 'Select Housekeeping or Maintenance above whenever you need assistance during your stay.'
                : 'Your housekeeping and engineering requests will appear here once you check into an eligible suite.'}
            </p>
          </div>
        ) : (
          <div className={styles.requestList}>
            {filteredFeed.map((item) => {
              const isHk = item.kind === 'Housekeeping';
              const isDone = item.status === 'Completed' || item.status === 'Resolved';
              const isInProgress = item.status === 'In Progress';
              const staffName = item.assignedTo
                ? `${item.assignedTo.firstName} ${item.assignedTo.lastName}`.trim()
                : 'Concierge Team';

              const doneChecks = item.checklist.filter((c) => c.done).length;
              const totalChecks = item.checklist.length;
              const checkPercent =
                totalChecks > 0 ? Math.round((doneChecks / totalChecks) * 100) : 0;

              return (
                <article
                  key={`${item.kind}-${item.id}`}
                  className={`${styles.ticketCard} ${
                    isHk ? styles.ticketHkAccent : styles.ticketMntAccent
                  }`}
                >
                  <div className={styles.ticketHeader}>
                    <div className={styles.ticketHeaderLeft}>
                      <span className={styles.ticketCode}>{item.code}</span>
                      <span className={styles.ticketDept}>
                        {isHk ? <Sparkles size={12} /> : <Wrench size={12} />}
                        {item.kind}
                      </span>
                      <span className={styles.dotSep}>•</span>
                      <span
                        className={`${styles.prioText} ${
                          item.priority === 'Urgent'
                            ? styles.prioUrgent
                            : item.priority === 'High'
                            ? styles.prioHigh
                            : styles.prioNormal
                        }`}
                      >
                        {item.priority}
                      </span>
                    </div>

                    <span
                      className={`${styles.statusBadge} ${
                        isDone
                          ? styles.statusDone
                          : isInProgress
                          ? styles.statusProgress
                          : styles.statusPending
                      }`}
                    >
                      <span className={styles.statusDot} />
                      {item.status}
                    </span>
                  </div>

                  <div className={styles.ticketBody}>
                    <div className={styles.ticketMainRow}>
                      <div className={styles.ticketRoomThumbWrap}>
                        <img
                          src={resolveRoomImage(item.room)}
                          alt={item.room?.type || 'Suite'}
                          className={styles.ticketRoomThumb}
                          onError={(e) => {
                            e.currentTarget.src = FALLBACK_ROOM_IMAGE;
                          }}
                        />
                        {item.room?.roomNumber && (
                          <span className={styles.thumbRoomTag}>#{item.room.roomNumber}</span>
                        )}
                      </div>

                      <div className={styles.ticketTextCol}>
                        <h4 className={styles.ticketTitle}>{item.title}</h4>
                        <p className={styles.ticketDesc}>{item.details}</p>
                      </div>
                    </div>

                    {isHk && totalChecks > 0 && (
                      <div className={styles.progressBox}>
                        <div className={styles.progressLabels}>
                          <span>Housekeeping Checklist Progress</span>
                          <strong>
                            {doneChecks} / {totalChecks} Completed ({checkPercent}%)
                          </strong>
                        </div>
                        <div className={styles.progressTrack}>
                          <div
                            className={styles.progressFill}
                            style={{ width: `${checkPercent}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {item.resolutionNotes && (
                      <div className={styles.resolutionBox}>
                        <CheckCircle2 size={14} />
                        <span>
                          <strong>Technician Note:</strong> {item.resolutionNotes}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className={styles.ticketFooter}>
                    <div className={styles.footerItem}>
                      <BedDouble size={13} />
                      <span>
                        Suite #{item.room?.roomNumber || '—'} ({item.room?.type || 'Suite'})
                      </span>
                    </div>

                    <div className={styles.footerItem}>
                      <UserCheck size={13} />
                      <span>
                        Assigned to: <strong>{staffName}</strong>
                      </span>
                    </div>

                    <div className={styles.footerTime}>
                      <Clock size={12} />
                      <span>{formatDateTime(item.createdAt)}</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* ==================== MODAL 1: REQUEST HOUSEKEEPING ==================== */}
      {showHkModal &&
        createPortal(
          <div
            className={styles.modalOverlay}
            role="dialog"
            aria-modal="true"
            onClick={() => !hkSubmitting && setShowHkModal(false)}
          >
            <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
              <div className={styles.modalHeader}>
                <div>
                  <span className={styles.modalEyebrow}>IN-ROOM CONCIERGE</span>
                  <h3 className={styles.modalTitle}>Request Housekeeping</h3>
                </div>
                <button
                  type="button"
                  className={styles.closeBtn}
                  disabled={hkSubmitting}
                  onClick={() => setShowHkModal(false)}
                  aria-label="Close"
                >
                  <X size={17} />
                </button>
              </div>

              <form onSubmit={handleSubmitHousekeeping} className={styles.modalForm}>
                {hkError && (
                  <div className={styles.errorAlert}>
                    <AlertCircle size={15} />
                    <span>{hkError}</span>
                  </div>
                )}

                <div className={styles.field}>
                  <label>Your Checked-In Suite *</label>
                  <SuiteImageDropdown
                    bookings={checkedInBookings}
                    value={hkForm.bookingId}
                    disabled={hkSubmitting}
                    onChange={(nextId) => setHkForm({ ...hkForm, bookingId: nextId })}
                  />
                </div>

                <div className={styles.fieldRow}>
                  <div className={styles.field}>
                    <label>Cleaning Service Type</label>
                    <select
                      value={hkForm.taskType}
                      onChange={(e) => setHkForm({ ...hkForm, taskType: e.target.value })}
                    >
                      {CLEANING_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className={styles.field}>
                    <label>Priority</label>
                    <select
                      value={hkForm.priority}
                      onChange={(e) => setHkForm({ ...hkForm, priority: e.target.value })}
                    >
                      {PRIORITIES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className={styles.field}>
                  <label>Special Instructions / Extra Items</label>
                  <textarea
                    rows={3}
                    placeholder="e.g. Please bring extra bath towels, pillows, fresh water bottles, or clean after 4:00 PM..."
                    value={hkForm.notes}
                    onChange={(e) => setHkForm({ ...hkForm, notes: e.target.value })}
                  />
                </div>

                <div className={styles.modalFooter}>
                  <button
                    type="button"
                    className={styles.cancelBtn}
                    disabled={hkSubmitting}
                    onClick={() => setShowHkModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className={styles.submitTealBtn} disabled={hkSubmitting}>
                    <Send size={14} />
                    <span>{hkSubmitting ? 'Submitting...' : 'Submit Housekeeping Request'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* ==================== MODAL 2: REPORT MAINTENANCE ISSUE ==================== */}
      {showMntModal &&
        createPortal(
          <div
            className={styles.modalOverlay}
            role="dialog"
            aria-modal="true"
            onClick={() => !mntSubmitting && setShowMntModal(false)}
          >
            <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
              <div className={styles.modalHeader}>
                <div>
                  <span className={styles.modalEyebrow}>ENGINEERING &amp; FACILITY CARE</span>
                  <h3 className={styles.modalTitle}>Report Maintenance Issue</h3>
                </div>
                <button
                  type="button"
                  className={styles.closeBtn}
                  disabled={mntSubmitting}
                  onClick={() => setShowMntModal(false)}
                  aria-label="Close"
                >
                  <X size={17} />
                </button>
              </div>

              <form onSubmit={handleSubmitMaintenance} className={styles.modalForm}>
                {mntError && (
                  <div className={styles.errorAlert}>
                    <AlertCircle size={15} />
                    <span>{mntError}</span>
                  </div>
                )}

                <div className={styles.field}>
                  <label>Your Checked-In Suite *</label>
                  <SuiteImageDropdown
                    bookings={checkedInBookings}
                    value={mntForm.bookingId}
                    disabled={mntSubmitting}
                    onChange={(nextId) => setMntForm({ ...mntForm, bookingId: nextId })}
                  />
                </div>

                <div className={styles.fieldRow}>
                  <div className={styles.field}>
                    <label>Issue Category</label>
                    <select
                      value={mntForm.category}
                      onChange={(e) => setMntForm({ ...mntForm, category: e.target.value })}
                    >
                      {MAINTENANCE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className={styles.field}>
                    <label>Urgency / Priority</label>
                    <select
                      value={mntForm.priority}
                      onChange={(e) => setMntForm({ ...mntForm, priority: e.target.value })}
                    >
                      {PRIORITIES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className={styles.field}>
                  <label>Issue Description *</label>
                  <textarea
                    rows={3}
                    required
                    placeholder="Describe the repair required (e.g. AC is not cooling, bathroom tap leaking, Wi-Fi router reset needed)..."
                    value={mntForm.description}
                    onChange={(e) => setMntForm({ ...mntForm, description: e.target.value })}
                  />
                </div>

                <div className={styles.modalFooter}>
                  <button
                    type="button"
                    className={styles.cancelBtn}
                    disabled={mntSubmitting}
                    onClick={() => setShowMntModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className={styles.submitGoldBtn} disabled={mntSubmitting}>
                    <Wrench size={14} />
                    <span>{mntSubmitting ? 'Submitting...' : 'Submit Maintenance Ticket'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default GuestRoomCareHub;
import React, { useCallback, useEffect, useState } from 'react';
import {
  Users,
  Link2,
  UserPlus,
  Search,
  Eye,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  X,
  Mail,
  Phone,
  MapPin,
  CalendarDays,
  Globe,
  Heart,
  Sparkles,
  AlertTriangle,
  CreditCard,
} from 'lucide-react';
import api from '../../services/api';
import LuxuryLoader from '../../components/common/LuxuryLoader';
import GuestFormModal from '../../components/guests/GuestFormModal';
import styles from './GuestProfiles.module.css';

const PAGE_SIZE = 10;

const ACCOUNT_TABS = [
  { value: 'all', label: 'All Guests' },
  { value: 'registered', label: 'Registered' },
  { value: 'walkin', label: 'Walk-In' },
];

const EMPTY_STATS = { total: 0, registered: 0, walkIn: 0, withPreferences: 0 };

const initials = (guest) =>
  `${guest.firstName?.charAt(0) || ''}${guest.lastName?.charAt(0) || ''}`.toUpperCase();

const fullName = (guest) => `${guest.firstName} ${guest.lastName}`;

const prettify = (value) =>
  value ? value.replace(/-/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) : '';

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '';

const InfoRow = ({ icon: Icon, label, value }) => (
  <div className={styles.infoRow}>
    <span className={styles.infoIcon}>
      <Icon size={15} />
    </span>
    <div>
      <span className={styles.infoLabel}>{label}</span>
      <strong className={styles.infoValue}>{value || 'Not set'}</strong>
    </div>
  </div>
);

const GuestDrawer = ({ guest, onClose, onEdit, onDeleteRequest }) => {
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const prefs = guest.preferences || {};
  const isRegistered = Boolean(guest.user || guest.source === 'Registered');

  return (
    <div
      className={styles.drawerOverlay}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className={styles.drawer} role="dialog" aria-modal="true" aria-label="Guest profile">
        <div className={styles.drawerTop}>
          <span className={styles.eyebrow}>
            <span className={styles.eyebrowLine} />
            Guest Dossier
          </span>
          <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className={styles.drawerBody}>
          <div className={styles.hero}>
            <div className={styles.avatarLg}>{initials(guest)}</div>
            <div>
              <h3 className={styles.heroName}>{fullName(guest)}</h3>
              <div className={styles.heroBadges}>
                {isRegistered ? (
                  <span className={styles.accountRegistered}>
                    <Link2 size={12} />
                    Registered Guest
                  </span>
                ) : (
                  <span className={styles.accountWalkIn}>Walk-In Guest</span>
                )}
              </div>
            </div>
          </div>

          <section className={styles.drawerSection}>
            <h4 className={styles.sectionHeading}>Contact &amp; Identity</h4>
            <div className={styles.infoGrid}>
              <InfoRow icon={Mail} label="Email" value={guest.email} />
              <InfoRow icon={Phone} label="Contact" value={guest.contact} />
              <InfoRow icon={CreditCard} label="CNIC" value={guest.cnic} />
              <InfoRow icon={MapPin} label="Address" value={guest.address} />
            </div>
          </section>

          <section className={styles.drawerSection}>
            <h4 className={styles.sectionHeading}>Personal Details</h4>
            <div className={styles.infoGrid}>
              <InfoRow
                icon={Globe}
                label="Location"
                value={
                  guest.city && guest.country
                    ? `${guest.city}, ${guest.country}`
                    : guest.country || guest.city
                }
              />
              <InfoRow icon={CalendarDays} label="Date of birth" value={formatDate(guest.dateOfBirth)} />
              <InfoRow icon={Users} label="Gender" value={prettify(guest.gender)} />
              <InfoRow icon={CalendarDays} label="Added on" value={formatDate(guest.createdAt)} />
            </div>
          </section>

          <section className={styles.drawerSection}>
            <h4 className={styles.sectionHeading}>Room &amp; Stay Preferences</h4>
            <div className={styles.infoGrid}>
              <InfoRow icon={Heart} label="Room type" value={prettify(prefs.roomType)} />
              <InfoRow icon={Heart} label="Bed type" value={prettify(prefs.bedType)} />
              <InfoRow icon={Heart} label="Floor" value={prettify(prefs.floor)} />
              <InfoRow icon={Heart} label="Language" value={prefs.language || 'English'} />
            </div>

            {Array.isArray(prefs.amenities) && prefs.amenities.length > 0 && (
              <div style={{ marginTop: 14 }}>
                <span className={styles.infoLabel} style={{ display: 'block', marginBottom: 8 }}>
                  Suite Amenities
                </span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {prefs.amenities.map((am) => (
                    <span key={am} className={styles.amenityChip}>
                      <Sparkles size={11} /> {am}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {prefs.specialRequests && (
              <p className={styles.notesBox} style={{ marginTop: 14 }}>
                {prefs.specialRequests}
              </p>
            )}
          </section>

          <section className={styles.drawerSection}>
            <h4 className={styles.sectionHeading}>Staff Notes</h4>
            {guest.notes ? (
              <div className={styles.notesBox}>{guest.notes}</div>
            ) : (
              <p className={styles.mutedNote}>No staff notes added yet.</p>
            )}
          </section>
        </div>

        <div className={styles.drawerFooter}>
          <button
            type="button"
            className={styles.dangerOutlineBtn}
            onClick={() => onDeleteRequest(guest)}
          >
            <Trash2 size={15} />
            Delete
          </button>
          <button type="button" className={styles.primaryBtn} onClick={onEdit}>
            <Pencil size={15} />
            Edit Profile
          </button>
        </div>
      </aside>
    </div>
  );
};

const GuestProfiles = () => {
  const [guests, setGuests] = useState([]);
  const [stats, setStats] = useState(EMPTY_STATS);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [accountFilter, setAccountFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [feedback, setFeedback] = useState('');
  const [editingGuest, setEditingGuest] = useState(null);
  const [viewGuest, setViewGuest] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const showToast = useCallback((message) => {
    setFeedback(message);
    setTimeout(() => setFeedback(''), 3500);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 280);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchGuests = useCallback(async () => {
    try {
      const res = await api.get('/guests', {
        params: { search: debouncedSearch, status: accountFilter, page, limit: PAGE_SIZE },
      });
      setGuests(res.data.guests || []);
      setStats(res.data.stats || EMPTY_STATS);
      setPagination(res.data.pagination || { page: 1, pages: 1, total: 0 });
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load guest profiles');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, accountFilter, page, showToast]);

  useEffect(() => {
    fetchGuests();
  }, [fetchGuests]);

  const openEdit = (guest) => {
    setEditingGuest(guest);
  };

  const closeForm = useCallback(() => {
    setEditingGuest(null);
  }, []);

  const handleSaved = (message, savedGuest) => {
    closeForm();
    showToast(message);
    setViewGuest((current) => (current && current._id === savedGuest._id ? savedGuest : current));
    fetchGuests();
  };

  const confirmDeleteGuest = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await api.delete(`/guests/${deleteTarget._id}`);
      showToast(res.data.message);
      if (viewGuest && viewGuest._id === deleteTarget._id) {
        setViewGuest(null);
      }
      setDeleteTarget(null);
      fetchGuests();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not delete guest profile');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <LuxuryLoader message="Loading Guest Profiles..." />;

  return (
    <div className={styles.dashboardWrap}>
      {/* Page header — Walk-In Guests Auto-Sync from Reservations */}
      <div className={styles.pageHeader}>
        <div>
          <div className={styles.eyebrow}>
            <span className={styles.eyebrowLine} />
            Guest Relations
          </div>
          <h1 className={styles.pageTitle}>
            Guest <span>Profiles</span>
          </h1>
          <p className={styles.pageSub}>
            View and manage registered and walk-in guest records. New walk-in profiles are automatically created when reserving a room.
          </p>
        </div>
      </div>

      {/* Balanced 4-card KPI strip */}
      <div className={styles.statsStrip}>
        <div className={styles.statCell}>
          <div>
            <span className={styles.statLabel}>Total Guests</span>
            <div className={styles.statValue}>{stats.total ?? 0}</div>
            <span className={styles.statHint}>All profiles in directory</span>
          </div>
          <div className={styles.statIconGold}>
            <Users size={18} />
          </div>
        </div>

        <div className={styles.statCell}>
          <div>
            <span className={styles.statLabel}>Registered</span>
            <div className={styles.statValue}>{stats.registered ?? 0}</div>
            <span className={styles.statHint}>Online portal accounts</span>
          </div>
          <div className={styles.statIconTeal}>
            <Link2 size={18} />
          </div>
        </div>

        <div className={styles.statCell}>
          <div>
            <span className={styles.statLabel}>Walk-In</span>
            <div className={styles.statValue}>{stats.walkIn ?? 0}</div>
            <span className={styles.statHint}>Auto-added via reservations</span>
          </div>
          <div className={styles.statIconGold}>
            <UserPlus size={18} />
          </div>
        </div>

        <div className={styles.statCell}>
          <div>
            <span className={styles.statLabel}>With Preferences</span>
            <div className={styles.statValue}>{stats.withPreferences ?? 0}</div>
            <span className={styles.statHint}>Saved room preferences</span>
          </div>
          <div className={styles.statIconTeal}>
            <Sparkles size={18} />
          </div>
        </div>
      </div>

      {/* Directory card */}
      <section className={styles.directoryCard}>
        <div className={styles.directoryHeader}>
          <div className={styles.directoryTitleGroup}>
            <h2 className={styles.directoryTitle}>Guest Directory</h2>
            <span className={styles.countBadge}>{pagination.total} found</span>
          </div>

          <div className={styles.toolbar}>
            <div className={styles.filterPills}>
              {ACCOUNT_TABS.map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  className={accountFilter === tab.value ? styles.pillActive : styles.pill}
                  onClick={() => {
                    setAccountFilter(tab.value);
                    setPage(1);
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className={styles.searchWrap}>
              <Search size={15} className={styles.searchIcon} />
              <input
                className={styles.searchInput}
                placeholder="Search name, email, contact, city..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className={styles.tableScroll}>
          <table className={styles.guestsTable}>
            <thead>
              <tr>
                <th>Guest</th>
                <th>Contact &amp; Location</th>
                <th>Room Preference</th>
                <th>Account</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {guests.length === 0 ? (
                <tr>
                  <td colSpan={5} className={styles.emptyRow}>
                    No guest profiles match your current search or filter.
                  </td>
                </tr>
              ) : (
                guests.map((guest) => {
                  const isRegistered = Boolean(guest.user || guest.source === 'Registered');
                  const locationStr =
                    guest.city && guest.country
                      ? `${guest.city}, ${guest.country}`
                      : guest.country || guest.city || 'Location not set';

                  return (
                    <tr key={guest._id}>
                      <td>
                        <div className={styles.guestCell}>
                          <div className={styles.avatar}>{initials(guest)}</div>
                          <div>
                            <div className={styles.guestName}>{fullName(guest)}</div>
                            <div className={styles.guestMeta}>{guest.email || 'No email'}</div>
                          </div>
                        </div>
                      </td>

                      <td>
                        <div className={styles.primaryCellText}>{guest.contact}</div>
                        <div className={styles.subCellText}>{locationStr}</div>
                      </td>

                      <td>
                        {guest.preferences?.roomType ? (
                          <span className={styles.prefBadge}>
                            {prettify(guest.preferences.roomType)}
                            {guest.preferences.bedType
                              ? ` • ${prettify(guest.preferences.bedType)}`
                              : ''}
                          </span>
                        ) : (
                          <span className={styles.subCellText}>No preference</span>
                        )}
                      </td>

                      <td>
                        {isRegistered ? (
                          <span className={styles.accountRegistered}>
                            <Link2 size={12} />
                            Registered
                          </span>
                        ) : (
                          <span className={styles.accountWalkIn}>Walk-In</span>
                        )}
                      </td>

                      <td>
                        <div className={styles.actionGroup}>
                          <button
                            type="button"
                            className={styles.iconBtn}
                            title="View full profile"
                            onClick={() => setViewGuest(guest)}
                          >
                            <Eye size={15} />
                          </button>
                          <button
                            type="button"
                            className={styles.iconBtn}
                            title="Edit profile"
                            onClick={() => openEdit(guest)}
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            className={styles.deleteBtn}
                            title="Delete profile"
                            onClick={() => setDeleteTarget(guest)}
                          >
                            <Trash2 size={14} />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className={styles.paginationBar}>
          <span>
            Page {pagination.page} of {pagination.pages}
          </span>
          <div className={styles.pageControls}>
            <button
              type="button"
              className={styles.pageBtn}
              disabled={pagination.page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              <ChevronLeft size={15} />
              Prev
            </button>
            <button
              type="button"
              className={styles.pageBtn}
              disabled={pagination.page >= pagination.pages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      </section>

      {viewGuest && (
        <GuestDrawer
          guest={viewGuest}
          onClose={() => setViewGuest(null)}
          onEdit={() => openEdit(viewGuest)}
          onDeleteRequest={(g) => setDeleteTarget(g)}
        />
      )}

      {/* Edit-Only Modal */}
      {editingGuest && (
        <GuestFormModal guest={editingGuest} onClose={closeForm} onSaved={handleSaved} />
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className={styles.modalOverlay}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !deleting) setDeleteTarget(null);
          }}
        >
          <div className={styles.confirmCard} role="dialog" aria-modal="true">
            <div className={styles.confirmIcon}>
              <AlertTriangle size={22} />
            </div>
            <h3 className={styles.confirmTitle}>Delete Guest Profile?</h3>
            <p className={styles.confirmText}>
              Are you sure you want to permanently delete{' '}
              <strong>{fullName(deleteTarget)}</strong>? This action cannot be undone.
            </p>
            <div className={styles.confirmActions}>
              <button
                type="button"
                className={styles.cancelModalBtn}
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className={styles.confirmDeleteBtn}
                disabled={deleting}
                onClick={confirmDeleteGuest}
              >
                <Trash2 size={14} />
                {deleting ? 'Deleting...' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {feedback && <div className={styles.toastBanner}>{feedback}</div>}
    </div>
  );
};

export default GuestProfiles;
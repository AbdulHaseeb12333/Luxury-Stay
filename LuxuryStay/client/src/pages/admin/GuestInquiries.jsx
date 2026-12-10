import React, { useEffect, useState } from 'react';
import {
  MessageSquare,
  Search,
  Mail,
  Phone,
  BedDouble,
  Clock,
  Send,
  CheckCircle2,
  CheckCheck,
  Trash2,
  X,
  Loader2,
  RefreshCw,
  AlertCircle,
  Inbox,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import LuxuryLoader from '../../components/common/LuxuryLoader';
import styles from './GuestInquiries.module.css';

const STATUS_TABS = ['All', 'New', 'Replied'];

const formatDateTime = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const GuestInquiries = () => {
  const { user } = useAuth();
  const canDelete = ['admin', 'manager'].includes(user?.role);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [inquiries, setInquiries] = useState([]);
  const [counts, setCounts] = useState({
    total: 0,
    newCount: 0,
    repliedCount: 0,
  });

  const [statusFilter, setStatusFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState({ text: '', isError: false });

  const [selectedInquiry, setSelectedInquiry] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const showToast = (text, isError = false) => {
    setToast({ text, isError });
    setTimeout(() => setToast({ text: '', isError: false }), 4200);
  };

  const fetchInquiries = async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);

    try {
      const params = {};
      if (statusFilter !== 'All') params.status = statusFilter;
      if (searchQuery.trim()) params.search = searchQuery.trim();

      const res = await api.get('/inquiries', { params });
      setInquiries(res.data?.inquiries || []);
      setCounts(res.data?.counts || { total: 0, newCount: 0, repliedCount: 0 });
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load guest inquiries.', true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchInquiries(inquiries.length > 0);
    }, 180);
    return () => clearTimeout(timer);
  }, [statusFilter, searchQuery]);

  useEffect(() => {
    if (!selectedInquiry) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleEsc = (e) => {
      if (e.key === 'Escape' && !sendingReply) setSelectedInquiry(null);
    };
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleEsc);
    };
  }, [selectedInquiry, sendingReply]);

  const openReplyModal = (item) => {
    setSelectedInquiry(item);
    setReplyText(item.replyMessage || '');
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!selectedInquiry || !replyText.trim()) return;

    setSendingReply(true);
    try {
      const res = await api.post(`/inquiries/${selectedInquiry._id}/reply`, {
        replyMessage: replyText.trim(),
      });
      showToast(res.data?.message || 'Reply sent successfully!', !res.data?.emailSent);
      setSelectedInquiry(null);
      setReplyText('');
      fetchInquiries(true);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to send reply.', true);
    } finally {
      setSendingReply(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this guest inquiry permanently?')) return;
    setDeletingId(id);
    try {
      const res = await api.delete(`/inquiries/${id}`);
      showToast(res.data?.message || 'Inquiry deleted.');
      if (selectedInquiry?._id === id) setSelectedInquiry(null);
      fetchInquiries(true);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to delete inquiry.', true);
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) return <LuxuryLoader message="Loading Guest Inquiries..." />;

  return (
    <div className={styles.pageWrap}>
      {/* HEADER */}
      <div className={styles.pageHeader}>
        <div>
          <div className={styles.eyebrow}>
            <span className={styles.eyebrowLine} />
            <span>Concierge &amp; Reservations Desk</span>
          </div>
          <h1 className={styles.pageTitle}>
            Guest <span>Inquiries</span>
          </h1>
          <p className={styles.pageSub}>
            Review live suite &amp; general inquiries submitted from the website and reply directly
            to guests via email.
          </p>
        </div>

        <button
          type="button"
          className={styles.tealBtn}
          disabled={refreshing}
          onClick={() => fetchInquiries(true)}
        >
          <RefreshCw size={15} className={refreshing ? styles.spin : ''} />
          <span>{refreshing ? 'Refreshing...' : 'Refresh Inbox'}</span>
        </button>
      </div>

      {/* TOAST BANNER */}
      {toast.text && (
        <div
          className={`${styles.toastBanner} ${toast.isError ? styles.toastBannerError : ''}`}
          role="alert"
        >
          {toast.isError ? <AlertCircle size={17} /> : <CheckCircle2 size={17} />}
          <span>{toast.text}</span>
        </div>
      )}

      {/* 3 CLEAN KPI CARDS */}
      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Total Inquiries</span>
          <strong className={styles.statValue}>{counts.total}</strong>
        </div>
        <div className={`${styles.statCard} ${styles.statCardGold}`}>
          <span className={styles.statLabel}>New / Unread</span>
          <strong className={styles.statValueGold}>{counts.newCount}</strong>
        </div>
        <div className={`${styles.statCard} ${styles.statCardTeal}`}>
          <span className={styles.statLabel}>Replied via Email</span>
          <strong className={styles.statValueTeal}>{counts.repliedCount}</strong>
        </div>
      </div>

      {/* MAIN INBOX CARD */}
      <div className={styles.card}>
        <div className={styles.toolbar}>
          <div className={styles.filterTabs}>
            {STATUS_TABS.map((tab) => {
              const isActive = statusFilter === tab;
              const badgeVal =
                tab === 'All'
                  ? counts.total
                  : tab === 'New'
                  ? counts.newCount
                  : counts.repliedCount;

              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={isActive ? styles.filterTabActive : styles.filterTab}
                >
                  <span>{tab}</span>
                  <span className={styles.tabCount}>{badgeVal}</span>
                </button>
              );
            })}
          </div>

          <div className={styles.searchBox}>
            <Search size={14} className={styles.searchIcon} />
            <input
              type="text"
              placeholder="Search guest, email, phone, topic..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={styles.searchInput}
            />
          </div>
        </div>

        {/* INQUIRIES LIST */}
        {inquiries.length === 0 ? (
          <div className={styles.emptyState}>
            <span className={styles.emptyIcon}>
              <Inbox size={28} />
            </span>
            <h3>No Inquiries Found</h3>
            <p>
              {searchQuery
                ? 'No guest inquiries matched your search criteria.'
                : 'New inquiries submitted from the website contact form will appear here automatically.'}
            </p>
          </div>
        ) : (
          <div className={styles.inquiryList}>
            {inquiries.map((item) => {
              const isNew = item.status === 'New';

              return (
                <div
                  key={item._id}
                  className={`${styles.inquiryRow} ${isNew ? styles.inquiryRowNew : ''}`}
                >
                  <div className={styles.inquiryMain}>
                    <div className={styles.inquiryTopMeta}>
                      <div className={styles.guestIdentity}>
                        <span className={styles.guestAvatar}>
                          {item.fullName?.[0]?.toUpperCase() || 'G'}
                        </span>
                        <div>
                          <div className={styles.guestNameRow}>
                            <strong>{item.fullName}</strong>
                            <span className={styles.suiteChip}>
                              <BedDouble size={12} /> {item.suite}
                            </span>
                            <span
                              className={`${styles.statusPill} ${
                                isNew ? styles.statusNew : styles.statusReplied
                              }`}
                            >
                              {item.status}
                            </span>
                          </div>
                          <div className={styles.contactInline}>
                            <span>
                              <Phone size={12} /> {item.phone}
                            </span>
                            <span>
                              <Mail size={12} /> {item.email}
                            </span>
                            <span>
                              <Clock size={12} /> {formatDateTime(item.createdAt)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <p className={styles.inquiryText}>{item.inquiry}</p>

                    {item.replyMessage && (
                      <div className={styles.replyPreviewBox}>
                        <span className={styles.replyPreviewLabel}>
                          <CheckCheck size={13} /> Replied
                          {item.repliedBy?.firstName
                            ? ` by ${item.repliedBy.firstName} ${item.repliedBy.lastName || ''}`
                            : ''}
                          {item.repliedAt ? ` • ${formatDateTime(item.repliedAt)}` : ''}:
                        </span>
                        <p>{item.replyMessage}</p>
                      </div>
                    )}
                  </div>

                  <div className={styles.inquiryActions}>
                    <button
                      type="button"
                      className={styles.tealBtnSmall}
                      onClick={() => openReplyModal(item)}
                    >
                      <Mail size={14} />
                      <span>{item.replyMessage ? 'View / Reply Again' : 'Reply via Email'}</span>
                    </button>

                    {canDelete && (
                      <button
                        type="button"
                        className={styles.deleteBtn}
                        disabled={deletingId === item._id}
                        onClick={() => handleDelete(item._id)}
                        title="Delete Inquiry"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ==================== CLEAN TEAL & WHITE REPLY MODAL ==================== */}
      {selectedInquiry && (
        <div
          className={styles.modalOverlay}
          role="dialog"
          aria-modal="true"
          onClick={() => !sendingReply && setSelectedInquiry(null)}
        >
          <div className={styles.modalDialog} onClick={(e) => e.stopPropagation()}>
            <header className={styles.modalHeader}>
              <div className={styles.modalTitleGroup}>
                <span className={styles.modalIconTeal}>
                  <MessageSquare size={18} />
                </span>
                <div>
                  <span className={styles.modalEyebrow}>Direct Concierge Response</span>
                  <h3>Reply to {selectedInquiry.fullName}</h3>
                </div>
              </div>

              <button
                type="button"
                className={styles.modalCloseBtn}
                disabled={sendingReply}
                onClick={() => setSelectedInquiry(null)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </header>

            <form onSubmit={handleSendReply}>
              <div className={styles.modalBody}>
                <div className={styles.modalGuestCard}>
                  <div className={styles.modalGuestGrid}>
                    <div>
                      <span>Guest Name</span>
                      <strong>{selectedInquiry.fullName}</strong>
                    </div>
                    <div>
                      <span>Category / Topic</span>
                      <strong className={styles.goldText}>{selectedInquiry.suite}</strong>
                    </div>
                    <div>
                      <span>Email Address</span>
                      <strong>{selectedInquiry.email}</strong>
                    </div>
                    <div>
                      <span>Phone Number</span>
                      <strong>{selectedInquiry.phone}</strong>
                    </div>
                  </div>
                </div>

                <div className={styles.modalMessageBox}>
                  <span className={styles.modalBoxLabel}>Guest Inquiry Message</span>
                  <p>{selectedInquiry.inquiry}</p>
                </div>

                <div className={styles.replyField}>
                  <label htmlFor="concierge-reply-textarea">
                    Your Reply (Sent directly to {selectedInquiry.email}) *
                  </label>
                  <textarea
                    id="concierge-reply-textarea"
                    rows={5}
                    required
                    disabled={sendingReply}
                    placeholder={`Write your official response regarding ${selectedInquiry.suite}...`}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                  />
                </div>
              </div>

              <footer className={styles.modalFooter}>
                <button
                  type="button"
                  className={styles.cancelBtn}
                  disabled={sendingReply}
                  onClick={() => setSelectedInquiry(null)}
                >
                  Cancel
                </button>

                <button type="submit" className={styles.tealBtn} disabled={sendingReply}>
                  {sendingReply ? (
                    <>
                      <Loader2 size={15} className={styles.spin} />
                      <span>Sending Email...</span>
                    </>
                  ) : (
                    <>
                      <Send size={15} />
                      <span>Send Email Reply</span>
                    </>
                  )}
                </button>
              </footer>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default GuestInquiries;
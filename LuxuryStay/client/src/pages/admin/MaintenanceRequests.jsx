import React, { useEffect, useState, useMemo } from 'react';
import {
  Plus,
  Clock,
  Wrench,
  CheckCircle2,
  AlertCircle,
  X,
  Play,
  UserCheck,
  Search,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import styles from './MaintenanceRequests.module.css';

const STATUS_TABS = ['All', 'Pending', 'In Progress', 'Resolved'];

export default function MaintenanceRequests() {
  const { user } = useAuth();
  const isTechnician = user?.role === 'maintenance';

  const [requests, setRequests] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [stats, setStats] = useState({
    pendingCount: 0,
    inProgressCount: 0,
    resolvedCount: 0,
    guestReportedCount: 0,
  });
  const [loading, setLoading] = useState(true);

  const [statusTab, setStatusTab] = useState('All');
  const [sourceFilter, setSourceFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Report New Issue Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    roomId: '',
    category: 'AC / Cooling',
    priority: 'Normal',
    description: '',
    assignedTo: '',
    putRoomUnderMaintenance: false,
  });
  const [submitting, setSubmitting] = useState(false);

  // Resolve Ticket Modal
  const [resolveModalTicket, setResolveModalTicket] = useState(null);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [resolving, setResolving] = useState(false);

  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const fetchMaintenance = async () => {
    setLoading(true);
    try {
      const res = await api.get('/maintenance');
      setRequests(res.data?.requests || []);
      setRooms(res.data?.rooms || []);
      setTechnicians(res.data?.technicians || []);
      if (res.data?.stats) setStats(res.data.stats);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load maintenance tickets');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMaintenance();
  }, []);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requests.filter((r) => {
      if (statusTab !== 'All' && r.status !== statusTab) return false;
      if (sourceFilter !== 'All' && r.reporterType !== sourceFilter) return false;
      if (!q) return true;

      const roomNum = String(r.room?.roomNumber || '').toLowerCase();
      const roomType = String(r.room?.type || '').toLowerCase();
      const ticketCode = String(r.ticketCode || '').toLowerCase();
      const category = String(r.category || '').toLowerCase();
      const desc = String(r.description || '').toLowerCase();
      const techName = r.assignedTo
        ? `${r.assignedTo.firstName || ''} ${r.assignedTo.lastName || ''}`.trim().toLowerCase()
        : 'unassigned';
      const reporterName = r.reportedBy
        ? `${r.reportedBy.firstName || ''} ${r.reportedBy.lastName || ''}`.trim().toLowerCase()
        : '';

      return (
        roomNum.includes(q) ||
        roomType.includes(q) ||
        ticketCode.includes(q) ||
        category.includes(q) ||
        desc.includes(q) ||
        techName.includes(q) ||
        reporterName.includes(q)
      );
    });
  }, [requests, statusTab, sourceFilter, searchQuery]);

  const handleCreateIssue = async (e) => {
    e.preventDefault();
    if (!form.roomId || !form.description.trim()) return;
    setSubmitting(true);
    try {
      const res = await api.post('/maintenance/staff-report', form);
      showToast(res.data?.message || 'Maintenance ticket created');
      setModalOpen(false);
      setForm({
        roomId: '',
        category: 'AC / Cooling',
        priority: 'Normal',
        description: '',
        assignedTo: '',
        putRoomUnderMaintenance: false,
      });
      await fetchMaintenance();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not create ticket');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartWork = async (id) => {
    try {
      const res = await api.patch(`/maintenance/${id}/status`, {
        status: 'In Progress',
      });
      showToast(res.data?.message || 'Ticket marked In Progress');
      await fetchMaintenance();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update ticket status');
    }
  };

  const openResolveModal = (ticket) => {
    setResolveModalTicket(ticket);
    setResolutionNotes('');
  };

  const handleConfirmResolve = async (e) => {
    e.preventDefault();
    if (!resolveModalTicket) return;
    setResolving(true);
    try {
      const res = await api.patch(`/maintenance/${resolveModalTicket._id}/status`, {
        status: 'Resolved',
        resolutionNotes: resolutionNotes.trim(),
      });
      showToast(res.data?.message || 'Ticket marked Resolved');
      setResolveModalTicket(null);
      setResolutionNotes('');
      await fetchMaintenance();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to resolve ticket');
    } finally {
      setResolving(false);
    }
  };

  return (
    <div className={styles.pageWrap}>
      {/* HEADER */}
      <div className={styles.headerBar}>
        <div>
          <span className={styles.eyebrow}>
            {isTechnician ? 'MY ASSIGNED REPAIR QUEUE' : 'ENGINEERING & FACILITY CARE'}
          </span>
          <h1 className={styles.pageTitle}>
            MAINTENANCE <span>REQUESTS</span>
          </h1>
          <p className={styles.pageSub}>
            {isTechnician
              ? 'View and resolve repair tickets assigned directly to you.'
              : 'Track guest complaints and staff-reported room issues from Pending to Resolution.'}
          </p>
        </div>

        <button
          type="button"
          className={styles.tealPillBtn}
          onClick={() => setModalOpen(true)}
        >
          <Plus size={16} />
          <span>Report New Issue</span>
        </button>
      </div>

      {/* 4 KPI CARDS */}
      <div className={styles.kpiGrid}>
        <div className={`${styles.kpiCard} ${styles.kpiGold}`}>
          <div>
            <span className={styles.kpiLabel}>
              {isTechnician ? 'My Pending Tickets' : 'Pending Tickets'}
            </span>
            <div className={styles.kpiValue}>{stats.pendingCount}</div>
          </div>
          <div className={`${styles.kpiIconBox} ${styles.iconGold}`}>
            <Clock size={19} />
          </div>
        </div>

        <div className={`${styles.kpiCard} ${styles.kpiTeal}`}>
          <div>
            <span className={styles.kpiLabel}>
              {isTechnician ? 'My Active Repairs' : 'In Progress'}
            </span>
            <div className={styles.kpiValue}>{stats.inProgressCount}</div>
          </div>
          <div className={`${styles.kpiIconBox} ${styles.iconTeal}`}>
            <Wrench size={19} />
          </div>
        </div>

        <div className={`${styles.kpiCard} ${styles.kpiSlate}`}>
          <div>
            <span className={styles.kpiLabel}>Resolved Issues</span>
            <div className={styles.kpiValue}>{stats.resolvedCount}</div>
          </div>
          <div className={`${styles.kpiIconBox} ${styles.iconSlate}`}>
            <CheckCircle2 size={19} />
          </div>
        </div>

        <div className={`${styles.kpiCard} ${styles.kpiCoral}`}>
          <div>
            <span className={styles.kpiLabel}>Guest Complaints</span>
            <div className={styles.kpiValue}>{stats.guestReportedCount}</div>
          </div>
          <div className={`${styles.kpiIconBox} ${styles.iconCoral}`}>
            <AlertCircle size={19} />
          </div>
        </div>
      </div>

      {/* LEDGER CARD */}
      <div className={styles.ledgerCard}>
        <div className={styles.ledgerTopRow}>
          <div className={styles.ledgerHeadingGroup}>
            <h2 className={styles.ledgerTitle}>
              {isTechnician ? 'MY REPAIR QUEUE' : 'MAINTENANCE LEDGER'}
            </h2>
            <span className={styles.countPill}>
              {filteredRequests.length} of {requests.length}
            </span>
          </div>

          <div className={styles.ledgerControls}>
            <div className={styles.searchWrap}>
              <Search size={15} className={styles.searchIcon} />
              <input
                type="text"
                className={styles.searchInput}
                placeholder={
                  isTechnician
                    ? 'Search room #, ticket # or issue...'
                    : 'Search room #, technician name or ticket...'
                }
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className={styles.searchClearBtn}
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <select
              className={styles.filterSelect}
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
            >
              <option value="All">All Sources (Guest &amp; Staff)</option>
              <option value="Guest">Guest Complaints Only</option>
              <option value="Staff">Staff Reported Only</option>
            </select>
          </div>
        </div>

        {/* PILL FILTER TABS */}
        <div className={styles.subTabsRow}>
          {STATUS_TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              className={`${styles.subTab} ${statusTab === tab ? styles.subTabActive : ''}`}
              onClick={() => setStatusTab(tab)}
            >
              {tab}
            </button>
          ))}
        </div>

        {loading ? (
          <div className={styles.emptyBox}>Loading maintenance requests...</div>
        ) : filteredRequests.length === 0 ? (
          <div className={styles.emptyBox}>
            {searchQuery
              ? `No maintenance tickets matched "${searchQuery}".`
              : isTechnician
              ? 'No maintenance tickets assigned to you right now.'
              : 'No maintenance requests found for the selected filters.'}
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th className={styles.colTicket}>TICKET &amp; ROOM</th>
                  <th className={styles.colIssue}>ISSUE &amp; CATEGORY</th>
                  <th className={styles.colSource}>SOURCE &amp; PRIORITY</th>
                  <th className={styles.colTech}>TECHNICIAN</th>
                  <th className={styles.colStatus}>STATUS</th>
                  <th className={styles.colActions}>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {filteredRequests.map((item) => (
                  <tr key={item._id}>
                    <td className={styles.colTicket}>
                      <div className={styles.primaryCellText}>
                        Suite #{item.room?.roomNumber || '—'} • {item.room?.type || 'Suite'}
                      </div>
                      <div className={styles.ticketMetaText}>
                        {item.ticketCode} • Floor {item.room?.floor || 1}
                      </div>
                    </td>

                    <td className={styles.colIssue}>
                      <div className={styles.primaryCellText}>{item.category}</div>
                      <div className={styles.subCellText}>{item.description}</div>
                      {item.resolutionNotes && (
                        <div className={styles.noteText}>Note: {item.resolutionNotes}</div>
                      )}
                    </td>

                    <td className={styles.colSource}>
                      <div className={styles.badgePair}>
                        <span
                          className={
                            item.reporterType === 'Guest' ? styles.badgeCoral : styles.badgeBlue
                          }
                        >
                          {item.reporterType}
                        </span>
                        <span
                          className={
                            item.priority === 'Urgent'
                              ? styles.badgeCoral
                              : item.priority === 'High'
                              ? styles.badgeGold
                              : styles.badgeNeutral
                          }
                        >
                          {item.priority}
                        </span>
                      </div>
                    </td>

                    <td className={styles.colTech}>
                      <div className={styles.techCell}>
                        <UserCheck size={14} className={styles.techIcon} />
                        <span>
                          {item.assignedTo
                            ? `${item.assignedTo.firstName} ${item.assignedTo.lastName}`
                            : 'Unassigned'}
                        </span>
                      </div>
                    </td>

                    <td className={styles.colStatus}>
                      <span
                        className={
                          item.status === 'Resolved'
                            ? styles.badgeTeal
                            : item.status === 'In Progress'
                            ? styles.badgeBlue
                            : styles.badgeGold
                        }
                      >
                        {item.status}
                      </span>
                    </td>

                    <td className={styles.colActions}>
                      {item.status === 'Pending' ? (
                        <button
                          type="button"
                          className={styles.tableActionOutline}
                          onClick={() => handleStartWork(item._id)}
                        >
                          <Play size={13} />
                          <span>Start Work</span>
                        </button>
                      ) : item.status === 'In Progress' ? (
                        <button
                          type="button"
                          className={styles.tableActionTeal}
                          onClick={() => openResolveModal(item)}
                        >
                          <CheckCircle2 size={14} />
                          <span>Mark Resolved</span>
                        </button>
                      ) : (
                        <span className={styles.doneText}>Resolved</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* REPORT NEW ISSUE MODAL */}
      {modalOpen && (
        <div className={styles.modalOverlay} onClick={() => setModalOpen(false)}>
          <div className={styles.modalBox} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>Report New Maintenance Issue</h3>
              <button
                type="button"
                className={styles.modalClose}
                onClick={() => setModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateIssue}>
              <div className={styles.modalBody}>
                <div className={styles.field}>
                  <label>Select Room *</label>
                  <select
                    value={form.roomId}
                    onChange={(e) => setForm({ ...form, roomId: e.target.value })}
                    required
                  >
                    <option value="">-- Choose Room --</option>
                    {rooms.map((r) => (
                      <option key={r._id} value={r._id}>
                        Suite #{r.roomNumber} ({r.type}) — {r.status}
                      </option>
                    ))}
                  </select>
                </div>

                <div className={styles.fieldGrid}>
                  <div className={styles.field}>
                    <label>Category</label>
                    <select
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                    >
                      <option value="AC / Cooling">AC / Cooling</option>
                      <option value="Plumbing / Water">Plumbing / Water</option>
                      <option value="Electrical / Lighting">Electrical / Lighting</option>
                      <option value="TV / Wi-Fi">TV / Wi-Fi</option>
                      <option value="Furniture / Lock">Furniture / Lock</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>

                  <div className={styles.field}>
                    <label>Priority</label>
                    <select
                      value={form.priority}
                      onChange={(e) => setForm({ ...form, priority: e.target.value })}
                    >
                      <option value="Normal">Normal</option>
                      <option value="High">High</option>
                      <option value="Urgent">Urgent</option>
                    </select>
                  </div>
                </div>

                {!isTechnician && (
                  <div className={styles.field}>
                    <label>Assign Technician</label>
                    <select
                      value={form.assignedTo}
                      onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}
                    >
                      <option value="">Auto-Assign (Least Busy Technician)</option>
                      {technicians.map((t) => (
                        <option key={t._id} value={t._id}>
                          {t.firstName} {t.lastName}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className={styles.field}>
                  <label>Issue Description *</label>
                  <textarea
                    rows={3}
                    placeholder="Describe the repair required..."
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    required
                  />
                </div>

                <label className={styles.checkboxRow}>
                  <input
                    type="checkbox"
                    checked={form.putRoomUnderMaintenance}
                    onChange={(e) =>
                      setForm({ ...form, putRoomUnderMaintenance: e.target.checked })
                    }
                  />
                  <span>Block room &amp; set status to Under Maintenance</span>
                </label>
              </div>
              <div className={styles.modalFooter}>
                <button
                  type="button"
                  className={styles.outlinePillBtn}
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className={styles.tealPillBtn} disabled={submitting}>
                  {submitting ? 'Submitting...' : 'Submit Ticket'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CUSTOM RESOLVE TICKET MODAL */}
      {resolveModalTicket && (
        <div className={styles.modalOverlay} onClick={() => setResolveModalTicket(null)}>
          <div className={styles.modalBox} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>Complete &amp; Resolve Ticket</h3>
              <button
                type="button"
                className={styles.modalClose}
                onClick={() => setResolveModalTicket(null)}
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleConfirmResolve}>
              <div className={styles.modalBody}>
                <div className={styles.resolveSummaryCard}>
                  <div className={styles.primaryCellText}>
                    {resolveModalTicket.ticketCode} • Suite #
                    {resolveModalTicket.room?.roomNumber || '—'}
                  </div>
                  <div className={styles.subCellText}>
                    {resolveModalTicket.category}: {resolveModalTicket.description}
                  </div>
                </div>

                <div className={styles.field}>
                  <label>Technician Resolution Note (Optional)</label>
                  <textarea
                    rows={3}
                    placeholder="e.g. Replaced coaxial cable, tested signal & Wi-Fi router..."
                    value={resolutionNotes}
                    onChange={(e) => setResolutionNotes(e.target.value)}
                  />
                </div>
              </div>
              <div className={styles.modalFooter}>
                <button
                  type="button"
                  className={styles.outlinePillBtn}
                  onClick={() => setResolveModalTicket(null)}
                >
                  Cancel
                </button>
                <button type="submit" className={styles.tealPillBtn} disabled={resolving}>
                  <CheckCircle2 size={15} />
                  <span>{resolving ? 'Resolving...' : 'Confirm & Mark Available'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {toast && <div className={styles.toast}>{toast}</div>}
    </div>
  );
}
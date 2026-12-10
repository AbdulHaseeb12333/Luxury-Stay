import React, { useEffect, useState } from 'react';
import { Wrench, Plus, CheckCircle2 } from 'lucide-react';
import api from '../../services/api';
import styles from './GuestMaintenanceSection.module.css';

const CATEGORIES = [
  'AC / Cooling',
  'Plumbing / Water',
  'Electrical / Lights',
  'TV / Wi-Fi',
  'Furniture / Door Lock',
  'Other',
];

const GuestMaintenanceSection = ({ bookings = [] }) => {
  const checkedInBookings = bookings.filter((b) => b.status === 'Checked-In');

  const [requests, setRequests] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ text: '', isError: false });

  const [form, setForm] = useState({
    bookingId: '',
    category: 'AC / Cooling',
    description: '',
  });

  const loadMyRequests = async () => {
    try {
      const res = await api.get('/maintenance/my-requests');
      setRequests(res.data.requests || []);
    } catch {
      // silent fail if guest has none
    }
  };

  useEffect(() => {
    loadMyRequests();
  }, []);

  useEffect(() => {
    if (checkedInBookings.length > 0 && !form.bookingId) {
      setForm((prev) => ({ ...prev, bookingId: checkedInBookings[0]._id }));
    }
  }, [checkedInBookings, form.bookingId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg({ text: '', isError: false });
    try {
      const res = await api.post('/maintenance/guest', form);
      setMsg({ text: res.data.message, isError: false });
      setForm({
        bookingId: checkedInBookings[0]?._id || '',
        category: 'AC / Cooling',
        description: '',
      });
      setShowForm(false);
      await loadMyRequests();
    } catch (err) {
      setMsg({
        text: err.response?.data?.message || 'Failed to submit maintenance issue',
        isError: true,
      });
    } finally {
      setBusy(false);
    }
  };

  if (checkedInBookings.length === 0 && requests.length === 0) return null;

  const getBadgeClass = (status) => {
    if (status === 'Resolved') return styles.resolved;
    if (status === 'In Progress') return styles.inProgress;
    return styles.pending;
  };

  return (
    <div className={styles.sectionBox}>
      <div className={styles.headerRow}>
        <div>
          <h3 className={styles.title}>
            <Wrench size={18} color="#d4af37" /> Room Maintenance &amp; Support
          </h3>
          <p className={styles.subtitle}>
            Need something fixed in your room? Report an issue and track live repair status.
          </p>
        </div>

        {checkedInBookings.length > 0 && !showForm && (
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className={styles.reportBtn}
          >
            <Plus size={15} /> Report Room Issue
          </button>
        )}
      </div>

      {msg.text && (
        <div className={`${styles.banner} ${msg.isError ? styles.bannerError : ''}`}>
          <CheckCircle2 size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          {msg.text}
        </div>
      )}

      {showForm && checkedInBookings.length > 0 && (
        <form onSubmit={handleSubmit} className={styles.formCard}>
          <div className={styles.row2}>
            <div className={styles.fieldGroup}>
              <label className={styles.label}>Your Checked-In Room</label>
              <select
                required
                className={styles.input}
                value={form.bookingId}
                onChange={(e) => setForm({ ...form, bookingId: e.target.value })}
              >
                {checkedInBookings.map((b) => (
                  <option key={b._id} value={b._id}>
                    Room #{b.room?.roomNumber} ({b.bookingCode})
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>Issue Category</label>
              <select
                className={styles.input}
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className={styles.fieldGroup}>
            <label className={styles.label}>Describe the Problem</label>
            <textarea
              rows={2}
              required
              placeholder="e.g. AC is not cooling properly or bathroom tap is leaking..."
              className={styles.textarea}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          <div className={styles.formActions}>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className={styles.cancelBtn}
            >
              Cancel
            </button>
            <button type="submit" disabled={busy} className={styles.reportBtn}>
              {busy ? 'Submitting...' : 'Submit Issue'}
            </button>
          </div>
        </form>
      )}

      {requests.length === 0 ? (
        <div className={styles.emptyText}>No maintenance requests submitted during your stay.</div>
      ) : (
        <div className={styles.ticketList}>
          {requests.map((item) => (
            <div key={item._id} className={styles.ticketCard}>
              <div>
                <div>
                  <span className={styles.ticketCode}>{item.ticketCode}</span>
                  <strong>
                    Room #{item.room?.roomNumber} — {item.category}
                  </strong>
                </div>
                <div className={styles.ticketDesc}>{item.description}</div>
                {item.resolutionNotes && (
                  <div className={styles.resolutionNote}>
                    Technician Update: {item.resolutionNotes}
                  </div>
                )}
              </div>

              <span className={`${styles.badge} ${getBadgeClass(item.status)}`}>
                {item.status}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default GuestMaintenanceSection;
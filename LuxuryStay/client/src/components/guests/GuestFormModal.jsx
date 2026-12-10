import React, { useEffect, useState } from 'react';
import { X, Save, Loader2 } from 'lucide-react';
import api from '../../services/api';
import styles from './GuestFormModal.module.css';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const AMENITY_OPTIONS = [
  'Free Wi-Fi',
  'Smart TV',
  'Climate Control',
  'Mini Bar',
  'Ocean View',
  'Private Balcony',
  'Jacuzzi',
  'Room Service',
];

const EMPTY_PREFERENCES = {
  roomType: '',
  bedType: '',
  floor: '',
  language: 'English',
  amenities: [],
  specialRequests: '',
};

const EMPTY_FORM = {
  firstName: '',
  lastName: '',
  dateOfBirth: '',
  gender: '',
  country: '',
  city: '',
  address: '',
  email: '',
  contact: '',
  cnic: '',
  notes: '',
  preferences: { ...EMPTY_PREFERENCES },
};

const OPTIONS = {
  gender: ['male', 'female', 'other'],
  roomType: ['standard', 'deluxe', 'suite', 'presidential'],
  bedType: ['king', 'queen', 'twin', 'single'],
  floor: ['low', 'mid', 'high'],
};

const getFlagEmoji = (countryName) => {
  const c = countryName?.trim().toLowerCase();
  if (!c) return null;

  if (c.includes('pak')) return '🇵🇰';
  if (c.includes('ind')) return '🇮🇳';
  if (c.includes('usa') || c.includes('america') || c.includes('united states')) return '🇺🇸';
  if (c.includes('uk') || c.includes('england') || c.includes('united kingdom')) return '🇬🇧';
  if (c.includes('uae') || c.includes('emirates') || c.includes('dubai')) return '🇦🇪';
  if (c.includes('can')) return '🇨🇦';
  if (c.includes('aus')) return '🇦🇺';
  if (c.includes('ban')) return '🇧🇩';
  if (c.includes('sau') || c.includes('arab')) return '🇸🇦';
  if (c.includes('chi')) return '🇨🇳';
  if (c.includes('tur')) return '🇹🇷';
  if (c.includes('mal')) return '🇲🇾';
  if (c.includes('sri')) return '🇱🇰';
  if (c.includes('afg')) return '🇦🇫';
  return '🌍';
};

const prettify = (value) =>
  value ? value.replace(/-/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) : '';

const renderOptions = (values) =>
  values.map((value) => (
    <option key={value} value={value}>
      {prettify(value)}
    </option>
  ));

const buildInitialForm = (guest) => {
  if (!guest) return EMPTY_FORM;
  return {
    firstName: guest.firstName || '',
    lastName: guest.lastName || '',
    dateOfBirth: guest.dateOfBirth ? guest.dateOfBirth.slice(0, 10) : '',
    gender: guest.gender || '',
    country: guest.country || '',
    city: guest.city || '',
    address: guest.address || '',
    email: guest.email || '',
    contact: guest.contact || '',
    cnic: guest.cnic || '',
    notes: guest.notes || '',
    preferences: {
      ...EMPTY_PREFERENCES,
      ...(guest.preferences || {}),
      language: guest.preferences?.language || 'English',
      amenities: Array.isArray(guest.preferences?.amenities)
        ? guest.preferences.amenities
        : [],
    },
  };
};

const Field = ({ label, required = false, full = false, children }) => (
  <div className={`${styles.field} ${full ? styles.fieldFull : ''}`}>
    <label>
      {label}
      {required && <span className={styles.required}>*</span>}
    </label>
    {children}
  </div>
);

const GuestFormModal = ({ guest = null, onClose, onSaved }) => {
  const isEdit = Boolean(guest);
  const [form, setForm] = useState(() => buildInitialForm(guest));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose, saving]);

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));
  const setPref = (key, value) =>
    setForm((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, [key]: value },
    }));

  const toggleAmenity = (item) => {
    setForm((prev) => {
      const current = prev.preferences.amenities || [];
      const exists = current.includes(item);
      return {
        ...prev,
        preferences: {
          ...prev.preferences,
          amenities: exists ? current.filter((a) => a !== item) : [...current, item],
        },
      };
    });
  };

  const handleCnicChange = (e) => {
    let val = e.target.value.replace(/\D/g, '');
    if (val.length > 5) val = val.slice(0, 5) + '-' + val.slice(5);
    if (val.length > 13) val = val.slice(0, 13) + '-' + val.slice(13, 14);
    setField('cnic', val);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.firstName.trim() || !form.lastName.trim() || !form.contact.trim()) {
      setError('First name, last name, and contact number are required.');
      return;
    }
    if (form.email && form.email.trim() !== '' && !EMAIL_REGEX.test(form.email.trim())) {
      return setError('Invalid email address format.');
    }
    if (form.cnic && !/^\d{5}-\d{7}-\d{1}$/.test(form.cnic)) {
      return setError('CNIC must be 13 digits (XXXXX-XXXXXXX-X).');
    }

    const payload = { ...form, dateOfBirth: form.dateOfBirth || null };
    setSaving(true);
    try {
      const res = isEdit
        ? await api.put(`/guests/${guest._id}`, payload)
        : await api.post('/guests', payload);
      onSaved(res.data.message, res.data.guest);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save the guest profile.');
    } finally {
      setSaving(false);
    }
  };

  const currentFlag = getFlagEmoji(form.country);

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <form className={styles.card} onSubmit={handleSubmit} noValidate>
        <header className={styles.header}>
          <div>
            <span className={styles.eyebrow}>Guest Relations</span>
            <h3>{isEdit ? 'Modify Guest Record' : 'Add New Guest'}</h3>
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            disabled={saving}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </header>

        {error && <div className={styles.errorBanner}>{error}</div>}

        <section className={styles.section}>
          <h4 className={styles.sectionTitle}>Identity Details</h4>
          <div className={styles.grid}>
            <Field label="First name" required>
              <input
                className={styles.input}
                value={form.firstName}
                maxLength={60}
                onChange={(e) => setField('firstName', e.target.value)}
              />
            </Field>
            <Field label="Last name" required>
              <input
                className={styles.input}
                value={form.lastName}
                maxLength={60}
                onChange={(e) => setField('lastName', e.target.value)}
              />
            </Field>
            <Field label="CNIC Number">
              <input
                className={styles.input}
                value={form.cnic}
                placeholder="XXXXX-XXXXXXX-X"
                onChange={handleCnicChange}
              />
            </Field>
            <Field label="Date of birth">
              <input
                type="date"
                className={styles.input}
                value={form.dateOfBirth}
                onChange={(e) => setField('dateOfBirth', e.target.value)}
              />
            </Field>
            <Field label="Gender">
              <select
                className={styles.select}
                value={form.gender}
                onChange={(e) => setField('gender', e.target.value)}
              >
                <option value="">Not set</option>
                {renderOptions(OPTIONS.gender)}
              </select>
            </Field>
          </div>
        </section>

        <section className={styles.section}>
          <h4 className={styles.sectionTitle}>Contact &amp; Location</h4>
          <div className={styles.grid}>
            <Field label="Contact number" required>
              <input
                className={styles.input}
                value={form.contact}
                maxLength={25}
                onChange={(e) => setField('contact', e.target.value)}
              />
            </Field>
            <Field label="Email Address (Optional)">
              <input
                type="email"
                className={styles.input}
                value={form.email}
                onChange={(e) => setField('email', e.target.value)}
              />
            </Field>

            <Field label="Country">
              <div style={{ position: 'relative' }}>
                {currentFlag && (
                  <span
                    style={{
                      position: 'absolute',
                      left: '12px',
                      top: '48%',
                      transform: 'translateY(-50%)',
                      fontSize: '1.05rem',
                      pointerEvents: 'none',
                      fontFamily: 'system-ui, sans-serif',
                    }}
                  >
                    {currentFlag}
                  </span>
                )}
                <input
                  className={styles.input}
                  style={{ paddingLeft: currentFlag ? '42px' : '12px' }}
                  value={form.country}
                  placeholder="e.g. Pakistan"
                  maxLength={60}
                  onChange={(e) => setField('country', e.target.value)}
                />
              </div>
            </Field>

            <Field label="City">
              <input
                className={styles.input}
                value={form.city}
                placeholder="e.g. Karachi"
                maxLength={60}
                onChange={(e) => setField('city', e.target.value)}
              />
            </Field>
            <Field label="Full Address" full>
              <input
                className={styles.input}
                value={form.address}
                maxLength={250}
                onChange={(e) => setField('address', e.target.value)}
              />
            </Field>
          </div>
        </section>

        <section className={styles.section}>
          <h4 className={styles.sectionTitle}>Room &amp; Stay Preferences</h4>
          <div className={styles.grid}>
            <Field label="Preferred Room">
              <select
                className={styles.select}
                value={form.preferences.roomType}
                onChange={(e) => setPref('roomType', e.target.value)}
              >
                <option value="">Not set</option>
                {renderOptions(OPTIONS.roomType)}
              </select>
            </Field>

            <Field label="Preferred Bed">
              <select
                className={styles.select}
                value={form.preferences.bedType}
                onChange={(e) => setPref('bedType', e.target.value)}
              >
                <option value="">Not set</option>
                {renderOptions(OPTIONS.bedType)}
              </select>
            </Field>

            <Field label="Preferred Floor">
              <select
                className={styles.select}
                value={form.preferences.floor}
                onChange={(e) => setPref('floor', e.target.value)}
              >
                <option value="">Not set</option>
                {renderOptions(OPTIONS.floor)}
              </select>
            </Field>

            <Field label="Language">
              <input
                className={styles.input}
                value={form.preferences.language}
                maxLength={40}
                onChange={(e) => setPref('language', e.target.value)}
              />
            </Field>

            <Field label="Suite Amenities" full>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '4px' }}>
                {AMENITY_OPTIONS.map((item) => {
                  const selected = (form.preferences.amenities || []).includes(item);
                  return (
                    <button
                      type="button"
                      key={item}
                      onClick={() => toggleAmenity(item)}
                      style={{
                        padding: '6px 14px',
                        borderRadius: '999px',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        border: selected ? '1.5px solid #0f766e' : '1px solid #cbd5e1',
                        background: selected ? '#f0fdfa' : '#ffffff',
                        color: selected ? '#0f766e' : '#475569',
                        transition: 'all 0.2s ease',
                      }}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </Field>

            <Field label="Special requests (Allergies etc)" full>
              <textarea
                className={styles.textarea}
                value={form.preferences.specialRequests}
                maxLength={500}
                onChange={(e) => setPref('specialRequests', e.target.value)}
              />
            </Field>
          </div>
        </section>

        <section className={styles.section}>
          <h4 className={styles.sectionTitle}>Staff Notes</h4>
          <div className={styles.grid}>
            <Field label="Private notes (staff only)" full>
              <textarea
                className={styles.textarea}
                value={form.notes}
                maxLength={1000}
                onChange={(e) => setField('notes', e.target.value)}
              />
            </Field>
          </div>
        </section>

        <footer className={styles.footer}>
          <button type="button" className={styles.ghostBtn} onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className={styles.primaryBtn} disabled={saving}>
            {saving ? <Loader2 size={16} className={styles.spin} /> : <Save size={16} />}
            {saving ? 'Processing...' : isEdit ? 'Save Changes' : 'Add Guest Record'}
          </button>
        </footer>
      </form>
    </div>
  );
};

export default GuestFormModal;
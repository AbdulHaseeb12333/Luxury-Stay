import React, { useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  BedDouble,
  MapPin,
  Phone,
  Mail,
  User,
  Check,
  CheckCircle2,
  Send,
  Loader2,
  AlertCircle,
  Tag,
} from 'lucide-react';
import api from '../../services/api';
import '../../styles/Contact.module.css';

const SUITE_CATEGORIES = [
  {
    name: 'Solo',
    meta: '1–2 Guests • Single / Queen Bed',
  },
  {
    name: 'Couple / Standard',
    meta: '2 Guests • Queen / King Bed',
  },
  {
    name: 'Deluxe',
    meta: 'Up to 3 Guests • King Bed & Balcony',
  },
  {
    name: 'Executive Suite',
    meta: 'Up to 4 Guests • Private Lounge & View',
  },
  {
    name: 'Luxury Suite',
    meta: 'Up to 6 Guests • VIP Signature Sanctuary',
  },
  {
    name: 'Other',
    meta: 'Non-room inquiry (Events, Dining, Transport, etc.)',
  },
];

export default function ContactSection({
  onBook,
  hideBooking = false,
  scrollToSection,
  guestDropOpen,
  setGuestDropOpen,
}) {
  const [localDropOpen, setLocalDropOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [submittedTopic, setSubmittedTopic] = useState('');
  const [formData, setFormData] = useState({
    fullName: '',
    phone: '',
    email: '',
    suite: 'Deluxe',
    otherTopic: '',
    inquiry: '',
  });

  const isDropdownOpen = setGuestDropOpen ? guestDropOpen === 'vipSuite' : localDropOpen;
  const isOtherSelected = formData.suite === 'Other';

  const toggleDropdown = (e) => {
    e.stopPropagation();
    if (setGuestDropOpen) {
      setGuestDropOpen(guestDropOpen === 'vipSuite' ? false : 'vipSuite');
    } else {
      setLocalDropOpen((prev) => !prev);
    }
  };

  const closeDropdown = () => {
    if (setGuestDropOpen) setGuestDropOpen(false);
    else setLocalDropOpen(false);
  };

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errorMsg) setErrorMsg('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    closeDropdown();
    setErrorMsg('');

    if (isOtherSelected && !formData.otherTopic.trim()) {
      setErrorMsg('Please specify what your inquiry is about.');
      return;
    }

    const finalCategory = isOtherSelected
      ? `Other — ${formData.otherTopic.trim()}`
      : formData.suite;

    setSubmitting(true);
    try {
      await api.post('/inquiries', {
        fullName: formData.fullName,
        phone: formData.phone,
        email: formData.email,
        suite: finalCategory,
        inquiry: formData.inquiry,
      });
      setSubmittedTopic(finalCategory);
      setSubmitted(true);
    } catch (err) {
      setErrorMsg(
        err.response?.data?.message || 'Could not send inquiry right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setFormData({
      fullName: '',
      phone: '',
      email: '',
      suite: 'Deluxe',
      otherTopic: '',
      inquiry: '',
    });
    setSubmittedTopic('');
    setErrorMsg('');
    setSubmitted(false);
  };

  return (
    <>
      <section id="contact" className="ls-contact-sec">
        <div className="ls-concierge-card ls-anim-reveal">
          {/* LEFT SIDE */}
          <div className="ls-concierge-left">
            <div className="ls-kicker">
              <span>RESERVATIONS &amp; GUEST DESK</span>
              <span className="ls-kicker-line" />
            </div>

            <h2 className="ls-concierge-heading">
              Plan Your Stay at <span>LuxuryStay</span>
            </h2>

            <p className="ls-concierge-lead">
              Connect with our reservations team for room bookings, dining tables, or private event
              arrangements. Our team will assist you promptly with your booking details.
            </p>

            <div className="ls-clean-contact-list">
              <div className="ls-clean-contact-row">
                <div className="ls-cc-icon">
                  <MapPin size={18} />
                </div>
                <div>
                  <div className="ls-cc-label">Hotel Location</div>
                  <div className="ls-cc-value">
                    Plot G-1, Marine Promenade, Block 2 Clifton, Karachi
                  </div>
                </div>
              </div>

              <div className="ls-clean-contact-row">
                <div className="ls-cc-icon">
                  <Phone size={18} />
                </div>
                <div>
                  <div className="ls-cc-label">Reservations Desk</div>
                  <div className="ls-cc-value">+92 (21) 111-LUXURY-STAY</div>
                </div>
              </div>

              <div className="ls-clean-contact-row">
                <div className="ls-cc-icon">
                  <Mail size={18} />
                </div>
                <div>
                  <div className="ls-cc-label">Email Address</div>
                  <div className="ls-cc-value">reservations@luxurystay.com</div>
                </div>
              </div>
            </div>

            <div className="ls-hotel-hours-strip">
              <div>
                <span>CHECK-IN</span>
                <strong>2:00 PM</strong>
              </div>
              <div className="ls-hours-divider" />
              <div>
                <span>CHECK-OUT</span>
                <strong>12:00 PM</strong>
              </div>
              <div className="ls-hours-divider" />
              <div>
                <span>FRONT DESK</span>
                <strong>24 / 7 Open</strong>
              </div>
            </div>
          </div>

          {/* RIGHT SIDE: LIVE SUITE & GENERAL INQUIRY FORM */}
          <div className="ls-concierge-form-box">
            {submitted ? (
              <div className="ls-inquiry-success">
                <div className="ls-inquiry-success-ring">
                  <CheckCircle2 size={30} />
                </div>
                <h3>Inquiry Received</h3>
                <p>
                  Thank you, <strong>{formData.fullName}</strong>. Your inquiry for{' '}
                  <span>{submittedTopic}</span> has been sent to our concierge desk and a
                  confirmation has been dispatched to <strong>{formData.email}</strong>.
                </p>
                <div className="ls-inquiry-summary-pill">
                  <span>{submittedTopic}</span>
                  <span className="ls-isp-dot" />
                  <span>{formData.phone}</span>
                </div>
                <button type="button" className="ls-vip-submit-btn" onClick={handleReset}>
                  <span>Send Another Inquiry</span>
                  <ArrowRight size={15} />
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit}>
                <div className="ls-form-clean-header">
                  <div className="ls-form-eyebrow">DIRECT CONCIERGE DESK</div>
                  <h3>Room &amp; Suite Inquiry</h3>
                  <p>Share your details and ask anything about our suites, rates, or services</p>
                </div>

                {errorMsg && (
                  <div
                    role="alert"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '10px 13px',
                      marginBottom: '16px',
                      borderRadius: '10px',
                      background: 'rgba(239, 68, 68, 0.14)',
                      border: '1px solid rgba(248, 113, 113, 0.4)',
                      color: '#fca5a5',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                    }}
                  >
                    <AlertCircle size={15} />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="ls-field-grid">
                  <div className="ls-input-group">
                    <label htmlFor="ls-inq-name">Full Name *</label>
                    <div className="ls-input-icon-wrap">
                      <User size={15} className="ls-field-leading-ico" />
                      <input
                        id="ls-inq-name"
                        type="text"
                        placeholder="Enter your full name"
                        className="ls-lux-input ls-has-ico"
                        required
                        disabled={submitting}
                        value={formData.fullName}
                        onChange={(e) => handleChange('fullName', e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="ls-input-group">
                    <label htmlFor="ls-inq-phone">Phone Number *</label>
                    <div className="ls-input-icon-wrap">
                      <Phone size={15} className="ls-field-leading-ico" />
                      <input
                        id="ls-inq-phone"
                        type="tel"
                        placeholder="+92 300 0000000"
                        className="ls-lux-input ls-has-ico"
                        required
                        disabled={submitting}
                        value={formData.phone}
                        onChange={(e) => handleChange('phone', e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                <div className="ls-field-grid">
                  <div className="ls-input-group">
                    <label htmlFor="ls-inq-email">Email Address *</label>
                    <div className="ls-input-icon-wrap">
                      <Mail size={15} className="ls-field-leading-ico" />
                      <input
                        id="ls-inq-email"
                        type="email"
                        placeholder="name@example.com"
                        className="ls-lux-input ls-has-ico"
                        required
                        disabled={submitting}
                        value={formData.email}
                        onChange={(e) => handleChange('email', e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="ls-input-group" style={{ position: 'relative' }}>
                    <label>Room / Suite Category *</label>
                    <button
                      type="button"
                      disabled={submitting}
                      className={`ls-vip-suite-trigger ${isDropdownOpen ? 'open' : ''}`}
                      onClick={toggleDropdown}
                    >
                      <div className="ls-vst-left">
                        <BedDouble size={16} className="ls-vst-ico" />
                        <span className="ls-vst-name">{formData.suite}</span>
                      </div>
                      <ChevronDown
                        size={15}
                        className={`ls-vst-chev ${isDropdownOpen ? 'rotated' : ''}`}
                      />
                    </button>

                    {isDropdownOpen && (
                      <div className="ls-vip-suite-menu" onClick={(e) => e.stopPropagation()}>
                        {SUITE_CATEGORIES.map((cat) => {
                          const isSelected = formData.suite === cat.name;
                          return (
                            <button
                              type="button"
                              key={cat.name}
                              className={`ls-vip-suite-option ${isSelected ? 'selected' : ''}`}
                              onClick={() => {
                                handleChange('suite', cat.name);
                                if (cat.name !== 'Other') {
                                  handleChange('otherTopic', '');
                                }
                                closeDropdown();
                              }}
                            >
                              <div className="ls-vso-info">
                                <div className="ls-vso-title">{cat.name}</div>
                                <div className="ls-vso-meta">{cat.meta}</div>
                              </div>
                              {isSelected && (
                                <span className="ls-vso-check">
                                  <Check size={14} />
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* CONDITIONAL INPUT WHEN "OTHER" IS SELECTED */}
                {isOtherSelected && (
                  <div className="ls-input-group" style={{ marginBottom: '16px' }}>
                    <label htmlFor="ls-inq-other">Specify Inquiry Topic *</label>
                    <div className="ls-input-icon-wrap">
                      <Tag size={15} className="ls-field-leading-ico" />
                      <input
                        id="ls-inq-other"
                        type="text"
                        maxLength={80}
                        required
                        disabled={submitting}
                        placeholder="e.g. Airport Transfer, Event / Banquet, Corporate Booking, Dining..."
                        className="ls-lux-input ls-has-ico"
                        value={formData.otherTopic}
                        onChange={(e) => handleChange('otherTopic', e.target.value)}
                      />
                    </div>
                  </div>
                )}

                <div className="ls-input-group" style={{ marginBottom: '22px' }}>
                  <label htmlFor="ls-inq-msg">Your Inquiry *</label>
                  <textarea
                    id="ls-inq-msg"
                    rows="4"
                    required
                    disabled={submitting}
                    placeholder={
                      isOtherSelected
                        ? 'Please share full details about your inquiry so our team can assist you...'
                        : 'Ask anything about room availability, rates, airport pickup, or special stay requests...'
                    }
                    className="ls-lux-input ls-lux-textarea"
                    value={formData.inquiry}
                    onChange={(e) => handleChange('inquiry', e.target.value)}
                  />
                </div>

                <button
                  type="submit"
                  className="ls-vip-submit-btn"
                  disabled={submitting}
                  style={submitting ? { opacity: 0.75, cursor: 'not-allowed' } : undefined}
                >
                  {submitting ? (
                    <>
                      <Loader2 size={16} style={{ animation: 'spin 0.85s linear infinite' }} />
                      <span>Sending Inquiry...</span>
                    </>
                  ) : (
                    <>
                      <Send size={15} />
                      <span>Send Inquiry</span>
                      <ArrowRight size={15} className="ls-submit-arrow" />
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      <footer className="ls-footer">
        <div className="ls-footer-grid">
          <div>
            <div className="ls-logo" style={{ marginBottom: '16px' }}>
              <div className="ls-logo-txt">
                <span className="ls-logo-title">LuxuryStay</span>
                <span className="ls-logo-sub">HOTEL MANAGEMENT</span>
              </div>
            </div>
            <p style={{ fontSize: '0.84rem', lineHeight: 1.65 }}>
              Discover a world of elegance, comfort and unmatched hospitality at LuxuryStay.
            </p>
          </div>

          <div>
            <h4>Navigation</h4>
            <ul className="ls-footer-list">
              <li>
                <button onClick={() => scrollToSection && scrollToSection('home')}>Home</button>
              </li>
              <li>
                <button onClick={() => scrollToSection && scrollToSection('rooms')}>
                  Rooms &amp; Suites
                </button>
              </li>
              <li>
                <button onClick={() => scrollToSection && scrollToSection('about')}>About Us</button>
              </li>
              <li>
                <button onClick={() => scrollToSection && scrollToSection('facilities')}>
                  Facilities
                </button>
              </li>
              <li>
                <button onClick={() => scrollToSection && scrollToSection('dining')}>
                  Fine Dining
                </button>
              </li>
              <li>
                <button onClick={() => scrollToSection && scrollToSection('resort-map')}>
                  Explore &amp; Map
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h4>Suite Categories</h4>
            <ul className="ls-footer-list">
              {SUITE_CATEGORIES.filter((c) => c.name !== 'Other').map((cat) => (
                <li key={cat.name}>
                  <button onClick={() => scrollToSection && scrollToSection('rooms')}>
                    {cat.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4>Instant Booking</h4>
            <p style={{ fontSize: '0.82rem', marginBottom: '16px' }}>
              Access our online reservation portal to book your suite.
            </p>
            {!hideBooking && (
              <button className="ls-btn-teal" onClick={() => onBook && onBook()}>
                Book Now <ArrowRight size={15} />
              </button>
            )}
          </div>
        </div>

        <div className="ls-footer-bottom">
          <span>© 2026 LuxuryStay Hotel Management. All Rights Reserved.</span>
          <span>Karachi Flagship • LuxuryStay Hospitality</span>
        </div>
      </footer>
    </>
  );
}
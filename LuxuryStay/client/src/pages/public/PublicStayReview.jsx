import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams, Link } from 'react-router';
import {
  Star,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Calendar,
  BedDouble,
  Send,
  ShieldCheck,
  Loader2,
  HeartHandshake,
  Sofa,
  Hash,
} from 'lucide-react';
import api from '../../services/api';
import styles from '../../styles/PublicStayReview.module.css';

const OVERALL_CAPTIONS = {
  1: 'Needs Serious Improvement',
  2: 'Below Expectations',
  3: 'Pleasant Stay',
  4: 'Wonderful Experience',
  5: 'Truly Five-Star Perfection',
};

const QUICK_HIGHLIGHTS = [
  'Spotless Suite',
  'Warm Hospitality',
  'Smooth Check-In',
  'Peaceful & Quiet',
  'Great Amenities',
];

const CategoryStarRow = ({ icon: Icon, label, value, onChange, disabled = false }) => {
  const [hovered, setHovered] = useState(0);
  const activeVal = hovered || value;

  return (
    <div className={styles.catRow}>
      <div className={styles.catLeft}>
        <span className={styles.catIconBox}>
          <Icon size={15} />
        </span>
        <span className={styles.catLabel}>{label}</span>
      </div>

      <div className={styles.catRight}>
        <div className={styles.starsGroup}>
          {[1, 2, 3, 4, 5].map((star) => {
            const filled = star <= activeVal;
            return (
              <button
                key={star}
                type="button"
                disabled={disabled}
                onMouseEnter={() => !disabled && setHovered(star)}
                onMouseLeave={() => !disabled && setHovered(0)}
                onClick={() => !disabled && onChange(star)}
                className={styles.starBtn}
                aria-label={`Rate ${label} ${star} out of 5`}
              >
                <Star
                  size={17}
                  fill={filled ? '#0C907E' : 'none'}
                  color={filled ? '#0C907E' : '#CBD5E1'}
                  strokeWidth={2}
                />
              </button>
            );
          })}
        </div>

        <span
          className={`${styles.scorePill} ${value > 0 ? styles.scorePillActive : ''}`}
        >
          {value > 0 ? `${value}/5` : '—'}
        </span>
      </div>
    </div>
  );
};

const PublicStayReview = () => {
  const { bookingId } = useParams();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [bookingInfo, setBookingInfo] = useState(null);
  const [alreadySubmitted, setAlreadySubmitted] = useState(false);

  const [overallRating, setOverallRating] = useState(0);
  const [hoveredOverall, setHoveredOverall] = useState(0);
  const [cleanlinessRating, setCleanlinessRating] = useState(0);
  const [serviceRating, setServiceRating] = useState(0);
  const [comfortRating, setComfortRating] = useState(0);
  const [selectedTags, setSelectedTags] = useState([]);
  const [comment, setComment] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  useEffect(() => {
    const verifyLink = async () => {
      if (!bookingId || !token) {
        setError(
          'Invalid or incomplete feedback link. Please open the link directly from your checkout email.'
        );
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const { data } = await api.get(`/analytics/public-feedback/${bookingId}`, {
          params: { token },
        });
        setBookingInfo(data.booking);

        if (data.alreadySubmitted && data.existingFeedback) {
          setAlreadySubmitted(true);
          setOverallRating(data.existingFeedback.overallRating || 5);
          setCleanlinessRating(data.existingFeedback.cleanlinessRating || 5);
          setServiceRating(data.existingFeedback.serviceRating || 5);
          setComfortRating(data.existingFeedback.comfortRating || 5);
          setComment(data.existingFeedback.comment || '');
        }
      } catch (err) {
        setError(
          err.response?.data?.message ||
            'This review link is invalid, expired, or your stay is not yet checked out.'
        );
      } finally {
        setLoading(false);
      }
    };

    verifyLink();
  }, [bookingId, token]);

  const toggleTag = (tag) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');

    if (!overallRating || overallRating < 1) {
      setSubmitError('Please select your overall star rating above before submitting.');
      return;
    }

    const combinedComment = [
      selectedTags.length > 0 ? `[${selectedTags.join(' • ')}]` : '',
      comment.trim(),
    ]
      .filter(Boolean)
      .join(' ')
      .slice(0, 600);

    try {
      setSubmitting(true);
      await api.post(`/analytics/public-feedback/${bookingId}`, {
        token,
        overallRating,
        cleanlinessRating: cleanlinessRating || overallRating,
        serviceRating: serviceRating || overallRating,
        comfortRating: comfortRating || overallRating,
        comment: combinedComment,
      });
      setComment(combinedComment);
      setSubmittedSuccess(true);
      setAlreadySubmitted(true);
    } catch (err) {
      setSubmitError(
        err.response?.data?.message || 'Unable to submit your review. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const displayOverall = hoveredOverall || overallRating;

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        {/* Top Minimal Brand Bar */}
        <div className={styles.topBar}>
          <div className={styles.brandMark}>
            <span className={styles.brandDot}>
              <Sparkles size={14} />
            </span>
            LuxuryStay
          </div>
          <span className={styles.securePill}>
            <ShieldCheck size={14} />
            Verified Stay Invitation
          </span>
        </div>

        {loading && (
          <div className={styles.centerCard}>
            <Loader2 className={styles.spinner} />
            <p style={{ margin: 0, fontWeight: 600, color: '#475569' }}>
              Verifying your stay invitation...
            </p>
          </div>
        )}

        {!loading && error && (
          <div className={styles.centerCard}>
            <div className={styles.errorIcon}>
              <AlertCircle size={24} />
            </div>
            <h2
              style={{
                margin: '0 0 8px',
                fontFamily: 'Cinzel, Georgia, serif',
                fontSize: '1.25rem',
                color: '#0b1920',
              }}
            >
              Link Unavailable
            </h2>
            <p style={{ margin: 0, fontSize: '0.86rem', color: '#64748b' }}>
              {error}
            </p>
          </div>
        )}

        {!loading && !error && bookingInfo && (
          <div className={styles.shell}>
            {/* Left Obsidian Stay Pass */}
            <aside className={styles.staySidebar}>
              <div>
                <span className={styles.eyebrow}>
                  <Sparkles size={12} />
                  Guest Reflections
                </span>
                <h1 className={styles.guestHeading}>
                  Welcome back, {bookingInfo.guestName}
                </h1>
                <p className={styles.guestSub}>
                  We hope your time at LuxuryStay was restful and memorable. Your honest
                  rating helps our team refine every detail.
                </p>

                <div className={styles.passCard}>
                  <div className={styles.passRow}>
                    <Hash size={15} className={styles.passIcon} />
                    <div>
                      <span className={styles.passLabel}>Reservation Ref</span>
                      <span className={styles.passValue}>{bookingInfo.bookingCode}</span>
                    </div>
                  </div>

                  <div className={styles.passRow}>
                    <BedDouble size={15} className={styles.passIcon} />
                    <div>
                      <span className={styles.passLabel}>Accommodation</span>
                      <span className={styles.passValue}>
                        {bookingInfo.room?.type || 'Luxury Suite'} — Suite #
                        {bookingInfo.room?.roomNumber || '—'}
                      </span>
                    </div>
                  </div>

                  <div className={styles.passRow}>
                    <Calendar size={15} className={styles.passIcon} />
                    <div>
                      <span className={styles.passLabel}>Stay Duration</span>
                      <span className={styles.passValue}>
                        {formatDate(bookingInfo.checkInDate)} –{' '}
                        {formatDate(bookingInfo.checkOutDate)} ({bookingInfo.nights || 1}N)
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className={styles.sidebarNote}>
                This private link is tied exclusively to your checked-out reservation and
                accepts a single verified review.
              </div>
            </aside>

            {/* Right Pane: Thank You View OR Rating Form */}
            <main className={styles.formPane}>
              {alreadySubmitted ? (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    minHeight: '100%',
                  }}
                >
                  <div className={styles.successBox} style={{ padding: '28px 22px' }}>
                    <CheckCircle2 className={styles.successIcon} />
                    <h3>
                      {submittedSuccess
                        ? 'Thank You for Your Feedback!'
                        : 'Thank You — Feedback Recorded'}
                    </h3>
                    <p>
                      We truly appreciate your <strong>{overallRating}/5 ★</strong> rating
                      for Suite #{bookingInfo.room?.roomNumber}. Your response has been
                      submitted to LuxuryStay Hospitality.
                    </p>
                  </div>

                  <div className={styles.categoriesWrap}>
                    <CategoryStarRow
                      icon={Sparkles}
                      label="Cleanliness & Housekeeping"
                      value={cleanlinessRating}
                      onChange={() => {}}
                      disabled
                    />
                    <CategoryStarRow
                      icon={HeartHandshake}
                      label="Staff & Hospitality"
                      value={serviceRating}
                      onChange={() => {}}
                      disabled
                    />
                    <CategoryStarRow
                      icon={Sofa}
                      label="Room Comfort & Amenities"
                      value={comfortRating}
                      onChange={() => {}}
                      disabled
                    />
                  </div>

                  {comment && (
                    <div className={styles.commentPreview}>
                      <p className={styles.commentLabel}>Your Submitted Note</p>
                      <p className={styles.commentText}>"{comment}"</p>
                    </div>
                  )}

                  <p
                    style={{
                      marginTop: '20px',
                      marginBottom: 0,
                      textAlign: 'center',
                      fontSize: '0.78rem',
                      color: '#64748b',
                    }}
                  >
                    You may now close this window. We look forward to welcoming you again.
                  </p>
                </div>
              ) : (
                <>
                  <h2 className={styles.paneTitle}>Rate Your Stay</h2>
                  <p className={styles.paneSub}>
                    Takes less than 30 seconds — tap the stars below.
                  </p>

                  <form onSubmit={handleSubmit} className={styles.form}>
                    <div className={styles.overallStage}>
                      <div className={styles.stageLabel}>Overall Stay Experience</div>
                      <div className={styles.bigStarsRow}>
                        {[1, 2, 3, 4, 5].map((star) => {
                          const filled = star <= displayOverall;
                          return (
                            <button
                              key={star}
                              type="button"
                              onMouseEnter={() => setHoveredOverall(star)}
                              onMouseLeave={() => setHoveredOverall(0)}
                              onClick={() => setOverallRating(star)}
                              className={styles.bigStarBtn}
                              aria-label={`Rate overall stay ${star} out of 5`}
                            >
                              <Star
                                size={32}
                                fill={filled ? '#DCA442' : 'none'}
                                color={filled ? '#DCA442' : '#CBD5E1'}
                                strokeWidth={1.9}
                              />
                            </button>
                          );
                        })}
                      </div>
                      <div
                        className={`${styles.overallCaption} ${
                          displayOverall > 0 ? styles.overallCaptionActive : ''
                        }`}
                      >
                        {displayOverall > 0
                          ? `${displayOverall} / 5 — ${OVERALL_CAPTIONS[displayOverall]}`
                          : 'Tap a star to begin'}
                      </div>
                    </div>

                    <div className={styles.categoriesWrap}>
                      <CategoryStarRow
                        icon={Sparkles}
                        label="Cleanliness & Housekeeping"
                        value={cleanlinessRating}
                        onChange={setCleanlinessRating}
                      />
                      <CategoryStarRow
                        icon={HeartHandshake}
                        label="Staff & Hospitality"
                        value={serviceRating}
                        onChange={setServiceRating}
                      />
                      <CategoryStarRow
                        icon={Sofa}
                        label="Room Comfort & Amenities"
                        value={comfortRating}
                        onChange={setComfortRating}
                      />
                    </div>

                    <div>
                      <div className={styles.fieldLabelRow}>
                        <span className={styles.fieldLabel}>What Stood Out?</span>
                      </div>
                      <div className={styles.chipsWrap}>
                        {QUICK_HIGHLIGHTS.map((tag) => {
                          const active = selectedTags.includes(tag);
                          return (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => toggleTag(tag)}
                              className={`${styles.chip} ${active ? styles.chipActive : ''}`}
                            >
                              {active ? `✓ ${tag}` : tag}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <div className={styles.fieldLabelRow}>
                        <label className={styles.fieldLabel}>Personal Note (Optional)</label>
                        <span className={styles.charCount}>{comment.length}/500</span>
                      </div>
                      <textarea
                        rows={3}
                        maxLength={500}
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        placeholder="Tell us about your stay experience..."
                        className={styles.textarea}
                      />
                    </div>

                    {submitError && <div className={styles.alertError}>{submitError}</div>}

                    <button
                      type="submit"
                      disabled={submitting}
                      className={`${styles.btnPrimary} ${styles.btnFull}`}
                    >
                      {submitting ? (
                        <>
                          <Loader2 size={16} className={styles.btnSpin} />
                          Submitting Rating...
                        </>
                      ) : (
                        <>
                          <Send size={16} />
                          Submit Stay Review
                        </>
                      )}
                    </button>
                  </form>
                </>
              )}
            </main>
          </div>
        )}
      </div>

      <footer className={styles.footer}>
        © {new Date().getFullYear()} LuxuryStay Hospitality. All rights reserved.
      </footer>
    </div>
  );
};

export default PublicStayReview;
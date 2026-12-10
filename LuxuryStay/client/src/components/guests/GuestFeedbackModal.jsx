import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Star,
  Sparkles,
  HeartHandshake,
  BedDouble,
  Send,
  AlertCircle,
  CheckCircle2,
  Calendar,
} from 'lucide-react';
import api from '../../services/api';
import styles from './GuestFeedbackModal.module.css';

const API_ORIGIN = (
  import.meta.env?.VITE_API_URL || 'http://localhost:5000/api'
).replace(/\/api\/?$/, '');

const FALLBACK_ROOM_IMAGE =
  'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=600&q=80';

const toMediaUrl = (path) => {
  if (!path) return FALLBACK_ROOM_IMAGE;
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

const OVERALL_LABELS = {
  0: 'Tap a star to rate your overall stay',
  1: 'Needs Improvement',
  2: 'Below Expectations',
  3: 'Pleasant Experience',
  4: 'Wonderful Stay',
  5: 'Exceptional 5-Star Luxury',
};

const CATEGORY_ITEMS = [
  {
    key: 'cleanlinessRating',
    label: 'Cleanliness & Hygiene',
    icon: Sparkles,
  },
  {
    key: 'serviceRating',
    label: 'Hospitality & Concierge',
    icon: HeartHandshake,
  },
  {
    key: 'comfortRating',
    label: 'Suite Comfort & Amenities',
    icon: BedDouble,
  },
];

const GuestFeedbackModal = ({ booking, existingFeedback = null, onClose, onSaved }) => {
  const [overallRating, setOverallRating] = useState(existingFeedback?.overallRating || 0);
  const [hoverOverall, setHoverOverall] = useState(0);

  const [subRatings, setSubRatings] = useState({
    cleanlinessRating: existingFeedback?.cleanlinessRating || 0,
    serviceRating: existingFeedback?.serviceRating || 0,
    comfortRating: existingFeedback?.comfortRating || 0,
  });
  const [hoverSub, setHoverSub] = useState({
    cleanlinessRating: 0,
    serviceRating: 0,
    comfortRating: 0,
  });

  const [comment, setComment] = useState(existingFeedback?.comment || '');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedDone, setSubmittedDone] = useState(false);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose, submitting]);

  if (!booking) return null;

  const activeOverallDisplay = hoverOverall || overallRating;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (overallRating < 1) {
      setErrorMsg('Please select an Overall Stay rating (1 to 5 stars).');
      return;
    }

    const missingCategory = CATEGORY_ITEMS.find((c) => (subRatings[c.key] || 0) < 1);
    if (missingCategory) {
      setErrorMsg(`Please rate "${missingCategory.label}" before submitting.`);
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/analytics/feedback', {
        bookingId: booking._id,
        overallRating,
        cleanlinessRating: subRatings.cleanlinessRating,
        serviceRating: subRatings.serviceRating,
        comfortRating: subRatings.comfortRating,
        comment: comment.trim(),
      });

      setSubmittedDone(true);
      setTimeout(() => {
        if (onSaved) {
          onSaved(
            res.data?.feedback || {
              booking: booking._id,
              overallRating,
              ...subRatings,
              comment: comment.trim(),
            },
            res.data?.message || 'Thank you for rating your stay!'
          );
        }
        onClose();
      }, 950);
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Could not submit your feedback. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      onClick={() => !submitting && !submittedDone && onClose()}
    >
      <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
        {/* EXECUTIVE DARK HEADER */}
        <div className={styles.modalHeader}>
          <div>
            <span className={styles.eyebrow}>LUXURYSTAY EXPERIENCE</span>
            <h3 className={styles.title}>
              {existingFeedback ? 'Update Your Stay Review' : 'Share Your Stay Feedback'}
            </h3>
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            disabled={submitting}
            onClick={onClose}
            aria-label="Close"
          >
            <X size={17} />
          </button>
        </div>

        {/* SUCCESS CONFIRMATION STATE */}
        {submittedDone ? (
          <div className={styles.successStage}>
            <div className={styles.successRing}>
              <CheckCircle2 size={36} />
            </div>
            <h4>Thank You for Your Review</h4>
            <p>
              Your {overallRating}.0 ★ feedback for Suite #{booking.room?.roomNumber || '—'} has
              been shared with LuxuryStay Management.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className={styles.formBody}>
            {/* COMPACT SUITE PREVIEW CARD */}
            <div className={styles.suiteStrip}>
              <img
                src={toMediaUrl(booking.room?.images?.[0])}
                alt={booking.room?.type || 'Suite'}
                className={styles.suiteThumb}
                onError={(e) => {
                  e.currentTarget.src = FALLBACK_ROOM_IMAGE;
                }}
              />
              <div className={styles.suiteMeta}>
                <div className={styles.suiteName}>
                  {booking.room
                    ? `${booking.room.type} — Suite #${booking.room.roomNumber}`
                    : 'Luxury Suite'}
                </div>
                <div className={styles.suiteDates}>
                  <Calendar size={12} />
                  <span>
                    {formatDate(booking.checkInDate)} → {formatDate(booking.checkOutDate)}
                  </span>
                </div>
              </div>
              <span className={styles.refPill}>{booking.bookingCode}</span>
            </div>

            {errorMsg && (
              <div className={styles.errorAlert}>
                <AlertCircle size={15} />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* OVERALL RATING SPOTLIGHT (STARTS AT 0) */}
            <div className={styles.overallStage}>
              <div className={styles.stageLabel}>Overall Stay Rating *</div>
              <div
                className={styles.overallStarsRow}
                onMouseLeave={() => setHoverOverall(0)}
              >
                {[1, 2, 3, 4, 5].map((starVal) => {
                  const filled = starVal <= activeOverallDisplay;
                  const selected = starVal === overallRating;
                  return (
                    <button
                      key={starVal}
                      type="button"
                      className={`${styles.bigStarBtn} ${filled ? styles.bigStarActive : ''} ${
                        selected ? styles.bigStarPop : ''
                      }`}
                      onMouseEnter={() => setHoverOverall(starVal)}
                      onClick={() => {
                        setOverallRating(starVal);
                        if (errorMsg) setErrorMsg('');
                      }}
                      aria-label={`Rate ${starVal} out of 5`}
                    >
                      <Star
                        size={30}
                        fill={filled ? '#dca442' : 'none'}
                        color={filled ? '#dca442' : '#cbd5e1'}
                        strokeWidth={1.8}
                      />
                    </button>
                  );
                })}
              </div>

              <div
                className={`${styles.overallCaption} ${
                  activeOverallDisplay > 0 ? styles.overallCaptionActive : ''
                }`}
              >
                {OVERALL_LABELS[activeOverallDisplay]}
              </div>
            </div>

            {/* 3 SUB-CATEGORY RATINGS (ALL START AT 0) */}
            <div className={styles.categoriesWrap}>
              {CATEGORY_ITEMS.map((cat) => {
                const IconComp = cat.icon;
                const currentVal = subRatings[cat.key];
                const displayVal = hoverSub[cat.key] || currentVal;

                return (
                  <div key={cat.key} className={styles.catRow}>
                    <div className={styles.catLeft}>
                      <span className={styles.catIconBox}>
                        <IconComp size={14} />
                      </span>
                      <span className={styles.catLabel}>{cat.label}</span>
                    </div>

                    <div className={styles.catRight}>
                      <div
                        className={styles.subStarsRow}
                        onMouseLeave={() =>
                          setHoverSub((prev) => ({ ...prev, [cat.key]: 0 }))
                        }
                      >
                        {[1, 2, 3, 4, 5].map((val) => {
                          const isLit = val <= displayVal;
                          return (
                            <button
                              key={val}
                              type="button"
                              className={`${styles.subStarBtn} ${
                                isLit ? styles.subStarActive : ''
                              }`}
                              onMouseEnter={() =>
                                setHoverSub((prev) => ({ ...prev, [cat.key]: val }))
                              }
                              onClick={() => {
                                setSubRatings((prev) => ({ ...prev, [cat.key]: val }));
                                if (errorMsg) setErrorMsg('');
                              }}
                              aria-label={`${cat.label} ${val} stars`}
                            >
                              <Star
                                size={18}
                                fill={isLit ? '#0f766e' : 'none'}
                                color={isLit ? '#0f766e' : '#cbd5e1'}
                                strokeWidth={1.9}
                              />
                            </button>
                          );
                        })}
                      </div>

                      <span
                        className={`${styles.catScoreChip} ${
                          currentVal > 0 ? styles.catScoreFilled : ''
                        }`}
                      >
                        {currentVal > 0 ? `${currentVal}/5` : '—'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* REVIEW TEXTAREA */}
            <div className={styles.commentField}>
              <div className={styles.commentLabelRow}>
                <label>Your Remarks (Optional)</label>
                <span>{comment.length}/400</span>
              </div>
              <textarea
                rows={3}
                maxLength={400}
                placeholder="Share what made your stay memorable or how we can elevate your next visit..."
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
            </div>

            {/* FOOTER ACTIONS */}
            <div className={styles.modalFooter}>
              <button
                type="button"
                className={styles.cancelBtn}
                disabled={submitting}
                onClick={onClose}
              >
                Cancel
              </button>
              <button type="submit" className={styles.submitBtn} disabled={submitting}>
                <Send size={14} />
                <span>
                  {submitting
                    ? 'Submitting...'
                    : existingFeedback
                    ? 'Update Review'
                    : 'Submit Stay Review'}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
};

export default GuestFeedbackModal;
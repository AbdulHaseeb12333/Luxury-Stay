import React, { useEffect, useRef, useState } from 'react';
import {
  Film,
  Upload,
  Trash2,
  Play,
  Pause,
  Scissors,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Loader2,
  Clock,
  Edit3,
  X,
  SlidersHorizontal,
  Check,
} from 'lucide-react';
import api from '../../services/api';
import {
  DEFAULT_HERO_SLIDES,
  MAX_HERO_CLIP_SEC,
  MIN_HERO_CLIP_SEC,
  REQUIRED_HERO_COUNT,
  normalizeHeroSlides,
  toHeroVideoUrl,
  splitSecondLine,
} from '../../constants/heroSlides';
import styles from './HeroShowcaseManager.module.css';

const formatTime = (sec) => {
  const safe = Math.max(0, Number(sec) || 0);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  return `${String(mins).padStart(2, '0')}:${rem < 10 ? '0' : ''}${rem.toFixed(1)}`;
};

const HeroShowcaseManager = ({ slides, onChange }) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [draftSlides, setDraftSlides] = useState(slides);
  const [activeIdx, setActiveIdx] = useState(0);
  const [uploadingSlot, setUploadingSlot] = useState(null);
  const [applying, setApplying] = useState(false);
  const [restoringLive, setRestoringLive] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const [playhead, setPlayhead] = useState(0);
  const [modalMsg, setModalMsg] = useState({ type: '', text: '' });
  const [cardNotice, setCardNotice] = useState({ type: '', text: '' });

  const fileInputRef = useRef(null);
  const videoRef = useRef(null);
  const trackRef = useRef(null);
  const dragRef = useRef(null);

  const openEditorModal = (startIndex = 0) => {
    setDraftSlides(slides.map((item) => ({ ...item })));
    setActiveIdx(startIndex);
    setModalMsg({ type: '', text: '' });
    setIsPlaying(true);
    setModalOpen(true);
  };

  const closeEditorModal = () => {
    if (applying || uploadingSlot !== null) return;
    setModalOpen(false);
    setModalMsg({ type: '', text: '' });
  };

  useEffect(() => {
    if (!modalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleEsc = (e) => {
      if (e.key === 'Escape' && !applying && uploadingSlot === null) {
        setModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleEsc);
    };
  }, [modalOpen, applying, uploadingSlot]);

  const activeSlide = draftSlides[activeIdx] || draftSlides[0];
  const draftPopulatedCount = draftSlides.filter((s) => Boolean(s?.videoUrl?.trim())).length;
  const livePopulatedCount = slides.filter((s) => Boolean(s?.videoUrl?.trim())).length;

  const updateDraftSlide = (idx, patch) => {
    setDraftSlides((prev) => prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  };

  useEffect(() => {
    if (!modalOpen) return;
    const vid = videoRef.current;
    if (!vid || !activeSlide?.videoUrl) return;
    const start = Number(activeSlide.startTime) || 0;
    try {
      vid.currentTime = start;
      setPlayhead(start);
      if (isPlaying) {
        vid.play().catch(() => {});
      }
    } catch {
      // Metadata still loading
    }
  }, [modalOpen, activeIdx, activeSlide?.videoUrl]);

  const handleVideoLoadedMetadata = () => {
    const vid = videoRef.current;
    if (!vid || !activeSlide) return;
    const realDuration = Number(vid.duration);
    if (!realDuration || Number.isNaN(realDuration) || !Number.isFinite(realDuration)) return;

    const currentStart = Math.max(0, Number(activeSlide.startTime) || 0);
    const currentEnd = Number(activeSlide.endTime) || 0;

    let nextStart = currentStart < realDuration ? currentStart : 0;
    let nextEnd =
      currentEnd > nextStart && currentEnd <= realDuration
        ? Math.min(currentEnd, nextStart + MAX_HERO_CLIP_SEC)
        : Math.min(realDuration, nextStart + MAX_HERO_CLIP_SEC);

    if (nextEnd - nextStart < MIN_HERO_CLIP_SEC && realDuration >= MIN_HERO_CLIP_SEC) {
      nextStart = 0;
      nextEnd = Math.min(realDuration, MAX_HERO_CLIP_SEC);
    }

    const clipDur = Number(Math.max(MIN_HERO_CLIP_SEC, nextEnd - nextStart).toFixed(2));

    if (
      Math.abs((activeSlide.originalDuration || 0) - realDuration) > 0.2 ||
      Math.abs((activeSlide.endTime || 0) - nextEnd) > 0.2
    ) {
      updateDraftSlide(activeIdx, {
        originalDuration: Number(realDuration.toFixed(2)),
        startTime: Number(nextStart.toFixed(2)),
        endTime: Number(nextEnd.toFixed(2)),
        duration: Math.min(MAX_HERO_CLIP_SEC, clipDur),
      });
    }

    vid.currentTime = nextStart;
    setPlayhead(nextStart);
    if (isPlaying) {
      vid.play().catch(() => {});
    }
  };

  const handleTimeUpdate = () => {
    const vid = videoRef.current;
    if (!vid || !activeSlide) return;

    const start = Number(activeSlide.startTime) || 0;
    const end =
      Number(activeSlide.endTime) > start
        ? Number(activeSlide.endTime)
        : Math.min(vid.duration || MAX_HERO_CLIP_SEC, start + (Number(activeSlide.duration) || 10));

    if (vid.currentTime >= end - 0.04 || vid.currentTime < start - 0.1) {
      vid.currentTime = start;
      setPlayhead(start);
      if (isPlaying && vid.paused) {
        vid.play().catch(() => {});
      }
    } else {
      setPlayhead(vid.currentTime);
    }
  };

  const togglePlay = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid.play().catch(() => {});
      setIsPlaying(true);
    } else {
      vid.pause();
      setIsPlaying(false);
    }
  };

  const startTrimDrag = (mode, e) => {
    e.preventDefault();
    e.stopPropagation();
    const totalDur = Number(activeSlide?.originalDuration) || 0;
    if (!trackRef.current || totalDur <= 0) return;

    const rect = trackRef.current.getBoundingClientRect();
    const initStart = Number(activeSlide.startTime) || 0;
    const initEnd =
      Number(activeSlide.endTime) > initStart
        ? Number(activeSlide.endTime)
        : Math.min(totalDur, initStart + MAX_HERO_CLIP_SEC);

    dragRef.current = {
      mode,
      slotIdx: activeIdx,
      rect,
      totalDur,
      initStart,
      initEnd,
      initX: e.clientX,
    };

    const handleMove = (moveEvent) => {
      const state = dragRef.current;
      if (!state) return;

      const {
        mode: m,
        slotIdx,
        rect: r,
        totalDur: total,
        initStart: s0,
        initEnd: e0,
        initX,
      } = state;

      const ratio = Math.min(1, Math.max(0, (moveEvent.clientX - r.left) / r.width));
      const pointerSec = ratio * total;
      const maxSpan = Math.min(MAX_HERO_CLIP_SEC, total);
      const minSpan = Math.min(MIN_HERO_CLIP_SEC, total);

      let nextStart = s0;
      let nextEnd = e0;

      if (m === 'start') {
        const minAllowed = Math.max(0, e0 - maxSpan);
        const maxAllowed = Math.max(0, e0 - minSpan);
        nextStart = Math.min(maxAllowed, Math.max(minAllowed, pointerSec));
      } else if (m === 'end') {
        const minAllowed = Math.min(total, s0 + minSpan);
        const maxAllowed = Math.min(total, s0 + maxSpan);
        nextEnd = Math.min(maxAllowed, Math.max(minAllowed, pointerSec));
      } else if (m === 'move') {
        const span = Math.min(maxSpan, Math.max(minSpan, e0 - s0));
        const deltaSec = ((moveEvent.clientX - initX) / r.width) * total;
        nextStart = Math.min(Math.max(0, total - span), Math.max(0, s0 + deltaSec));
        nextEnd = nextStart + span;
      }

      nextStart = Number(nextStart.toFixed(2));
      nextEnd = Number(nextEnd.toFixed(2));
      const nextDuration = Number(Math.max(minSpan, nextEnd - nextStart).toFixed(2));

      updateDraftSlide(slotIdx, {
        startTime: nextStart,
        endTime: nextEnd,
        duration: Math.min(MAX_HERO_CLIP_SEC, nextDuration),
      });

      const vid = videoRef.current;
      if (vid) {
        const seekTo = m === 'end' ? Math.max(nextStart, nextEnd - 0.15) : nextStart;
        vid.currentTime = seekTo;
        setPlayhead(seekTo);
      }
    };

    const handleUp = () => {
      dragRef.current = null;
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const handleVideoFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('video/')) {
      setModalMsg({
        type: 'error',
        text: 'Invalid file type. Please select an MP4, WebM, or MOV video file.',
      });
      return;
    }

    const targetSlot = activeIdx;
    setModalMsg({ type: '', text: '' });
    setUploadingSlot(targetSlot);

    try {
      const formData = new FormData();
      formData.append('video', file);

      const res = await api.post('/settings/hero-video', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const uploadedUrl = res.data?.videoUrl;
      if (!uploadedUrl) throw new Error('Server did not return uploaded video URL.');

      updateDraftSlide(targetSlot, {
        videoUrl: uploadedUrl,
        fallbackVideos: [],
        startTime: 0,
        endTime: 0,
        duration: 10,
        originalDuration: 0,
      });

      setModalMsg({
        type: 'success',
        text: `Slide 0${targetSlot + 1} video uploaded. Drag the trimmer to select up to 20s, then click Apply Changes.`,
      });
    } catch (err) {
      setModalMsg({
        type: 'error',
        text: err.response?.data?.message || err.message || 'Video upload failed.',
      });
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleRemoveVideo = (idx) => {
    updateDraftSlide(idx, {
      videoUrl: '',
      fallbackVideos: [],
      startTime: 0,
      endTime: 0,
      duration: 10,
      originalDuration: 0,
    });
    setModalMsg({
      type: 'error',
      text: `Video removed from Slide 0${idx + 1}. Exactly 3 videos are required — please upload a replacement before applying changes.`,
    });
  };

  // One-click Default button on main card: restores all 3 default videos & applies them live immediately
  const handleRestoreDefaultsLive = async () => {
    setRestoringLive(true);
    setCardNotice({ type: '', text: '' });
    try {
      const defaults = DEFAULT_HERO_SLIDES.map((s) => ({ ...s }));
      const res = await api.put('/settings/hero', { heroSlides: defaults });
      const normalized = normalizeHeroSlides(res.data?.heroSlides || defaults);
      onChange(normalized);
      setCardNotice({
        type: 'success',
        text: 'All 3 default hero videos & headlines restored and applied live!',
      });
      setTimeout(() => setCardNotice({ type: '', text: '' }), 4000);
    } catch (err) {
      setCardNotice({
        type: 'error',
        text: err.response?.data?.message || 'Failed to restore default videos.',
      });
    } finally {
      setRestoringLive(false);
    }
  };

  // Default button inside pop-up modal: loads all 3 default videos into editor
  const handleRestoreDefaultsInModal = () => {
    setDraftSlides(DEFAULT_HERO_SLIDES.map((s) => ({ ...s })));
    setModalMsg({
      type: 'success',
      text: 'All 3 default videos & headlines loaded. Click Apply Changes to publish live.',
    });
  };

  const handleApplyChanges = async () => {
    setModalMsg({ type: '', text: '' });

    if (draftPopulatedCount < REQUIRED_HERO_COUNT) {
      const missing = REQUIRED_HERO_COUNT - draftPopulatedCount;
      setModalMsg({
        type: 'error',
        text:
          draftPopulatedCount === 0
            ? 'Exactly 3 hero videos are required. All 3 slots are empty — please upload 3 videos before applying changes.'
            : `Exactly 3 hero videos are required for the landing showcase. You currently have ${draftPopulatedCount} — please upload ${missing} more video${
                missing === 1 ? '' : 's'
              } before applying changes.`,
      });
      return;
    }

    for (let i = 0; i < REQUIRED_HERO_COUNT; i++) {
      const s = draftSlides[i];
      if (!s.tabLabel?.trim() || !s.titleLine1?.trim()) {
        setActiveIdx(i);
        setModalMsg({
          type: 'error',
          text: `Slide 0${i + 1} is missing its bottom tab title or main heading. Please complete all required fields.`,
        });
        return;
      }
      if ((Number(s.duration) || 0) > MAX_HERO_CLIP_SEC + 0.05) {
        setActiveIdx(i);
        setModalMsg({
          type: 'error',
          text: `Slide 0${i + 1} exceeds the 20-second limit. Please trim the clip to 20 seconds or less.`,
        });
        return;
      }
    }

    setApplying(true);
    try {
      const res = await api.put('/settings/hero', { heroSlides: draftSlides });
      const normalized = normalizeHeroSlides(res.data?.heroSlides || draftSlides);
      onChange(normalized);
      setModalOpen(false);
      setCardNotice({
        type: 'success',
        text: res.data?.message || 'Landing page hero showcase applied live!',
      });
      setTimeout(() => setCardNotice({ type: '', text: '' }), 4000);
    } catch (err) {
      setModalMsg({
        type: 'error',
        text: err.response?.data?.message || 'Failed to apply hero changes.',
      });
    } finally {
      setApplying(false);
    }
  };

  const totalDur = Number(activeSlide?.originalDuration) || 0;
  const trimStart = Number(activeSlide?.startTime) || 0;
  const trimEnd =
    Number(activeSlide?.endTime) > trimStart
      ? Number(activeSlide.endTime)
      : Math.min(totalDur || MAX_HERO_CLIP_SEC, trimStart + (Number(activeSlide?.duration) || 10));
  const selectedLen = Math.min(
    MAX_HERO_CLIP_SEC,
    Math.max(
      MIN_HERO_CLIP_SEC,
      Number((trimEnd - trimStart).toFixed(1)) || Number(activeSlide?.duration) || 10
    )
  );

  const leftPct = totalDur > 0 ? (trimStart / totalDur) * 100 : 0;
  const widthPct = totalDur > 0 ? Math.max(2, ((trimEnd - trimStart) / totalDur) * 100) : 100;
  const playheadPct = totalDur > 0 ? Math.min(100, Math.max(0, (playhead / totalDur) * 100)) : 0;
  const isLongVideo = totalDur > MAX_HERO_CLIP_SEC;
  const { goldWord, restWords } = splitSecondLine(activeSlide?.titleLine2);

  return (
    <>
      {/* ==================== COMPACT LIVE PREVIEW CARD (ON SYSTEM SETTINGS PAGE) ==================== */}
      <div className={styles.summaryCard}>
        <div className={styles.summaryHeader}>
          <div className={styles.summaryHeaderLeft}>
            <span className={styles.iconTeal}>
              <Film size={18} />
            </span>
            <div>
              <h3>Landing Page Hero Showcase</h3>
              <p className={styles.summarySub}>
                3 live hero videos &amp; headlines currently displayed on the landing page. Click
                Edit to replace, trim (max 20s), or restore defaults anytime.
              </p>
            </div>
          </div>

          <div className={styles.summaryActions}>
            <span className={styles.liveCountPill}>
              <span className={styles.liveDot} />
              {livePopulatedCount} / {REQUIRED_HERO_COUNT} Active
            </span>

            <button
              type="button"
              className={styles.ghostResetBtn}
              disabled={restoringLive}
              onClick={handleRestoreDefaultsLive}
              title="Restore all 3 original default hero videos immediately"
            >
              {restoringLive ? (
                <>
                  <Loader2 size={14} className={styles.spin} />
                  <span>Restoring...</span>
                </>
              ) : (
                <>
                  <RotateCcw size={14} />
                  <span>Default</span>
                </>
              )}
            </button>

            <button
              type="button"
              className={styles.tealBtn}
              disabled={restoringLive}
              onClick={() => openEditorModal(0)}
            >
              <SlidersHorizontal size={15} />
              <span>Edit Hero Showcase</span>
            </button>
          </div>
        </div>

        {cardNotice.text && (
          <div
            className={`${styles.cardNoticeBanner} ${
              cardNotice.type === 'error' ? styles.cardNoticeError : styles.cardNoticeSuccess
            }`}
          >
            {cardNotice.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
            <span>{cardNotice.text}</span>
          </div>
        )}

        {/* 3 Clean Live Applied Video Cards */}
        <div className={styles.liveGrid}>
          {slides.map((slide, idx) => {
            const clipSec = Math.min(
              MAX_HERO_CLIP_SEC,
              Math.max(MIN_HERO_CLIP_SEC, Number(slide.duration) || 10)
            );
            const fullHeading = `${slide.titleLine1 || ''} ${slide.titleLine2 || ''}`.trim();
            const vidSrc = toHeroVideoUrl(slide.videoUrl);

            return (
              <div
                key={`${slide.id || idx}-${vidSrc}`}
                className={styles.liveSlideCard}
                onMouseEnter={(e) => {
                  const vid = e.currentTarget.querySelector('video');
                  if (vid) {
                    try {
                      if (Number(slide.startTime) > 0 && vid.currentTime < Number(slide.startTime)) {
                        vid.currentTime = Number(slide.startTime);
                      }
                    } catch {}
                    vid.play().catch(() => {});
                  }
                }}
                onMouseLeave={(e) => {
                  const vid = e.currentTarget.querySelector('video');
                  if (vid) vid.pause();
                }}
              >
                <div className={styles.liveThumbWrap}>
                  {vidSrc ? (
                    <video
                      src={vidSrc}
                      poster={slide.poster}
                      muted
                      loop
                      playsInline
                      preload="metadata"
                      className={styles.liveThumbVideo}
                    />
                  ) : (
                    <div className={styles.liveThumbEmpty}>
                      <Film size={22} />
                      <span>No Video</span>
                    </div>
                  )}
                  <div className={styles.liveThumbScrim} />
                  <span className={styles.liveNumBadge}>0{idx + 1}</span>
                  <span className={styles.liveDurationBadge}>
                    <Clock size={11} /> {clipSec.toFixed(1)}s
                  </span>
                </div>

                <div className={styles.liveCardBody}>
                  <span className={styles.liveEyebrow}>{slide.eyebrow || 'STAY IN LUXURY'}</span>
                  <h4 className={styles.liveTabTitle}>{slide.tabLabel || `Slide 0${idx + 1}`}</h4>
                  <p className={styles.liveHeadingText}>{fullHeading || '—'}</p>

                  <button
                    type="button"
                    className={styles.softTealBtn}
                    onClick={() => openEditorModal(idx)}
                  >
                    <Edit3 size={13} />
                    <span>Edit Slide 0{idx + 1}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ==================== CLEAN TEAL & WHITE POP-UP EDITOR MODAL ==================== */}
      {modalOpen && (
        <div
          className={styles.modalOverlay}
          role="dialog"
          aria-modal="true"
          onClick={closeEditorModal}
        >
          <div className={styles.modalDialog} onClick={(e) => e.stopPropagation()}>
            <header className={styles.modalHeader}>
              <div className={styles.modalTitleGroup}>
                <span className={styles.iconTeal}>
                  <Film size={18} />
                </span>
                <div>
                  <span className={styles.modalEyebrow}>Hero Showcase Studio</span>
                  <h3>Edit Landing Videos &amp; Headlines</h3>
                </div>
              </div>

              <div className={styles.modalHeaderRight}>
                <span
                  className={`${styles.modalStatusPill} ${
                    draftPopulatedCount === REQUIRED_HERO_COUNT
                      ? styles.modalStatusOk
                      : styles.modalStatusErr
                  }`}
                >
                  {draftPopulatedCount} / {REQUIRED_HERO_COUNT} Videos Ready
                </span>

                <button
                  type="button"
                  className={styles.modalCloseBtn}
                  disabled={applying || uploadingSlot !== null}
                  onClick={closeEditorModal}
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>
            </header>

            <div className={styles.modalBody}>
              {modalMsg.text && (
                <div
                  role="alert"
                  className={`${styles.alertBanner} ${
                    modalMsg.type === 'error' ? styles.alertError : styles.alertSuccess
                  }`}
                >
                  {modalMsg.type === 'error' ? (
                    <AlertCircle size={17} />
                  ) : (
                    <CheckCircle2 size={17} />
                  )}
                  <span>{modalMsg.text}</span>
                </div>
              )}

              <div className={styles.modalTabsRow}>
                {draftSlides.map((s, idx) => {
                  const isSelected = activeIdx === idx;
                  const hasVideo = Boolean(s.videoUrl?.trim());
                  return (
                    <button
                      type="button"
                      key={s.id || idx}
                      onClick={() => setActiveIdx(idx)}
                      className={`${styles.modalSlideTab} ${
                        isSelected ? styles.modalSlideTabActive : ''
                      } ${!hasVideo ? styles.modalSlideTabEmpty : ''}`}
                    >
                      <div className={styles.modalTabTop}>
                        <span className={styles.modalTabNum}>SLIDE 0{idx + 1}</span>
                        <span
                          className={
                            hasVideo ? styles.modalTabDuration : styles.modalTabMissing
                          }
                        >
                          {hasVideo ? `${Number(s.duration || 10).toFixed(1)}s` : 'Required'}
                        </span>
                      </div>
                      <span className={styles.modalTabName}>
                        {s.tabLabel || `Slide 0${idx + 1}`}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className={styles.modalEditorGrid}>
                <div className={styles.stageCol}>
                  <div className={styles.stageBox}>
                    {activeSlide?.videoUrl ? (
                      <>
                        <video
                          ref={videoRef}
                          key={activeSlide.videoUrl}
                          src={toHeroVideoUrl(activeSlide.videoUrl)}
                          poster={activeSlide.poster}
                          className={styles.stageVideo}
                          muted
                          playsInline
                          onLoadedMetadata={handleVideoLoadedMetadata}
                          onTimeUpdate={handleTimeUpdate}
                        />
                        <div className={styles.stageScrim} />

                        <div className={styles.stageTextOverlay}>
                          <span className={styles.stageKicker}>
                            {activeSlide.eyebrow || 'STAY IN LUXURY'}
                          </span>
                          <h4 className={styles.stageHeadline}>
                            {activeSlide.titleLine1 || 'Experience'}
                            <br />
                            <span className={styles.stageGold}>{goldWord}</span> {restWords}
                          </h4>
                          <p className={styles.stageDesc}>{activeSlide.subtitle}</p>
                        </div>

                        <div className={styles.stageControls}>
                          <button
                            type="button"
                            className={styles.stagePlayBtn}
                            onClick={togglePlay}
                            title={isPlaying ? 'Pause' : 'Play'}
                          >
                            {isPlaying ? <Pause size={14} /> : <Play size={14} />}
                          </button>
                          <span className={styles.stageTimerChip}>
                            <Clock size={12} /> {selectedLen.toFixed(1)}s clip · Progress line{' '}
                            {selectedLen.toFixed(1)}s
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className={styles.emptyStage}>
                        <Film size={30} />
                        <strong>Slide 0{activeIdx + 1} Video Required</strong>
                        <span>Upload an MP4, WebM, or MOV video (trim up to 20s max).</span>
                      </div>
                    )}

                    {uploadingSlot === activeIdx && (
                      <div className={styles.uploadOverlay}>
                        <Loader2 size={24} className={styles.spin} />
                        <span>Uploading video...</span>
                      </div>
                    )}
                  </div>

                  <div className={styles.mediaActions}>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime,video/*"
                      style={{ display: 'none' }}
                      onChange={handleVideoFileChange}
                    />

                    <button
                      type="button"
                      className={styles.tealBtnFlex}
                      disabled={uploadingSlot !== null || applying}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Upload size={15} />
                      <span>
                        {activeSlide?.videoUrl
                          ? `Replace Slide 0${activeIdx + 1} Video`
                          : `Upload Slide 0${activeIdx + 1} Video`}
                      </span>
                    </button>

                    {activeSlide?.videoUrl && (
                      <button
                        type="button"
                        className={styles.dangerSoftBtn}
                        disabled={uploadingSlot !== null || applying}
                        onClick={() => handleRemoveVideo(activeIdx)}
                      >
                        <Trash2 size={14} />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>

                  {activeSlide?.videoUrl && totalDur > 0 && (
                    <div className={styles.trimmerCard}>
                      <div className={styles.trimmerHeader}>
                        <span className={styles.trimmerTitle}>
                          <Scissors size={14} />
                          {isLongVideo
                            ? `Trim Clip (${formatTime(totalDur)} source — drag anywhere, max 20s)`
                            : `Clip Trimmer (${formatTime(totalDur)} total)`}
                        </span>
                        <span className={styles.trimmerPill}>
                          {selectedLen.toFixed(1)}s / {MAX_HERO_CLIP_SEC}s
                        </span>
                      </div>

                      <div className={styles.timelineTrack} ref={trackRef}>
                        <div className={styles.trimMaskLeft} style={{ width: `${leftPct}%` }} />
                        <div
                          className={styles.trimMaskRight}
                          style={{ width: `${Math.max(0, 100 - (leftPct + widthPct))}%` }}
                        />

                        <div
                          className={styles.trimSelection}
                          style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                          onPointerDown={(e) => startTrimDrag('move', e)}
                          title="Drag window to select any part of the video"
                        >
                          <div
                            className={`${styles.trimHandle} ${styles.trimHandleLeft}`}
                            onPointerDown={(e) => startTrimDrag('start', e)}
                            title="Drag to adjust start time"
                          >
                            <span />
                          </div>

                          <span className={styles.trimCenterTag}>{selectedLen.toFixed(1)}s</span>

                          <div
                            className={`${styles.trimHandle} ${styles.trimHandleRight}`}
                            onPointerDown={(e) => startTrimDrag('end', e)}
                            title="Drag to adjust end time (max 20s)"
                          >
                            <span />
                          </div>
                        </div>

                        <div className={styles.playhead} style={{ left: `${playheadPct}%` }} />
                      </div>

                      <div className={styles.trimFooter}>
                        <span>
                          Start: <strong>{formatTime(trimStart)}</strong>
                        </span>
                        <span>
                          End: <strong>{formatTime(trimEnd)}</strong>
                        </span>
                        <span>
                          Full Video: <strong>{formatTime(totalDur)}</strong>
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                <div className={styles.copyCol}>
                  <div className={styles.copyNote}>
                    Editing <strong>Slide 0{activeIdx + 1}</strong> copy — landing buttons (
                    <em>Explore Rooms</em> &amp; <em>Watch Tour</em>) remain unchanged.
                  </div>

                  <div className={styles.fieldGrid2}>
                    <div className={styles.fieldGroup}>
                      <label>Bottom Tab Title *</label>
                      <input
                        type="text"
                        maxLength={40}
                        placeholder="e.g. Presidential Suite"
                        value={activeSlide?.tabLabel || ''}
                        onChange={(e) =>
                          updateDraftSlide(activeIdx, { tabLabel: e.target.value })
                        }
                      />
                      <small>
                        0{activeIdx + 1} • {activeSlide?.tabLabel || '...'}
                      </small>
                    </div>

                    <div className={styles.fieldGroup}>
                      <label>Top Eyebrow</label>
                      <input
                        type="text"
                        maxLength={40}
                        placeholder="e.g. STAY IN LUXURY"
                        value={activeSlide?.eyebrow || ''}
                        onChange={(e) =>
                          updateDraftSlide(activeIdx, { eyebrow: e.target.value })
                        }
                      />
                      <small>Small gold label above title</small>
                    </div>
                  </div>

                  <div className={styles.fieldGrid2}>
                    <div className={styles.fieldGroup}>
                      <label>Main Heading — Line 1 *</label>
                      <input
                        type="text"
                        maxLength={45}
                        placeholder="e.g. Experience"
                        value={activeSlide?.titleLine1 || ''}
                        onChange={(e) =>
                          updateDraftSlide(activeIdx, { titleLine1: e.target.value })
                        }
                      />
                    </div>

                    <div className={styles.fieldGroup}>
                      <label>Heading — Line 2 (1st Word Gold)</label>
                      <input
                        type="text"
                        maxLength={45}
                        placeholder="e.g. Royal Comfort"
                        value={activeSlide?.titleLine2 || ''}
                        onChange={(e) =>
                          updateDraftSlide(activeIdx, { titleLine2: e.target.value })
                        }
                      />
                    </div>
                  </div>

                  <div className={styles.fieldGroup}>
                    <label>Hero Description</label>
                    <textarea
                      rows={3}
                      maxLength={220}
                      placeholder="Short luxury description displayed under the heading..."
                      value={activeSlide?.subtitle || ''}
                      onChange={(e) =>
                        updateDraftSlide(activeIdx, { subtitle: e.target.value })
                      }
                    />
                  </div>

                  <div className={styles.ruleTip}>
                    <strong>Note:</strong> All <strong>3 video slots</strong> must contain a video
                    (1s–20s each). Progress line duration on the landing page updates automatically
                    to match each clip.
                  </div>
                </div>
              </div>
            </div>

            <footer className={styles.modalFooter}>
              <button
                type="button"
                className={styles.ghostResetBtn}
                disabled={applying || uploadingSlot !== null}
                onClick={handleRestoreDefaultsInModal}
              >
                <RotateCcw size={14} />
                <span>Default Videos</span>
              </button>

              <div className={styles.modalFooterRight}>
                <button
                  type="button"
                  className={styles.cancelBtn}
                  disabled={applying || uploadingSlot !== null}
                  onClick={closeEditorModal}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  className={styles.tealBtn}
                  disabled={applying || uploadingSlot !== null}
                  onClick={handleApplyChanges}
                >
                  {applying ? (
                    <>
                      <Loader2 size={15} className={styles.spin} />
                      <span>Applying Changes...</span>
                    </>
                  ) : (
                    <>
                      <Check size={15} />
                      <span>Apply Changes</span>
                    </>
                  )}
                </button>
              </div>
            </footer>
          </div>
        </div>
      )}
    </>
  );
};

export default HeroShowcaseManager;
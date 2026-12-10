const API_ORIGIN = (
  import.meta.env?.VITE_API_URL || 'http://localhost:5000/api'
).replace(/\/api\/?$/, '');

export const MAX_HERO_CLIP_SEC = 20;
export const MIN_HERO_CLIP_SEC = 1;
export const REQUIRED_HERO_COUNT = 3;

export const toHeroVideoUrl = (url = '') => {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('blob:')) {
    return url;
  }
  return `${API_ORIGIN}${url.startsWith('/') ? url : `/${url}`}`;
};

export const DEFAULT_HERO_SLIDES = [
  {
    id: 'hero-slide-1',
    tabLabel: 'Twilight Pool & Villa',
    eyebrow: 'STAY IN LUXURY',
    titleLine1: 'Experience',
    titleLine2: 'Royal Comfort',
    subtitle: 'Discover a world of elegance, comfort and unmatched hospitality at LuxuryStay.',
    poster:
      'https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=2000&q=90',
    videoUrl: '/uploads/defaults/hero-1.mp4',
    fallbackVideos: [],
    startTime: 0,
    endTime: 20,
    duration: 20,
    originalDuration: 0,
  },
  {
    id: 'hero-slide-2',
    tabLabel: 'Presidential Suite',
    eyebrow: 'FIVE-STAR SANCTUARY',
    titleLine1: 'Awaken To',
    titleLine2: 'Ocean Grandeur',
    subtitle:
      'Floor-to-ceiling panoramic views, bespoke Italian marble baths, and 24/7 private butler service.',
    poster:
      'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=2000&q=90',
    videoUrl: 'https://videos.pexels.com/video-files/4069480/4069480-uhd_2560_1440_25fps.mp4',
    fallbackVideos: [
      'https://videos.pexels.com/video-files/3773486/3773486-hd_1920_1080_30fps.mp4',
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    ],
    startTime: 0,
    endTime: 10,
    duration: 10,
    originalDuration: 0,
  },
  {
    id: 'hero-slide-3',
    tabLabel: 'Infinity Lagoon',
    eyebrow: 'UNRIVALED SERENITY',
    titleLine1: 'Indulge In',
    titleLine2: 'Timeless Elegance',
    subtitle:
      'Heated horizon infinity pools, sunken fire-pit cabanas, and Michelin-curated dining under the stars.',
    poster:
      'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=2000&q=90',
    videoUrl: 'https://videos.pexels.com/video-files/2169880/2169880-uhd_2560_1440_30fps.mp4',
    fallbackVideos: [
      'https://videos.pexels.com/video-files/3195394/3195394-uhd_2560_1440_25fps.mp4',
      'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoy.mp4',
    ],
    startTime: 0,
    endTime: 10,
    duration: 10,
    originalDuration: 0,
  },
];

export const normalizeHeroSlides = (savedSlides) => {
  if (!Array.isArray(savedSlides) || savedSlides.length !== REQUIRED_HERO_COUNT) {
    return DEFAULT_HERO_SLIDES.map((s) => ({ ...s }));
  }

  return savedSlides.map((s, idx) => {
    const base = DEFAULT_HERO_SLIDES[idx] || DEFAULT_HERO_SLIDES[0];
    const start = Math.max(0, Number(s.startTime) || 0);
    const end = Math.max(0, Number(s.endTime) || 0);
    const rawDur =
      end > start
        ? Number((end - start).toFixed(2))
        : Math.max(MIN_HERO_CLIP_SEC, Number(s.duration) || 10);
    const duration = Math.min(MAX_HERO_CLIP_SEC, Math.max(MIN_HERO_CLIP_SEC, rawDur));

    // Purani bus/van wali video (3015510) ko hamesha ke liye block kar ke nayi default video lagao
    const isOldBusVideo = typeof s.videoUrl === 'string' && s.videoUrl.includes('3015510');
    const finalVideoUrl = !s.videoUrl || isOldBusVideo ? base.videoUrl : s.videoUrl;

    return {
      id: s.id || base.id,
      tabLabel: s.tabLabel || base.tabLabel,
      eyebrow: s.eyebrow || base.eyebrow,
      titleLine1: s.titleLine1 || base.titleLine1,
      titleLine2: s.titleLine2 ?? base.titleLine2,
      subtitle: s.subtitle ?? base.subtitle,
      poster: base.poster,
      videoUrl: finalVideoUrl,
      fallbackVideos: finalVideoUrl.startsWith('/uploads/') ? [] : base.fallbackVideos,
      startTime: start,
      endTime: end > start ? Number((start + duration).toFixed(2)) : 0,
      duration,
      originalDuration: Math.max(0, Number(s.originalDuration) || 0),
    };
  });
};

export const splitSecondLine = (titleLine2 = '') => {
  const trimmed = String(titleLine2 || '').trim();
  if (!trimmed) return { goldWord: '', restWords: '' };
  const spaceIdx = trimmed.indexOf(' ');
  if (spaceIdx === -1) return { goldWord: trimmed, restWords: '' };
  return {
    goldWord: trimmed.slice(0, spaceIdx),
    restWords: trimmed.slice(spaceIdx + 1),
  };
};
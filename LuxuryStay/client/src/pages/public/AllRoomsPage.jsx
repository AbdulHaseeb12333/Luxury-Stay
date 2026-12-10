import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  Search,
  SlidersHorizontal,
  Star,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  BedDouble,
  Maximize2,
  Wifi,
  CheckCircle2,
  X,
  RotateCcw,
  Check,
  Calendar,
  User,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import BookingWizardModal from '../../components/booking/BookingWizardModal';
import '../../styles/Rooms.module.css';
import styles from '../../styles/AllRooms.module.css';

const API_ORIGIN = (
  import.meta.env?.VITE_API_URL || 'http://localhost:5000/api'
).replace(/\/api\/?$/, '');

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=85';

const toMediaUrl = (path) => {
  if (!path) return '';
  return path.startsWith('http') ? path : `${API_ORIGIN}${path}`;
};

const CATEGORIES = [
  'All',
  'Solo',
  'Couple / Standard',
  'Deluxe',
  'Executive Suite',
  'Luxury Suite',
];
const BED_TYPES = ['King', 'Queen', 'Twin', 'Single'];
const FLOOR_OPTIONS = [
  { value: 'all', label: 'Any Floor' },
  { value: 'low', label: 'Low' },
  { value: 'mid', label: 'Mid' },
  { value: 'high', label: 'High' },
];
const GUEST_OPTIONS = [
  { value: 0, label: 'Any' },
  { value: 2, label: '2+ Guests' },
  { value: 3, label: '3+ Guests' },
  { value: 4, label: '4+ Guests' },
  { value: 6, label: '6+ Guests' },
];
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

const SORT_OPTIONS = [
  { value: 'recent', label: 'Most Recent' },
  { value: 'rating-desc', label: 'Highest Rated' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'guests-desc', label: 'Capacity: Most Guests' },
];

const CATEGORY_STARTING_RATES = {
  All: 12000,
  Solo: 12000,
  'Couple / Standard': 16000,
  Deluxe: 22000,
  'Executive Suite': 35000,
  'Luxury Suite': 55000,
};

const CATEGORY_HERO = {
  All: {
    kicker: 'LUXURYSTAY COLLECTION',
    titleFirst: 'All Suites &',
    titleGold: 'Residences',
    sub: 'Explore every handcrafted room and suite with real-time pricing, curated amenities, and private virtual tours.',
    image:
      'https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=2200&q=90',
  },
  Solo: {
    kicker: 'PRIVATE RETREAT',
    titleFirst: 'Solo',
    titleGold: 'Sanctuaries',
    sub: 'Smartly tailored personal rooms with high-speed Wi-Fi, precision climate control, and serene comfort.',
    image:
      'https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=2200&q=90',
  },
  'Couple / Standard': {
    kicker: 'REFINED COMFORT',
    titleFirst: 'Couple &',
    titleGold: 'Standard',
    sub: 'Warm contemporary interiors, plush signature bedding, and serene ambiance crafted for effortless stays.',
    image:
      'https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=2200&q=90',
  },
  Deluxe: {
    kicker: 'ELEVATED ELEGANCE',
    titleFirst: 'Deluxe',
    titleGold: 'Suites',
    sub: 'Expansive architectural layouts, panoramic city or sea vistas, bespoke lighting, and five-star indulgences.',
    image:
      'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=2200&q=90',
  },
  'Executive Suite': {
    kicker: 'DISTINGUISHED LIVING',
    titleFirst: 'Executive',
    titleGold: 'Suites',
    sub: 'Separate private lounges, executive workspace, marble baths, and priority concierge privileges.',
    image:
      'https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=2200&q=90',
  },
  'Luxury Suite': {
    kicker: 'PINNACLE OF ROYALTY',
    titleFirst: 'Luxury',
    titleGold: 'Residences',
    sub: 'Crown-jewel residences featuring private terraces, jacuzzi spas, and 24/7 dedicated butler service.',
    image:
      'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=2200&q=90',
  },
};

const DEFAULT_MAX_PRICE = 150000;
const INITIAL_FILTERS = {
  category: 'All',
  maxPrice: DEFAULT_MAX_PRICE,
  beds: [],
  floor: 'all',
  minGuests: 0,
  amenities: [],
};

const normalizeFloor = (f) => {
  const val = String(f || '').toLowerCase().trim();
  if (['low', 'mid', 'high'].includes(val)) return val;
  const num = Number(val);
  if (!Number.isNaN(num) && val !== '') {
    if (num <= 7) return 'low';
    if (num <= 14) return 'mid';
    return 'high';
  }
  return '';
};

const ITEMS_PER_PAGE = 6;

function BrandLotus() {
  return (
    <svg
      width="30"
      height="22"
      viewBox="0 0 40 30"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={styles.lotusSvg}
      aria-hidden="true"
    >
      <path
        d="M20 3C16.2 9.2 15.2 15.2 16.8 20.2C17.8 21.8 22.2 21.8 23.2 20.2C24.8 15.2 23.8 9.2 20 3Z"
        stroke="#DFBD76"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M16.5 20.4C11.2 18.8 8.2 14.5 9.2 10.2C12.8 10.8 15.6 13.6 16.5 17.2"
        stroke="#DFBD76"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M23.5 20.4C28.8 18.8 31.8 14.5 30.8 10.2C27.2 10.8 24.4 13.6 23.5 17.2"
        stroke="#DFBD76"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M14.2 21.2C8.4 20.6 4.8 17.4 4.2 13.6C7.6 13.4 10.8 15.2 12.6 18.4"
        stroke="#DFBD76"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M25.8 21.2C31.6 20.6 35.2 17.4 35.8 13.6C32.4 13.4 29.2 15.2 27.4 18.4"
        stroke="#DFBD76"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <line
        x1="9"
        y1="25.5"
        x2="31"
        y2="25.5"
        stroke="#DFBD76"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function RatingStars({ rating = 0, reviewCount = 0 }) {
  const safeRating =
    reviewCount > 0 ? Math.min(5, Math.max(0, Number(rating) || 0)) : 0;
  const formattedRating = safeRating.toFixed(1);

  return (
    <div className="ls-card-stars">
      {[0, 1, 2, 3, 4].map((i) => {
        const fillPct = Math.max(0, Math.min(1, safeRating - i)) * 100;
        return (
          <span
            key={i}
            style={{
              position: 'relative',
              display: 'inline-flex',
              width: '13px',
              height: '13px',
            }}
          >
            <Star size={13} fill="none" color="#cbd5e1" />
            {fillPct > 0 && (
              <span
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: `${fillPct}%`,
                  height: '13px',
                  overflow: 'hidden',
                  display: 'inline-flex',
                }}
              >
                <Star
                  size={13}
                  fill="#d4ab62"
                  color="#d4ab62"
                  style={{ flexShrink: 0 }}
                />
              </span>
            )}
          </span>
        );
      })}
      <span
        style={{
          fontSize: '0.74rem',
          color: reviewCount > 0 ? '#0f172a' : '#94a3b8',
          marginLeft: '6px',
          fontWeight: 700,
        }}
      >
        {formattedRating}
      </span>
      <span
        style={{
          fontSize: '0.71rem',
          color: '#64748b',
          marginLeft: '3px',
          fontWeight: 500,
        }}
      >
        ({reviewCount === 0 ? 'No reviews' : reviewCount.toLocaleString()})
      </span>
    </div>
  );
}

function RoomCard({ room, onPreview, onBook, hideBooking, index }) {
  const [imgIdx, setImgIdx] = useState(0);

  const prevImg = (e) => {
    e.stopPropagation();
    setImgIdx((prev) => (prev === 0 ? room.images.length - 1 : prev - 1));
  };

  const nextImg = (e) => {
    e.stopPropagation();
    setImgIdx((prev) => (prev + 1) % room.images.length);
  };

  return (
    <div
      className="ls-room-card ls-anim-reveal visible"
      style={{ animationDelay: `${index * 65}ms` }}
    >
      <div className="ls-card-slider-box">
        <img
          src={room.images[imgIdx] || FALLBACK_IMAGE}
          alt={room.name}
          loading="eager"
          decoding="async"
          className="ls-card-slide-img"
        />
        <span className="ls-card-badge">{room.category}</span>
        <span className="ls-card-price">{room.price} / Night</span>

        {room.images.length > 1 && (
          <>
            <button type="button" className="ls-card-arrow prev" onClick={prevImg}>
              <ChevronLeft size={16} />
            </button>
            <button type="button" className="ls-card-arrow next" onClick={nextImg}>
              <ChevronRight size={16} />
            </button>

            <div className="ls-card-thin-lines">
              {room.images.map((_, i) => (
                <span
                  key={i}
                  className={`ls-card-mini-line ${imgIdx === i ? 'active' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setImgIdx(i);
                  }}
                />
              ))}
            </div>
          </>
        )}
      </div>

      <div className="ls-card-body">
        <RatingStars rating={room.rating} reviewCount={room.reviewCount} />

        <h3 className="ls-card-title">{room.name}</h3>
        <p className="ls-card-desc">{room.desc}</p>

        <div className="ls-card-specs">
          <span>
            <Maximize2 size={13} /> {room.size}
          </span>
          <span>
            <BedDouble size={13} /> {room.beds}
          </span>
          <span>
            <Wifi size={13} /> {room.perks[0] || 'High-Speed Wi-Fi'}
          </span>
        </div>

        <div className="ls-card-actions">
          <button
            type="button"
            className="ls-btn-preview"
            style={hideBooking ? { flex: 1 } : undefined}
            onClick={() => onPreview(room)}
          >
            Suite Preview
          </button>
          {!hideBooking && (
            <button
              type="button"
              className="ls-btn-teal"
              style={{ flex: 1.25, justifyContent: 'center', padding: '10px 16px' }}
              onClick={() => onBook(room)}
            >
              Book Now <ArrowRight size={14} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AllRoomsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const dropdownRef = useRef(null);
  const dockRef = useRef(null);
  const searchInputRef = useRef(null);

  const isStaffUser = Boolean(user && String(user.role || '').toLowerCase() !== 'guest');

  const navState = location.state || {};
  const [dateRange, setDateRange] = useState(() =>
    navState.checkIn && navState.checkOut
      ? { checkIn: navState.checkIn, checkOut: navState.checkOut }
      : null
  );

  const initialWithRouteState = useMemo(
    () => ({
      ...INITIAL_FILTERS,
      minGuests: Number(navState.minGuests) > 0 ? Number(navState.minGuests) : 0,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [scrolled, setScrolled] = useState(false);

  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [draftFilters, setDraftFilters] = useState(initialWithRouteState);
  const [appliedFilters, setAppliedFilters] = useState(initialWithRouteState);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('recent');
  const [sortOpen, setSortOpen] = useState(false);
  const [page, setPage] = useState(1);

  const [previewSuite, setPreviewSuite] = useState(null);
  const [previewSlideIdx, setPreviewSlideIdx] = useState(0);
  const [previewMode, setPreviewMode] = useState('photos');
  const [bookingRoom, setBookingRoom] = useState(null);

  useEffect(() => {
    const onScroll = () => setScrolled((window.scrollY || 0) > 32);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const mapRawRooms = (list) => {
    const mapped = list.map((r) => ({
      id: r._id,
      roomNumber: r.roomNumber || '',
      name: `${r.type} — Suite #${r.roomNumber}`,
      category: r.type,
      priceNum: Number(r.pricePerNight || 0),
      price: `PKR ${Number(r.pricePerNight || 0).toLocaleString()}`,
      floor: r.floor ?? 'low',
      floorTier: normalizeFloor(r.floor),
      capacity: r.capacity ?? 2,
      rating: Number(r.averageRating || 0),
      reviewCount: Number(r.reviewCount || 0),
      size: `Floor ${r.floor ?? 1} • ${r.capacity ?? 2} Guests`,
      beds: r.bedType || 'King Bed',
      createdAt: r.createdAt ? new Date(r.createdAt).getTime() : 0,
      images:
        Array.isArray(r.images) && r.images.length > 0
          ? r.images.map(toMediaUrl)
          : [FALLBACK_IMAGE],
      video: r.video ? [toMediaUrl(r.video)] : [],
      desc:
        r.description ||
        'Luxury suite designed with refined comfort and curated amenities.',
      perks:
        Array.isArray(r.amenities) && r.amenities.length > 0
          ? r.amenities
          : ['High-Speed Wi-Fi'],
    }));

    mapped.forEach((item) => {
      item.images.forEach((imgUrl) => {
        if (!imgUrl) return;
        const img = new Image();
        img.src = imgUrl;
      });
    });

    return mapped;
  };

  useEffect(() => {
    window.scrollTo(0, 0);
    const fetchRooms = async () => {
      setLoading(true);
      try {
        if (dateRange?.checkIn && dateRange?.checkOut && !isStaffUser) {
          const res = await api.get('/bookings/public/availability', {
            params: {
              checkIn: dateRange.checkIn,
              checkOut: dateRange.checkOut,
              type: 'All',
              floor: 'All',
            },
          });
          const list = Array.isArray(res.data?.availableRooms) ? res.data.availableRooms : [];
          setRooms(mapRawRooms(list));
        } else {
          const res = await api.get('/rooms/public');
          const list = Array.isArray(res.data?.rooms) ? res.data.rooms : [];
          setRooms(mapRawRooms(list));
        }
      } catch (err) {
        console.error('Failed to load rooms:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchRooms();
  }, [dateRange, isStaffUser]);

  useEffect(() => {
    const closeDropdown = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setSortOpen(false);
      }
    };
    const onEsc = (e) => {
      if (e.key === 'Escape') {
        setSortOpen(false);
        setFilterDrawerOpen(false);
        setPreviewSuite(null);
      }
    };
    document.addEventListener('mousedown', closeDropdown);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', closeDropdown);
      document.removeEventListener('keydown', onEsc);
    };
  }, []);

  useEffect(() => {
    setPage(1);
  }, [appliedFilters, search, sortBy]);

  useEffect(() => {
    if (!previewSuite || previewMode !== 'photos' || previewSuite.images.length <= 1) return;
    const timer = setInterval(() => {
      setPreviewSlideIdx((prev) => (prev + 1) % previewSuite.images.length);
    }, 3000);
    return () => clearInterval(timer);
  }, [previewSuite, previewMode]);

  const categoryCounts = useMemo(() => {
    const counts = { All: rooms.length };
    CATEGORIES.slice(1).forEach((cat) => {
      counts[cat] = rooms.filter((r) => r.category === cat).length;
    });
    return counts;
  }, [rooms]);

  const startingRate =
    CATEGORY_STARTING_RATES[appliedFilters.category] ?? CATEGORY_STARTING_RATES.All;

  const toggleDraftArray = (key, value) => {
    setDraftFilters((prev) => {
      const exists = prev[key].includes(value);
      return {
        ...prev,
        [key]: exists ? prev[key].filter((v) => v !== value) : [...prev[key], value],
      };
    });
  };

  const handleOpenDrawer = () => {
    setDraftFilters(appliedFilters);
    setFilterDrawerOpen(true);
  };

  const handleApplyFilters = () => {
    setAppliedFilters(draftFilters);
    setFilterDrawerOpen(false);
    setPage(1);
  };

  const handleResetAll = () => {
    setDraftFilters(INITIAL_FILTERS);
    setAppliedFilters(INITIAL_FILTERS);
    setDateRange(null);
    setSearch('');
    setSortBy('recent');
    setFilterDrawerOpen(false);
    setPage(1);
  };

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (appliedFilters.maxPrice < DEFAULT_MAX_PRICE) count += 1;
    count += appliedFilters.beds.length;
    if (appliedFilters.floor !== 'all') count += 1;
    if (appliedFilters.minGuests > 0) count += 1;
    count += appliedFilters.amenities.length;
    if (dateRange && !isStaffUser) count += 1;
    return count;
  }, [appliedFilters, dateRange, isStaffUser]);

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = rooms.filter((r) => {
      if (appliedFilters.category !== 'All' && r.category !== appliedFilters.category) {
        return false;
      }
      if (r.priceNum > appliedFilters.maxPrice) {
        return false;
      }
      if (appliedFilters.beds.length > 0) {
        const bedLower = (r.beds || '').toLowerCase();
        const matchesBed = appliedFilters.beds.some((b) => bedLower.includes(b.toLowerCase()));
        if (!matchesBed) return false;
      }
      if (appliedFilters.floor !== 'all' && r.floorTier !== appliedFilters.floor) {
        return false;
      }
      if (appliedFilters.minGuests > 0 && r.capacity < appliedFilters.minGuests) {
        return false;
      }
      if (appliedFilters.amenities.length > 0) {
        const roomPerksLower = r.perks.map((p) => p.toLowerCase());
        const hasAll = appliedFilters.amenities.every((a) =>
          roomPerksLower.includes(a.toLowerCase())
        );
        if (!hasAll) return false;
      }
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.roomNumber.toLowerCase().includes(q) ||
        r.beds.toLowerCase().includes(q) ||
        r.desc.toLowerCase().includes(q) ||
        r.perks.some((p) => p.toLowerCase().includes(q))
      );
    });

    const sorted = [...filtered];
    if (sortBy === 'rating-desc') {
      sorted.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
    } else if (sortBy === 'price-asc') sorted.sort((a, b) => a.priceNum - b.priceNum);
    else if (sortBy === 'price-desc') sorted.sort((a, b) => b.priceNum - a.priceNum);
    else if (sortBy === 'guests-desc') sorted.sort((a, b) => b.capacity - a.capacity);
    else sorted.sort((a, b) => b.createdAt - a.createdAt);

    return sorted;
  }, [rooms, appliedFilters, search, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / ITEMS_PER_PAGE));
  const paginatedRooms = filteredAndSorted.slice(
    (page - 1) * ITEMS_PER_PAGE,
    page * ITEMS_PER_PAGE
  );

  const hero = CATEGORY_HERO[appliedFilters.category] || CATEGORY_HERO.All;
  const activeSortLabel = SORT_OPTIONS.find((o) => o.value === sortBy)?.label || 'Most Recent';

  const handleQuickSearchJump = () => {
    dockRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => searchInputRef.current?.focus(), 320);
  };

  const handleAccountClick = () => {
    if (!user) {
      navigate('/login', { state: { fromLanding: true } });
      return;
    }
    if (isStaffUser) {
      navigate('/admin/dashboard');
    } else {
      navigate('/');
    }
  };

  const handleBookNow = (roomObj = null) => {
    if (isStaffUser) return;
    if (!user) {
      navigate('/login', { state: { fromLanding: true } });
      return;
    }
    if (roomObj && typeof roomObj === 'object') {
      setPreviewSuite(null);
      setBookingRoom(roomObj);
    }
  };

  return (
    <div className={styles.page}>
      {/* ==================== FULL-WIDTH EDGE-TO-EDGE PROFESSIONAL NAVBAR ==================== */}
      <div className={`${styles.navbar} ${scrolled ? styles.navbarScrolled : ''}`}>
        <div className={styles.navbarInner}>
          {/* Far Left: Icon-Only Back + Brand Crest */}
          <div className={styles.navLeft}>
            <button
              type="button"
              className={styles.iconBackBtn}
              onClick={() => navigate('/')}
              aria-label="Home"
              title="Home"
            >
              <ArrowLeft size={16} />
            </button>

            <span className={styles.navDivider} />

            <div
              className={styles.brandWrap}
              onClick={() => navigate('/')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && navigate('/')}
            >
              <BrandLotus />
              <div className={styles.brandStack}>
                <span className={styles.brandTitle}>
                  LUXURY<span>STAY</span>
                </span>
                <span className={styles.brandSub}>HOTEL MANAGEMENT</span>
              </div>
            </div>
          </div>

          {/* Far Right: Suite Count, Quick Search & Account */}
          <div className={styles.navRight}>
            <span className={styles.navSuiteCount}>
              <strong>{String(rooms.length).padStart(2, '0')}</strong>
              <span>{rooms.length === 1 ? 'Suite' : 'Suites'}</span>
            </span>

            <button
              type="button"
              className={styles.navIconBtn}
              onClick={handleQuickSearchJump}
              aria-label="Search Suites"
              title="Search Suites"
            >
              <Search size={16} />
            </button>

            <button
              type="button"
              className={styles.navAccountBtn}
              onClick={handleAccountClick}
            >
              <User size={14} />
              <span>{user ? user.firstName || 'Guest' : 'Sign In'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* ==================== FULL-BLEED CINEMATIC FIVE-STAR BANNER ==================== */}
      <section className={styles.hero}>
        <img
          key={hero.image}
          src={hero.image}
          alt={appliedFilters.category}
          loading="eager"
          decoding="async"
          className={styles.heroBg}
        />
        <div className={styles.heroOverlay} />

        <div className={styles.heroInner}>
          {/* Left Editorial Heading */}
          <div key={appliedFilters.category} className={styles.heroTextCol}>
            <div className={styles.heroKicker}>
              <span className={styles.heroKickerLine} />
              <span>{hero.kicker}</span>
            </div>

            <h1 className={styles.heroTitle}>
              {hero.titleFirst}{' '}
              <span className={styles.heroTitleGold}>{hero.titleGold}</span>
            </h1>

            <p className={styles.heroSub}>{hero.sub}</p>

            {dateRange && !isStaffUser && (
              <div className={styles.heroDateChip}>
                <Calendar size={13} />
                <span>
                  Available for {dateRange.checkIn} — {dateRange.checkOut}
                </span>
                <button
                  type="button"
                  onClick={() => setDateRange(null)}
                  aria-label="Clear dates"
                >
                  <X size={12} />
                </button>
              </div>
            )}
          </div>

          {/* Right Bottom-Aligned Glass Metrics Bar */}
          <div className={styles.heroGlassBar}>
            <div className={styles.glassMetric}>
              <span className={styles.glassVal}>
                {String(filteredAndSorted.length).padStart(2, '0')}
              </span>
              <span className={styles.glassLbl}>Available</span>
            </div>

            <span className={styles.glassSep} />

            <div className={styles.glassMetric}>
              <span className={styles.glassVal}>
                PKR {startingRate.toLocaleString()}
              </span>
              <span className={styles.glassLbl}>Starting / Night</span>
            </div>

            <span className={styles.glassSep} />

            <div className={styles.glassMetric}>
              <span className={styles.glassVal}>5.0 ★</span>
              <span className={styles.glassLbl}>Luxury Standard</span>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== FLOATING CONCIERGE COMMAND DOCK ==================== */}
      <div className={styles.dockOuter} ref={dockRef}>
        <div className={styles.dockCard}>
          <div className={styles.dockTopRow}>
            <div className={styles.searchBox}>
              <Search size={17} className={styles.searchIcon} />
              <input
                ref={searchInputRef}
                type="text"
                className={styles.searchInput}
                placeholder="Search suite name, room #, bed type, or amenity (e.g. Solo, Deluxe, Jacuzzi, 101)..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button
                  type="button"
                  className={styles.clearSearch}
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <div className={styles.dockControls}>
              <div className={styles.dropdownWrap} ref={dropdownRef}>
                <button
                  type="button"
                  className={`${styles.sortBtn} ${sortOpen ? styles.sortBtnOpen : ''}`}
                  onClick={() => setSortOpen((prev) => !prev)}
                >
                  <span className={styles.sortBtnLeft}>
                    <ArrowUpDown size={14} className={styles.sortIcon} />
                    <span>{activeSortLabel}</span>
                  </span>
                  <ChevronDown
                    size={15}
                    className={`${styles.chevron} ${sortOpen ? styles.chevronOpen : ''}`}
                  />
                </button>

                {sortOpen && (
                  <div className={styles.dropdownMenu}>
                    {SORT_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        className={`${styles.dropdownItem} ${
                          sortBy === opt.value ? styles.dropdownItemActive : ''
                        }`}
                        onClick={() => {
                          setSortBy(opt.value);
                          setSortOpen(false);
                        }}
                      >
                        <span>{opt.label}</span>
                        {sortBy === opt.value && <Check size={14} color="#dfbd76" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                className={styles.filterBtn}
                onClick={handleOpenDrawer}
              >
                <SlidersHorizontal size={14} />
                <span>Filters</span>
                {activeFilterCount > 0 && (
                  <span className={styles.filterBadge}>{activeFilterCount}</span>
                )}
              </button>
            </div>
          </div>

          <div className={styles.dockBottomRow}>
            <div className={styles.chipsGroup}>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`${styles.chip} ${
                    appliedFilters.category === cat ? styles.chipActive : ''
                  }`}
                  onClick={() => {
                    const next = { ...appliedFilters, category: cat };
                    setAppliedFilters(next);
                    setDraftFilters(next);
                  }}
                >
                  <span>{cat}</span>
                  <span className={styles.chipCount}>{categoryCounts[cat] ?? 0}</span>
                </button>
              ))}
            </div>

            <span className={styles.resultsText}>
              Showing <strong>{paginatedRooms.length}</strong> of{' '}
              <strong>{filteredAndSorted.length}</strong> suites
            </span>
          </div>

          {activeFilterCount > 0 && (
            <div className={styles.activeTagsRow}>
              {dateRange && !isStaffUser && (
                <span className={styles.activeTag}>
                  <Calendar size={12} />
                  {dateRange.checkIn} → {dateRange.checkOut}
                  <button type="button" onClick={() => setDateRange(null)}>
                    <X size={12} />
                  </button>
                </span>
              )}
              {appliedFilters.maxPrice < DEFAULT_MAX_PRICE && (
                <span className={styles.activeTag}>
                  Max: PKR {appliedFilters.maxPrice.toLocaleString()}
                  <button
                    type="button"
                    onClick={() => {
                      const next = { ...appliedFilters, maxPrice: DEFAULT_MAX_PRICE };
                      setAppliedFilters(next);
                      setDraftFilters(next);
                    }}
                  >
                    <X size={12} />
                  </button>
                </span>
              )}
              {appliedFilters.floor !== 'all' && (
                <span className={styles.activeTag}>
                  Floor: {appliedFilters.floor.toUpperCase()}
                  <button
                    type="button"
                    onClick={() => {
                      const next = { ...appliedFilters, floor: 'all' };
                      setAppliedFilters(next);
                      setDraftFilters(next);
                    }}
                  >
                    <X size={12} />
                  </button>
                </span>
              )}
              {appliedFilters.minGuests > 0 && (
                <span className={styles.activeTag}>
                  {appliedFilters.minGuests}+ Guests
                  <button
                    type="button"
                    onClick={() => {
                      const next = { ...appliedFilters, minGuests: 0 };
                      setAppliedFilters(next);
                      setDraftFilters(next);
                    }}
                  >
                    <X size={12} />
                  </button>
                </span>
              )}
              {appliedFilters.beds.map((b) => (
                <span key={b} className={styles.activeTag}>
                  {b} Bed
                  <button
                    type="button"
                    onClick={() => {
                      const next = {
                        ...appliedFilters,
                        beds: appliedFilters.beds.filter((x) => x !== b),
                      };
                      setAppliedFilters(next);
                      setDraftFilters(next);
                    }}
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
              {appliedFilters.amenities.map((a) => (
                <span key={a} className={styles.activeTag}>
                  {a}
                  <button
                    type="button"
                    onClick={() => {
                      const next = {
                        ...appliedFilters,
                        amenities: appliedFilters.amenities.filter((x) => x !== a),
                      };
                      setAppliedFilters(next);
                      setDraftFilters(next);
                    }}
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
              <button type="button" className={styles.clearAllTagsBtn} onClick={handleResetAll}>
                Clear all
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ==================== MAIN SUITES GALLERY (UNTOUCHED ROOM CARDS) ==================== */}
      <main className={styles.mainWrap}>
        {loading ? (
          <div className={styles.skeletonGrid}>
            {[0, 1, 2].map((i) => (
              <div key={i} className={styles.skeletonCard}>
                <div className={styles.skeletonMedia} />
                <div className={styles.skeletonBody}>
                  <div className={styles.skeletonLineSm} />
                  <div className={styles.skeletonLineLg} />
                  <div className={styles.skeletonLineMd} />
                  <div className={styles.skeletonBtns}>
                    <div className={styles.skeletonBtn} />
                    <div className={styles.skeletonBtn} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : paginatedRooms.length === 0 ? (
          <div className={styles.emptyState}>
            <h3>No Matching Suites Found</h3>
            <p>Try adjusting your stay dates, guest count, price range, or selected amenities.</p>
            <button type="button" className={styles.btnTeal} onClick={handleResetAll}>
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="ls-rooms-grid">
            {paginatedRooms.map((room, idx) => (
              <RoomCard
                key={room.id}
                room={room}
                index={idx}
                hideBooking={isStaffUser}
                onPreview={(selected) => {
                  setPreviewSuite(selected);
                  setPreviewSlideIdx(0);
                  setPreviewMode('photos');
                }}
                onBook={handleBookNow}
              />
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className={styles.pagination}>
            <button
              type="button"
              className={styles.pageBtn}
              disabled={page === 1}
              onClick={() => {
                setPage((p) => p - 1);
                dockRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
            >
              <ChevronLeft size={16} /> Prev
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((num) => (
              <button
                key={num}
                type="button"
                className={`${styles.pageBtn} ${page === num ? styles.pageBtnActive : ''}`}
                onClick={() => {
                  setPage(num);
                  dockRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
              >
                {num}
              </button>
            ))}

            <button
              type="button"
              className={styles.pageBtn}
              disabled={page === totalPages}
              onClick={() => {
                setPage((p) => p + 1);
                dockRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
            >
              Next <ChevronRight size={16} />
            </button>
          </div>
        )}
      </main>

      {/* ==================== SLIDE-OVER ADVANCED FILTER DRAWER ==================== */}
      {filterDrawerOpen && (
        <div className={styles.drawerOverlay} onClick={() => setFilterDrawerOpen(false)}>
          <aside className={styles.drawerPanel} onClick={(e) => e.stopPropagation()}>
            <div className={styles.drawerHeader}>
              <div>
                <span className={styles.drawerEyebrow}>LuxuryStay Concierge</span>
                <h3 className={styles.drawerTitle}>Advanced Filters</h3>
              </div>
              <button
                type="button"
                className={styles.drawerCloseBtn}
                onClick={() => setFilterDrawerOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.drawerBody}>
              <div className={styles.drawerGroup}>
                <div className={styles.groupLabel}>
                  <span>Max Nightly Tariff</span>
                  <span className={styles.priceLiveTag}>
                    PKR {draftFilters.maxPrice.toLocaleString()}
                  </span>
                </div>
                <input
                  type="range"
                  min={5000}
                  max={DEFAULT_MAX_PRICE}
                  step={2500}
                  className={styles.rangeSlider}
                  value={draftFilters.maxPrice}
                  onChange={(e) =>
                    setDraftFilters((prev) => ({ ...prev, maxPrice: Number(e.target.value) }))
                  }
                />
                <div className={styles.rangeBounds}>
                  <span>PKR 5,000</span>
                  <span>PKR 150,000+</span>
                </div>
              </div>

              <div className={styles.drawerGroup}>
                <div className={styles.groupLabel}>
                  <span>Suite Category</span>
                </div>
                <div className={styles.chipWrap}>
                  {CATEGORIES.map((cat) => {
                    const active = draftFilters.category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        className={`${styles.filterChip} ${active ? styles.filterChipActive : ''}`}
                        onClick={() => setDraftFilters((prev) => ({ ...prev, category: cat }))}
                      >
                        {active && <Check size={12} />} {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className={styles.drawerGroup}>
                <div className={styles.groupLabel}>
                  <span>Bed Configuration</span>
                </div>
                <div className={styles.chipWrap}>
                  {BED_TYPES.map((bed) => {
                    const active = draftFilters.beds.includes(bed);
                    return (
                      <button
                        key={bed}
                        type="button"
                        className={`${styles.filterChip} ${active ? styles.filterChipActive : ''}`}
                        onClick={() => toggleDraftArray('beds', bed)}
                      >
                        {active && <Check size={12} />} {bed} Bed
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className={styles.drawerGroup}>
                <div className={styles.groupLabel}>
                  <span>Floor Level</span>
                </div>
                <div className={styles.chipWrap}>
                  {FLOOR_OPTIONS.map((fl) => {
                    const active = draftFilters.floor === fl.value;
                    return (
                      <button
                        key={fl.value}
                        type="button"
                        className={`${styles.filterChip} ${active ? styles.filterChipActive : ''}`}
                        onClick={() => setDraftFilters((prev) => ({ ...prev, floor: fl.value }))}
                      >
                        {fl.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className={styles.drawerGroup}>
                <div className={styles.groupLabel}>
                  <span>Guest Capacity</span>
                </div>
                <div className={styles.chipWrap}>
                  {GUEST_OPTIONS.map((g) => {
                    const active = draftFilters.minGuests === g.value;
                    return (
                      <button
                        key={g.value}
                        type="button"
                        className={`${styles.filterChip} ${active ? styles.filterChipActive : ''}`}
                        onClick={() =>
                          setDraftFilters((prev) => ({ ...prev, minGuests: g.value }))
                        }
                      >
                        {g.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className={styles.drawerGroup}>
                <div className={styles.groupLabel}>
                  <span>Suite Amenities</span>
                </div>
                <div className={styles.chipWrap}>
                  {AMENITY_OPTIONS.map((am) => {
                    const active = draftFilters.amenities.includes(am);
                    return (
                      <button
                        key={am}
                        type="button"
                        className={`${styles.filterChip} ${active ? styles.filterChipActive : ''}`}
                        onClick={() => toggleDraftArray('amenities', am)}
                      >
                        {active && <Check size={12} />} {am}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className={styles.drawerFooter}>
              <button type="button" className={styles.drawerResetBtn} onClick={handleResetAll}>
                <RotateCcw size={14} /> Reset
              </button>
              <button type="button" className={styles.drawerApplyBtn} onClick={handleApplyFilters}>
                <CheckCircle2 size={15} /> Apply Filters
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* ==================== INLINE SUITE PREVIEW MODAL ==================== */}
      {previewSuite && (
        <div className={styles.modalOverlay} onClick={() => setPreviewSuite(null)}>
          <div className={styles.modalWindow} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalStage}>
              {previewMode === 'photos' ? (
                <>
                  <img
                    src={previewSuite.images[previewSlideIdx] || FALLBACK_IMAGE}
                    alt={previewSuite.name}
                    loading="eager"
                    decoding="async"
                    className={styles.modalMedia}
                  />
                  {previewSuite.images.length > 1 && (
                    <>
                      <button
                        type="button"
                        className={`${styles.modalArrow} ${styles.modalArrowPrev}`}
                        onClick={() =>
                          setPreviewSlideIdx((prev) =>
                            prev === 0 ? previewSuite.images.length - 1 : prev - 1
                          )
                        }
                      >
                        <ChevronLeft size={18} />
                      </button>
                      <button
                        type="button"
                        className={`${styles.modalArrow} ${styles.modalArrowNext}`}
                        onClick={() =>
                          setPreviewSlideIdx((prev) => (prev + 1) % previewSuite.images.length)
                        }
                      >
                        <ChevronRight size={18} />
                      </button>

                      <div className={styles.modalThinLines}>
                        {previewSuite.images.map((_, i) => (
                          <span
                            key={`${previewSuite.id}-${previewSlideIdx}-${i}`}
                            className={`${styles.modalMiniLine} ${
                              previewSlideIdx === i ? styles.modalMiniLineActive : ''
                            }`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewSlideIdx(i);
                            }}
                          >
                            {previewSlideIdx === i && <span className={styles.modalLineProgress} />}
                          </span>
                        ))}
                      </div>
                    </>
                  )}
                </>
              ) : (
                <video
                  src={previewSuite.video[0]}
                  poster={previewSuite.images[0]}
                  className={styles.modalMedia}
                  autoPlay
                  loop
                  controls
                  playsInline
                />
              )}

              <div className={styles.modalTopControls}>
                <button
                  type="button"
                  className={`${styles.modeBtn} ${
                    previewMode === 'photos' ? styles.modeBtnActive : ''
                  }`}
                  onClick={() => setPreviewMode('photos')}
                >
                  Auto Photo Tour (3s)
                </button>
                {previewSuite.video.length > 0 && (
                  <button
                    type="button"
                    className={`${styles.modeBtn} ${
                      previewMode === 'video' ? styles.modeBtnActive : ''
                    }`}
                    onClick={() => setPreviewMode('video')}
                  >
                    Live Video Walkthrough
                  </button>
                )}
              </div>

              <button
                type="button"
                className={styles.modalClose}
                onClick={() => setPreviewSuite(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.modalBody}>
              <div className={styles.modalMetaRow}>
                <span className={styles.modalMeta}>
                  {previewSuite.category} • {previewSuite.size} • {previewSuite.beds}
                </span>
                <span className={styles.modalPrice}>{previewSuite.price} / Night</span>
              </div>

              <h3 className={styles.modalTitle}>{previewSuite.name}</h3>
              <p className={styles.modalDesc}>{previewSuite.desc}</p>

              <div className={styles.perksGrid}>
                {previewSuite.perks.map((perk, i) => (
                  <div key={i} className={styles.perkItem}>
                    <CheckCircle2 size={15} color="#169894" /> {perk}
                  </div>
                ))}
              </div>

              {!isStaffUser && (
                <div className={styles.modalFooter}>
                  <button
                    type="button"
                    className={styles.modalBookBtn}
                    onClick={() => handleBookNow(previewSuite)}
                  >
                    Book This Suite Now <ArrowRight size={15} />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {!isStaffUser && bookingRoom && (
        <BookingWizardModal
          room={bookingRoom}
          initialCheckIn={dateRange?.checkIn}
          initialCheckOut={dateRange?.checkOut}
          onClose={() => setBookingRoom(null)}
        />
      )}
    </div>
  );
}
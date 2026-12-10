import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router';

import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import {
  Search,
  ArrowRight,
  Play,
  Calendar,
  CalendarCheck,
  LayoutDashboard,
  User,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  X,
  LogOut,
  Settings,
  UserCheck,
} from 'lucide-react';

import RoomsSection from './RoomsSection';
import AboutSection from './AboutSection';
import FacilitiesSection from './FacilitiesSection';
import DiningSection from './DiningSection';
import ExploreMapSection from './ExploreMapSection';
import ContactSection from './ContactSection';
import BookingWizardModal from '../../components/booking/BookingWizardModal';
import {
  DEFAULT_HERO_SLIDES,
  normalizeHeroSlides,
  toHeroVideoUrl,
  splitSecondLine,
} from '../../constants/heroSlides';

import styles from '../../styles/LandingPage.module.css';

export function SmartVideo({
  sources,
  poster,
  className,
  muted = true,
  controls = false,
  startTime = 0,
  endTime = 0,
  isActive = true,
}) {
  const videoRef = useRef(null);
  const [srcIndex, setSrcIndex] = useState(0);

  const safeSources = (Array.isArray(sources) ? sources : [sources]).filter(Boolean);
  const sourcesKey = safeSources.join('|');

  useEffect(() => {
    setSrcIndex(0);
  }, [sourcesKey]);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.muted = muted;

    if (isActive) {
      try {
        if (startTime > 0 || vid.currentTime > 0.2) {
          vid.currentTime = startTime || 0;
        }
      } catch {
        // Video metadata still loading
      }
      const playPromise = vid.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => {});
      }
    } else {
      vid.pause();
    }
  }, [srcIndex, muted, isActive, startTime]);

  const handleLoadedMetadata = () => {
    const vid = videoRef.current;
    if (!vid || !isActive) return;
    if (startTime > 0) {
      try {
        vid.currentTime = startTime;
      } catch {
        // Ignore seek error before readyState
      }
    }
    const playPromise = vid.play();
    if (playPromise !== undefined) {
      playPromise.catch(() => {});
    }
  };

  const handleTimeUpdate = () => {
    const vid = videoRef.current;
    if (!vid || !isActive) return;
    if (endTime > startTime && vid.currentTime >= endTime - 0.05) {
      vid.currentTime = startTime;
    }
  };

  const handleVideoError = () => {
    if (srcIndex < safeSources.length - 1) {
      setSrcIndex((prev) => prev + 1);
    }
  };

  return (
    <video
      ref={videoRef}
      key={safeSources[srcIndex] || 'empty-video'}
      src={safeSources[srcIndex]}
      poster={poster}
      className={className}
      autoPlay={isActive}
      loop
      muted={muted}
      playsInline
      controls={controls}
      onLoadedMetadata={handleLoadedMetadata}
      onTimeUpdate={handleTimeUpdate}
      onError={handleVideoError}
    />
  );
}

export const HERO_SLIDES = DEFAULT_HERO_SLIDES;

const GUEST_OPTIONS = [
  '1 Guest (Solo Luxury)',
  '2 Guests (Royal Couple)',
  '3 Guests (Deluxe Suite)',
  '4 Guests (Family Villa)',
  '6+ Guests (VIP Penthouse)',
];

const todayStr = () => new Date().toISOString().split('T')[0];

export default function LandingPage() {
  const navigate = useNavigate();

  const auth = useAuth();
  const user = auth?.user;
  const logout = auth?.logout;
  const isGuestUser = user && String(user.role || '').toLowerCase() === 'guest';
  const isStaffUser = Boolean(user && String(user.role || '').toLowerCase() !== 'guest');

  const [scrolled, setScrolled] = useState(false);
  const [activeNav, setActiveNav] = useState('home');
  const [heroSlides, setHeroSlides] = useState(DEFAULT_HERO_SLIDES);
  const [heroSlide, setHeroSlide] = useState(0);
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [guests, setGuests] = useState('2 Guests (Royal Couple)');
  const [guestDropOpen, setGuestDropOpen] = useState(false);
  const [userDropOpen, setUserDropOpen] = useState(false);
  const [previewSuite, setPreviewSuite] = useState(null);
  const [previewSlideIdx, setPreviewSlideIdx] = useState(0);
  const [previewMode, setPreviewMode] = useState('photos');
  const [tourOpen, setTourOpen] = useState(false);
  const [tourClipIdx, setTourClipIdx] = useState(0);
  const [bookingRoom, setBookingRoom] = useState(null);
  const [myBookingsCount, setMyBookingsCount] = useState(0);
  const [bookingTooltip, setBookingTooltip] = useState(false);

  const checkInRef = useRef(null);
  const checkOutRef = useRef(null);

  // Load admin-managed Hero Showcase slides live from backend
  useEffect(() => {
    api
      .get('/settings/public')
      .then((res) => {
        if (Array.isArray(res.data?.heroSlides) && res.data.heroSlides.length === 3) {
          setHeroSlides(normalizeHeroSlides(res.data.heroSlides));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!isGuestUser) {
      setMyBookingsCount(0);
      return;
    }
    api
      .get('/bookings/my-bookings')
      .then((res) => {
        const active = (res.data?.bookings || []).filter((b) => b.status !== 'Cancelled');
        setMyBookingsCount(active.length);
      })
      .catch(() => {});
  }, [isGuestUser, bookingRoom]);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 35);
      const sectionOrder = [
        { id: 'home', navId: 'home' },
        { id: 'rooms', navId: 'rooms' },
        { id: 'about', navId: 'about' },
        { id: 'facilities', navId: 'facilities' },
        { id: 'dining', navId: 'dining' },
        { id: 'resort-map', navId: 'resort-map' },
        { id: 'hotel-location', navId: 'resort-map' },
        { id: 'contact', navId: 'contact' },
      ];
      let currentActive = 'home';
      for (const item of sectionOrder) {
        const el = document.getElementById(item.id);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= 240) {
            currentActive = item.navId;
          }
        }
      }
      setActiveNav(currentActive);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const activeHero = heroSlides[heroSlide] || heroSlides[0];
  const activeSlideDurationSec = Math.min(20, Math.max(1, Number(activeHero?.duration) || 10));

  // Auto-advance hero slide synced to exact trimmed clip duration (1s to 20s)
  useEffect(() => {
    if (tourOpen) return;
    const ms = Math.round(activeSlideDurationSec * 1000);
    const timer = setTimeout(() => {
      setHeroSlide((prev) => (prev + 1) % heroSlides.length);
    }, ms);
    return () => clearTimeout(timer);
  }, [heroSlide, activeSlideDurationSec, heroSlides.length, tourOpen]);

  useEffect(() => {
    if (!previewSuite || previewMode !== 'photos' || previewSuite.images.length <= 1) return;
    const timer = setInterval(() => {
      setPreviewSlideIdx((prev) => (prev + 1) % previewSuite.images.length);
    }, 3000);
    return () => clearInterval(timer);
  }, [previewSuite, previewMode]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
          }
        });
      },
      { threshold: 0.1 }
    );
    const nodes = document.querySelectorAll('.ls-anim-reveal');
    nodes.forEach((n) => observer.observe(n));
    return () => observer.disconnect();
  }, []);

  const scrollToSection = (id) => {
    setActiveNav(id);
    const target = document.getElementById(id);
    if (!target) return;
    const navOffset = 72;
    const elementPosition = target.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({
      top: elementPosition - navOffset,
      behavior: 'smooth',
    });
  };

  const formatDate = (val) => {
    if (!val) return 'DD/MM/YYYY';
    const [y, m, d] = val.split('-');
    return `${d}/${m}/${y}`;
  };

  const parseGuestCount = (label) => {
    const match = String(label || '').match(/(\d+)/);
    return match ? Number(match[1]) : 2;
  };

  const handleCheckAvailability = () => {
    const resolvedCheckIn = checkIn || todayStr();
    let resolvedCheckOut = checkOut;
    if (!resolvedCheckOut || resolvedCheckOut <= resolvedCheckIn) {
      const nextDay = new Date(resolvedCheckIn);
      nextDay.setDate(nextDay.getDate() + 1);
      resolvedCheckOut = nextDay.toISOString().split('T')[0];
    }

    navigate('/all-rooms', {
      state: {
        availabilityFilter: true,
        checkIn: resolvedCheckIn,
        checkOut: resolvedCheckOut,
        minGuests: parseGuestCount(guests),
        guestLabel: guests,
      },
    });
  };

  const handleBookNow = (roomOrName = null) => {
    if (isStaffUser) return;

    if (!user) {
      navigate('/login', {
        state: {
          fromLanding: true,
          suiteName: typeof roomOrName === 'string' ? roomOrName : roomOrName?.name || '',
          checkIn,
          checkOut,
          guests,
        },
      });
      return;
    }

    if (roomOrName && typeof roomOrName === 'object') {
      setPreviewSuite(null);
      setBookingRoom(roomOrName);
    } else {
      navigate('/all-rooms');
    }
  };

  const handleLogout = async () => {
    try {
      if (logout) await logout();
      navigate('/login');
    } catch (err) {
      console.error(err);
    }
  };

  const { goldWord: activeGoldWord, restWords: activeRestWords } = splitSecondLine(
    activeHero?.titleLine2
  );
  const activeTourSlide = heroSlides[tourClipIdx] || heroSlides[0];
  const activeTourSources = [
    toHeroVideoUrl(activeTourSlide?.videoUrl),
    ...(activeTourSlide?.fallbackVideos || []),
  ].filter(Boolean);

  return (
    <div
      className="ls-app"
      onClick={() => {
        setGuestDropOpen(false);
        setUserDropOpen(false);
      }}
    >
      {/* TOP NAVBAR */}
      <header className={`ls-nav ${scrolled ? 'scrolled' : ''}`}>
        <div className="ls-logo" onClick={() => scrollToSection('home')}>
          <svg className="ls-logo-svg" viewBox="0 0 64 48" fill="none">
            <path
              d="M32 6C27.5 15 24 23 24 30C24 35.5 27.5 39 32 39C36.5 39 40 35.5 40 30C40 23 36.5 15 32 6Z"
              stroke="#e6c786"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M32 39C24 39 16 33 13 22C19.5 22.5 24.5 26 26.5 32"
              stroke="#e6c786"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M32 39C40 39 48 33 51 22C44.5 22.5 39.5 26 37.5 32"
              stroke="#e6c786"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M25 39C16 39 8 34 5 26C11.5 25.5 17 28.5 20 34"
              stroke="#e6c786"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M39 39C48 39 56 34 59 26C52.5 25.5 47 28.5 44 34"
              stroke="#e6c786"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path d="M12 43H52" stroke="#e6c786" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <div className="ls-logo-txt">
            <span className="ls-logo-title">LuxuryStay</span>
            <span className="ls-logo-sub">HOTEL MANAGEMENT</span>
          </div>
        </div>

        <ul className="ls-nav-list">
          {[
            { id: 'home', label: 'Home' },
            { id: 'rooms', label: 'Rooms' },
            { id: 'about', label: 'About' },
            { id: 'facilities', label: 'Facilities' },
            { id: 'dining', label: 'Dining' },
            { id: 'resort-map', label: 'Explore & Map' },
            { id: 'contact', label: 'Contact' },
          ].map((item) => (
            <li key={item.id}>
              <button
                className={activeNav === item.id ? 'active' : ''}
                onClick={() => scrollToSection(item.id)}
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>

        <div className="ls-nav-right">
          <button className="ls-search-ico" onClick={() => scrollToSection('rooms')}>
            <Search size={18} />
          </button>

          {isGuestUser && (
            <div
              style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}
              onMouseEnter={() => setBookingTooltip(true)}
              onMouseLeave={() => setBookingTooltip(false)}
            >
              <button
                type="button"
                className="ls-search-ico"
                onClick={() => navigate('/guest-portal', { state: { tab: 'bookings' } })}
                style={{ position: 'relative' }}
                aria-label="My Bookings"
              >
                <CalendarCheck size={18} />
                {myBookingsCount > 0 && (
                  <span
                    style={{
                      position: 'absolute',
                      top: '-6px',
                      right: '-7px',
                      minWidth: '18px',
                      height: '18px',
                      padding: '0 4px',
                      borderRadius: '999px',
                      background: '#081320',
                      border: '1.5px solid #e6c786',
                      color: '#e6c786',
                      fontSize: '0.66rem',
                      fontWeight: 800,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: '0 4px 10px rgba(0, 0, 0, 0.45)',
                    }}
                  >
                    {myBookingsCount}
                  </span>
                )}
              </button>

              {bookingTooltip && (
                <div
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 10px)',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    background: '#081320',
                    color: '#e6c786',
                    border: '1px solid rgba(230, 199, 134, 0.4)',
                    padding: '5px 11px',
                    borderRadius: '8px',
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                    boxShadow: '0 10px 24px rgba(0, 0, 0, 0.5)',
                    pointerEvents: 'none',
                    zIndex: 1000,
                  }}
                >
                  My Bookings
                </div>
              )}
            </div>
          )}

          <div className="ls-v-sep" />

          {user ? (
            <div style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setUserDropOpen(!userDropOpen);
                }}
                style={{
                  background: 'rgba(230, 199, 134, 0.1)',
                  border: '1px solid rgba(230, 199, 134, 0.3)',
                  color: '#e6c786',
                  padding: '7px 16px',
                  borderRadius: '999px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                  fontFamily: 'Outfit, sans-serif',
                  fontSize: '0.86rem',
                  fontWeight: 600,
                  transition: 'all 0.3s ease',
                }}
              >
                <UserCheck size={16} />
                {user.firstName || user.name || 'My Account'}
                <ChevronDown
                  size={14}
                  style={{
                    transform: userDropOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: 'transform 0.3s ease',
                  }}
                />
              </button>

              {userDropOpen && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 14px)',
                    right: 0,
                    width: '240px',
                    background: '#0a1524',
                    border: '1px solid rgba(230, 199, 134, 0.3)',
                    borderRadius: '14px',
                    padding: '8px',
                    boxShadow: '0 24px 50px rgba(0, 0, 0, 0.7)',
                    zIndex: 1000,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                  }}
                >
                  <div
                    style={{
                      padding: '12px 14px',
                      borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                      marginBottom: '4px',
                    }}
                  >
                    <div
                      style={{
                        color: '#ffffff',
                        fontSize: '0.95rem',
                        fontWeight: 600,
                        fontFamily: 'Outfit, sans-serif',
                      }}
                    >
                      {user.firstName || user.name || 'User'}
                    </div>
                    <div
                      style={{
                        color: '#e6c786',
                        fontSize: '0.72rem',
                        fontWeight: 500,
                        textTransform: 'uppercase',
                        letterSpacing: '1px',
                        marginTop: '4px',
                      }}
                    >
                      {isStaffUser ? 'Hotel Staff' : 'Guest'}
                    </div>
                  </div>

                  {isGuestUser && (
                    <Link
                      to="/guest-portal"
                      state={{ tab: 'overview' }}
                      onClick={() => setUserDropOpen(false)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '10px 14px',
                        color: 'rgba(255, 255, 255, 0.8)',
                        textDecoration: 'none',
                        fontSize: '0.86rem',
                        fontWeight: 500,
                        borderRadius: '8px',
                        transition: 'all 0.2s ease',
                        fontFamily: 'Outfit, sans-serif',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(230, 199, 134, 0.1)';
                        e.currentTarget.style.color = '#e6c786';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'transparent';
                        e.currentTarget.style.color = 'rgba(255, 255, 255, 0.8)';
                      }}
                    >
                      <LayoutDashboard size={15} /> Guest Portal
                    </Link>
                  )}

                  {isStaffUser && (
                    <Link
                      to="/admin/dashboard"
                      onClick={() => setUserDropOpen(false)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '10px 14px',
                        color: 'rgba(255, 255, 255, 0.8)',
                        textDecoration: 'none',
                        fontSize: '0.86rem',
                        fontWeight: 500,
                        borderRadius: '8px',
                        transition: 'all 0.2s ease',
                        fontFamily: 'Outfit, sans-serif',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(230, 199, 134, 0.1)';
                        e.currentTarget.style.color = '#e6c786';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'transparent';
                        e.currentTarget.style.color = 'rgba(255, 255, 255, 0.8)';
                      }}
                    >
                      <Settings size={15} /> Admin Dashboard
                    </Link>
                  )}

                  <button
                    onClick={handleLogout}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      padding: '10px 14px',
                      color: '#fca5a5',
                      textDecoration: 'none',
                      fontSize: '0.86rem',
                      fontWeight: 500,
                      borderRadius: '8px',
                      transition: 'all 0.2s ease',
                      background: 'transparent',
                      border: 'none',
                      width: '100%',
                      textAlign: 'left',
                      cursor: 'pointer',
                      fontFamily: 'Outfit, sans-serif',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)';
                      e.currentTarget.style.color = '#ef4444';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'transparent';
                      e.currentTarget.style.color = '#fca5a5';
                    }}
                  >
                    <LogOut size={15} /> Logout
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button className="ls-btn-teal" onClick={() => handleBookNow()}>
              Book Now <ArrowRight size={15} />
            </button>
          )}
        </div>
      </header>

      {/* HERO LANDING SECTION */}
      <section id="home" className="ls-hero">
        {heroSlides.map((s, idx) => {
          const slideSources = [toHeroVideoUrl(s.videoUrl), ...(s.fallbackVideos || [])].filter(
            Boolean
          );
          return (
            <div key={s.id || idx} className={`ls-hero-slide ${heroSlide === idx ? 'active' : ''}`}>
              <SmartVideo
                sources={slideSources}
                poster={s.poster}
                className="ls-hero-video"
                muted={true}
                startTime={Number(s.startTime) || 0}
                endTime={Number(s.endTime) || 0}
                isActive={heroSlide === idx && !tourOpen}
              />
            </div>
          );
        })}
        <div className="ls-hero-overlay" />

        <div className="ls-hero-content-wrap">
          <div className="ls-hero-left" key={`${activeHero.id}-${heroSlide}`}>
            <div className="ls-kicker">
              <span>{activeHero.eyebrow}</span>
              <span className="ls-kicker-line" />
            </div>
            <h1 className="ls-hero-heading">
              {activeHero.titleLine1} <br />
              <span className="ls-gold-span">{activeGoldWord}</span> {activeRestWords}
            </h1>
            <p className="ls-hero-desc">{activeHero.subtitle}</p>
            <div className="ls-hero-cta">
              <button className="ls-btn-teal" onClick={() => scrollToSection('rooms')}>
                Explore Rooms <ArrowRight size={15} />
              </button>
              <button
                className="ls-btn-watch"
                onClick={() => {
                  setTourClipIdx(heroSlide);
                  setTourOpen(true);
                }}
              >
                <span className="ls-watch-icon-ring">
                  <Play size={13} fill="#ffffff" color="#ffffff" />
                </span>
                Watch Tour
              </button>
            </div>
          </div>
        </div>

        <div className="ls-hero-center-indicators">
          {heroSlides.map((s, idx) => {
            const durSec = Math.min(20, Math.max(1, Number(s.duration) || 10));
            return (
              <div
                key={s.id || idx}
                className={`ls-ind-item ${heroSlide === idx ? 'active' : ''}`}
                onClick={() => setHeroSlide(idx)}
              >
                <span className="ls-ind-label">
                  0{idx + 1} • {s.tabLabel}
                </span>
                <div className="ls-ind-track">
                  <div
                    key={heroSlide === idx ? `fill-${idx}-${durSec}` : `idle-${idx}`}
                    className="ls-ind-fill"
                    style={
                      heroSlide === idx ? { animationDuration: `${durSec}s` } : undefined
                    }
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* CHECK-IN / CHECK-OUT BOOKING PILL (HIDDEN FOR STAFF / ADMIN) */}
      {!isStaffUser && (
        <div className="ls-booking-bar-outer">
          <div className="ls-booking-pill">
            <div className="ls-pill-col" onClick={() => checkInRef.current?.showPicker?.()}>
              <Calendar size={20} className="ls-pill-ico" />
              <div className="ls-pill-box">
                <span className="ls-pill-title">Check In</span>
                <span className="ls-pill-sub">{formatDate(checkIn)}</span>
              </div>
              <input
                ref={checkInRef}
                type="date"
                min={todayStr()}
                className="ls-date-native"
                value={checkIn}
                onChange={(e) => {
                  const val = e.target.value;
                  setCheckIn(val);
                  if (checkOut && checkOut <= val) {
                    setCheckOut('');
                  }
                }}
              />
            </div>

            <div className="ls-pill-sep" />

            <div className="ls-pill-col" onClick={() => checkOutRef.current?.showPicker?.()}>
              <Calendar size={20} className="ls-pill-ico" />
              <div className="ls-pill-box">
                <span className="ls-pill-title">Check Out</span>
                <span className="ls-pill-sub">{formatDate(checkOut)}</span>
              </div>
              <input
                ref={checkOutRef}
                type="date"
                min={checkIn || todayStr()}
                className="ls-date-native"
                value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
              />
            </div>

            <div className="ls-pill-sep" />

            <div
              className="ls-pill-col"
              onClick={(e) => {
                e.stopPropagation();
                setGuestDropOpen(guestDropOpen === 'guests' ? false : 'guests');
              }}
            >
              <User size={20} className="ls-pill-ico" />
              <div className="ls-pill-box">
                <span className="ls-pill-title">Guests</span>
                <div className="ls-pill-sub">
                  <span>{guests}</span>
                  <ChevronDown
                    size={14}
                    style={{
                      transform: guestDropOpen === 'guests' ? 'rotate(180deg)' : 'rotate(0deg)',
                      transition: 'transform 0.25s ease',
                    }}
                  />
                </div>
              </div>

              {guestDropOpen === 'guests' && (
                <div className="ls-custom-dropdown-menu" onClick={(e) => e.stopPropagation()}>
                  {GUEST_OPTIONS.map((opt) => (
                    <div
                      key={opt}
                      className={`ls-drop-option ${guests === opt ? 'selected' : ''}`}
                      onClick={() => {
                        setGuests(opt);
                        setGuestDropOpen(false);
                      }}
                    >
                      <span>{opt}</span>
                      {guests === opt && <CheckCircle2 size={14} />}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              className="ls-btn-teal"
              style={{ padding: '13px 28px' }}
              onClick={handleCheckAvailability}
            >
              Check Availability <ArrowRight size={15} />
            </button>
          </div>
        </div>
      )}

      {/* 5 KEY FEATURES ROW */}
      <div className="ls-features-row ls-anim-reveal">
        <div className="ls-feat-cell">
          <svg className="ls-feat-svg" viewBox="0 0 36 36" fill="none">
            <path
              d="M11 8H25L31 15L18 30L5 15L11 8Z"
              stroke="#d4ab62"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M5 15H31M18 30L13 15L11 8M18 30L23 15L25 8"
              stroke="#d4ab62"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <div>
            <h4 className="ls-feat-name">Luxury Rooms</h4>
            <p className="ls-feat-desc">Premium Comfort</p>
          </div>
        </div>

        <div className="ls-feat-cell">
          <svg className="ls-feat-svg" viewBox="0 0 36 36" fill="none">
            <path
              d="M7 24C7 17.9249 11.9249 13 18 13C24.0751 13 29 17.9249 29 24H7Z"
              stroke="#d4ab62"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M18 9C19.1046 9 20 9.89543 20 11V13H16V11C16 9.89543 16.8954 9 18 9Z"
              stroke="#d4ab62"
              strokeWidth="1.8"
            />
            <path d="M4 27H32" stroke="#d4ab62" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <div>
            <h4 className="ls-feat-name">Fine Dining</h4>
            <p className="ls-feat-desc">World Class Cuisine</p>
          </div>
        </div>

        <div className="ls-feat-cell">
          <svg className="ls-feat-svg" viewBox="0 0 36 36" fill="none">
            <path
              d="M18 9C15.5 14 13.5 18.5 13.5 22.5C13.5 25.5 15.5 27.5 18 27.5C20.5 27.5 22.5 25.5 22.5 22.5C22.5 18.5 20.5 14 18 9Z"
              stroke="#d4ab62"
              strokeWidth="1.8"
            />
            <path
              d="M18 27.5C13 27.5 8.5 24 7 18C10.5 18 13.5 20 14.5 23.5"
              stroke="#d4ab62"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M18 27.5C23 27.5 27.5 24 29 18C25.5 18 22.5 20 21.5 23.5"
              stroke="#d4ab62"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
          <div>
            <h4 className="ls-feat-name">Spa &amp; Wellness</h4>
            <p className="ls-feat-desc">Relax &amp; Rejuvenate</p>
          </div>
        </div>

        <div className="ls-feat-cell">
          <svg className="ls-feat-svg" viewBox="0 0 36 36" fill="none">
            <path
              d="M6 22C8.5 20 11.5 20 14 22C16.5 24 19.5 24 22 22C24.5 20 27.5 20 30 22"
              stroke="#d4ab62"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M6 27C8.5 25 11.5 25 14 27C16.5 29 19.5 29 22 27C24.5 25 27.5 25 30 27"
              stroke="#d4ab62"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M14 19V11C14 9.5 15 8.5 16.5 8.5M22 19V11C22 9.5 23 8.5 24.5 8.5M14 14H22"
              stroke="#d4ab62"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
          <div>
            <h4 className="ls-feat-name">Infinity Pool</h4>
            <p className="ls-feat-desc">Panoramic Views</p>
          </div>
        </div>

        <div className="ls-feat-cell">
          <svg className="ls-feat-svg" viewBox="0 0 36 36" fill="none">
            <path
              d="M9 20V17C9 12.0294 13.0294 8 18 8C22.9706 8 27 12.0294 27 17V20"
              stroke="#d4ab62"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <rect x="7" y="18" width="4" height="7" rx="2" stroke="#d4ab62" strokeWidth="1.8" />
            <rect x="25" y="18" width="4" height="7" rx="2" stroke="#d4ab62" strokeWidth="1.8" />
            <path
              d="M27 25C27 27.5 24.5 29 21 29H18"
              stroke="#d4ab62"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
          <div>
            <h4 className="ls-feat-name">24/7 Support</h4>
            <p className="ls-feat-desc">Always Here for You</p>
          </div>
        </div>
      </div>

      {/* SEPARATED PAGE SECTIONS */}
      <RoomsSection
        onPreview={(selected) => {
          setPreviewSuite(selected);
          setPreviewSlideIdx(0);
          setPreviewMode('photos');
        }}
        onBook={isStaffUser ? null : handleBookNow}
        hideBooking={isStaffUser}
      />

      <AboutSection
        onBook={isStaffUser ? null : handleBookNow}
        hideBooking={isStaffUser}
        onWatchTour={() => {
          setTourClipIdx(0);
          setTourOpen(true);
        }}
      />

      <FacilitiesSection onBook={isStaffUser ? null : handleBookNow} />

      <DiningSection onBook={isStaffUser ? null : handleBookNow} hideBooking={isStaffUser} />

      <ExploreMapSection onBook={isStaffUser ? null : handleBookNow} hideBooking={isStaffUser} />

      <ContactSection
        onBook={isStaffUser ? null : handleBookNow}
        hideBooking={isStaffUser}
        scrollToSection={scrollToSection}
        guestDropOpen={guestDropOpen}
        setGuestDropOpen={setGuestDropOpen}
      />

      {/* CINEMA TOUR MODAL */}
      {tourOpen && (
        <div className="ls-modal-overlay" onClick={() => setTourOpen(false)}>
          <div className="ls-modal-window" onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                padding: '16px 24px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderBottom: '1px solid rgba(255,255,255,0.1)',
              }}
            >
              <div>
                <span
                  style={{
                    color: '#e6c786',
                    fontSize: '0.68rem',
                    letterSpacing: '2px',
                    textTransform: 'uppercase',
                  }}
                >
                  LIVE RESORT CINEMA TOUR
                </span>
                <h3 style={{ fontFamily: 'Cinzel, serif', fontSize: '1.3rem', margin: '2px 0 0' }}>
                  {activeTourSlide?.tabLabel}
                </h3>
              </div>
              <button
                onClick={() => setTourOpen(false)}
                style={{
                  background: 'rgba(255,255,255,0.1)',
                  border: 'none',
                  color: '#fff',
                  width: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <X size={18} />
              </button>
            </div>
            <div className="ls-modal-stage">
              <SmartVideo
                sources={activeTourSources}
                poster={activeTourSlide?.poster}
                startTime={Number(activeTourSlide?.startTime) || 0}
                endTime={Number(activeTourSlide?.endTime) || 0}
                muted={false}
                controls={true}
                isActive={true}
              />
            </div>
            <div
              style={{
                padding: '16px 24px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {heroSlides.map((s, idx) => (
                  <button
                    key={s.id || idx}
                    onClick={() => setTourClipIdx(idx)}
                    style={{
                      padding: '8px 16px',
                      borderRadius: '999px',
                      border: '1px solid rgba(230,199,134,0.4)',
                      background: tourClipIdx === idx ? '#e6c786' : 'transparent',
                      color: tourClipIdx === idx ? '#081320' : '#ffffff',
                      fontFamily: 'Outfit, sans-serif',
                      fontSize: '0.76rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    0{idx + 1} • {s.tabLabel}
                  </button>
                ))}
              </div>
              {!isStaffUser && (
                <button className="ls-btn-teal" onClick={() => handleBookNow()}>
                  Book This Suite <ArrowRight size={15} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUITE PREVIEW MODAL */}
      {previewSuite && (
        <div className="ls-modal-overlay" onClick={() => setPreviewSuite(null)}>
          <div
            className="ls-modal-window"
            style={{ maxWidth: '720px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ls-modal-stage" style={{ height: '340px' }}>
              {previewMode === 'photos' ? (
                <>
                  <img src={previewSuite.images[previewSlideIdx]} alt={previewSuite.name} />
                  {previewSuite.images.length > 1 && (
                    <>
                      <button
                        className="ls-card-arrow prev"
                        style={{ opacity: 1 }}
                        onClick={() =>
                          setPreviewSlideIdx((prev) =>
                            prev === 0 ? previewSuite.images.length - 1 : prev - 1
                          )
                        }
                      >
                        <ChevronLeft size={18} />
                      </button>
                      <button
                        className="ls-card-arrow next"
                        style={{ opacity: 1 }}
                        onClick={() =>
                          setPreviewSlideIdx((prev) => (prev + 1) % previewSuite.images.length)
                        }
                      >
                        <ChevronRight size={18} />
                      </button>
                      <div className="ls-preview-auto-lines">
                        {previewSuite.images.map((_, idx) => (
                          <div
                            key={idx}
                            className={`ls-preview-line-track ${
                              previewSlideIdx === idx ? 'active' : ''
                            }`}
                            onClick={() => setPreviewSlideIdx(idx)}
                          >
                            <div className="ls-preview-line-fill" />
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </>
              ) : (
                <SmartVideo
                  sources={previewSuite.video}
                  poster={previewSuite.images[0]}
                  muted={false}
                  controls={true}
                  isActive={true}
                />
              )}

              <div
                style={{
                  position: 'absolute',
                  top: '14px',
                  left: '14px',
                  display: 'flex',
                  gap: '8px',
                  zIndex: 10,
                }}
              >
                <button
                  onClick={() => setPreviewMode('photos')}
                  style={{
                    padding: '6px 14px',
                    borderRadius: '99px',
                    border: '1px solid rgba(230,199,134,0.5)',
                    background: previewMode === 'photos' ? '#e6c786' : 'rgba(8,19,32,0.8)',
                    color: previewMode === 'photos' ? '#081320' : '#fff',
                    fontSize: '0.74rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Auto Photo Tour (3s)
                </button>
                {previewSuite.video && previewSuite.video.length > 0 && (
                  <button
                    onClick={() => setPreviewMode('video')}
                    style={{
                      padding: '6px 14px',
                      borderRadius: '99px',
                      border: '1px solid rgba(230,199,134,0.5)',
                      background: previewMode === 'video' ? '#e6c786' : 'rgba(8,19,32,0.8)',
                      color: previewMode === 'video' ? '#081320' : '#fff',
                      fontSize: '0.74rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Live Video Walkthrough
                  </button>
                )}
              </div>

              <button
                onClick={() => setPreviewSuite(null)}
                style={{
                  position: 'absolute',
                  top: '14px',
                  right: '14px',
                  width: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  background: 'rgba(8,19,32,0.85)',
                  border: 'none',
                  color: '#fff',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  zIndex: 10,
                }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ padding: '24px 28px' }}>
              <div
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
              >
                <span
                  style={{
                    color: '#e6c786',
                    fontSize: '0.72rem',
                    letterSpacing: '2px',
                    textTransform: 'uppercase',
                  }}
                >
                  {previewSuite.category} • {previewSuite.size} • {previewSuite.beds}
                </span>
                <span
                  style={{
                    fontFamily: 'Cinzel, serif',
                    fontSize: '1.35rem',
                    fontWeight: 700,
                    color: '#e6c786',
                  }}
                >
                  {previewSuite.price} / Night
                </span>
              </div>
              <h3 style={{ fontFamily: 'Cinzel, serif', fontSize: '1.65rem', margin: '6px 0 10px' }}>
                {previewSuite.name}
              </h3>
              <p style={{ color: '#94a3b8', fontSize: '0.88rem', lineHeight: 1.6 }}>
                {previewSuite.desc}
              </p>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '10px',
                  margin: '16px 0 22px',
                }}
              >
                {previewSuite.perks.map((perk, i) => (
                  <div
                    key={i}
                    style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.82rem' }}
                  >
                    <CheckCircle2 size={15} color="#169894" /> {perk}
                  </div>
                ))}
              </div>
              {!isStaffUser && (
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button className="ls-btn-teal" onClick={() => handleBookNow(previewSuite)}>
                    Book This Suite Now <ArrowRight size={15} />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 3-STEP ANIMATED BOOKING MODAL */}
      {!isStaffUser && bookingRoom && (
        <BookingWizardModal room={bookingRoom} onClose={() => setBookingRoom(null)} />
      )}
    </div>
  );
}
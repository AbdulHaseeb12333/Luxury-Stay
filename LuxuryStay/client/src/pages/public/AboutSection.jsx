import React from 'react';
import { ArrowRight, Play } from 'lucide-react';
import { HERO_SLIDES } from './LandingPage';
import { toHeroVideoUrl } from '../../constants/heroSlides';
import '../../styles/About.module.css';

const ABOUT_HERO_VIDEO = toHeroVideoUrl('/uploads/defaults/hero-1.mp4');

export default function AboutSection({ onBook, hideBooking = false, onWatchTour }) {
  return (
    <section id="about" className="ls-about-sec">
      <div className="ls-about-grid">
        <div className="ls-about-visuals ls-anim-reveal">
          <div className="ls-about-video-card">
            <video
              src={ABOUT_HERO_VIDEO}
              poster={HERO_SLIDES[0].poster}
              autoPlay
              loop
              muted
              playsInline
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
            <div className="ls-live-pill">
              <span className="ls-pulse-dot" /> LIVE HOTEL ARCHITECTURE
            </div>
          </div>

          <div className="ls-about-floating-img">
            <img
              src="https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=900&q=85"
              alt="LuxuryStay Resort Pool"
            />
          </div>
        </div>

        <div className="ls-anim-reveal">
          <div className="ls-kicker">
            <span>THE LUXURYSTAY HERITAGE</span>
            <span className="ls-kicker-line" />
          </div>
          <h2 className="ls-sec-heading" style={{ color: '#ffffff', fontSize: '2.45rem', marginBottom: '18px' }}>
            Where Midnight Architecture Meets Ocean Tranquility
          </h2>
          <p style={{ color: 'rgba(255,255,255,0.78)', lineHeight: 1.7, fontSize: '0.95rem' }}>
            Experience our flagship oceanfront sanctuary featuring illuminated lagoon pools, private glass villas, automated smart suites, and 24-hour royal butler service tailored for global travelers.
          </p>

          <div className="ls-about-stats">
            <div>
              <div className="ls-stat-num">180+</div>
              <div className="ls-stat-txt">Luxury Suites &amp; Villas</div>
            </div>
            <div>
              <div className="ls-stat-num">99.8%</div>
              <div className="ls-stat-txt">VIP Guest Rating</div>
            </div>
            <div>
              <div className="ls-stat-num">24/7</div>
              <div className="ls-stat-txt">Concierge &amp; Butler</div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
            {!hideBooking && (
              <button className="ls-btn-teal" onClick={() => onBook && onBook()}>
                Reserve Your Stay <ArrowRight size={15} />
              </button>
            )}
            <button className="ls-btn-watch" onClick={() => onWatchTour && onWatchTour()}>
              <span className="ls-watch-icon-ring">
                <Play size={13} fill="#ffffff" color="#ffffff" />
              </span>
              Watch Hotel Cinema Tour
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
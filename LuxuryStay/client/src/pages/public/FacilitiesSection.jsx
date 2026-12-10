import React from 'react';
import { SmartVideo, HERO_SLIDES } from './LandingPage';
import "../../styles/Facilities.module.css";

export default function FacilitiesSection({ onBook }) {
  return (
    <section id="facilities" className="ls-bento-sec">
      <div className="ls-sec-header ls-anim-reveal">
        <div className="ls-ornament-bar">
          <span className="ls-ornament-line" />
          <span className="ls-ornament-dot" />
          <span className="ls-ornament-line" />
        </div>
        <h2 className="ls-sec-heading">World-Class Resort Facilities</h2>
        <p className="ls-sec-subtitle">
          Live video sanctuaries, private yachting, and five-star leisure
        </p>
      </div>

      <div className="ls-bento-grid">
        <div
          className="ls-bento-box ls-col-7 ls-anim-reveal"
          onClick={() => onBook && onBook('Starlight Infinity Pool')}
        >
          <SmartVideo
            sources={HERO_SLIDES[2].videos}
            poster="https://images.unsplash.com/photo-1576013551627-0cc20b96c2a7?auto=format&fit=crop&w=1200&q=85"
            muted={true}
          />
          <div className="ls-bento-mask">
            <span style={{ color: '#e6c786', fontSize: '0.68rem', letterSpacing: '2px', fontWeight: 600 }}>
              LIVE HORIZON POOL
            </span>
            <h3 style={{ fontFamily: 'Cinzel, serif', fontSize: '1.45rem', margin: '4px 0' }}>
              Starlight Temperature-Controlled Infinity Lagoon
            </h3>
            <p style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.78)', margin: 0 }}>
              Private sunken cabanas and 24-hour poolside butler service.
            </p>
          </div>
        </div>

        <div
          className="ls-bento-box ls-col-5 ls-anim-reveal"
          onClick={() => onBook && onBook('Royal Thermal Spa')}
        >
          <img
            src="https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=1000&q=85"
            alt="Thermal Spa"
          />
          <div className="ls-bento-mask">
            <span style={{ color: '#e6c786', fontSize: '0.68rem', letterSpacing: '2px', fontWeight: 600 }}>
              WELLNESS SANCTUARY
            </span>
            <h3 style={{ fontFamily: 'Cinzel, serif', fontSize: '1.4rem', margin: '4px 0' }}>
              Royal Lotus Thermal Spa
            </h3>
            <p style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.78)', margin: 0 }}>
              Private Turkish hammam and holistic aromatherapy suites.
            </p>
          </div>
        </div>

        <div
          className="ls-bento-box ls-col-4 ls-anim-reveal"
          onClick={() => onBook && onBook('Rolls-Royce Chauffeur')}
        >
          <img
            src="https://images.unsplash.com/photo-1563720223185-11003d516935?auto=format&fit=crop&w=800&q=80"
            alt="Rolls Royce Chauffeur"
          />
          <div className="ls-bento-mask">
            <span style={{ color: '#e6c786', fontSize: '0.68rem', letterSpacing: '2px', fontWeight: 600 }}>
              VIP TRANSFERS
            </span>
            <h3 style={{ fontFamily: 'Cinzel, serif', fontSize: '1.25rem', margin: '4px 0' }}>
              Rolls-Royce Chauffeur
            </h3>
            <p style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.78)', margin: 0 }}>
              Direct airport tarmac & heli-pad arrivals.
            </p>
          </div>
        </div>

        <div
          className="ls-bento-box ls-col-4 ls-anim-reveal"
          onClick={() => onBook && onBook('Superyacht Charter')}
        >
          <img
            src="https://images.unsplash.com/photo-1567899378494-47b22a2ae96a?auto=format&fit=crop&w=800&q=80"
            alt="Private Yacht"
          />
          <div className="ls-bento-mask">
            <span style={{ color: '#e6c786', fontSize: '0.68rem', letterSpacing: '2px', fontWeight: 600 }}>
              PRIVATE MARINA
            </span>
            <h3 style={{ fontFamily: 'Cinzel, serif', fontSize: '1.25rem', margin: '4px 0' }}>
              Superyacht Sunset Charter
            </h3>
            <p style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.78)', margin: 0 }}>
              Private coastal voyages with onboard chef.
            </p>
          </div>
        </div>

        <div
          className="ls-bento-box ls-col-4 ls-anim-reveal"
          onClick={() => onBook && onBook('Imperial Ballroom')}
        >
          <img
            src="https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=800&q=80"
            alt="Imperial Ballroom"
          />
          <div className="ls-bento-mask">
            <span style={{ color: '#e6c786', fontSize: '0.68rem', letterSpacing: '2px', fontWeight: 600 }}>
              ROYAL EVENTS
            </span>
            <h3 style={{ fontFamily: 'Cinzel, serif', fontSize: '1.25rem', margin: '4px 0' }}>
              Imperial Grand Ballroom
            </h3>
            <p style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.78)', margin: 0 }}>
              Diplomatic summits & luxury wedding galas.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
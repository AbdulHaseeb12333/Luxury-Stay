import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Search,
  X,
  Navigation,
  Loader2,
} from 'lucide-react';
import '../../styles/ExploreMap.module.css';

const PROPERTY_SPACES = [
  {
    id: 'rooms',
    floorBadge: '3RD FLOOR • LEVEL 03',
    wing: 'EAST & WEST OCEAN WINGS (ROOMS 301 – 330)',
    title: 'Deluxe Rooms & Royal Oceanfront Suites',
    access: 'Main Atrium Express Elevators 1 – 4',
    price: 'From $260 / Night',
    image:
      'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=2000&q=90',
    desc: 'Soundproof guest rooms and suites featuring floor-to-ceiling glass balconies overlooking the Arabian Sea and central Palm Courtyard.',
    details: [
      { label: 'Floor Location', value: '3rd Floor (301–330)' },
      { label: 'Bathroom', value: 'Marble Jacuzzi & Rain Shower' },
      { label: 'View Options', value: 'Oceanfront & Courtyard' },
      { label: 'Butler Desk', value: '24/7 Central Lift Pantry' },
    ],
  },
  {
    id: 'penthouse',
    floorBadge: '4TH FLOOR • TOP CROWN LEVEL',
    wing: 'PRIVATE SKY WING (PH-01 & DUPLEX PH-02)',
    title: 'Imperial Midnight Penthouse & Sky Duplex',
    access: 'Private Keycard-Only Express Elevator',
    price: 'From $590 / Night',
    image:
      'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=2000&q=90',
    desc: 'Occupying the entire top Fourth Floor with a private heated terrace plunge pool, dining salon, and direct rooftop sky deck access.',
    details: [
      { label: 'Floor Location', value: '4th Floor (Crown Level)' },
      { label: 'Private Pool', value: 'Heated Terrace Plunge Pool' },
      { label: 'Security', value: 'Biometric Lift & Foyer' },
      { label: 'Privilege', value: 'Dedicated Butler & Chef' },
    ],
  },
  {
    id: 'pool',
    floorBadge: 'GROUND FLOOR • SOUTH OCEAN DECK',
    wing: 'HORIZON LAGOON & SUNKEN CABANAS (C1 – C15)',
    title: 'Starlight Temperature-Controlled Infinity Pool',
    access: 'Direct Walk from Grand Lobby & Courtyard',
    price: 'Complimentary for Guests',
    image:
      'https://images.unsplash.com/photo-1576013551627-0cc20b96c2a7?auto=format&fit=crop&w=2000&q=90',
    desc: 'Positioned on the Ground Floor oceanfront deck, our 85-meter infinity pool blends seamlessly with the sea horizon and private sunken cabanas.',
    details: [
      { label: 'Floor Location', value: 'Ground Floor • South Deck' },
      { label: 'Water Temp', value: '28°C Heated Lagoon' },
      { label: 'Cabanas', value: '15 Sunken Lounge Cabanas' },
      { label: 'Service', value: 'Poolside Refreshments & Bar' },
    ],
  },
  {
    id: 'lagoon-yard',
    floorBadge: 'GROUND FLOOR • CENTRAL PATIO',
    wing: 'ROYAL PALM COURTYARD & TWILIGHT LAGOON',
    title: 'Luxury Resort Lagoon & Open-Air Palm Yard',
    access: 'Behind Main Reception Atrium',
    price: 'Open 24 Hours for Guests',
    image:
      'https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=2000&q=90',
    desc: 'Landscaped royal palms, illuminated water fountains, and shaded marble walkways connecting the grand reception to the oceanfront villas.',
    details: [
      { label: 'Floor Location', value: 'Ground Floor • Center Yard' },
      { label: 'Ambience', value: 'Twilight Lagoon & Fountains' },
      { label: 'Connects To', value: 'Main Lobby & Garden Villas' },
      { label: 'Seating', value: 'Private Evening Tea Patios' },
    ],
  },
  {
    id: 'parking',
    floorBadge: 'FORECOURT & BASEMENT B1 / B2',
    wing: 'NORTH MAIN GATE & UNDERGROUND VALET',
    title: '24/7 Valet Forecourt & Underground Parking',
    access: 'Gate 01 (Main Boulevard) & Basement Lifts',
    price: 'Complimentary Valet Parking',
    image:
      'https://images.unsplash.com/photo-1506521781263-d8422e82f27a?auto=format&fit=crop&w=2000&q=90',
    desc: 'Climate-controlled underground parking levels (B1 & B2) with 350+ covered bays, EV superchargers, and direct elevator access to all hotel floors.',
    details: [
      { label: 'Floor Location', value: 'Forecourt & Basement B1–B2' },
      { label: 'Capacity', value: '350+ Cars & EV Charging' },
      { label: 'Security', value: '24/7 CCTV & ANPR Gate' },
      { label: 'Lift Access', value: 'Direct Elevator to Suites' },
    ],
  },
];

const HOTEL_DESTINATION = 'Marine Promenade, Block 2 Clifton, Karachi';
const HOTEL_COORDS = { lat: 24.8138, lon: 67.0299 };

const MAP_TRANSIT_TABS = {
  Airport: [
    {
      num: 1,
      name: 'LuxuryStay Flagship Hotel (Exact Hotel Pin)',
      distance: 'Plot G-1, Marine Promenade, Block 2 Clifton, Karachi',
      eta: 'Main Hotel Gate 01',
      via: '24/7 Valet & VIP Forecourt',
      originQuery: '',
    },
    {
      num: 2,
      name: 'Jinnah International Airport (KHI) → LuxuryStay Hotel',
      distance: '22.50 kilometers to Hotel Main Gate',
      eta: '28 mins drive',
      via: 'via Shahrah-e-Faisal & Clifton Bridge',
      originQuery: 'Jinnah International Airport, Karachi',
    },
    {
      num: 3,
      name: 'Cantt Railway Station VIP Terminal → LuxuryStay Hotel',
      distance: '7.40 kilometers to Hotel Main Gate',
      eta: '12 mins drive',
      via: 'via Chaudhry Khaliq-uz-Zaman Rd',
      originQuery: 'Karachi Cantt Railway Station, Karachi',
    },
  ],
  Landmarks: [
    {
      num: 1,
      name: 'Dolmen Mall Clifton → LuxuryStay Hotel',
      distance: '1.80 kilometers to Hotel Main Gate',
      eta: '3 mins drive',
      via: 'via Marine Promenade Boulevard',
      originQuery: 'Dolmen Mall Clifton, Karachi',
    },
    {
      num: 2,
      name: 'DHA Phase 8 Marina Club → LuxuryStay Hotel',
      distance: '5.20 kilometers to Hotel Main Gate',
      eta: '8 mins drive',
      via: 'via Khayaban-e-Ittehad',
      originQuery: 'DHA Phase 8, Karachi',
    },
    {
      num: 3,
      name: 'I.I. Chundrigar Financial District → LuxuryStay Hotel',
      distance: '8.60 kilometers to Hotel Main Gate',
      eta: '14 mins drive',
      via: 'via Mai Kolachi Bypass',
      originQuery: 'I.I. Chundrigar Road, Karachi',
    },
  ],
};

// Instant curated Karachi places (Aptech centers, campuses, malls & major areas)
const KARACHI_PLACES = [
  {
    name: 'Aptech Learning Garden Center',
    area: 'APWA Complex, Garden East, Karachi',
    lat: 24.8726,
    lon: 67.0221,
    via: 'Nishtar Rd & Clifton Bridge',
  },
  {
    name: 'Aptech Learning Shahrah-e-Faisal',
    area: 'Progressive Center, PECHS Block 6, Karachi',
    lat: 24.8632,
    lon: 67.0747,
    via: 'Shahrah-e-Faisal & Clifton Bridge',
  },
  {
    name: 'Aptech Learning North Nazimabad',
    area: 'Block A, North Nazimabad, Karachi',
    lat: 24.9272,
    lon: 67.0332,
    via: 'Lyari Expressway & Mai Kolachi',
  },
  {
    name: 'Aptech Learning Clifton Center',
    area: 'Block 4 Clifton, Karachi',
    lat: 24.8195,
    lon: 67.0335,
    via: 'Marine Promenade Blvd',
  },
  {
    name: 'Aptech Learning Tariq Road',
    area: 'PECHS Block 2, Tariq Road, Karachi',
    lat: 24.8719,
    lon: 67.0596,
    via: 'Shaheed-e-Millat & Clifton Bridge',
  },
  {
    name: 'Aptech Learning Metro Star Gate',
    area: 'Main Shahrah-e-Faisal, Star Gate, Karachi',
    lat: 24.8931,
    lon: 67.1522,
    via: 'Shahrah-e-Faisal & Clifton Bridge',
  },
  {
    name: 'Aptech Learning Gulshan-e-Iqbal',
    area: 'Block 13-A, Main University Rd, Karachi',
    lat: 24.9182,
    lon: 67.0972,
    via: 'Shaheed-e-Millat Expy & Clifton Bridge',
  },
  {
    name: 'Aptech Learning SITE Center',
    area: 'SITE Industrial Area, Karachi',
    lat: 24.8975,
    lon: 67.0012,
    via: 'Mauripur Rd & Mai Kolachi',
  },
  {
    name: 'Jinnah International Airport (KHI)',
    area: 'Airport Rd, Malir, Karachi',
    lat: 24.9065,
    lon: 67.1608,
    via: 'Shahrah-e-Faisal & Clifton Bridge',
  },
  {
    name: 'Dolmen Mall Clifton',
    area: 'Marine Drive, Block 4 Clifton, Karachi',
    lat: 24.8022,
    lon: 67.0301,
    via: 'Marine Promenade Boulevard',
  },
  {
    name: 'LuckyOne Mall',
    area: 'Main Rashid Minhas Rd, FB Area, Karachi',
    lat: 24.9324,
    lon: 67.0872,
    via: 'Shaheed-e-Millat & Clifton Bridge',
  },
  {
    name: 'DHA Phase 6 / Bukhari Commercial',
    area: 'Defence Housing Authority, Karachi',
    lat: 24.7985,
    lon: 67.0642,
    via: 'Khayaban-e-Ittehad & Marine Promenade',
  },
  {
    name: 'DHA Phase 8 Marina',
    area: 'Defence Housing Authority, Karachi',
    lat: 24.7824,
    lon: 67.0815,
    via: 'Khayaban-e-Ittehad',
  },
  {
    name: 'Saddar / Empress Market',
    area: 'Saddar Town, Karachi',
    lat: 24.8615,
    lon: 67.0286,
    via: 'Abdullah Haroon Rd & Clifton Bridge',
  },
  {
    name: 'Gulshan-e-Iqbal (NIPA Chowrangi)',
    area: 'Main University Road, Karachi',
    lat: 24.9178,
    lon: 67.0971,
    via: 'Shaheed-e-Millat Expy to Clifton',
  },
  {
    name: 'Gulistan-e-Johar',
    area: 'Johar Chowrangi, Karachi',
    lat: 24.918,
    lon: 67.1319,
    via: 'Karsaz & Shahrah-e-Faisal',
  },
  {
    name: 'North Nazimabad (Hyderi)',
    area: 'Block G, North Nazimabad, Karachi',
    lat: 24.9372,
    lon: 67.0419,
    via: 'Lyari Expressway & Mai Kolachi',
  },
  {
    name: 'SZABIST Karachi Campus',
    area: 'Block 5 Clifton, Karachi',
    lat: 24.8174,
    lon: 67.0347,
    via: 'Clifton Block 5 & Marine Promenade',
  },
  {
    name: 'Greenwich University Karachi',
    area: 'DK-10, Phase 6 DHA, Karachi',
    lat: 24.8047,
    lon: 67.0654,
    via: 'Khayaban-e-Ittehad',
  },
  {
    name: 'Bahria Town Karachi',
    area: 'Super Highway (M-9), Karachi',
    lat: 25.0068,
    lon: 67.3315,
    via: 'M-9 & Shahrah-e-Faisal',
  },
  {
    name: 'Korangi Industrial Area',
    area: 'Korangi Road, Karachi',
    lat: 24.8358,
    lon: 67.1292,
    via: 'Korangi Rd & Sunset Blvd',
  },
  {
    name: 'Karachi Cantt Railway Station',
    area: 'Civil Lines, Karachi',
    lat: 24.8442,
    lon: 67.0411,
    via: 'Chaudhry Khaliq-uz-Zaman Rd',
  },
];

// Accurate road-adjusted distance & Karachi drive-time estimator
const computeRouteMetrics = (lat, lon, fallbackVia = 'Clifton Bridge & Marine Promenade') => {
  if (typeof lat !== 'number' || typeof lon !== 'number' || Number.isNaN(lat) || Number.isNaN(lon)) {
    return { km: '10.8 km', time: '22 mins drive', via: fallbackVia };
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(HOTEL_COORDS.lat - lat);
  const dLon = toRad(HOTEL_COORDS.lon - lon);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat)) *
      Math.cos(toRad(HOTEL_COORDS.lat)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const straightKm = 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const roadKm = Math.max(0.8, straightKm * 1.35);
  const estMins = Math.max(3, Math.round((roadKm / 26) * 60));

  return {
    km: `${roadKm.toFixed(1)} km`,
    time: `${estMins} mins drive`,
    via: fallbackVia,
  };
};

export default function ExploreMapSection({ onBook, hideBooking = false }) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [transitTab, setTransitTab] = useState('Airport');
  const [selectedRouteIdx, setSelectedRouteIdx] = useState(0);
  const [userOrigin, setUserOrigin] = useState('');
  const [customRoute, setCustomRoute] = useState(null);

  // Live Autocomplete Suggestions State
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [searchingPlaces, setSearchingPlaces] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);

  const searchWrapRef = useRef(null);
  const scrollBodyRef = useRef(null);

  const totalSlides = PROPERTY_SPACES.length;
  const currentSpace = PROPERTY_SPACES[slideIdx];
  const currentRoutes = MAP_TRANSIT_TABS[transitTab];
  const activeRoute = currentRoutes[selectedRouteIdx] || currentRoutes[0];

  useEffect(() => {
    const timer = setTimeout(() => {
      setSlideIdx((prev) => (prev + 1) % totalSlides);
    }, 5200);
    return () => clearTimeout(timer);
  }, [slideIdx, totalSlides]);

  // Close suggestions dropdown on outside click
  useEffect(() => {
    const handleOutside = (e) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Hybrid Autocomplete: Instant Local Karachi Matches + Debounced Live OpenStreetMap Search
  useEffect(() => {
    const query = userOrigin.trim();
    if (query.length < 2) {
      setSuggestions([]);
      setSearchingPlaces(false);
      setHighlightedIdx(-1);
      return;
    }

    const lower = query.toLowerCase();
    const localMatches = KARACHI_PLACES.filter(
      (p) =>
        p.name.toLowerCase().includes(lower) || p.area.toLowerCase().includes(lower)
    )
      .slice(0, 6)
      .map((p) => ({
        id: `local-${p.name}`,
        name: p.name,
        area: p.area,
        lat: p.lat,
        lon: p.lon,
        via: p.via,
        query: `${p.name}, ${p.area}`,
      }));

    setSuggestions(localMatches);
    setHighlightedIdx(-1);

    const controller = new AbortController();
    const debounceTimer = setTimeout(async () => {
      setSearchingPlaces(true);
      try {
        const searchText = lower.includes('karachi') ? query : `${query}, Karachi`;
        const url = `https://nominatim.openstreetmap.org/search?format=json&limit=6&countrycodes=pk&addressdetails=1&viewbox=66.85,25.15,67.35,24.75&q=${encodeURIComponent(
          searchText
        )}`;

        const res = await fetch(url, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) throw new Error('Search failed');
        const data = await res.json();

        const remoteMatches = (Array.isArray(data) ? data : []).map((item) => {
          const parts = String(item.display_name || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
          const primaryName = parts[0] || query;
          const secondaryArea = parts.slice(1, 4).join(', ') || 'Karachi, Pakistan';
          return {
            id: `osm-${item.place_id}`,
            name: primaryName,
            area: secondaryArea,
            lat: Number(item.lat),
            lon: Number(item.lon),
            via: 'Clifton Bridge & Marine Promenade',
            query: parts.slice(0, 3).join(', ') || searchText,
          };
        });

        // Merge local + remote without duplicates
        const merged = [...localMatches];
        remoteMatches.forEach((rm) => {
          const dup = merged.some(
            (existing) =>
              existing.name.toLowerCase() === rm.name.toLowerCase() ||
              (Math.abs(existing.lat - rm.lat) < 0.0015 &&
                Math.abs(existing.lon - rm.lon) < 0.0015)
          );
          if (!dup) merged.push(rm);
        });

        setSuggestions(merged.slice(0, 8));
      } catch (err) {
        if (err.name !== 'AbortError') {
          setSuggestions(localMatches);
        }
      } finally {
        setSearchingPlaces(false);
      }
    }, 320);

    return () => {
      clearTimeout(debounceTimer);
      controller.abort();
    };
  }, [userOrigin]);

  const handlePrevSlide = () => {
    setSlideIdx((prev) => (prev === 0 ? totalSlides - 1 : prev - 1));
  };

  const handleNextSlide = () => {
    setSlideIdx((prev) => (prev + 1) % totalSlides);
  };

  const applySuggestionRoute = (place) => {
    const metrics = computeRouteMetrics(place.lat, place.lon, place.via);
    setUserOrigin(place.name);
    setShowSuggestions(false);
    setHighlightedIdx(-1);

    setCustomRoute({
      from: place.name,
      subArea: place.area,
      to: 'LuxuryStay Hotel (Block 2 Clifton)',
      km: metrics.km,
      time: metrics.time,
      via: metrics.via,
      originQuery: place.query || `${place.name}, Karachi`,
    });

    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleCalculateDirection = (e) => {
    e.preventDefault();
    const cleaned = userOrigin.trim();
    if (!cleaned) return;

    if (highlightedIdx >= 0 && suggestions[highlightedIdx]) {
      applySuggestionRoute(suggestions[highlightedIdx]);
      return;
    }

    if (suggestions.length > 0) {
      applySuggestionRoute(suggestions[0]);
      return;
    }

    const lower = cleaned.toLowerCase();
    const formattedOrigin = lower.includes('karachi') ? cleaned : `${cleaned}, Karachi`;
    setShowSuggestions(false);

    setCustomRoute({
      from: cleaned,
      subArea: 'Karachi, Pakistan',
      to: 'LuxuryStay Hotel (Block 2 Clifton)',
      km: '11.2 km',
      time: '20 mins drive',
      via: 'Clifton Bridge & Marine Promenade',
      originQuery: formattedOrigin,
    });

    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleInputKeyDown = (e) => {
    if (!showSuggestions || suggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
    }
  };

  const activeOrigin = customRoute ? customRoute.originQuery : activeRoute.originQuery;

  const mapIframeSrc = activeOrigin
    ? `https://maps.google.com/maps?saddr=${encodeURIComponent(
        activeOrigin
      )}&daddr=${encodeURIComponent(HOTEL_DESTINATION)}&t=m&z=13&output=embed`
    : `https://maps.google.com/maps?q=${encodeURIComponent(
        HOTEL_DESTINATION
      )}&t=m&z=15&output=embed`;

  return (
    <>
      <section id="resort-map" className="ls-estate-explorer-sec">
        <div className="ls-sec-header ls-anim-reveal" style={{ padding: '0 24px' }}>
          <div className="ls-ornament-bar">
            <span className="ls-ornament-line" />
            <span className="ls-ornament-dot" />
            <span className="ls-ornament-line" />
          </div>
          <h2 className="ls-sec-heading">Explore The Property &amp; Floors</h2>
          <p className="ls-sec-subtitle">
            Discover our Suites, VIP Penthouse, Infinity Pools, Palm Courtyard, and Underground
            Valet Parking
          </p>
        </div>

        <div className="ls-vip-slider-stage ls-anim-reveal">
          {PROPERTY_SPACES.map((item, idx) => (
            <div key={item.id} className={`ls-vip-slide-bg ${slideIdx === idx ? 'active' : ''}`}>
              <img src={item.image} alt={item.title} />
            </div>
          ))}

          <div className="ls-vip-slide-overlay" />

          <div className="ls-vip-top-left-badge" key={`badge-${currentSpace.id}`}>
            {currentSpace.floorBadge}
          </div>

          <div className="ls-vip-top-right-loader" key={`loader-${slideIdx}`}>
            <svg className="ls-loader-svg" viewBox="0 0 36 36">
              <circle className="ls-loader-track" cx="18" cy="18" r="15" />
              <circle className="ls-loader-fill" cx="18" cy="18" r="15" />
            </svg>
          </div>

          <div className="ls-vip-bottom-container">
            <div className="ls-vip-overlay-content" key={`content-${currentSpace.id}`}>
              <div className="ls-vip-wing-kicker">{currentSpace.wing}</div>
              <h3 className="ls-vip-main-title">{currentSpace.title}</h3>
              <p className="ls-vip-main-desc">{currentSpace.desc}</p>

              <div className="ls-vip-specs-strip">
                {currentSpace.details.map((det, i) => (
                  <div className="ls-vip-spec-item" key={i}>
                    <span className="ls-vsg-label">{det.label}</span>
                    <span className="ls-vsg-val">{det.value}</span>
                  </div>
                ))}
              </div>

              <div className="ls-vip-action-row">
                {!hideBooking && (
                  <button
                    type="button"
                    className="ls-btn-teal"
                    onClick={() => onBook && onBook(currentSpace.title)}
                  >
                    Reserve / Book Now <ArrowRight size={15} />
                  </button>
                )}
                <div className="ls-vip-access-price">
                  <span>{currentSpace.access}</span>
                  <strong>{currentSpace.price}</strong>
                </div>
              </div>
            </div>

            <div className="ls-vip-arrow-pair">
              <button
                type="button"
                className="ls-vip-nav-arrow"
                onClick={handlePrevSlide}
                aria-label="Previous Slide"
              >
                <ChevronLeft size={19} strokeWidth={1.6} />
              </button>
              <button
                type="button"
                className="ls-vip-nav-arrow"
                onClick={handleNextSlide}
                aria-label="Next Slide"
              >
                <ChevronRight size={19} strokeWidth={1.6} />
              </button>
            </div>
          </div>
        </div>
      </section>

      <section id="hotel-location" className="ls-shangri-map-sec ls-anim-reveal">
        <div className="ls-sec-header" style={{ paddingTop: '56px', marginBottom: '28px' }}>
          <div className="ls-ornament-bar">
            <span className="ls-ornament-line" />
            <span className="ls-ornament-dot" />
            <span className="ls-ornament-line" />
          </div>
          <h2 className="ls-sec-heading">Hotel Location &amp; Direct Route Map</h2>
          <p className="ls-sec-subtitle">
            LuxuryStay Flagship Hotel — Plot G-1, Marine Promenade, Block 2 Clifton, Karachi
          </p>
        </div>

        <div className="ls-shangri-map-canvas">
          <iframe
            key={mapIframeSrc}
            title="LuxuryStay Clifton Marina Map"
            src={mapIframeSrc}
            width="100%"
            height="100%"
            style={{ border: 0 }}
            allowFullScreen=""
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />

          {/* BOUNDED FLOATING PANEL WITH FIXED TOP + SCROLLABLE BODY */}
          <div className="ls-shangri-floating-card">
            <div className="ls-shangri-tabs">
              <button
                type="button"
                className={`ls-sh-tab ${transitTab === 'Airport' ? 'active' : ''}`}
                onClick={() => {
                  setTransitTab('Airport');
                  setSelectedRouteIdx(0);
                  setCustomRoute(null);
                  setShowSuggestions(false);
                }}
              >
                Hotel &amp; Airport
              </button>
              <button
                type="button"
                className={`ls-sh-tab ${transitTab === 'Landmarks' ? 'active' : ''}`}
                onClick={() => {
                  setTransitTab('Landmarks');
                  setSelectedRouteIdx(0);
                  setCustomRoute(null);
                  setShowSuggestions(false);
                }}
              >
                Nearby &amp; City
              </button>
            </div>

            {/* SEARCH BAR + LIVE AUTOCOMPLETE DROPDOWN */}
            <form
              ref={searchWrapRef}
              className="ls-direction-search-box"
              onSubmit={handleCalculateDirection}
              autoComplete="off"
            >
              <div className="ls-dir-input-row">
                <Search size={15} color="#8c6d3b" className="ls-dir-search-ico" />
                <input
                  type="text"
                  placeholder="Search area or place (e.g. Aptech, DHA, Gulshan)..."
                  value={userOrigin}
                  onFocus={() => {
                    if (userOrigin.trim().length >= 2) setShowSuggestions(true);
                  }}
                  onChange={(e) => {
                    setUserOrigin(e.target.value);
                    setShowSuggestions(true);
                  }}
                  onKeyDown={handleInputKeyDown}
                />
                {userOrigin && (
                  <button
                    type="button"
                    className="ls-dir-clear-btn"
                    aria-label="Clear search"
                    onClick={() => {
                      setUserOrigin('');
                      setSuggestions([]);
                      setShowSuggestions(false);
                      setCustomRoute(null);
                    }}
                  >
                    <X size={13} />
                  </button>
                )}
                <button type="submit" className="ls-dir-submit-btn">
                  Get Route
                </button>
              </div>

              <div className="ls-dir-dest-line">
                Destination: <strong>LuxuryStay Hotel, Block 2 Clifton</strong>
              </div>

              {/* LIVE SUGGESTIONS DROPDOWN */}
              {showSuggestions && userOrigin.trim().length >= 2 && (
                <div className="ls-suggestions-dropdown" role="listbox">
                  {searchingPlaces && suggestions.length === 0 ? (
                    <div className="ls-suggestion-empty">
                      <Loader2 size={14} className="ls-map-spin" />
                      <span>Searching Karachi locations...</span>
                    </div>
                  ) : suggestions.length === 0 ? (
                    <div className="ls-suggestion-empty">
                      <span>Press &ldquo;Get Route&rdquo; to find route from &ldquo;{userOrigin}&rdquo;</span>
                    </div>
                  ) : (
                    <>
                      {suggestions.map((place, idx) => (
                        <button
                          key={place.id}
                          type="button"
                          role="option"
                          aria-selected={highlightedIdx === idx}
                          className={`ls-suggestion-item ${
                            highlightedIdx === idx ? 'highlighted' : ''
                          }`}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            applySuggestionRoute(place);
                          }}
                        >
                          <span className="ls-suggestion-pin">
                            <MapPin size={13} />
                          </span>
                          <span className="ls-suggestion-text">
                            <strong>{place.name}</strong>
                            <small>{place.area}</small>
                          </span>
                        </button>
                      ))}
                      {searchingPlaces && (
                        <div className="ls-suggestion-loading-more">
                          <Loader2 size={12} className="ls-map-spin" />
                          <span>Loading more map suggestions...</span>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </form>

            {/* INTERNAL SCROLLABLE BODY (NEVER OVERFLOWS MAP CANVAS) */}
            <div className="ls-shangri-scroll-body" ref={scrollBodyRef}>
              {customRoute && (
                <div className="ls-custom-route-result">
                  <div className="ls-cr-top">
                    <span className="ls-cr-title">
                      <Navigation size={13} />
                      <span>
                        <strong>{customRoute.from}</strong> → <strong>LuxuryStay</strong>
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomRoute(null);
                        setUserOrigin('');
                      }}
                    >
                      Reset
                    </button>
                  </div>
                  <div className="ls-cr-metrics">
                    <span>Est. Distance: {customRoute.km}</span>
                    <span>Est. Time: {customRoute.time}</span>
                  </div>
                  <div className="ls-cr-via">Recommended: {customRoute.via}</div>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
                      customRoute.originQuery
                    )}&destination=${encodeURIComponent(HOTEL_DESTINATION)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="ls-cr-gmaps-link"
                  >
                    Open Turn-by-Turn GPS Navigation <ArrowRight size={13} />
                  </a>
                </div>
              )}

              <div className="ls-shangri-list">
                {currentRoutes.map((item, idx) => {
                  const isSelected = !customRoute && selectedRouteIdx === idx;
                  return (
                    <div
                      key={item.num}
                      className={`ls-shangri-item ${isSelected ? 'active' : ''}`}
                      onClick={() => {
                        setCustomRoute(null);
                        setSelectedRouteIdx(idx);
                      }}
                    >
                      <span className={`ls-sh-num-badge ${isSelected ? 'gold' : 'dark'}`}>
                        {item.num}
                      </span>
                      <div className="ls-sh-item-text">
                        <div className="ls-sh-item-title">{item.name}</div>
                        <div className="ls-sh-item-dist">{item.distance}</div>
                        <div className="ls-sh-item-via">
                          {item.eta} • {item.via}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="ls-shangri-bottom-bar">
          <div className="ls-sh-info-col">
            <h4>LuxuryStay Clifton Marina</h4>
            <p>Plot G-1, Marine Promenade, Block 2 Clifton, Karachi</p>
            <p>Tel: +92 (21) 111-LUXURY-STAY • concierge@luxurystay.com</p>
          </div>
          <div className="ls-sh-info-col">
            <h4>Check-in / Check-out</h4>
            <p>Check-in: 2:00 PM • Check-out: 12:00 PM</p>
            <p>24/7 Express VIP Check-in for Presidential &amp; Penthouse Suites</p>
          </div>
          <div className="ls-sh-info-col">
            <h4>Valet Parking &amp; Payment Methods</h4>
            <p>Complimentary B1/B2 Underground Valet &amp; EV Supercharging</p>
            <p>Visa, MasterCard, American Express, Bank Wire &amp; VIP Corporate</p>
          </div>
        </div>
      </section>
    </>
  );
}
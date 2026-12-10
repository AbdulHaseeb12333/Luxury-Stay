import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router';
import {
  ArrowRight,
  Star,
  ChevronLeft,
  ChevronRight,
  BedDouble,
  Maximize2,
  Wifi,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import '../../styles/Rooms.module.css';

export const ROOMS_DATA = [];

const API_ORIGIN = (
  import.meta.env?.VITE_API_URL || 'http://localhost:5000/api'
).replace(/\/api\/?$/, '');

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1000&q=85';

const toMediaUrl = (path) => {
  if (!path) return '';
  return path.startsWith('http') ? path : `${API_ORIGIN}${path}`;
};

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

function RoomCard({ room, onPreview, onBook, hideBooking }) {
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
    <div className="ls-room-card ls-anim-reveal visible">
      <div className="ls-card-slider-box">
        <img
          src={room.images[imgIdx] || FALLBACK_IMAGE}
          alt={room.name}
          className="ls-card-slide-img"
        />
        <span className="ls-card-badge">{room.category}</span>
        <span className="ls-card-price">{room.price} / Night</span>

        {room.images.length > 1 && (
          <>
            <button className="ls-card-arrow prev" onClick={prevImg}>
              <ChevronLeft size={16} />
            </button>
            <button className="ls-card-arrow next" onClick={nextImg}>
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
            className="ls-btn-preview"
            style={hideBooking ? { flex: 1 } : undefined}
            onClick={() => onPreview && onPreview(room)}
          >
            Suite Preview
          </button>
          {!hideBooking && (
            <button
              className="ls-btn-teal"
              style={{ flex: 1.25, justifyContent: 'center', padding: '10px 16px' }}
              onClick={() => onBook && onBook(room)}
            >
              Book Now <ArrowRight size={14} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function RoomsSection({ onPreview, onBook, hideBooking = false }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isStaff = hideBooking || Boolean(user && String(user.role || '').toLowerCase() !== 'guest');

  const [rooms, setRooms] = useState([]);
  const [roomTab, setRoomTab] = useState('All');

  useEffect(() => {
    const fetchPublicRooms = async () => {
      try {
        const res = await api.get('/rooms/public');
        const list = Array.isArray(res.data?.rooms) ? res.data.rooms : [];
        const mapped = list.map((r) => ({
          id: r._id,
          roomNumber: r.roomNumber || '',
          name: `${r.type} — Suite #${r.roomNumber}`,
          category: r.type,
          priceNum: Number(r.pricePerNight || 0),
          price: `PKR ${Number(r.pricePerNight || 0).toLocaleString()}`,
          floor: r.floor ?? 1,
          capacity: r.capacity ?? 2,
          rating: Number(r.averageRating || 0),
          reviewCount: Number(r.reviewCount || 0),
          size: `Floor ${r.floor ?? 1} • ${r.capacity ?? 2} Guests`,
          beds: r.bedType || 'King Bed',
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
        setRooms(mapped);
      } catch (err) {
        console.error('Failed to load rooms:', err);
        setRooms([]);
      }
    };
    fetchPublicRooms();
  }, []);

  useEffect(() => {
    const nodes = document.querySelectorAll('#rooms .ls-anim-reveal');
    nodes.forEach((n) => n.classList.add('visible'));
  }, [roomTab, rooms]);

  const filteredRooms =
    roomTab === 'All' ? rooms : rooms.filter((r) => r.category === roomTab);

  return (
    <section id="rooms" className="ls-rooms-section">
      <div className="ls-sec-header ls-anim-reveal">
        <div className="ls-ornament-bar">
          <span className="ls-ornament-line" />
          <span className="ls-ornament-dot" />
          <svg width="22" height="17" viewBox="0 0 36 28" fill="none">
            <path d="M18 3C15.5 8 13.5 12.5 13.5 16.5C13.5 19.5 15.5 21.5 18 21.5C20.5 21.5 22.5 19.5 22.5 16.5C22.5 12.5 20.5 8 18 3Z" stroke="#d4ab62" strokeWidth="2" />
            <path d="M18 21.5C13 21.5 8.5 18 7 12C10.5 12 13.5 14 14.5 17.5" stroke="#d4ab62" strokeWidth="2" strokeLinecap="round" />
            <path d="M18 21.5C23 21.5 27.5 18 29 12C25.5 12 22.5 14 21.5 17.5" stroke="#d4ab62" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <span className="ls-ornament-dot" />
          <span className="ls-ornament-line" />
        </div>

        <h2 className="ls-sec-heading">Our Rooms</h2>
        <p className="ls-sec-subtitle">
          Use the left & right arrows on any room card to browse suite angles, or open Suite Preview for auto-slide
        </p>

        <button className="ls-view-all-pill" onClick={() => navigate('/all-rooms')}>
          View All Rooms <ArrowRight size={13} />
        </button>
      </div>

      <div className="ls-filter-row ls-anim-reveal">
        {['All', 'Solo', 'Couple / Standard', 'Deluxe', 'Executive Suite', 'Luxury Suite'].map(
          (tab) => (
            <button
              key={tab}
              className={`ls-filter-chip ${roomTab === tab ? 'active' : ''}`}
              onClick={() => setRoomTab(tab)}
            >
              {tab}
            </button>
          )
        )}
      </div>

      <div className="ls-rooms-grid">
        {filteredRooms.slice(0, 6).map((room) => (
          <RoomCard
            key={room.id}
            room={room}
            onPreview={onPreview}
            onBook={onBook}
            hideBooking={isStaff}
          />
        ))}
      </div>
    </section>
  );
}
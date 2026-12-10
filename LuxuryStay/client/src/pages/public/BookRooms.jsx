import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  Crown,
  Calendar,
  Users,
  BedDouble,
  Building2,
  CheckCircle2,
  Sparkles,
  AlertTriangle,
  X,
  ArrowLeft,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import styles from '../../styles/BookRooms.module.css';

const FLOORS_LIST = Array.from({ length: 20 }, (_, i) => i + 1);

const todayStr = () => new Date().toISOString().split('T')[0];
const tomorrowStr = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().split('T')[0];
};

const BookRooms = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('browse');
  const [checkInDate, setCheckInDate] = useState(todayStr());
  const [checkOutDate, setCheckOutDate] = useState(tomorrowStr());
  const [roomType, setRoomType] = useState('All');
  const [selectedFloor, setSelectedFloor] = useState('All');

  const [availableRooms, setAvailableRooms] = useState([]);
  const [floorSummary, setFloorSummary] = useState([]);
  const [loadingRooms, setLoadingRooms] = useState(false);

  const [myBookings, setMyBookings] = useState([]);
  const [loadingMyBookings, setLoadingMyBookings] = useState(false);

  const [selectedRoom, setSelectedRoom] = useState(null);
  const [adults, setAdults] = useState(1);
  const [children, setChildren] = useState(0);
  const [specialNotes, setSpecialNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');

  const showToast = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 4000);
  };

  const fetchAvailableRooms = async () => {
    setLoadingRooms(true);
    try {
      const res = await api.get('/bookings/public/availability', {
        params: {
          checkIn: checkInDate,
          checkOut: checkOutDate,
          type: roomType,
          floor: selectedFloor,
        },
      });
      setAvailableRooms(res.data.availableRooms || []);
      setFloorSummary(res.data.floorSummary || []);
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not load available suites');
      setAvailableRooms([]);
      setFloorSummary([]);
    } finally {
      setLoadingRooms(false);
    }
  };

  const fetchMyBookings = async () => {
    if (!user) return;
    setLoadingMyBookings(true);
    try {
      const res = await api.get('/bookings/my-bookings');
      setMyBookings(res.data.bookings || []);
    } catch (err) {
      setMyBookings([]);
    } finally {
      setLoadingMyBookings(false);
    }
  };

  useEffect(() => {
    fetchAvailableRooms();
  }, [checkInDate, checkOutDate, roomType, selectedFloor]);

  useEffect(() => {
    if (user && activeTab === 'my-bookings') {
      fetchMyBookings();
    }
  }, [user, activeTab]);

  const handleReserveClick = (room) => {
    if (!user) {
      navigate('/login');
      return;
    }
    setAdults(1);
    setChildren(0);
    setSpecialNotes('');
    setSelectedRoom(room);
  };

  const totalSelectedGuests = Math.max(
    1,
    (Number(adults) || 1) + (Number(children) || 0)
  );
  const maxRoomCapacity = Number(selectedRoom?.capacity || 2);
  const exceedsRoomCapacity = Boolean(selectedRoom) && totalSelectedGuests > maxRoomCapacity;

  const handleConfirmOnlineBooking = async (e) => {
    e.preventDefault();
    if (!selectedRoom) return;

    if (exceedsRoomCapacity) {
      showToast(
        `${selectedRoom.type} (Room ${selectedRoom.roomNumber}) allows maximum ${maxRoomCapacity} guest(s).`
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/bookings/online', {
        roomId: selectedRoom._id,
        checkInDate,
        checkOutDate,
        adults: Number(adults) || 1,
        children: Number(children) || 0,
        specialNotes,
      });
      showToast(res.data.message);
      setSelectedRoom(null);
      fetchAvailableRooms();
      setActiveTab('my-bookings');
      fetchMyBookings();
    } catch (err) {
      showToast(err.response?.data?.message || 'Booking failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelBooking = async (bookingId) => {
    if (!window.confirm('Are you sure you want to cancel this reservation?')) return;
    try {
      const res = await api.patch(`/bookings/my-bookings/${bookingId}/cancel`);
      showToast(res.data.message);
      fetchMyBookings();
      fetchAvailableRooms();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not cancel booking');
    }
  };

  const nights = Math.max(
    1,
    Math.ceil((new Date(checkOutDate) - new Date(checkInDate)) / (1000 * 60 * 60 * 24)) || 1
  );

  return (
    <div className={styles.pageShell}>
      <header className={styles.navbar}>
        <Link to="/" className={styles.brand}>
          <Crown color="#DCA442" size={22} />
          <span>
            Luxury<strong>Stay</strong>
          </span>
        </Link>

        <div className={styles.navActions}>
          <Link to="/" className={styles.backLink}>
            <ArrowLeft size={15} /> Home
          </Link>

          {user ? (
            <>
              <button
                className={activeTab === 'browse' ? styles.navTabActive : styles.navTab}
                onClick={() => setActiveTab('browse')}
              >
                Suites &amp; Rooms
              </button>
              <button
                className={activeTab === 'my-bookings' ? styles.navTabActive : styles.navTab}
                onClick={() => setActiveTab('my-bookings')}
              >
                My Reservations
              </button>
            </>
          ) : (
            <Link to="/login" className={styles.loginBtn}>
              Sign In to Book
            </Link>
          )}
        </div>
      </header>

      {feedback && <div className={styles.toastBanner}>{feedback}</div>}

      <section className={styles.heroBar}>
        <div className={styles.heroInner}>
          <span className={styles.eyebrow}>Direct Resort Reservations</span>
          <h1>Reserve Your Sanctuary</h1>
          <p>
            Select your stay dates and preferred floor (1–20) to check real-time suite availability.
          </p>

          {activeTab === 'browse' && (
            <div className={styles.searchBarCard}>
              <div className={styles.searchField}>
                <label>
                  <Calendar size={13} /> Check-In
                </label>
                <input
                  type="date"
                  min={todayStr()}
                  value={checkInDate}
                  onChange={(e) => setCheckInDate(e.target.value)}
                />
              </div>

              <div className={styles.searchField}>
                <label>
                  <Calendar size={13} /> Check-Out
                </label>
                <input
                  type="date"
                  min={checkInDate}
                  value={checkOutDate}
                  onChange={(e) => setCheckOutDate(e.target.value)}
                />
              </div>

              <div className={styles.searchField}>
                <label>
                  <BedDouble size={13} /> Suite Category
                </label>
                <select value={roomType} onChange={(e) => setRoomType(e.target.value)}>
                  <option value="All">All Suite Categories</option>
                  <option value="Solo">Solo</option>
                  <option value="Couple / Standard">Couple / Standard</option>
                  <option value="Deluxe">Deluxe</option>
                  <option value="Executive Suite">Executive Suite</option>
                  <option value="Luxury Suite">Luxury Suite</option>
                </select>
              </div>

              <div className={styles.searchField}>
                <label>
                  <Building2 size={13} /> Floor (1 – 20)
                </label>
                <select
                  value={selectedFloor}
                  onChange={(e) => setSelectedFloor(e.target.value)}
                >
                  <option value="All">All Floors (1–20)</option>
                  {FLOORS_LIST.map((f) => {
                    const info = floorSummary.find((item) => item.floor === f);
                    const count = info ? info.availableCount : 0;
                    return (
                      <option key={f} value={String(f)}>
                        Floor {f} — {count > 0 ? `${count} Available` : 'Not Available'}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>
          )}
        </div>
      </section>

      <main className={styles.mainContainer}>
        {activeTab === 'browse' ? (
          <>
            {selectedFloor !== 'All' && !loadingRooms && (
              <div
                style={{
                  padding: '12px 16px',
                  borderRadius: '12px',
                  marginBottom: '18px',
                  fontSize: '0.88rem',
                  fontWeight: 700,
                  background: availableRooms.length > 0 ? '#ECFDF5' : '#FEF2F2',
                  color: availableRooms.length > 0 ? '#065F46' : '#B91C1C',
                  border: `1px solid ${availableRooms.length > 0 ? '#A7F3D0' : '#FECACA'}`,
                }}
              >
                {availableRooms.length > 0
                  ? `✓ Floor ${selectedFloor} is Available! Showing ${availableRooms.length} available room(s) on Floor ${selectedFloor}.`
                  : `✕ Floor ${selectedFloor} is currently Not Available for these dates. Please choose another floor or select "All Floors".`}
              </div>
            )}

            <div className={styles.resultsMeta}>
              <h2>
                Available Suites{' '}
                {selectedFloor !== 'All' ? `on Floor ${selectedFloor}` : ''} (
                {loadingRooms ? '...' : availableRooms.length})
              </h2>
              <span>
                Showing availability for <strong>{nights}</strong>{' '}
                {nights === 1 ? 'Night' : 'Nights'}
              </span>
            </div>

            {!loadingRooms && availableRooms.length === 0 ? (
              <div className={styles.emptyBox}>
                {selectedFloor !== 'All'
                  ? `No rooms available on Floor ${selectedFloor} for the selected dates. Try another floor or select "All Floors (1–20)".`
                  : 'No rooms available for the selected dates. Try adjusting your check-in or check-out dates.'}
              </div>
            ) : (
              <div className={styles.roomsGrid}>
                {availableRooms.map((room) => (
                  <div key={room._id} className={styles.roomCard}>
                    <div>
                      <div className={styles.cardTop}>
                        <span className={styles.roomNumberTag}>Suite #{room.roomNumber}</span>
                        <span className={styles.floorTag}>Floor {room.floor}</span>
                      </div>

                      <h3 className={styles.cardTitle}>{room.type}</h3>
                      <p className={styles.cardSpecs}>
                        {room.bedType} • <Users size={13} /> Up to {room.capacity} Guests
                      </p>

                      {room.description && (
                        <p className={styles.cardDesc}>{room.description}</p>
                      )}

                      <div className={styles.amenitiesList}>
                        {(room.amenities || []).map((am) => (
                          <span key={am} className={styles.amenityBadge}>
                            <Sparkles size={11} /> {am}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className={styles.cardFooter}>
                      <div>
                        <div className={styles.rateValue}>
                          PKR {Number(room.pricePerNight).toLocaleString()}
                        </div>
                        <div className={styles.rateSub}>
                          per night • PKR {(room.pricePerNight * nights).toLocaleString()} total
                        </div>
                      </div>

                      <button
                        className={styles.bookBtn}
                        onClick={() => handleReserveClick(room)}
                      >
                        {user ? 'Book Suite' : 'Sign In to Book'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <div className={styles.myBookingsSection}>
            <div className={styles.resultsMeta}>
              <h2>My Reservations</h2>
              <span>Manage your upcoming and past stays at LuxuryStay</span>
            </div>

            {loadingMyBookings ? (
              <div className={styles.emptyBox}>Loading your reservations...</div>
            ) : myBookings.length === 0 ? (
              <div className={styles.emptyBox}>
                You haven&apos;t reserved any suites yet.{' '}
                <button className={styles.inlineLink} onClick={() => setActiveTab('browse')}>
                  Browse available rooms
                </button>
              </div>
            ) : (
              <div className={styles.bookingsList}>
                {myBookings.map((b) => (
                  <div key={b._id} className={styles.bookingRowCard}>
                    <div>
                      <span className={styles.codePill}>{b.bookingCode}</span>
                      <h3>
                        Room {b.room?.roomNumber} (Floor {b.room?.floor || 1}) — {b.room?.type}
                      </h3>
                      <p>
                        {new Date(b.checkInDate).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}{' '}
                        →{' '}
                        {new Date(b.checkOutDate).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}{' '}
                        ({b.nights} {b.nights === 1 ? 'Night' : 'Nights'})
                      </p>
                    </div>

                    <div className={styles.bookingRight}>
                      <div className={styles.totalTariff}>
                        PKR {Number(b.totalAmount).toLocaleString()}
                      </div>
                      <span className={styles.statusChip}>{b.status}</span>

                      {b.status === 'Reserved' && (
                        <button
                          className={styles.cancelSmallBtn}
                          onClick={() => handleCancelBooking(b._id)}
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {selectedRoom && (
        <div className={styles.modalOverlay} role="dialog" aria-modal="true">
          <div className={styles.modalCard}>
            <div className={styles.modalHeader}>
              <h3>Confirm Suite Reservation</h3>
              <button className={styles.closeBtn} onClick={() => setSelectedRoom(null)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleConfirmOnlineBooking}>
              <div className={styles.summaryBox}>
                <div>
                  <strong>
                    Room {selectedRoom.roomNumber} • Floor {selectedRoom.floor} ({selectedRoom.type})
                  </strong>
                  <span>
                    Max Capacity: <strong>{maxRoomCapacity} Guest(s)</strong> • {checkInDate} to{' '}
                    {checkOutDate} ({nights} {nights === 1 ? 'Night' : 'Nights'})
                  </span>
                </div>
                <div className={styles.summaryPrice}>
                  PKR {(selectedRoom.pricePerNight * nights).toLocaleString()}
                </div>
              </div>

              <div className={styles.modalGrid}>
                <div className={styles.field}>
                  <label>How Many Adults?</label>
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={adults}
                    onChange={(e) => setAdults(Number(e.target.value))}
                  />
                </div>
                <div className={styles.field}>
                  <label>How Many Children?</label>
                  <input
                    type="number"
                    min={0}
                    max={6}
                    value={children}
                    onChange={(e) => setChildren(Number(e.target.value))}
                  />
                </div>
              </div>

              {exceedsRoomCapacity && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '8px',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    marginBottom: '12px',
                    background: '#FEF2F2',
                    border: '1px solid #FECACA',
                    color: '#B91C1C',
                    fontSize: '0.83rem',
                    fontWeight: 600,
                  }}
                >
                  <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>
                    You selected <strong>{totalSelectedGuests} guests</strong> ({adults} Adults
                    {children > 0 ? `, ${children} Children` : ''}), but{' '}
                    <strong>{selectedRoom.type}</strong> allows maximum{' '}
                    <strong>{maxRoomCapacity} guest(s)</strong>. Please reduce guests or choose a larger suite.
                  </span>
                </div>
              )}

              <div className={styles.field}>
                <label>Special Requests (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Late arrival, airport transfer, extra pillows"
                  value={specialNotes}
                  onChange={(e) => setSpecialNotes(e.target.value)}
                />
              </div>

              <button
                type="submit"
                disabled={submitting || exceedsRoomCapacity}
                style={
                  exceedsRoomCapacity
                    ? { opacity: 0.55, cursor: 'not-allowed' }
                    : undefined
                }
                className={`${styles.bookBtn} ${styles.fullWidth}`}
              >
                <CheckCircle2 size={16} />{' '}
                {submitting
                  ? 'Confirming...'
                  : exceedsRoomCapacity
                  ? `Exceeds Max ${maxRoomCapacity} Guests Limit`
                  : 'Complete Online Reservation'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default BookRooms;
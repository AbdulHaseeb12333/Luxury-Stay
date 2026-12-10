import React, { useEffect, useState } from 'react';
import {
  BedDouble,
  CheckCircle2,
  KeyRound,
  Sparkles,
  Plus,
  Search,
  Pencil,
  Trash2,
  Users,
  Lock,
  X,
  ImagePlus,
  Video,
  CalendarClock,
  Wrench,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import LuxuryLoader from '../../components/common/LuxuryLoader';
import styles from './RoomInventory.module.css';

const API_ORIGIN = (
  import.meta.env?.VITE_API_URL || 'http://localhost:5000/api'
).replace(/\/api\/?$/, '');

const toMediaUrl = (path) => {
  if (!path) return '';
  return path.startsWith('http') ? path : `${API_ORIGIN}${path}`;
};

const FLOORS_LIST = Array.from({ length: 20 }, (_, i) => i + 1);

const ROOM_PRESETS = {
  Solo: {
    capacity: 2,
    bedType: 'Single',
    pricePerNight: 12000,
    amenities: ['Free Wi-Fi', 'Smart TV', 'Climate Control'],
  },
  'Couple / Standard': {
    capacity: 2,
    bedType: 'Queen Bed',
    pricePerNight: 16000,
    amenities: ['Free Wi-Fi', 'Smart TV', 'Climate Control', 'Room Service'],
  },
  Deluxe: {
    capacity: 3,
    bedType: 'King Bed',
    pricePerNight: 22000,
    amenities: ['Free Wi-Fi', 'Smart TV', 'Climate Control', 'Mini Bar', 'Room Service'],
  },
  'Executive Suite': {
    capacity: 4,
    bedType: 'King Bed',
    pricePerNight: 35000,
    amenities: [
      'Free Wi-Fi',
      'Smart TV',
      'Climate Control',
      'Mini Bar',
      'Private Balcony',
      'Room Service',
    ],
  },
  'Luxury Suite': {
    capacity: 6,
    bedType: 'King Bed',
    pricePerNight: 55000,
    amenities: [
      'Free Wi-Fi',
      'Smart TV',
      'Climate Control',
      'Mini Bar',
      'Ocean View',
      'Private Balcony',
      'Jacuzzi',
      'Room Service',
    ],
  },
};

const ROOM_TYPES = Object.keys(ROOM_PRESETS);

const getPresetForType = (type) => ROOM_PRESETS[type] || ROOM_PRESETS.Solo;

const INITIAL_FORM = {
  roomNumber: '',
  floor: 1,
  type: 'Solo',
  bedType: ROOM_PRESETS.Solo.bedType,
  capacity: ROOM_PRESETS.Solo.capacity,
  pricePerNight: ROOM_PRESETS.Solo.pricePerNight,
  status: 'Available',
  amenities: [...ROOM_PRESETS.Solo.amenities],
  description: '',
};

const RoomInventory = () => {
  const { user: currentUser } = useAuth();
  const canManageRooms = ['admin', 'manager'].includes(currentUser?.role);

  const [loading, setLoading] = useState(true);
  const [rooms, setRooms] = useState([]);
  const [stats, setStats] = useState({
    totalRooms: 0,
    availableCount: 0,
    reservedCount: 0,
    occupiedCount: 0,
    cleaningCount: 0,
    maintenanceCount: 0,
  });

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [floorFilter, setFloorFilter] = useState('All');
  const [feedback, setFeedback] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editingRoomId, setEditingRoomId] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);

  // Media Upload & Existing Media States
  const [existingImages, setExistingImages] = useState([]);
  const [existingVideo, setExistingVideo] = useState('');
  const [removeVideo, setRemoveVideo] = useState(false);
  const [imageFiles, setImageFiles] = useState([]);
  const [imagePreviews, setImagePreviews] = useState([]);
  const [videoFile, setVideoFile] = useState(null);
  const [saving, setSaving] = useState(false);

  const fetchRooms = async () => {
    try {
      const res = await api.get('/rooms');
      setRooms(res.data.rooms);
      setStats(res.data.stats);
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Failed to load room inventory');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRooms();
  }, []);

  const showToast = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3500);
  };

  const resetMedia = () => {
    imagePreviews.forEach((url) => URL.revokeObjectURL(url));
    setImageFiles([]);
    setImagePreviews([]);
    setVideoFile(null);
    setExistingImages([]);
    setExistingVideo('');
    setRemoveVideo(false);
  };

  const openCreateModal = () => {
    setEditingRoomId(null);
    setFormData({
      ...INITIAL_FORM,
      amenities: [...ROOM_PRESETS.Solo.amenities],
    });
    resetMedia();
    setShowModal(true);
  };

  const openEditModal = (room) => {
    setEditingRoomId(room._id);
    const parsedFloor = Number(room.floor);
    const preset = getPresetForType(room.type);
    setFormData({
      roomNumber: room.roomNumber,
      floor: !Number.isNaN(parsedFloor) && parsedFloor >= 1 && parsedFloor <= 20 ? parsedFloor : 1,
      type: room.type,
      bedType: room.bedType || preset.bedType,
      capacity: room.capacity || preset.capacity,
      pricePerNight: room.pricePerNight,
      status: room.status,
      amenities:
        Array.isArray(room.amenities) && room.amenities.length > 0
          ? room.amenities
          : [...preset.amenities],
      description: room.description || '',
    });
    imagePreviews.forEach((url) => URL.revokeObjectURL(url));
    setImageFiles([]);
    setImagePreviews([]);
    setVideoFile(null);
    setExistingImages(Array.isArray(room.images) ? room.images : []);
    setExistingVideo(room.video || '');
    setRemoveVideo(false);
    setShowModal(true);
  };

  const handleRoomTypeChange = (nextType) => {
    const preset = getPresetForType(nextType);
    setFormData((prev) => ({
      ...prev,
      type: nextType,
      capacity: preset.capacity,
      bedType: preset.bedType,
      pricePerNight: editingRoomId ? prev.pricePerNight : preset.pricePerNight,
      amenities: [...preset.amenities],
    }));
  };

  const totalImagesCount = existingImages.length + imageFiles.length;

  const handleImagesChange = (e) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;

    const remainingSlots = Math.max(0, 5 - existingImages.length - imageFiles.length);
    if (selected.length > remainingSlots) {
      showToast('Maximum 5 images allowed per room');
    }

    const toAdd = selected.slice(0, remainingSlots);
    if (toAdd.length === 0) {
      e.target.value = '';
      return;
    }

    const combinedFiles = [...imageFiles, ...toAdd];
    imagePreviews.forEach((url) => URL.revokeObjectURL(url));
    setImageFiles(combinedFiles);
    setImagePreviews(combinedFiles.map((file) => URL.createObjectURL(file)));
    e.target.value = '';
  };

  const removeExistingImage = (index) => {
    setExistingImages((prev) => prev.filter((_, i) => i !== index));
  };

  const removeSelectedImage = (index) => {
    URL.revokeObjectURL(imagePreviews[index]);
    setImageFiles((prev) => prev.filter((_, i) => i !== index));
    setImagePreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const handleVideoChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setVideoFile(file);
      setRemoveVideo(false);
    }
    e.target.value = '';
  };

  const handleSaveRoom = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const preset = getPresetForType(formData.type);
      const autoAmenities =
        Array.isArray(formData.amenities) && formData.amenities.length > 0
          ? formData.amenities
          : preset.amenities;

      const payload = new FormData();
      payload.append('roomNumber', formData.roomNumber);
      payload.append('floor', Number(formData.floor) || 1);
      payload.append('type', formData.type);
      payload.append('bedType', formData.bedType);
      payload.append('capacity', Number(formData.capacity) || preset.capacity);
      payload.append('pricePerNight', Number(formData.pricePerNight));
      payload.append('status', formData.status || 'Available');
      payload.append('description', formData.description || '');
      payload.append('amenities', JSON.stringify(autoAmenities));

      if (editingRoomId) {
        payload.append('existingImages', JSON.stringify(existingImages));
        payload.append('removeVideo', String(removeVideo));
      }

      imageFiles.forEach((file) => {
        payload.append('images', file);
      });

      if (videoFile) {
        payload.append('video', videoFile);
      }

      const config = {
        headers: { 'Content-Type': 'multipart/form-data' },
      };

      if (editingRoomId) {
        const res = await api.put(`/rooms/${editingRoomId}`, payload, config);
        showToast(res.data.message);
      } else {
        const res = await api.post('/rooms', payload, config);
        showToast(res.data.message);
      }

      resetMedia();
      setShowModal(false);
      fetchRooms();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not save room');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRoom = async (room) => {
    if (!window.confirm(`Remove Room ${room.roomNumber} (${room.type}) from inventory?`)) return;
    try {
      const res = await api.delete(`/rooms/${room._id}`);
      showToast(res.data.message);
      fetchRooms();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not delete room');
    }
  };

  const filteredRooms = rooms.filter((r) => {
    const matchesStatus =
      statusFilter === 'All'
        ? true
        : statusFilter === 'Reserved'
        ? Boolean(r.upcomingReservation)
        : statusFilter === 'Available'
        ? r.status === 'Available' && !r.isReservedToday
        : statusFilter === 'Maintenance'
        ? r.status === 'Maintenance' || r.status === 'Under Maintenance'
        : r.status === statusFilter;
    const matchesType = typeFilter === 'All' || r.type === typeFilter;
    const matchesFloor = floorFilter === 'All' || Number(r.floor) === Number(floorFilter);
    const q = search.toLowerCase();
    const matchesSearch =
      r.roomNumber.toLowerCase().includes(q) ||
      r.type.toLowerCase().includes(q) ||
      `floor ${r.floor}`.includes(q);
    return matchesStatus && matchesType && matchesFloor && matchesSearch;
  });

  const formatShortDate = (iso) =>
    new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });

  if (loading) return <LuxuryLoader message="Loading Room Inventory..." />;

  return (
    <div className={styles.pageWrap}>
      {/* Page Header */}
      <div className={styles.pageHeader}>
        <div>
          <div className={styles.eyebrow}>
            <span className={styles.eyebrowLine}></span>
            <span>Hotel Operations</span>
          </div>
          <h1 className={styles.pageTitle}>
            Room <span>Inventory</span>
          </h1>
          <p className={styles.pageSub}>
            Master suite catalog across all 20 floors. Live statuses sync automatically with Reservations, Housekeeping, and Maintenance.
          </p>
        </div>

        {canManageRooms && (
          <button className={styles.primaryBtn} onClick={openCreateModal}>
            <Plus size={16} /> Add New Room
          </button>
        )}
      </div>

      {/* KPI Strip */}
      <div className={styles.statsStrip}>
        <div className={styles.statCell}>
          <div>
            <div className={styles.statLabel}>Total Rooms</div>
            <div className={styles.statValue}>{stats.totalRooms}</div>
          </div>
          <div className={styles.statIconGold}><BedDouble size={19} /></div>
        </div>

        <div className={styles.statCell}>
          <div>
            <div className={styles.statLabel}>Available Now</div>
            <div className={styles.statValue}>{stats.availableCount}</div>
          </div>
          <div className={styles.statIconTeal}><CheckCircle2 size={19} /></div>
        </div>

        <div className={styles.statCell}>
          <div>
            <div className={styles.statLabel}>Occupied</div>
            <div className={styles.statValue}>{stats.occupiedCount}</div>
          </div>
          <div className={styles.statIconNavy}><KeyRound size={19} /></div>
        </div>

        <div className={styles.statCell}>
          <div>
            <div className={styles.statLabel}>Cleaning / Maint.</div>
            <div className={styles.statValue}>
              {stats.cleaningCount + stats.maintenanceCount}
            </div>
          </div>
          <div className={styles.statIconGold}><Sparkles size={19} /></div>
        </div>
      </div>

      {feedback && <div className={styles.toastBanner}>{feedback}</div>}

      {/* Inventory Directory */}
      <section className={styles.directoryCard}>
        <div className={styles.directoryHeader}>
          <div className={styles.directoryTitleGroup}>
            <h2 className={styles.directoryTitle}>Suites &amp; Rooms</h2>
            <span className={styles.recordCountBadge}>
              {filteredRooms.length} of {stats.totalRooms}
            </span>
          </div>

          <div className={styles.controlsGroup}>
            <select
              className={styles.typeSelect}
              value={floorFilter}
              onChange={(e) => setFloorFilter(e.target.value)}
            >
              <option value="All">All Floors (1–20)</option>
              {FLOORS_LIST.map((f) => (
                <option key={f} value={f}>
                  Floor {f}
                </option>
              ))}
            </select>

            <select
              className={styles.typeSelect}
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="All">All Room Types</option>
              {ROOM_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            <div className={styles.searchWrap}>
              <Search size={16} className={styles.searchIcon} />
              <input
                type="text"
                className={styles.searchInput}
                placeholder="Search room #, type, or floor..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Status Filter Tabs */}
        <div className={styles.tabsRow}>
          <button
            className={statusFilter === 'All' ? styles.tabActive : styles.tab}
            onClick={() => setStatusFilter('All')}
          >
            All <span className={styles.pillCount}>{stats.totalRooms}</span>
          </button>
          <button
            className={statusFilter === 'Available' ? styles.tabActive : styles.tab}
            onClick={() => setStatusFilter('Available')}
          >
            Available <span className={styles.pillCount}>{stats.availableCount}</span>
          </button>
          <button
            className={statusFilter === 'Reserved' ? styles.tabActive : styles.tab}
            onClick={() => setStatusFilter('Reserved')}
          >
            Reserved <span className={styles.pillCount}>{stats.reservedCount || 0}</span>
          </button>
          <button
            className={statusFilter === 'Occupied' ? styles.tabActive : styles.tab}
            onClick={() => setStatusFilter('Occupied')}
          >
            Occupied <span className={styles.pillCount}>{stats.occupiedCount}</span>
          </button>
          <button
            className={statusFilter === 'Cleaning' ? styles.tabActive : styles.tab}
            onClick={() => setStatusFilter('Cleaning')}
          >
            Cleaning <span className={styles.pillCount}>{stats.cleaningCount}</span>
          </button>
          <button
            className={statusFilter === 'Maintenance' ? styles.tabActive : styles.tab}
            onClick={() => setStatusFilter('Maintenance')}
          >
            Maintenance <span className={styles.pillCount}>{stats.maintenanceCount}</span>
          </button>
        </div>

        {/* Rooms Table */}
        <div className={styles.tableScroll}>
          <table className={styles.roomsTable}>
            <thead>
              <tr>
                <th>Room</th>
                <th>Category &amp; Specs</th>
                <th>Amenities</th>
                <th>Nightly Rate</th>
                <th>Live Status (Auto-Synced)</th>
                {canManageRooms && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {filteredRooms.length === 0 && (
                <tr>
                  <td colSpan={canManageRooms ? 6 : 5} className={styles.emptyRow}>
                    No rooms match your filters. Click "Add New Room" to populate inventory.
                  </td>
                </tr>
              )}

              {filteredRooms.map((room) => {
                const coverImg = room.images?.[0] ? toMediaUrl(room.images[0]) : '';
                const extraCount = (room.images?.length || 0) - 1;
                const resv = room.upcomingReservation;
                const isMaint =
                  room.status === 'Maintenance' || room.status === 'Under Maintenance';

                return (
                  <tr key={room._id}>
                    <td>
                      <div className={styles.roomBadgeCell}>
                        {coverImg ? (
                          <div className={styles.coverThumbWrap}>
                            <img
                              src={coverImg}
                              alt={`Room ${room.roomNumber}`}
                              className={styles.coverThumbImg}
                            />
                            <span className={styles.coverRoomTag}>#{room.roomNumber}</span>
                            {extraCount > 0 && (
                              <span className={styles.coverExtraTag}>+{extraCount}</span>
                            )}
                          </div>
                        ) : (
                          <div className={styles.roomNumberBox}>{room.roomNumber}</div>
                        )}

                        <div>
                          <div className={styles.roomFloorRow}>
                            <span className={styles.roomFloor}>Floor {room.floor || 1}</span>
                            {room.video && (
                              <span
                                className={styles.videoChip}
                                title="Walkthrough video attached"
                              >
                                <Video size={10} /> Video
                              </span>
                            )}
                          </div>

                          {room.isReservedToday && resv ? (
                            <span className={styles.reservedText}>
                              Reserved ({formatShortDate(resv.checkInDate)} →{' '}
                              {formatShortDate(resv.checkOutDate)})
                            </span>
                          ) : (
                            <span
                              className={
                                room.status === 'Available'
                                  ? styles.availYes
                                  : styles.availNo
                              }
                            >
                              {room.status === 'Available' ? 'Ready for Booking' : 'Unavailable'}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    <td>
                      <div className={styles.roomTypeTitle}>{room.type}</div>
                      <div className={styles.roomSpecsSub}>
                        {room.bedType} • <Users size={12} className={styles.inlineIcon} /> Up to{' '}
                        {room.capacity} Guests
                      </div>
                    </td>

                    <td>
                      <div className={styles.amenitiesWrap}>
                        {(room.amenities || []).slice(0, 3).map((item) => (
                          <span key={item} className={styles.amenityChip}>
                            {item}
                          </span>
                        ))}
                        {(room.amenities || []).length > 3 && (
                          <span className={styles.amenityMore}>
                            +{room.amenities.length - 3}
                          </span>
                        )}
                      </div>
                    </td>

                    <td>
                      <div className={styles.priceText}>
                        PKR {Number(room.pricePerNight).toLocaleString()}
                      </div>
                      <div className={styles.perNightSub}>per night</div>
                    </td>

                    <td>
                      <div className={styles.statusCellStack}>
                        {room.status === 'Occupied' ? (
                          <>
                            <span className={`${styles.liveStatusPill} ${styles.statusOccupied}`}>
                              <Lock size={12} /> Occupied
                            </span>
                            <span className={styles.workflowHint}>
                              Managed via Reservations
                            </span>
                          </>
                        ) : room.isReservedToday && resv ? (
                          <>
                            <span className={`${styles.liveStatusPill} ${styles.statusReserved}`}>
                              <CalendarClock size={12} /> Reserved
                            </span>
                            <span className={styles.workflowHintAmber}>
                              {formatShortDate(resv.checkInDate)} →{' '}
                              {formatShortDate(resv.checkOutDate)} • {resv.guest?.firstName}
                            </span>
                          </>
                        ) : room.status === 'Cleaning' ? (
                          <>
                            <span className={`${styles.liveStatusPill} ${styles.statusCleaning}`}>
                              <Sparkles size={12} /> Cleaning
                            </span>
                            <span className={styles.workflowHint}>
                              Managed via Housekeeping
                            </span>
                          </>
                        ) : isMaint ? (
                          <>
                            <span
                              className={`${styles.liveStatusPill} ${styles.statusMaintenance}`}
                            >
                              <Wrench size={12} /> Under Maintenance
                            </span>
                            <span className={styles.workflowHint}>
                              Managed via Maintenance
                            </span>
                          </>
                        ) : (
                          <>
                            <span className={`${styles.liveStatusPill} ${styles.statusAvailable}`}>
                              <CheckCircle2 size={12} /> Available
                            </span>
                            {resv && (
                              <span className={styles.upcomingTag}>
                                <CalendarClock size={11} />
                                Next: {formatShortDate(resv.checkInDate)} →{' '}
                                {formatShortDate(resv.checkOutDate)} ({resv.guest?.firstName})
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    </td>

                    {canManageRooms && (
                      <td>
                        <div className={styles.actionGroup}>
                          <button
                            type="button"
                            className={styles.iconBtn}
                            title="Edit Room Details & Media"
                            onClick={() => openEditModal(room)}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            className={styles.deleteIconBtn}
                            title="Remove Room"
                            onClick={() => handleDeleteRoom(room)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Add / Edit Room Modal */}
      {showModal && (
        <div className={styles.modalOverlay} role="dialog" aria-modal="true">
          <div className={styles.modalCard}>
            <div className={styles.modalHeader}>
              <h3>{editingRoomId ? `Edit Room ${formData.roomNumber}` : 'Add New Room'}</h3>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setShowModal(false)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveRoom}>
              <div className={styles.modalGrid3}>
                <div className={styles.modalField}>
                  <label>Room Number</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 101"
                    value={formData.roomNumber}
                    onChange={(e) => setFormData({ ...formData, roomNumber: e.target.value })}
                  />
                </div>

                <div className={styles.modalField}>
                  <label>Floor (1 – 20)</label>
                  <select
                    required
                    value={formData.floor}
                    onChange={(e) =>
                      setFormData({ ...formData, floor: Number(e.target.value) })
                    }
                  >
                    {FLOORS_LIST.map((f) => (
                      <option key={f} value={f}>
                        Floor {f}
                      </option>
                    ))}
                  </select>
                </div>

                <div className={styles.modalField}>
                  <label>Max Guests (Auto)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={10}
                    value={formData.capacity}
                    onChange={(e) => setFormData({ ...formData, capacity: e.target.value })}
                  />
                </div>
              </div>

              <div className={styles.modalGrid}>
                <div className={styles.modalField}>
                  <label>Room Category</label>
                  <select
                    value={formData.type}
                    onChange={(e) => handleRoomTypeChange(e.target.value)}
                  >
                    {ROOM_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t} (Max {ROOM_PRESETS[t].capacity} Guests)
                      </option>
                    ))}
                  </select>
                </div>

                <div className={styles.modalField}>
                  <label>Bed Configuration</label>
                  <select
                    value={formData.bedType}
                    onChange={(e) => setFormData({ ...formData, bedType: e.target.value })}
                  >
                    <option value="King Bed">King Bed</option>
                    <option value="Queen Bed">Queen Bed</option>
                    <option value="Twin Beds">Twin Beds</option>
                    <option value="Single">Single</option>
                  </select>
                </div>
              </div>

              <div className={styles.modalGrid}>
                <div className={styles.modalField}>
                  <label>Nightly Tariff (PKR)</label>
                  <input
                    type="number"
                    required
                    min={0}
                    step={500}
                    value={formData.pricePerNight}
                    onChange={(e) => setFormData({ ...formData, pricePerNight: e.target.value })}
                  />
                </div>

                <div className={styles.modalField}>
                  <label>Operational Status (Auto-Synced)</label>
                  <div className={styles.readOnlyStatusField}>
                    <span>{editingRoomId ? formData.status : 'Available (Default)'}</span>
                    <small>Controlled by Reservations / Housekeeping / Maintenance</small>
                  </div>
                </div>
              </div>

              {/* Auto-Assigned Suite Amenities (Read-Only Summary, Input Bar Removed) */}
              <div className={styles.modalField}>
                <label>Included Amenities (Auto-Assigned for {formData.type})</label>
                <div className={styles.amenitiesWrap} style={{ paddingTop: '4px' }}>
                  {(formData.amenities || []).map((item) => (
                    <span key={item} className={styles.amenityChip}>
                      <CheckCircle2 size={11} style={{ marginRight: 4 }} />
                      {item}
                    </span>
                  ))}
                </div>
              </div>

              <div className={styles.modalField}>
                <label>Suite Notes / Description (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Corner suite overlooking the Arabian Sea"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>

              {/* ROOM IMAGES UPLOAD */}
              <div className={styles.modalField}>
                <label>Room Images (Max 5 — Select from PC)</label>
                <label
                  className={`${styles.mediaDropzone} ${
                    totalImagesCount >= 5 ? styles.mediaDropzoneDisabled : ''
                  }`}
                >
                  <ImagePlus size={16} />
                  {totalImagesCount >= 5
                    ? 'Maximum 5 images selected'
                    : `Choose Images (${totalImagesCount}/5 selected)`}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={totalImagesCount >= 5}
                    onChange={handleImagesChange}
                    className={styles.hiddenInput}
                  />
                </label>

                {(existingImages.length > 0 || imagePreviews.length > 0) && (
                  <div className={styles.previewStrip}>
                    {existingImages.map((imgPath, idx) => (
                      <div key={`existing-${idx}`} className={styles.previewItemExisting}>
                        <img
                          src={toMediaUrl(imgPath)}
                          alt={`Saved ${idx + 1}`}
                          className={styles.previewImg}
                        />
                        <button
                          type="button"
                          title="Remove image"
                          onClick={() => removeExistingImage(idx)}
                          className={styles.previewRemoveBtn}
                        >
                          ×
                        </button>
                      </div>
                    ))}

                    {imagePreviews.map((src, idx) => (
                      <div key={`new-${idx}`} className={styles.previewItemNew}>
                        <img
                          src={src}
                          alt={`New ${idx + 1}`}
                          className={styles.previewImg}
                        />
                        <button
                          type="button"
                          title="Remove image"
                          onClick={() => removeSelectedImage(idx)}
                          className={styles.previewRemoveBtn}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* ROOM VIDEO UPLOAD */}
              <div className={styles.modalField}>
                <label>Suite Walkthrough Video (Optional — 1 Video)</label>

                {existingVideo && !removeVideo && !videoFile && (
                  <div className={styles.existingVideoBar}>
                    <div className={styles.existingVideoLabel}>
                      <Video size={15} />
                      <span>Current walkthrough video uploaded</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRemoveVideo(true)}
                      className={styles.removeSmallBtn}
                    >
                      Remove
                    </button>
                  </div>
                )}

                <div className={styles.videoPickerRow}>
                  <label className={styles.mediaDropzoneFlex}>
                    <Video size={16} />
                    {videoFile
                      ? videoFile.name
                      : existingVideo && !removeVideo
                      ? 'Replace Video (MP4 / WebM)'
                      : 'Choose Optional Video (MP4 / WebM)'}
                    <input
                      type="file"
                      accept="video/*"
                      onChange={handleVideoChange}
                      className={styles.hiddenInput}
                    />
                  </label>
                  {videoFile && (
                    <button
                      type="button"
                      onClick={() => setVideoFile(null)}
                      className={styles.removeSmallBtn}
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className={`${styles.primaryBtn} ${styles.fullWidth}`}
              >
                {saving
                  ? 'Uploading & Saving...'
                  : editingRoomId
                  ? 'Update Room Inventory'
                  : 'Save Room to Inventory'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default RoomInventory;
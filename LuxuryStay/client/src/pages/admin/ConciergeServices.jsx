import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlarmClock,
  Car,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  X,
  PhoneCall,
  UserCheck,
  Loader2,
  ShieldCheck,
  MapPin,
  Navigation,
  ExternalLink,
  Clock,
  Route,
} from 'lucide-react';
import api from '../../services/api';
import {
  HOTEL_LOCATION,
  AIRPORT_LOCATION,
  KARACHI_PLACES,
  DEFAULT_PER_KM_FLEET,
  buildSortedFleet,
  pickVehicleForGuests,
  getBookingTotalGuests,
  calculateTransferFare,
  estimateRoadRouteLocal,
  findCuratedPlaceByText,
  getLocalKarachiSuggestions,
  searchKarachiLocations,
  buildGoogleMapsExternalUrl,
  formatMinutes,
} from '../../utils/karachiRoutes';
import styles from './ConciergeServices.module.css';

// Realistic Clifton -> Shahrah-e-Faisal -> Jinnah Airport fallback road path
const AIRPORT_ROAD_FALLBACK = [
  [24.8138, 67.0299],
  [24.8215, 67.0332],
  [24.8328, 67.0378],
  [24.8452, 67.0436],
  [24.8558, 67.0531],
  [24.8632, 67.0747],
  [24.8685, 67.0928],
  [24.8758, 67.1154],
  [24.8835, 67.1382],
  [24.8926, 67.1525],
  [24.9065, 67.1608],
];

const loadLeaflet = () => {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (window.L) return Promise.resolve(window.L);
  if (window.__luxLeafletPromise) return window.__luxLeafletPromise;

  window.__luxLeafletPromise = new Promise((resolve) => {
    if (!document.getElementById('lux-leaflet-css')) {
      const link = document.createElement('link');
      link.id = 'lux-leaflet-css';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }

    const injectScript = (src, fallbackSrc) => {
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.onload = () => resolve(window.L || null);
      script.onerror = () => {
        if (fallbackSrc) injectScript(fallbackSrc, null);
        else resolve(null);
      };
      document.body.appendChild(script);
    };

    injectScript(
      'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
      'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js'
    );
  });

  return window.__luxLeafletPromise;
};

const fetchLiveDrivingRoute = async (origin, destination, signal) => {
  const localEst = estimateRoadRouteLocal(origin, destination);
  const isHotelToAirport =
    origin?.id === HOTEL_LOCATION.id && destination?.id === AIRPORT_LOCATION.id;
  const isAirportToHotel =
    origin?.id === AIRPORT_LOCATION.id && destination?.id === HOTEL_LOCATION.id;

  const fallbackPath = isHotelToAirport
    ? AIRPORT_ROAD_FALLBACK
    : isAirportToHotel
    ? [...AIRPORT_ROAD_FALLBACK].reverse()
    : [
        [origin.lat, origin.lon],
        [destination.lat, destination.lon],
      ];

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${origin.lon},${origin.lat};${destination.lon},${destination.lat}?overview=full&geometries=geojson`;
    const res = await fetch(url, { signal });
    if (!res.ok) {
      return {
        distanceKm: localEst.distanceKm,
        estimatedDuration: localEst.estimatedDuration,
        routeCoords: fallbackPath,
      };
    }

    const data = await res.json();
    const route = data?.routes?.[0];
    if (!route || typeof route.distance !== 'number') {
      return {
        distanceKm: localEst.distanceKm,
        estimatedDuration: localEst.estimatedDuration,
        routeCoords: fallbackPath,
      };
    }

    const roadKm = Number(Math.max(1.0, route.distance / 1000).toFixed(1));
    const estMins = Math.max(4, Math.round((route.duration / 60) * 1.25));
    const coords = Array.isArray(route.geometry?.coordinates)
      ? route.geometry.coordinates.map(([lng, lat]) => [lat, lng])
      : fallbackPath;

    return {
      distanceKm: roadKm,
      estimatedDuration: formatMinutes(estMins),
      routeCoords: coords.length > 1 ? coords : fallbackPath,
    };
  } catch {
    return {
      distanceKm: localEst.distanceKm,
      estimatedDuration: localEst.estimatedDuration,
      routeCoords: fallbackPath,
    };
  }
};

const reverseLookupPoint = async (lat, lon) => {
  const safeLat = Number(lat);
  const safeLon = Number(lon);
  const nearby = KARACHI_PLACES.find(
    (p) =>
      p.id !== HOTEL_LOCATION.id &&
      Math.abs(p.lat - safeLat) < 0.0025 &&
      Math.abs(p.lon - safeLon) < 0.0025
  );
  if (nearby) return { ...nearby, lat: safeLat, lon: safeLon };

  const fallback = `Pinned Location (${safeLat.toFixed(4)}, ${safeLon.toFixed(4)})`;
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${safeLat}&lon=${safeLon}&zoom=16&addressdetails=1`,
      { headers: { Accept: 'application/json' } }
    );
    if (!res.ok) {
      return {
        id: `pin-${Date.now()}`,
        name: fallback,
        area: 'Karachi, Pakistan',
        query: `${safeLat},${safeLon}`,
        lat: safeLat,
        lon: safeLon,
      };
    }
    const data = await res.json();
    const addr = data?.address || {};
    const primary =
      addr.amenity ||
      addr.building ||
      addr.mall ||
      addr.road ||
      addr.neighbourhood ||
      addr.suburb ||
      String(data?.display_name || '').split(',')[0] ||
      fallback;
    const areaParts = [addr.suburb || addr.neighbourhood, addr.city_district, 'Karachi'].filter(
      Boolean
    );
    const area = [...new Set(areaParts)].join(', ') || 'Karachi, Pakistan';
    const clean = primary.trim();
    return {
      id: `pin-${Date.now()}`,
      name: clean.toLowerCase().includes('karachi') ? clean : `${clean}, Karachi`,
      area,
      query: `${clean}, ${area}`,
      lat: safeLat,
      lon: safeLon,
    };
  } catch {
    return {
      id: `pin-${Date.now()}`,
      name: fallback,
      area: 'Karachi, Pakistan',
      query: `${safeLat},${safeLon}`,
      lat: safeLat,
      lon: safeLon,
    };
  }
};

function InlineDraggableMap({ pickup, dropoff, routeCoords, allowDropoffPick, onPickDropoff }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);
  const allowPickRef = useRef(allowDropoffPick);
  const onPickRef = useRef(onPickDropoff);
  const [mapReady, setMapReady] = useState(false);

  allowPickRef.current = allowDropoffPick;
  onPickRef.current = onPickDropoff;

  useEffect(() => {
    let mounted = true;
    loadLeaflet().then((L) => {
      if (!mounted || !L || !containerRef.current || mapRef.current) return;

      const map = L.map(containerRef.current, {
        center: [HOTEL_LOCATION.lat, HOTEL_LOCATION.lon],
        zoom: 12,
        dragging: true,
        scrollWheelZoom: true,
        zoomControl: true,
        attributionControl: false,
      });

      // Clean English Google Street Map tiles with Esri Street Map fallback
      const primaryLayer = L.tileLayer(
        'https://{s}.google.com/vt/lyrs=m&hl=en&x={x}&y={y}&z={z}',
        {
          subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
          maxZoom: 20,
        }
      );

      let fellBack = false;
      primaryLayer.on('tileerror', () => {
        if (fellBack || !mapRef.current) return;
        fellBack = true;
        map.removeLayer(primaryLayer);
        L.tileLayer(
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
          { maxZoom: 19 }
        ).addTo(map);
      });

      primaryLayer.addTo(map);
      layerGroupRef.current = L.layerGroup().addTo(map);

      map.on('click', (e) => {
        if (allowPickRef.current && onPickRef.current) {
          onPickRef.current(e.latlng.lat, e.latlng.lng);
        }
      });

      mapRef.current = map;
      setMapReady(true);

      setTimeout(() => {
        if (mapRef.current) mapRef.current.invalidateSize();
      }, 320);
    });

    return () => {
      mounted = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        layerGroupRef.current = null;
      }
    };
  }, []);

  // Draw Road Polyline + Custom Pins + Auto-Fit Cleanly Inside Viewport
  useEffect(() => {
    const L = window.L;
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!mapReady || !L || !map || !group) return;

    map.invalidateSize();
    group.clearLayers();

    const makePinIcon = (bg, border, label) =>
      L.divIcon({
        className: 'lux-custom-map-pin',
        html: `<div style="width:28px;height:28px;border-radius:50%;background:${bg};border:3px solid ${border};box-shadow:0 4px 14px rgba(11,22,30,0.42);color:#ffffff;font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center;font-family:'Plus Jakarta Sans',sans-serif;">${label}</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

    const fitPoints = [];

    if (Array.isArray(routeCoords) && routeCoords.length > 1) {
      L.polyline(routeCoords, {
        color: '#ffffff',
        weight: 8,
        opacity: 0.85,
        lineJoin: 'round',
        lineCap: 'round',
      }).addTo(group);

      L.polyline(routeCoords, {
        color: '#0c907e',
        weight: 4.5,
        opacity: 0.96,
        lineJoin: 'round',
        lineCap: 'round',
      }).addTo(group);

      routeCoords.forEach((pt) => fitPoints.push(pt));
    }

    if (pickup && typeof pickup.lat === 'number' && typeof pickup.lon === 'number') {
      fitPoints.push([pickup.lat, pickup.lon]);
      L.marker([pickup.lat, pickup.lon], {
        icon: makePinIcon('#0c907e', '#ffffff', 'A'),
        draggable: false,
        zIndexOffset: 500,
      })
        .bindTooltip(`Pickup: ${pickup.name}`, { direction: 'top', offset: [0, -14] })
        .addTo(group);
    }

    if (dropoff && typeof dropoff.lat === 'number' && typeof dropoff.lon === 'number') {
      fitPoints.push([dropoff.lat, dropoff.lon]);
      const dropMarker = L.marker([dropoff.lat, dropoff.lon], {
        icon: makePinIcon('#b48228', '#ffffff', 'B'),
        draggable: Boolean(allowDropoffPick),
        zIndexOffset: 600,
      })
        .bindTooltip(`Drop-Off: ${dropoff.name}`, { direction: 'top', offset: [0, -14] })
        .addTo(group);

      if (allowDropoffPick) {
        dropMarker.on('dragend', (ev) => {
          const pos = ev.target.getLatLng();
          if (onPickRef.current) onPickRef.current(pos.lat, pos.lng);
        });
      }
    }

    const applyFit = () => {
      if (!mapRef.current) return;
      mapRef.current.invalidateSize();
      if (fitPoints.length >= 2) {
        mapRef.current.fitBounds(L.latLngBounds(fitPoints), {
          paddingTopLeft: [46, 46],
          paddingBottomRight: [46, 46],
          maxZoom: 14,
          animate: false,
        });
      } else if (fitPoints.length === 1) {
        mapRef.current.setView(fitPoints[0], 13, { animate: false });
      }
    };

    applyFit();
    const t = setTimeout(applyFit, 260);
    return () => clearTimeout(t);
  }, [mapReady, pickup, dropoff, routeCoords, allowDropoffPick]);

  return (
    <div className={styles.mapFrameWrap} style={{ height: '250px' }}>
      <div ref={containerRef} className={styles.leafletCanvas} />
    </div>
  );
}

const formatDateTime = (d) => {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatDateOnly = (d) => {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export default function ConciergeServices() {
  const [requests, setRequests] = useState([]);
  const [activeBookings, setActiveBookings] = useState([]);
  const [fleet, setFleet] = useState(DEFAULT_PER_KM_FLEET);
  const [loading, setLoading] = useState(true);

  const [typeFilter, setTypeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');

  const sortedFleet = useMemo(() => buildSortedFleet(fleet), [fleet]);

  // Modal 1: Log Walk-In / Front-Desk Request
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showMapPreview, setShowMapPreview] = useState(true);

  const [form, setForm] = useState({
    bookingId: '',
    serviceType: 'Wake-Up Call',
    wakeUpDate: new Date().toISOString().split('T')[0],
    wakeUpTime: '07:00',
    callMode: 'Room Intercom',
    tripType: 'Airport Drop-Off',
    pickupLocation: HOTEL_LOCATION.name,
    dropoffLocation: AIRPORT_LOCATION.name,
    flightNumber: '',
    passengers: 3,
    scheduledDateTime: '',
    driverDetails: '',
    notes: '',
  });

  // Live Route & Coordinates State
  const [pickupPlace, setPickupPlace] = useState(HOTEL_LOCATION);
  const [dropoffPlace, setDropoffPlace] = useState(AIRPORT_LOCATION);
  const [routeMetrics, setRouteMetrics] = useState({
    distanceKm: AIRPORT_LOCATION.defaultDistanceKm,
    estimatedDuration: AIRPORT_LOCATION.defaultDuration,
    routeCoords: AIRPORT_ROAD_FALLBACK,
    calculating: false,
  });

  // Autocomplete Dropdown State (only active for City Chauffeur drop-off)
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [searchingPlaces, setSearchingPlaces] = useState(false);
  const dropoffWrapRef = useRef(null);

  // Modal 2: Confirm & Assign Driver
  const [driverModalItem, setDriverModalItem] = useState(null);
  const [driverText, setDriverText] = useState('');
  const [updatingId, setUpdatingId] = useState('');

  const [toast, setToast] = useState('');

  const isCityChauffeur = form.tripType === 'City Chauffeur';
  const isDropoffEditable = isCityChauffeur;

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3800);
  };

  const fetchQueue = async () => {
    try {
      setLoading(true);
      const { data } = await api.get('/concierge');
      const liveBookings = data?.activeBookings || [];
      setRequests(data?.requests || []);
      setActiveBookings(liveBookings);

      const liveFleet =
        Array.isArray(data?.fleet) && data.fleet.length > 0
          ? data.fleet
          : DEFAULT_PER_KM_FLEET;
      setFleet(liveFleet);

      const ordered = buildSortedFleet(liveFleet);

      setForm((prev) => {
        const chosenBooking =
          liveBookings.find((b) => b._id === prev.bookingId) || liveBookings[0] || null;
        const matched = pickVehicleForGuests(
          chosenBooking ? getBookingTotalGuests(chosenBooking) : 1,
          ordered
        );
        return {
          ...prev,
          bookingId: chosenBooking ? chosenBooking._id : '',
          passengers: matched.maxGuests,
        };
      });
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load concierge queue');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQueue();
  }, []);

  // Close City Chauffeur dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropoffWrapRef.current && !dropoffWrapRef.current.contains(e.target)) {
        setSuggestOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Live Autocomplete Search ONLY for City Chauffeur Drop-Off
  useEffect(() => {
    if (!modalOpen || form.serviceType !== 'Transportation' || !isCityChauffeur || !suggestOpen) {
      return;
    }

    const query = form.dropoffLocation;
    const localFiltered = getLocalKarachiSuggestions(query).filter(
      (p) => p.id !== HOTEL_LOCATION.id
    );
    setSuggestions(localFiltered);

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      if (String(query || '').trim().length < 2) {
        setSearchingPlaces(false);
        return;
      }
      setSearchingPlaces(true);
      try {
        const results = await searchKarachiLocations(query, controller.signal);
        setSuggestions(results.filter((p) => p.id !== HOTEL_LOCATION.id));
      } finally {
        setSearchingPlaces(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [modalOpen, form.serviceType, isCityChauffeur, suggestOpen, form.dropoffLocation]);

  // Live Road Distance, Real Road Polyline & ETA Calculation
  useEffect(() => {
    if (!modalOpen || form.serviceType !== 'Transportation') return;
    if (!pickupPlace || !dropoffPlace) return;

    const instant = estimateRoadRouteLocal(pickupPlace, dropoffPlace);
    const isH2A =
      pickupPlace.id === HOTEL_LOCATION.id && dropoffPlace.id === AIRPORT_LOCATION.id;
    const isA2H =
      pickupPlace.id === AIRPORT_LOCATION.id && dropoffPlace.id === HOTEL_LOCATION.id;

    setRouteMetrics((prev) => ({
      distanceKm: instant.distanceKm,
      estimatedDuration: instant.estimatedDuration,
      routeCoords: isH2A
        ? AIRPORT_ROAD_FALLBACK
        : isA2H
        ? [...AIRPORT_ROAD_FALLBACK].reverse()
        : prev.routeCoords,
      calculating: true,
    }));

    const controller = new AbortController();
    fetchLiveDrivingRoute(pickupPlace, dropoffPlace, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setRouteMetrics({
        distanceKm: result.distanceKm,
        estimatedDuration: result.estimatedDuration,
        routeCoords: result.routeCoords || [],
        calculating: false,
      });
    });

    return () => controller.abort();
  }, [modalOpen, form.serviceType, pickupPlace, dropoffPlace]);

  const selectedVehicle = useMemo(
    () => pickVehicleForGuests(form.passengers, sortedFleet),
    [form.passengers, sortedFleet]
  );

  const calculatedFare = useMemo(
    () => calculateTransferFare(routeMetrics.distanceKm, selectedVehicle.ratePerKm),
    [routeMetrics.distanceKm, selectedVehicle.ratePerKm]
  );

  const mapExternalUrl = useMemo(
    () =>
      buildGoogleMapsExternalUrl(
        pickupPlace?.query || form.pickupLocation,
        dropoffPlace?.query || form.dropoffLocation
      ),
    [pickupPlace, dropoffPlace, form.pickupLocation, form.dropoffLocation]
  );

  const handleBookingSelect = (bookingId) => {
    const found = activeBookings.find((b) => b._id === bookingId);
    const matched = pickVehicleForGuests(found ? getBookingTotalGuests(found) : 1, sortedFleet);
    setForm((prev) => ({
      ...prev,
      bookingId,
      passengers: matched.maxGuests,
    }));
  };

  const handleTripTypeChange = (nextTrip) => {
    setSuggestOpen(false);
    if (nextTrip === 'Airport Pickup') {
      setPickupPlace(AIRPORT_LOCATION);
      setDropoffPlace(HOTEL_LOCATION);
      setRouteMetrics({
        distanceKm: AIRPORT_LOCATION.defaultDistanceKm,
        estimatedDuration: AIRPORT_LOCATION.defaultDuration,
        routeCoords: [...AIRPORT_ROAD_FALLBACK].reverse(),
        calculating: false,
      });
      setForm((prev) => ({
        ...prev,
        tripType: nextTrip,
        pickupLocation: AIRPORT_LOCATION.name,
        dropoffLocation: HOTEL_LOCATION.name,
      }));
    } else if (nextTrip === 'Airport Drop-Off') {
      setPickupPlace(HOTEL_LOCATION);
      setDropoffPlace(AIRPORT_LOCATION);
      setRouteMetrics({
        distanceKm: AIRPORT_LOCATION.defaultDistanceKm,
        estimatedDuration: AIRPORT_LOCATION.defaultDuration,
        routeCoords: AIRPORT_ROAD_FALLBACK,
        calculating: false,
      });
      setForm((prev) => ({
        ...prev,
        tripType: nextTrip,
        pickupLocation: HOTEL_LOCATION.name,
        dropoffLocation: AIRPORT_LOCATION.name,
      }));
    } else {
      setPickupPlace(HOTEL_LOCATION);
      setDropoffPlace(null);
      setRouteMetrics({
        distanceKm: 0,
        estimatedDuration: '—',
        routeCoords: [],
        calculating: false,
      });
      setForm((prev) => ({
        ...prev,
        tripType: nextTrip,
        pickupLocation: HOTEL_LOCATION.name,
        dropoffLocation: '',
      }));
    }
  };

  const handleSelectDropoffSuggestion = (place) => {
    setDropoffPlace(place);
    setForm((prev) => ({ ...prev, dropoffLocation: place.name }));
    setSuggestOpen(false);
  };

  const handleDropoffInputChange = (value) => {
    if (!isDropoffEditable) return;
    setForm((prev) => ({ ...prev, dropoffLocation: value }));
    const curated = findCuratedPlaceByText(value);
    if (curated && curated.id !== HOTEL_LOCATION.id) {
      setDropoffPlace(curated);
    } else if (!value.trim()) {
      setDropoffPlace(null);
      setRouteMetrics({
        distanceKm: 0,
        estimatedDuration: '—',
        routeCoords: [],
        calculating: false,
      });
    }
    setSuggestOpen(true);
  };

  const handleMapPickDropoff = async (lat, lon) => {
    if (!isDropoffEditable) return;
    setSuggestOpen(false);
    const tempPlace = {
      id: `pin-${Date.now()}`,
      name: 'Updating pinned location...',
      area: 'Karachi, Pakistan',
      query: `${lat},${lon}`,
      lat,
      lon,
    };
    setDropoffPlace(tempPlace);
    const resolved = await reverseLookupPoint(lat, lon);
    setDropoffPlace(resolved);
    setForm((prev) => ({ ...prev, dropoffLocation: resolved.name }));
  };

  const kpis = useMemo(() => {
    const activeWakeUps = requests.filter(
      (r) => r.serviceType === 'Wake-Up Call' && r.status === 'Scheduled'
    ).length;
    const pendingTransport = requests.filter(
      (r) => r.serviceType === 'Transportation' && ['Pending', 'Confirmed'].includes(r.status)
    ).length;
    const completedToday = requests.filter((r) => r.status === 'Completed').length;
    const folioRevenue = requests
      .filter((r) => r.serviceType === 'Transportation' && r.billedToFolio)
      .reduce((sum, r) => sum + (Number(r.charges) || 0), 0);

    return { activeWakeUps, pendingTransport, completedToday, folioRevenue };
  }, [requests]);

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (typeFilter !== 'All' && r.serviceType !== typeFilter) return false;
      if (statusFilter !== 'All' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (r.requestCode || '').toLowerCase().includes(q) ||
        (r.guestName || '').toLowerCase().includes(q) ||
        String(r.room?.roomNumber || '').toLowerCase().includes(q) ||
        (r.booking?.bookingCode || '').toLowerCase().includes(q) ||
        (r.vehicleType || '').toLowerCase().includes(q)
      );
    });
  }, [requests, typeFilter, statusFilter, search]);

  const handleCreateFrontDesk = async (e) => {
    e.preventDefault();
    if (!form.bookingId) {
      showToast('Please select an active room/guest first.');
      return;
    }

    if (form.serviceType === 'Transportation' && Number(routeMetrics.distanceKm) <= 0) {
      showToast('Please select a destination from suggestions or click on the map.');
      return;
    }

    setSaving(true);
    try {
      const lockedPickup =
        form.tripType === 'Airport Pickup' ? AIRPORT_LOCATION.name : HOTEL_LOCATION.name;
      const lockedDropoff =
        form.tripType === 'Airport Pickup'
          ? HOTEL_LOCATION.name
          : form.tripType === 'Airport Drop-Off'
          ? AIRPORT_LOCATION.name
          : form.dropoffLocation;

      const payload = {
        ...form,
        pickupLocation: lockedPickup,
        dropoffLocation: lockedDropoff,
        passengers: selectedVehicle.maxGuests,
        vehicleType: selectedVehicle.name,
        distanceKm: Number(routeMetrics.distanceKm) || 0,
        estimatedDuration: routeMetrics.estimatedDuration || '',
        customCharge: '',
      };
      const { data } = await api.post('/concierge/front-desk', payload);
      if (data?.request) {
        setRequests((prev) => [data.request, ...prev]);
      }
      showToast(data?.message || 'Concierge request logged.');
      setModalOpen(false);
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not log request');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id, nextStatus, extraDriver) => {
    setUpdatingId(id);
    try {
      const payload = { status: nextStatus };
      if (extraDriver !== undefined) payload.driverDetails = extraDriver;
      const { data } = await api.patch(`/concierge/${id}`, payload);
      if (data?.request) {
        setRequests((prev) => prev.map((r) => (r._id === id ? data.request : r)));
      }
      showToast(data?.message || `Updated to ${nextStatus}`);
      setDriverModalItem(null);
    } catch (err) {
      showToast(err.response?.data?.message || 'Status update failed');
    } finally {
      setUpdatingId('');
    }
  };

  const getGuestOptionLabel = (b) => {
    const g = b.guest || {};
    const name = `${g.firstName || ''} ${g.lastName || ''}`.trim() || g.name || 'Guest';
    const totalG = getBookingTotalGuests(b);
    return `Room #${b.room?.roomNumber || '—'} (${b.room?.type || 'Suite'}) — ${name} • ${totalG} ${
      totalG === 1 ? 'Guest' : 'Guests'
    } [${b.bookingCode} • ${b.status}]`;
  };

  return (
    <div className={styles.pageWrap}>
      {/* Page Header */}
      <header className={styles.pageHeader}>
        <div>
          <div className={styles.eyebrow}>
            <span className={styles.eyebrowLine} />
            <span>FRONT DESK &amp; GUEST CONCIERGE</span>
          </div>
          <h1 className={styles.pageTitle}>
            Concierge <span>Services</span>
          </h1>
          <p className={styles.pageSub}>
            Manage guest wake-up calls and per-KM chauffeur transfers with live route distances —
            or log direct front-desk requests for walk-in and in-house guests.
          </p>
        </div>

        <button
          type="button"
          className={styles.primaryBtn}
          onClick={() => setModalOpen(true)}
        >
          <Plus size={16} />
          <span>Log Front-Desk Request</span>
        </button>
      </header>

      {/* KPI Strip */}
      <section className={styles.statsStrip}>
        <div className={styles.statCell}>
          <div>
            <div className={styles.statLabel}>Scheduled Wake-Up Calls</div>
            <div className={styles.statValue}>{kpis.activeWakeUps}</div>
          </div>
          <div className={styles.statIconTeal}>
            <AlarmClock size={20} />
          </div>
        </div>

        <div className={styles.statCell}>
          <div>
            <div className={styles.statLabel}>Active Transfers</div>
            <div className={styles.statValue}>{kpis.pendingTransport}</div>
          </div>
          <div className={styles.statIconGold}>
            <Car size={20} />
          </div>
        </div>

        <div className={styles.statCell}>
          <div>
            <div className={styles.statLabel}>Completed Services</div>
            <div className={styles.statValue}>{kpis.completedToday}</div>
          </div>
          <div className={styles.statIconNavy}>
            <CheckCircle2 size={20} />
          </div>
        </div>

        <div className={styles.statCell}>
          <div>
            <div className={styles.statLabel}>Folio Transfer Revenue</div>
            <div className={styles.statValue}>PKR {kpis.folioRevenue.toLocaleString()}</div>
          </div>
          <div className={styles.statIconGold}>
            <ShieldCheck size={20} />
          </div>
        </div>
      </section>

      {/* Directory Table Card */}
      <section className={styles.directoryCard}>
        <div className={styles.directoryHeader}>
          <div className={styles.directoryTitleGroup}>
            <h2 className={styles.directoryTitle}>Service Queue</h2>
            <span className={styles.recordCountBadge}>{filteredRequests.length} Records</span>
          </div>

          <div className={styles.controlsRight}>
            <div className={styles.typePills}>
              {['All', 'Wake-Up Call', 'Transportation'].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={typeFilter === t ? styles.pillActive : styles.pill}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className={styles.searchWrap}>
              <Search size={15} className={styles.searchIcon} />
              <input
                type="text"
                className={styles.searchInput}
                placeholder="Search guest, room #, car, code..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className={styles.tabsRow}>
          {['All', 'Pending', 'Scheduled', 'Confirmed', 'Completed', 'Cancelled'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={statusFilter === st ? styles.tabActive : styles.tab}
            >
              {st}
            </button>
          ))}
        </div>

        <div className={styles.tableScroll}>
          <table className={styles.dataTable}>
            <thead>
              <tr>
                <th>Ref / Source</th>
                <th>Guest &amp; Suite</th>
                <th>Service Type</th>
                <th>Schedule &amp; Route Details</th>
                <th>Folio Charge</th>
                <th>Status</th>
                <th>Front-Desk Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className={styles.emptyRow}>
                    Loading concierge queue...
                  </td>
                </tr>
              ) : filteredRequests.length === 0 ? (
                <tr>
                  <td colSpan={7} className={styles.emptyRow}>
                    No concierge requests found for the selected filter.
                  </td>
                </tr>
              ) : (
                filteredRequests.map((item) => {
                  const isWakeUp = item.serviceType === 'Wake-Up Call';
                  const hasDistance = Number(item.distanceKm) > 0;

                  return (
                    <tr key={item._id}>
                      <td>
                        <div className={styles.codeBadge}>{item.requestCode}</div>
                        <div className={styles.subText}>
                          Via: <strong>{item.requestedBy}</strong>
                        </div>
                      </td>

                      <td>
                        <div className={styles.guestTitle}>{item.guestName}</div>
                        <div className={styles.subText}>
                          Room <strong>#{item.room?.roomNumber || '—'}</strong> •{' '}
                          {item.booking?.bookingCode}
                        </div>
                      </td>

                      <td>
                        <span
                          className={
                            isWakeUp ? styles.serviceChipTeal : styles.serviceChipGold
                          }
                        >
                          {isWakeUp ? <AlarmClock size={13} /> : <Car size={13} />}
                          {item.serviceType}
                        </span>
                      </td>

                      <td>
                        {isWakeUp ? (
                          <>
                            <div className={styles.mainDetail}>
                              {formatDateOnly(item.wakeUpDate)} at{' '}
                              <strong>{item.wakeUpTime}</strong>
                            </div>
                            <div className={styles.subText}>Mode: {item.callMode}</div>
                          </>
                        ) : (
                          <>
                            <div className={styles.mainDetail}>
                              {item.tripType} • <strong>{item.vehicleType}</strong> (
                              {item.passengerCapacityLabel || `Up to ${item.passengers || 3} Guests`}
                              )
                            </div>
                            <div className={styles.subText}>
                              {formatDateTime(item.scheduledDateTime)} | {item.pickupLocation} →{' '}
                              {item.dropoffLocation}
                            </div>
                            {hasDistance && (
                              <div className={styles.routeMetaLine}>
                                <Route size={12} />
                                <span>
                                  <strong>{Number(item.distanceKm).toFixed(1)} km</strong>
                                  {item.estimatedDuration ? ` (${item.estimatedDuration})` : ''}
                                  {Number(item.ratePerKm) > 0
                                    ? ` • PKR ${Number(item.ratePerKm).toLocaleString()}/km`
                                    : ''}
                                </span>
                              </div>
                            )}
                            {item.flightNumber && (
                              <div className={styles.subText}>
                                Flight: <strong>{item.flightNumber}</strong>
                              </div>
                            )}
                            {item.driverDetails && (
                              <div className={styles.driverTag}>
                                Driver: {item.driverDetails}
                              </div>
                            )}
                          </>
                        )}
                        {item.notes && <div className={styles.noteText}>Note: {item.notes}</div>}
                      </td>

                      <td>
                        {Number(item.charges) > 0 ? (
                          <>
                            <div className={styles.amountText}>
                              PKR {Number(item.charges).toLocaleString()}
                            </div>
                            <div
                              className={
                                item.billedToFolio ? styles.billedYes : styles.billedPending
                              }
                            >
                              {item.billedToFolio ? '✓ Billed to Folio' : 'Pending Confirm'}
                            </div>
                          </>
                        ) : (
                          <span className={styles.freeLabel}>Complimentary</span>
                        )}
                      </td>

                      <td>
                        <span
                          className={
                            item.status === 'Completed' || item.status === 'Confirmed'
                              ? styles.badgeSuccess
                              : item.status === 'Cancelled'
                              ? styles.badgeDanger
                              : styles.badgeWarn
                          }
                        >
                          {item.status}
                        </span>
                      </td>

                      <td>
                        <div className={styles.actionGroup}>
                          {isWakeUp && item.status === 'Scheduled' && (
                            <>
                              <button
                                type="button"
                                disabled={updatingId === item._id}
                                onClick={() => handleStatusChange(item._id, 'Completed')}
                                className={styles.tealActionBtn}
                              >
                                <PhoneCall size={13} /> Mark Called
                              </button>
                              <button
                                type="button"
                                disabled={updatingId === item._id}
                                onClick={() => handleStatusChange(item._id, 'Cancelled')}
                                className={styles.cancelIconBtn}
                                title="Cancel"
                              >
                                <XCircle size={14} />
                              </button>
                            </>
                          )}

                          {!isWakeUp && item.status === 'Pending' && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setDriverModalItem(item);
                                  setDriverText(item.driverDetails || '');
                                }}
                                className={styles.tealActionBtn}
                              >
                                <UserCheck size={13} /> Confirm &amp; Bill
                              </button>
                              <button
                                type="button"
                                disabled={updatingId === item._id}
                                onClick={() => handleStatusChange(item._id, 'Cancelled')}
                                className={styles.cancelIconBtn}
                                title="Decline / Cancel"
                              >
                                <XCircle size={14} />
                              </button>
                            </>
                          )}

                          {!isWakeUp && item.status === 'Confirmed' && (
                            <>
                              <button
                                type="button"
                                disabled={updatingId === item._id}
                                onClick={() => handleStatusChange(item._id, 'Completed')}
                                className={styles.navyActionBtn}
                              >
                                <CheckCircle2 size={13} /> Complete Trip
                              </button>
                              <button
                                type="button"
                                disabled={updatingId === item._id}
                                onClick={() => handleStatusChange(item._id, 'Cancelled')}
                                className={styles.cancelIconBtn}
                                title="Cancel & Refund Folio"
                              >
                                <XCircle size={14} />
                              </button>
                            </>
                          )}

                          {['Completed', 'Cancelled'].includes(item.status) && (
                            <span className={styles.closedText}>Closed</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* ==================== MODAL 1: FRONT-DESK / WALK-IN ENTRY ==================== */}
      {modalOpen && (
        <div className={styles.modalOverlay} onClick={() => setModalOpen(false)}>
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div>
                <span className={styles.modalEyebrow}>RECEPTIONIST ENTRY</span>
                <h3>Log Wake-Up Call or Transfer</h3>
              </div>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateFrontDesk} autoComplete="off">
              <div className={styles.modalField}>
                <label>Select In-House / Reserved Guest &amp; Room</label>
                <select
                  value={form.bookingId}
                  onChange={(e) => handleBookingSelect(e.target.value)}
                  required
                >
                  <option value="">-- Choose Active Booking --</option>
                  {activeBookings.map((b) => (
                    <option key={b._id} value={b._id}>
                      {getGuestOptionLabel(b)}
                    </option>
                  ))}
                </select>
              </div>

              <div className={styles.modalField}>
                <label>Service Category</label>
                <div className={styles.modeToggle}>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, serviceType: 'Wake-Up Call' })}
                    className={
                      form.serviceType === 'Wake-Up Call'
                        ? styles.modeToggleActive
                        : styles.modeToggleBtn
                    }
                  >
                    <AlarmClock size={15} /> Wake-Up Call (Free)
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, serviceType: 'Transportation' })}
                    className={
                      form.serviceType === 'Transportation'
                        ? styles.modeToggleActive
                        : styles.modeToggleBtn
                    }
                  >
                    <Car size={15} /> Transportation (Per-KM Folio)
                  </button>
                </div>
              </div>

              {form.serviceType === 'Wake-Up Call' ? (
                <>
                  <div className={styles.modalGrid}>
                    <div className={styles.modalField}>
                      <label>Wake-Up Date</label>
                      <input
                        type="date"
                        value={form.wakeUpDate}
                        onChange={(e) => setForm({ ...form, wakeUpDate: e.target.value })}
                        required
                      />
                    </div>
                    <div className={styles.modalField}>
                      <label>Wake-Up Time</label>
                      <input
                        type="time"
                        value={form.wakeUpTime}
                        onChange={(e) => setForm({ ...form, wakeUpTime: e.target.value })}
                        required
                      />
                    </div>
                  </div>

                  <div className={styles.modalField}>
                    <label>Call Method</label>
                    <select
                      value={form.callMode}
                      onChange={(e) => setForm({ ...form, callMode: e.target.value })}
                    >
                      <option value="Room Intercom">Room Intercom</option>
                      <option value="Personal Phone">Personal Phone</option>
                      <option value="Intercom + 10m Snooze">Intercom + 10m Snooze</option>
                    </select>
                  </div>
                </>
              ) : (
                <>
                  <div className={styles.modalGrid}>
                    <div className={styles.modalField}>
                      <label>Transfer Type</label>
                      <select
                        value={form.tripType}
                        onChange={(e) => handleTripTypeChange(e.target.value)}
                      >
                        <option value="Airport Pickup">Airport Pickup</option>
                        <option value="Airport Drop-Off">Airport Drop-Off</option>
                        <option value="City Chauffeur">City Chauffeur</option>
                      </select>
                    </div>

                    <div className={styles.modalField}>
                      <label>Guests</label>
                      <select
                        value={selectedVehicle.maxGuests}
                        onChange={(e) =>
                          setForm({ ...form, passengers: Number(e.target.value) })
                        }
                        required
                      >
                        {sortedFleet.map((v) => (
                          <option key={v.id || v.name} value={v.maxGuests}>
                            {v.capacityLabel}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* CLEAN VEHICLE & PER-KM RATE READOUT */}
                  <div className={styles.modalField}>
                    <label>Vehicle</label>
                    <div className={styles.vehicleReadout}>
                      <span className={styles.vehicleReadoutLeft}>
                        <Car size={15} className={styles.vehicleReadoutIcon} />
                        <strong>{selectedVehicle.name}</strong>
                        <span className={styles.vehicleReadoutCap}>
                          ({selectedVehicle.capacityLabel})
                        </span>
                      </span>
                      <span className={styles.vehicleReadoutPrice}>
                        PKR {Number(selectedVehicle.ratePerKm || 0).toLocaleString()} / km
                      </span>
                    </div>
                  </div>

                  {/* PICKUP (FIXED) & DROP-OFF (FIXED FOR AIRPORT, SEARCHABLE FOR CITY) */}
                  <div className={styles.modalGrid}>
                    <div className={styles.modalField}>
                      <label>Pickup Location</label>
                      <input
                        type="text"
                        readOnly
                        tabIndex={-1}
                        value={form.pickupLocation}
                        className={styles.fixedInput}
                      />
                    </div>

                    <div className={styles.modalField} ref={dropoffWrapRef}>
                      <label>Drop-Off Destination</label>
                      {isDropoffEditable ? (
                        <div className={styles.autocompleteWrap}>
                          <input
                            type="text"
                            placeholder="Search destination in Karachi (e.g. DHA, Dolmen)..."
                            value={form.dropoffLocation}
                            onFocus={() => setSuggestOpen(true)}
                            onChange={(e) => handleDropoffInputChange(e.target.value)}
                            required
                          />
                          {suggestOpen && (
                            <div className={styles.suggestMenu}>
                              {searchingPlaces && suggestions.length === 0 ? (
                                <div className={styles.suggestEmpty}>
                                  <Loader2 size={13} className={styles.spin} /> Searching
                                  Karachi...
                                </div>
                              ) : suggestions.length === 0 ? (
                                <div className={styles.suggestEmpty}>No matching place found</div>
                              ) : (
                                suggestions.map((place) => (
                                  <button
                                    key={place.id}
                                    type="button"
                                    className={styles.suggestItem}
                                    onMouseDown={(e) => {
                                      e.preventDefault();
                                      handleSelectDropoffSuggestion(place);
                                    }}
                                  >
                                    <MapPin size={13} className={styles.suggestPin} />
                                    <span className={styles.suggestText}>
                                      <strong>{place.name}</strong>
                                      <small>{place.area}</small>
                                    </span>
                                  </button>
                                ))
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        <input
                          type="text"
                          readOnly
                          tabIndex={-1}
                          value={form.dropoffLocation}
                          className={styles.fixedInput}
                        />
                      )}
                    </div>
                  </div>

                  {/* LIVE ROUTE DISTANCE, FARE CALCULATION & INTERACTIVE MAP */}
                  <div className={styles.routePreviewCard}>
                    <div className={styles.routeStatsBar}>
                      <div className={styles.routeStatGroup}>
                        <span className={styles.routeStatChip}>
                          <Navigation size={13} />
                          {routeMetrics.calculating ? (
                            'Calculating route...'
                          ) : routeMetrics.distanceKm > 0 ? (
                            <strong>{Number(routeMetrics.distanceKm).toFixed(1)} km</strong>
                          ) : (
                            'Select destination'
                          )}
                        </span>

                        {routeMetrics.distanceKm > 0 && (
                          <span className={styles.routeStatChipSoft}>
                            <Clock size={12} /> {routeMetrics.estimatedDuration}
                          </span>
                        )}
                      </div>

                      <div className={styles.routeFareRight}>
                        {routeMetrics.distanceKm > 0 ? (
                          <>
                            <span className={styles.routeFormula}>
                              {Number(routeMetrics.distanceKm).toFixed(1)} km × PKR{' '}
                              {Number(selectedVehicle.ratePerKm).toLocaleString()}
                            </span>
                            <strong className={styles.routeTotalAmt}>
                              PKR {calculatedFare.toLocaleString()}
                            </strong>
                          </>
                        ) : (
                          <span className={styles.routeFormula}>Pick destination for live fare</span>
                        )}
                      </div>
                    </div>

                    <div className={styles.routeMapToolbar}>
                      <button
                        type="button"
                        className={styles.mapToggleBtn}
                        onClick={() => setShowMapPreview((prev) => !prev)}
                      >
                        <MapPin size={12} />
                        {showMapPreview ? 'Hide Route Map' : 'Show Live Route Map'}
                      </button>

                      {form.pickupLocation && form.dropoffLocation && (
                        <a
                          href={mapExternalUrl}
                          target="_blank"
                          rel="noreferrer"
                          className={styles.mapExternalLink}
                        >
                          Open in Google Maps <ExternalLink size={12} />
                        </a>
                      )}
                    </div>

                    {showMapPreview && (
                      <InlineDraggableMap
                        pickup={pickupPlace}
                        dropoff={dropoffPlace}
                        routeCoords={routeMetrics.routeCoords}
                        allowDropoffPick={isDropoffEditable}
                        onPickDropoff={handleMapPickDropoff}
                      />
                    )}
                  </div>

                  <div className={styles.modalGrid}>
                    <div className={styles.modalField}>
                      <label>Pickup Date &amp; Time</label>
                      <input
                        type="datetime-local"
                        value={form.scheduledDateTime}
                        onChange={(e) =>
                          setForm({ ...form, scheduledDateTime: e.target.value })
                        }
                        required
                      />
                    </div>
                    <div className={styles.modalField}>
                      <label>Calculated Folio Fare (PKR)</label>
                      <input
                        type="text"
                        readOnly
                        tabIndex={-1}
                        value={
                          calculatedFare > 0
                            ? `PKR ${calculatedFare.toLocaleString()}`
                            : 'Select destination first'
                        }
                        className={styles.fixedInput}
                      />
                    </div>
                  </div>

                  <div className={styles.modalGrid}>
                    <div className={styles.modalField}>
                      <label>Flight Number (Optional)</label>
                      <input
                        type="text"
                        placeholder="e.g., PK-304"
                        value={form.flightNumber}
                        onChange={(e) => setForm({ ...form, flightNumber: e.target.value })}
                      />
                    </div>
                    <div className={styles.modalField}>
                      <label>Assigned Chauffeur / Car Plate</label>
                      <input
                        type="text"
                        placeholder="e.g., Tariq • Toyota Camry (ABC-123)"
                        value={form.driverDetails}
                        onChange={(e) => setForm({ ...form, driverDetails: e.target.value })}
                      />
                    </div>
                  </div>
                </>
              )}

              <div className={styles.modalField}>
                <label>Front-Desk Notes (Optional)</label>
                <input
                  type="text"
                  placeholder="Any special instruction requested by guest at reception..."
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </div>

              <button type="submit" disabled={saving} className={styles.primaryBtnFull}>
                {saving ? (
                  <>
                    <Loader2 size={16} className={styles.spin} /> Saving...
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={16} />
                    {form.serviceType === 'Transportation' && calculatedFare > 0
                      ? `Confirm & Bill PKR ${calculatedFare.toLocaleString()}`
                      : 'Confirm & Save Request'}
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL 2: CONFIRM & ASSIGN DRIVER ==================== */}
      {driverModalItem && (
        <div className={styles.modalOverlay} onClick={() => setDriverModalItem(null)}>
          <div className={styles.smallModalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div>
                <span className={styles.modalEyebrow}>DISPATCH CHAUFFEUR</span>
                <h3>Confirm {driverModalItem.requestCode}</h3>
              </div>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setDriverModalItem(null)}
              >
                <X size={18} />
              </button>
            </div>

            <p className={styles.confirmCopy}>
              Confirming this <strong>{driverModalItem.vehicleType}</strong> transfer
              {Number(driverModalItem.distanceKm) > 0
                ? ` (${Number(driverModalItem.distanceKm).toFixed(1)} km @ PKR ${Number(
                    driverModalItem.ratePerKm || 0
                  ).toLocaleString()}/km)`
                : ''}{' '}
              will automatically add{' '}
              <strong>PKR {Number(driverModalItem.charges).toLocaleString()}</strong> to Room #
              {driverModalItem.room?.roomNumber}&apos;s invoice folio.
            </p>

            <div className={styles.modalField}>
              <label>Chauffeur Name &amp; Vehicle Details (Optional)</label>
              <input
                type="text"
                placeholder="e.g., Kamran Ahmed • Black Prado (BKA-908)"
                value={driverText}
                onChange={(e) => setDriverText(e.target.value)}
              />
            </div>

            <button
              type="button"
              disabled={updatingId === driverModalItem._id}
              onClick={() =>
                handleStatusChange(driverModalItem._id, 'Confirmed', driverText)
              }
              className={styles.primaryBtnFull}
            >
              {updatingId === driverModalItem._id ? (
                <>
                  <Loader2 size={16} className={styles.spin} /> Confirming &amp; Billing...
                </>
              ) : (
                <>
                  <CheckCircle2 size={16} /> Confirm Transfer &amp; Add to Folio
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {toast && <div className={styles.toastBanner}>{toast}</div>}
    </div>
  );
}
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  AlarmClock,
  Car,
  CheckCircle2,
  Clock,
  MapPin,
  Plane,
  Users,
  XCircle,
  Loader2,
  Sparkles,
  ArrowRight,
  Calendar,
  Info,
  History,
  Navigation,
  ExternalLink,
  Route,
  PhoneCall,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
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
import styles from './GuestConciergeHub.module.css';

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
  if (window.L && document.getElementById('lux-leaflet-css')) {
    return Promise.resolve(window.L);
  }
  if (window.__luxLeafletPromise) return window.__luxLeafletPromise;

  window.__luxLeafletPromise = new Promise((resolve) => {
    const cssReady = new Promise((resCss) => {
      const existing = document.getElementById('lux-leaflet-css');
      if (existing) {
        resCss();
        return;
      }
      const link = document.createElement('link');
      link.id = 'lux-leaflet-css';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      link.onload = () => resCss();
      link.onerror = () => resCss();
      document.head.appendChild(link);
    });

    const jsReady = new Promise((resJs) => {
      if (window.L) {
        resJs(window.L);
        return;
      }
      const injectScript = (src, fallbackSrc) => {
        const script = document.createElement('script');
        script.src = src;
        script.async = true;
        script.onload = () => resJs(window.L || null);
        script.onerror = () => {
          if (fallbackSrc) injectScript(fallbackSrc, null);
          else resJs(null);
        };
        document.body.appendChild(script);
      };

      injectScript(
        'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
        'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js'
      );
    });

    Promise.all([cssReady, jsReady]).then(([, L]) => resolve(L));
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
  const fitPointsRef = useRef([]);
  const allowPickRef = useRef(allowDropoffPick);
  const onPickRef = useRef(onPickDropoff);
  const [mapReady, setMapReady] = useState(false);

  allowPickRef.current = allowDropoffPick;
  onPickRef.current = onPickDropoff;

  const fitMapCleanly = () => {
    const L = window.L;
    const map = mapRef.current;
    const el = containerRef.current;
    if (!L || !map || !el) return;
    if (el.clientWidth < 120 || el.clientHeight < 120) return;

    map.invalidateSize(false);
    const pts = fitPointsRef.current;
    if (pts.length >= 2) {
      const bounds = L.latLngBounds(pts);
      map.fitBounds(bounds, {
        padding: [28, 28],
        maxZoom: 14,
        animate: false,
      });
      if (map.getZoom() < 11) {
        map.setView(bounds.getCenter(), 11, { animate: false });
      }
    } else if (pts.length === 1) {
      map.setView(pts[0], 13, { animate: false });
    }
  };

  useEffect(() => {
    let mounted = true;
    let resizeObs = null;

    loadLeaflet().then((L) => {
      if (!mounted || !L || !containerRef.current || mapRef.current) return;

      const map = L.map(containerRef.current, {
        center: [24.86, 67.08],
        zoom: 12,
        dragging: true,
        scrollWheelZoom: true,
        zoomControl: true,
        attributionControl: false,
      });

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

      if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
        resizeObs = new ResizeObserver(() => {
          if (mapRef.current) mapRef.current.invalidateSize(false);
        });
        resizeObs.observe(containerRef.current);
      }
    });

    return () => {
      mounted = false;
      if (resizeObs) resizeObs.disconnect();
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        layerGroupRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const L = window.L;
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!mapReady || !L || !map || !group) return;

    group.clearLayers();

    const makePinIcon = (bg, border, label) =>
      L.divIcon({
        className: 'lux-custom-map-pin',
        html: `<div style="width:28px;height:28px;border-radius:50%;background:${bg};border:3px solid ${border};box-shadow:0 4px 14px rgba(11,22,30,0.42);color:#ffffff;font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center;font-family:'Plus Jakarta Sans',sans-serif;">${label}</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

    const pts = [];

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

      routeCoords.forEach((pt) => pts.push(pt));
    }

    if (pickup && typeof pickup.lat === 'number' && typeof pickup.lon === 'number') {
      pts.push([pickup.lat, pickup.lon]);
      L.marker([pickup.lat, pickup.lon], {
        icon: makePinIcon('#0c907e', '#ffffff', 'A'),
        draggable: false,
        zIndexOffset: 500,
      })
        .bindTooltip(`Pickup: ${pickup.name}`, { direction: 'top', offset: [0, -14] })
        .addTo(group);
    }

    if (dropoff && typeof dropoff.lat === 'number' && typeof dropoff.lon === 'number') {
      pts.push([dropoff.lat, dropoff.lon]);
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

    fitPointsRef.current = pts;
    fitMapCleanly();
    const t = setTimeout(fitMapCleanly, 220);
    return () => clearTimeout(t);
  }, [mapReady, pickup, dropoff, routeCoords, allowDropoffPick]);

  return (
    <div className={styles.mapFrameWrap}>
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

export default function GuestConciergeHub({ bookings = [], onNotify, onBillingUpdated }) {
  const navigate = useNavigate();

  const [requests, setRequests] = useState([]);
  const [fleet, setFleet] = useState(DEFAULT_PER_KM_FLEET);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [cancellingId, setCancellingId] = useState('');
  const [historyFilter, setHistoryFilter] = useState('All');
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [showMapPreview, setShowMapPreview] = useState(true);

  const sortedFleet = useMemo(() => buildSortedFleet(fleet), [fleet]);

  const activeStays = useMemo(
    () => (bookings || []).filter((b) => ['Checked-In', 'Reserved'].includes(b.status)),
    [bookings]
  );

  const [selectedBookingId, setSelectedBookingId] = useState('');
  const [serviceTab, setServiceTab] = useState('Transportation');

  const [wakeForm, setWakeForm] = useState({
    wakeUpDate: new Date().toISOString().split('T')[0],
    wakeUpTime: '07:00',
    callMode: 'Room Intercom',
    notes: '',
  });

  const [transferForm, setTransferForm] = useState({
    tripType: 'Airport Pickup',
    pickupLocation: AIRPORT_LOCATION.name,
    dropoffLocation: HOTEL_LOCATION.name,
    flightNumber: '',
    passengers: 3,
    scheduledDateTime: '',
    notes: '',
  });

  const [pickupPlace, setPickupPlace] = useState(AIRPORT_LOCATION);
  const [dropoffPlace, setDropoffPlace] = useState(HOTEL_LOCATION);
  const [routeMetrics, setRouteMetrics] = useState({
    distanceKm: AIRPORT_LOCATION.defaultDistanceKm,
    estimatedDuration: AIRPORT_LOCATION.defaultDuration,
    routeCoords: [...AIRPORT_ROAD_FALLBACK].reverse(),
    calculating: false,
  });

  const [suggestOpen, setSuggestOpen] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [searchingPlaces, setSearchingPlaces] = useState(false);
  const dropoffWrapRef = useRef(null);

  const isCityChauffeur = transferForm.tripType === 'City Chauffeur';
  const isDropoffEditable = isCityChauffeur;

  useEffect(() => {
    if (activeStays.length === 0) {
      setSelectedBookingId('');
      return;
    }

    const currentStillValid = activeStays.find((b) => b._id === selectedBookingId);
    const preferred =
      currentStillValid ||
      activeStays.find((b) => b.status === 'Checked-In') ||
      activeStays[0];

    if (preferred) {
      const matched = pickVehicleForGuests(getBookingTotalGuests(preferred), sortedFleet);
      setSelectedBookingId(preferred._id);
      setTransferForm((prev) => ({
        ...prev,
        passengers: matched.maxGuests,
      }));
    }
  }, [activeStays, sortedFleet]);

  const fetchMyRequests = async () => {
    try {
      setLoading(true);
      const { data } = await api.get('/concierge/my');
      setRequests(data?.requests || []);
      if (Array.isArray(data?.fleet) && data.fleet.length > 0) {
        setFleet(data.fleet);
      }
    } catch (err) {
      if (onNotify) {
        onNotify(err.response?.data?.message || 'Failed to load concierge history', 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMyRequests();
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropoffWrapRef.current && !dropoffWrapRef.current.contains(e.target)) {
        setSuggestOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (serviceTab !== 'Transportation' || !isCityChauffeur || !suggestOpen) return;

    const query = transferForm.dropoffLocation;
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
  }, [serviceTab, isCityChauffeur, suggestOpen, transferForm.dropoffLocation]);

  useEffect(() => {
    if (serviceTab !== 'Transportation') return;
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
  }, [serviceTab, pickupPlace, dropoffPlace]);

  const selectedBooking = useMemo(
    () => activeStays.find((b) => b._id === selectedBookingId) || activeStays[0] || null,
    [activeStays, selectedBookingId]
  );

  const isSelectedCheckedIn = selectedBooking?.status === 'Checked-In';

  const selectedVehicle = useMemo(
    () => pickVehicleForGuests(transferForm.passengers, sortedFleet),
    [transferForm.passengers, sortedFleet]
  );

  const calculatedFare = useMemo(
    () => calculateTransferFare(routeMetrics.distanceKm, selectedVehicle.ratePerKm),
    [routeMetrics.distanceKm, selectedVehicle.ratePerKm]
  );

  const mapExternalUrl = useMemo(
    () =>
      buildGoogleMapsExternalUrl(
        pickupPlace?.query || transferForm.pickupLocation,
        dropoffPlace?.query || transferForm.dropoffLocation
      ),
    [pickupPlace, dropoffPlace, transferForm.pickupLocation, transferForm.dropoffLocation]
  );

  const handleStayChange = (nextId) => {
    setSelectedBookingId(nextId);
    const chosen = activeStays.find((b) => b._id === nextId);
    if (chosen) {
      const matched = pickVehicleForGuests(getBookingTotalGuests(chosen), sortedFleet);
      setTransferForm((prev) => ({
        ...prev,
        passengers: matched.maxGuests,
      }));
    }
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
      setTransferForm((prev) => ({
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
      setTransferForm((prev) => ({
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
      setTransferForm((prev) => ({
        ...prev,
        tripType: nextTrip,
        pickupLocation: HOTEL_LOCATION.name,
        dropoffLocation: '',
      }));
    }
  };

  const handleSelectDropoffSuggestion = (place) => {
    setDropoffPlace(place);
    setTransferForm((prev) => ({ ...prev, dropoffLocation: place.name }));
    setSuggestOpen(false);
  };

  const handleDropoffInputChange = (value) => {
    if (!isDropoffEditable) return;
    setTransferForm((prev) => ({ ...prev, dropoffLocation: value }));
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
    setTransferForm((prev) => ({ ...prev, dropoffLocation: resolved.name }));
  };

  const handleSubmitWakeUp = async (e) => {
    e.preventDefault();
    if (!selectedBooking) return;

    setSubmitting(true);
    try {
      const { data } = await api.post('/concierge/my', {
        bookingId: selectedBooking._id,
        serviceType: 'Wake-Up Call',
        ...wakeForm,
      });
      if (data?.request) {
        setRequests((prev) => [data.request, ...prev]);
      }
      setWakeForm((prev) => ({ ...prev, notes: '' }));
      if (onNotify) onNotify(data?.message || 'Wake-up call scheduled!', 'success');
    } catch (err) {
      if (onNotify) {
        onNotify(err.response?.data?.message || 'Could not schedule wake-up call', 'error');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitTransfer = async (e) => {
    e.preventDefault();
    if (!selectedBooking) return;

    if (Number(routeMetrics.distanceKm) <= 0) {
      if (onNotify) {
        onNotify(
          'Please select a destination from suggestions or click on the map to calculate route KM & fare.',
          'error'
        );
      }
      return;
    }

    setSubmitting(true);
    try {
      const lockedPickup =
        transferForm.tripType === 'Airport Pickup' ? AIRPORT_LOCATION.name : HOTEL_LOCATION.name;
      const lockedDropoff =
        transferForm.tripType === 'Airport Pickup'
          ? HOTEL_LOCATION.name
          : transferForm.tripType === 'Airport Drop-Off'
          ? AIRPORT_LOCATION.name
          : transferForm.dropoffLocation;

      const { data } = await api.post('/concierge/my', {
        bookingId: selectedBooking._id,
        serviceType: 'Transportation',
        ...transferForm,
        pickupLocation: lockedPickup,
        dropoffLocation: lockedDropoff,
        passengers: selectedVehicle.maxGuests,
        vehicleType: selectedVehicle.name,
        distanceKm: Number(routeMetrics.distanceKm) || 0,
        estimatedDuration: routeMetrics.estimatedDuration || '',
      });
      if (data?.request) {
        setRequests((prev) => [data.request, ...prev]);
      }
      setTransferForm((prev) => ({
        ...prev,
        flightNumber: '',
        scheduledDateTime: '',
        notes: '',
      }));
      if (onNotify) onNotify(data?.message || 'Transfer request submitted!', 'success');
      if (onBillingUpdated) onBillingUpdated();
    } catch (err) {
      if (onNotify) {
        onNotify(err.response?.data?.message || 'Could not request transfer', 'error');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelRequest = async (reqItem) => {
    if (!window.confirm(`Cancel request ${reqItem.requestCode}?`)) return;
    setCancellingId(reqItem._id);
    try {
      const { data } = await api.patch(`/concierge/my/${reqItem._id}/cancel`);
      setRequests((prev) =>
        prev.map((r) => (r._id === reqItem._id ? { ...r, status: 'Cancelled' } : r))
      );
      if (onNotify) onNotify(data?.message || 'Request cancelled.', 'success');
    } catch (err) {
      if (onNotify) onNotify(err.response?.data?.message || 'Cancellation failed', 'error');
    } finally {
      setCancellingId('');
    }
  };

  const filteredHistory = useMemo(() => {
    if (historyFilter === 'All') return requests;
    return requests.filter((r) => r.serviceType === historyFilter);
  }, [requests, historyFilter]);

  const visibleHistory = showAllHistory ? filteredHistory : filteredHistory.slice(0, 6);

  return (
    <div className={styles.hubWrap}>
      {/* ==================== TOP HEADER + 2-COLUMN SPLIT WORKSPACE ==================== */}
      {activeStays.length > 0 ? (
        <section className={styles.workspaceCard}>
          <div className={styles.workspaceHeader}>
            <div>
              <span className={styles.eyebrow}>24/7 PRIVATE CONCIERGE DESK</span>
              <h2 className={styles.cardTitle}>Chauffeur &amp; Concierge Services</h2>
              <p className={styles.cardSub}>
                Book a private airport or city chauffeur with live Karachi road fares, or schedule
                a complimentary wake-up call.
              </p>
            </div>

            <div className={styles.serviceSwitch}>
              <button
                type="button"
                onClick={() => setServiceTab('Transportation')}
                className={
                  serviceTab === 'Transportation' ? styles.switchBtnActive : styles.switchBtn
                }
              >
                <Car size={15} /> Transportation
              </button>
              <button
                type="button"
                onClick={() => setServiceTab('Wake-Up Call')}
                className={
                  serviceTab === 'Wake-Up Call' ? styles.switchBtnActive : styles.switchBtn
                }
              >
                <AlarmClock size={15} /> Wake-Up Call (Free)
              </button>
            </div>
          </div>

          <div className={styles.splitGrid}>
            {/* ==================== LEFT PANEL: CLEAN COMPACT FORM ==================== */}
            <div className={styles.leftPanel}>
              <div className={styles.panelSectionLabel}>
                {serviceTab === 'Transportation'
                  ? '1. Transfer Booking Details'
                  : '1. Wake-Up Call Details'}
              </div>

              <div className={styles.fieldGroup}>
                <label>Active / Upcoming Reservation</label>
                <select
                  value={selectedBooking?._id || ''}
                  onChange={(e) => handleStayChange(e.target.value)}
                >
                  {activeStays.map((b) => {
                    const gCount = getBookingTotalGuests(b);
                    return (
                      <option key={b._id} value={b._id}>
                        Room #{b.room?.roomNumber || '—'} ({b.room?.type || 'Suite'}) —{' '}
                        {b.bookingCode} • {gCount} {gCount === 1 ? 'Guest' : 'Guests'} ({b.status})
                      </option>
                    );
                  })}
                </select>
              </div>

              {serviceTab === 'Transportation' ? (
                <form
                  onSubmit={handleSubmitTransfer}
                  className={styles.formBody}
                  autoComplete="off"
                >
                  <div className={styles.grid2}>
                    <div className={styles.fieldGroup}>
                      <label>Transfer Type</label>
                      <select
                        value={transferForm.tripType}
                        onChange={(e) => handleTripTypeChange(e.target.value)}
                      >
                        <option value="Airport Pickup">Airport Pickup</option>
                        <option value="Airport Drop-Off">Airport Drop-Off</option>
                        <option value="City Chauffeur">City Chauffeur</option>
                      </select>
                    </div>

                    <div className={styles.fieldGroup}>
                      <label>
                        <Users size={12} /> Guests
                      </label>
                      <select
                        value={selectedVehicle.maxGuests}
                        onChange={(e) =>
                          setTransferForm({
                            ...transferForm,
                            passengers: Number(e.target.value),
                          })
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

                  {/* LIGHT TEAL-GREEN MATCHED VEHICLE READOUT (MATCHING ADMIN FORM) */}
                  <div className={styles.fieldGroup}>
                    <label>
                      <Car size={12} /> Vehicle
                    </label>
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

                  <div className={styles.fieldGroup}>
                    <label>
                      <MapPin size={12} /> Pickup Location
                    </label>
                    <input
                      type="text"
                      readOnly
                      tabIndex={-1}
                      value={transferForm.pickupLocation}
                      className={styles.fixedInput}
                    />
                  </div>

                  <div className={styles.fieldGroup} ref={dropoffWrapRef}>
                    <label>
                      <MapPin size={12} /> Drop-Off Destination
                    </label>
                    {isDropoffEditable ? (
                      <div className={styles.autocompleteWrap}>
                        <input
                          type="text"
                          required
                          placeholder="Search destination in Karachi (e.g. Dolmen, DHA, Saddar)..."
                          value={transferForm.dropoffLocation}
                          onFocus={() => setSuggestOpen(true)}
                          onChange={(e) => handleDropoffInputChange(e.target.value)}
                        />
                        {suggestOpen && (
                          <div className={styles.suggestMenu}>
                            {searchingPlaces && suggestions.length === 0 ? (
                              <div className={styles.suggestEmpty}>
                                <Loader2 size={13} className={styles.spin} /> Searching Karachi...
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
                        value={transferForm.dropoffLocation}
                        className={styles.fixedInput}
                      />
                    )}
                  </div>

                  <div className={styles.grid2}>
                    <div className={styles.fieldGroup}>
                      <label>
                        <Calendar size={12} /> Pickup Date &amp; Time
                      </label>
                      <input
                        type="datetime-local"
                        required
                        value={transferForm.scheduledDateTime}
                        onChange={(e) =>
                          setTransferForm({ ...transferForm, scheduledDateTime: e.target.value })
                        }
                      />
                    </div>

                    <div className={styles.fieldGroup}>
                      <label>
                        <Plane size={12} /> Flight Number (Optional)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g., PK-304"
                        value={transferForm.flightNumber}
                        onChange={(e) =>
                          setTransferForm({ ...transferForm, flightNumber: e.target.value })
                        }
                      />
                    </div>
                  </div>

                  <div className={styles.fieldGroup}>
                    <label>Special Instructions (Optional)</label>
                    <input
                      type="text"
                      placeholder="e.g., 2 large suitcases, child seat, arrival gate greeting..."
                      value={transferForm.notes}
                      onChange={(e) =>
                        setTransferForm({ ...transferForm, notes: e.target.value })
                      }
                    />
                  </div>

                  <div className={styles.formSubmitBlock}>
                    <button
                      type="submit"
                      disabled={submitting}
                      className={styles.tealSubmitBtnFull}
                    >
                      {submitting ? (
                        <>
                          <Loader2 size={16} className={styles.spin} /> Submitting Request...
                        </>
                      ) : (
                        <>
                          <CheckCircle2 size={16} />
                          {calculatedFare > 0
                            ? `Request ${selectedVehicle.name} • PKR ${calculatedFare.toLocaleString()}`
                            : `Request ${selectedVehicle.name}`}
                        </>
                      )}
                    </button>
                    <p className={styles.footerInfo}>
                      <Info size={13} /> Posted to your suite folio only after front-desk
                      confirmation.
                    </p>
                  </div>
                </form>
              ) : !isSelectedCheckedIn ? (
                <div className={styles.lockedWakeBanner}>
                  <AlarmClock size={22} />
                  <div>
                    <strong>Wake-Up Calls Unlock After Check-In</strong>
                    <p>
                      Reservation <strong>{selectedBooking?.bookingCode}</strong> is currently{' '}
                      <strong>Reserved</strong>. You can schedule complimentary wake-up calls once
                      checked in — meanwhile, airport transfers are available now.
                    </p>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmitWakeUp} className={styles.formBody}>
                  <div className={styles.grid2}>
                    <div className={styles.fieldGroup}>
                      <label>
                        <Calendar size={12} /> Wake-Up Date
                      </label>
                      <input
                        type="date"
                        required
                        value={wakeForm.wakeUpDate}
                        onChange={(e) => setWakeForm({ ...wakeForm, wakeUpDate: e.target.value })}
                      />
                    </div>

                    <div className={styles.fieldGroup}>
                      <label>
                        <Clock size={12} /> Wake-Up Time
                      </label>
                      <input
                        type="time"
                        required
                        value={wakeForm.wakeUpTime}
                        onChange={(e) => setWakeForm({ ...wakeForm, wakeUpTime: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className={styles.fieldGroup}>
                    <label>
                      <PhoneCall size={12} /> Call Delivery Method
                    </label>
                    <select
                      value={wakeForm.callMode}
                      onChange={(e) => setWakeForm({ ...wakeForm, callMode: e.target.value })}
                    >
                      <option value="Room Intercom">Room Intercom</option>
                      <option value="Personal Phone">Personal Phone</option>
                      <option value="Intercom + 10m Snooze">Intercom + 10m Snooze</option>
                    </select>
                  </div>

                  <div className={styles.fieldGroup}>
                    <label>Notes for Reception (Optional)</label>
                    <input
                      type="text"
                      placeholder="e.g., Send morning tea 15 minutes after wake-up call..."
                      value={wakeForm.notes}
                      onChange={(e) => setWakeForm({ ...wakeForm, notes: e.target.value })}
                    />
                  </div>

                  <div className={styles.formSubmitBlock}>
                    <button
                      type="submit"
                      disabled={submitting}
                      className={styles.tealSubmitBtnFull}
                    >
                      {submitting ? (
                        <>
                          <Loader2 size={16} className={styles.spin} /> Scheduling...
                        </>
                      ) : (
                        <>
                          <AlarmClock size={16} /> Schedule Complimentary Wake-Up Call
                        </>
                      )}
                    </button>
                    <p className={styles.footerInfo}>
                      <CheckCircle2 size={13} /> Complimentary five-star guest service — no charges
                      apply.
                    </p>
                  </div>
                </form>
              )}
            </div>

            {/* ==================== RIGHT PANEL: LIVE ROUTE MAP & FARE DETAILS ==================== */}
            <aside className={styles.rightPanel}>
              {serviceTab === 'Transportation' ? (
                <div className={styles.detailCard}>
                  <div className={styles.detailBanner}>
                    <div className={styles.detailVehicleInfo}>
                      <span className={styles.detailIconGold}>
                        <Car size={17} />
                      </span>
                      <div>
                        <span className={styles.detailEyebrow}>ASSIGNED CHAUFFEUR TIER</span>
                        <h3 className={styles.detailVehicleName}>{selectedVehicle.name}</h3>
                        <span className={styles.detailVehicleCap}>
                          {selectedVehicle.capacityLabel}
                        </span>
                      </div>
                    </div>

                    <div className={styles.detailRateBadge}>
                      <strong>PKR {Number(selectedVehicle.ratePerKm || 0).toLocaleString()}</strong>
                      <span>per km</span>
                    </div>
                  </div>

                  <div className={styles.mapBlock}>
                    <div className={styles.routeMapToolbar}>
                      <button
                        type="button"
                        className={styles.mapToggleBtn}
                        onClick={() => setShowMapPreview((prev) => !prev)}
                      >
                        <MapPin size={13} />
                        {showMapPreview ? 'Hide Route Map' : 'Show Route Map'}
                      </button>

                      {transferForm.pickupLocation && transferForm.dropoffLocation && (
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

                  <div className={styles.detailBreakdown}>
                    <div className={styles.routeTimeline}>
                      <div className={styles.routeStop}>
                        <span className={styles.dotA}>A</span>
                        <div className={styles.stopText}>
                          <small>PICKUP</small>
                          <strong>{transferForm.pickupLocation || 'LuxuryStay Hotel'}</strong>
                        </div>
                      </div>
                      <div className={styles.routeConnector} />
                      <div className={styles.routeStop}>
                        <span className={styles.dotB}>B</span>
                        <div className={styles.stopText}>
                          <small>DROP-OFF</small>
                          <strong>
                            {transferForm.dropoffLocation || 'Select destination in Karachi'}
                          </strong>
                        </div>
                      </div>
                    </div>

                    <div className={styles.metricsRow}>
                      <div className={styles.metricBox}>
                        <span className={styles.metricLabel}>
                          <Navigation size={12} /> Road Distance
                        </span>
                        <strong className={styles.metricVal}>
                          {routeMetrics.calculating
                            ? 'Calculating...'
                            : routeMetrics.distanceKm > 0
                            ? `${Number(routeMetrics.distanceKm).toFixed(1)} km`
                            : '—'}
                        </strong>
                      </div>

                      <div className={styles.metricBox}>
                        <span className={styles.metricLabel}>
                          <Clock size={12} /> Est. Drive Time
                        </span>
                        <strong className={styles.metricVal}>
                          {routeMetrics.distanceKm > 0 ? routeMetrics.estimatedDuration : '—'}
                        </strong>
                      </div>
                    </div>

                    <div className={styles.fareTotalBox}>
                      <div>
                        <span className={styles.fareBoxLabel}>Calculated Folio Fare</span>
                        <span className={styles.fareBoxFormula}>
                          {routeMetrics.distanceKm > 0
                            ? `${Number(routeMetrics.distanceKm).toFixed(1)} km × PKR ${Number(
                                selectedVehicle.ratePerKm
                              ).toLocaleString()}/km`
                            : 'Choose route to calculate'}
                        </span>
                      </div>

                      <div className={styles.fareBoxAmount}>
                        {calculatedFare > 0 ? `PKR ${calculatedFare.toLocaleString()}` : 'PKR 0'}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className={styles.detailCard}>
                  <div className={styles.detailBanner}>
                    <div className={styles.detailVehicleInfo}>
                      <span className={styles.detailIconTeal}>
                        <AlarmClock size={17} />
                      </span>
                      <div>
                        <span className={styles.detailEyebrow}>FRONT-DESK WAKE-UP SERVICE</span>
                        <h3 className={styles.detailVehicleName}>Morning Call Summary</h3>
                        <span className={styles.detailVehicleCap}>
                          Room #{selectedBooking?.room?.roomNumber || '—'} •{' '}
                          {selectedBooking?.bookingCode || '—'}
                        </span>
                      </div>
                    </div>

                    <div className={styles.freeBadgePill}>Complimentary</div>
                  </div>

                  <div className={styles.detailBreakdown}>
                    <div className={styles.wakeSummaryList}>
                      <div className={styles.wakeSummaryRow}>
                        <span>Scheduled Date</span>
                        <strong>{formatDateOnly(wakeForm.wakeUpDate)}</strong>
                      </div>
                      <div className={styles.wakeSummaryRow}>
                        <span>Wake-Up Time</span>
                        <strong>{wakeForm.wakeUpTime || '—'}</strong>
                      </div>
                      <div className={styles.wakeSummaryRow}>
                        <span>Delivery Mode</span>
                        <strong>{wakeForm.callMode}</strong>
                      </div>
                      <div className={styles.wakeSummaryRow}>
                        <span>Suite Status</span>
                        <strong>{selectedBooking?.status || '—'}</strong>
                      </div>
                    </div>

                    <div className={styles.wakeAssuranceBox}>
                      <ShieldCheck size={16} />
                      <p>
                        Our 24-hour concierge desk rings your suite right on time, with an optional
                        10-minute follow-up call if snooze mode is selected.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </aside>
          </div>
        </section>
      ) : (
        <section className={styles.noActiveStayBanner}>
          <div className={styles.noActiveLeft}>
            <span className={styles.noActiveIcon}>
              <Car size={20} />
            </span>
            <div>
              <h3>No Active Stay Selected for New Requests</h3>
              <p>
                Book a new suite to schedule upcoming airport transfers or wake-up calls. All of
                your previous concierge &amp; transfer records remain safely archived below.
              </p>
            </div>
          </div>

          <button
            type="button"
            className={styles.tealSubmitBtn}
            onClick={() => navigate('/all-rooms')}
          >
            <Sparkles size={15} />
            <span>Book a New Suite</span>
            <ArrowRight size={15} />
          </button>
        </section>
      )}

      {/* ==================== CONCIERGE & TRANSFER HISTORY (SINGLE-COLUMN FULL ROWS) ==================== */}
      <section className={styles.historyCard}>
        <div className={styles.historyHeader}>
          <div className={styles.historyTitleGroup}>
            <span className={styles.historyIconBox}>
              <History size={17} />
            </span>
            <div>
              <div className={styles.historyTitleRow}>
                <h3 className={styles.historyTitle}>My Concierge &amp; Transfer History</h3>
                <span className={styles.countChip}>{filteredHistory.length}</span>
              </div>
              <p className={styles.historySub}>
                Complete record of your current and past stays (including checked-out trips)
              </p>
            </div>
          </div>

          <div className={styles.historyPills}>
            {['All', 'Transportation', 'Wake-Up Call'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setHistoryFilter(cat);
                  setShowAllHistory(false);
                }}
                className={historyFilter === cat ? styles.hPillActive : styles.hPill}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className={styles.emptyHistory}>Loading your concierge records...</div>
        ) : filteredHistory.length === 0 ? (
          <div className={styles.emptyHistory}>
            No concierge or transportation requests recorded yet.
          </div>
        ) : (
          <>
            <div className={styles.historyList}>
              {visibleHistory.map((item) => {
                const isWakeUp = item.serviceType === 'Wake-Up Call';
                const canCancel = ['Pending', 'Scheduled'].includes(item.status);
                const stayStatus = item.booking?.status || '';
                const hasDistance = Number(item.distanceKm) > 0;

                return (
                  <article
                    key={item._id}
                    className={`${styles.historyRow} ${
                      isWakeUp ? styles.historyAccentTeal : styles.historyAccentGold
                    }`}
                  >
                    <div className={styles.historyLeft}>
                      <div className={styles.historyTopTags}>
                        <span className={styles.refCode}>{item.requestCode}</span>
                        <span className={isWakeUp ? styles.typeChipTeal : styles.typeChipGold}>
                          {isWakeUp ? <AlarmClock size={12} /> : <Car size={12} />}
                          {item.serviceType}
                        </span>
                        <span className={styles.roomMetaChip}>
                          Room #{item.room?.roomNumber || '—'} • {item.booking?.bookingCode || '—'}
                          {stayStatus ? ` (${stayStatus})` : ''}
                        </span>
                      </div>

                      {isWakeUp ? (
                        <div className={styles.historyDetailMain}>
                          <Clock size={14} />
                          <span>
                            Scheduled for <strong>{formatDateOnly(item.wakeUpDate)}</strong> at{' '}
                            <strong>{item.wakeUpTime}</strong> ({item.callMode})
                          </span>
                        </div>
                      ) : (
                        <>
                          <div className={styles.historyDetailMain}>
                            <Car size={14} />
                            <span>
                              <strong>{item.tripType}</strong> • {item.vehicleType} (
                              {item.passengerCapacityLabel ||
                                `Up to ${item.passengers || 3} Guests`}
                              )
                            </span>
                          </div>
                          <div className={styles.historyDetailSub}>
                            <span>
                              <Clock size={12} /> {formatDateTime(item.scheduledDateTime)}
                            </span>
                            <span>
                              <MapPin size={12} /> {item.pickupLocation} → {item.dropoffLocation}
                            </span>
                            {item.flightNumber && (
                              <span>
                                <Plane size={12} /> Flight {item.flightNumber}
                              </span>
                            )}
                          </div>
                          {hasDistance && (
                            <div className={styles.routeMetaChip}>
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
                          {item.driverDetails && (
                            <div className={styles.driverLine}>
                              Chauffeur Assigned: <strong>{item.driverDetails}</strong>
                            </div>
                          )}
                        </>
                      )}

                      {item.notes && <div className={styles.noteLine}>Note: {item.notes}</div>}
                    </div>

                    <div className={styles.historyRight}>
                      <div className={styles.chargeCol}>
                        {Number(item.charges) > 0 ? (
                          <>
                            <strong className={styles.chargeAmt}>
                              PKR {Number(item.charges).toLocaleString()}
                            </strong>
                            <span
                              className={
                                item.billedToFolio ? styles.folioYes : styles.folioPending
                              }
                            >
                              {item.billedToFolio ? '✓ Added to Folio' : 'Pending Confirmation'}
                            </span>
                          </>
                        ) : (
                          <span className={styles.compText}>Complimentary</span>
                        )}
                      </div>

                      <span
                        className={
                          item.status === 'Completed' || item.status === 'Confirmed'
                            ? styles.stSuccess
                            : item.status === 'Cancelled'
                            ? styles.stDanger
                            : styles.stWarn
                        }
                      >
                        {item.status}
                      </span>

                      {canCancel && (
                        <button
                          type="button"
                          disabled={cancellingId === item._id}
                          onClick={() => handleCancelRequest(item)}
                          className={styles.cancelReqBtn}
                        >
                          <XCircle size={13} />
                          {cancellingId === item._id ? 'Cancelling...' : 'Cancel'}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>

            {filteredHistory.length > 6 && (
              <div className={styles.showMoreWrap}>
                <button
                  type="button"
                  className={styles.showMoreBtn}
                  onClick={() => setShowAllHistory((prev) => !prev)}
                >
                  {showAllHistory ? (
                    <>
                      Show Less <ChevronUp size={15} />
                    </>
                  ) : (
                    <>
                      View All {filteredHistory.length} Records <ChevronDown size={15} />
                    </>
                  )}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
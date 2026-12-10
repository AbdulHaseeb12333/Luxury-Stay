export const HOTEL_LOCATION = {
  id: 'luxurystay-hotel',
  name: 'LuxuryStay Hotel Main Lobby',
  area: 'Plot G-1, Marine Promenade, Block 2 Clifton, Karachi',
  query: 'Marine Promenade, Block 2 Clifton, Karachi',
  lat: 24.8138,
  lon: 67.0299,
};

export const AIRPORT_LOCATION = {
  id: 'jinnah-airport',
  name: 'Jinnah International Airport (KHI)',
  area: 'Airport Rd, Malir, Karachi',
  query: 'Jinnah International Airport, Karachi',
  lat: 24.9065,
  lon: 67.1608,
  defaultDistanceKm: 22.5,
  defaultDuration: '30 mins',
};

export const DEFAULT_PER_KM_FLEET = [
  {
    id: 'fleet-1',
    name: 'Executive Sedan',
    capacity: 'Up to 3 Guests',
    ratePerKm: 160,
    rate: 160,
  },
  {
    id: 'fleet-2',
    name: 'Luxury SUV',
    capacity: 'Up to 5 Guests',
    ratePerKm: 280,
    rate: 280,
  },
  {
    id: 'fleet-3',
    name: 'VIP Sprinter Van',
    capacity: 'Up to 10 Guests',
    ratePerKm: 450,
    rate: 450,
  },
];

// Curated instant Karachi landmarks, malls, commercial zones & residential areas
export const KARACHI_PLACES = [
  HOTEL_LOCATION,
  AIRPORT_LOCATION,
  {
    id: 'dolmen-clifton',
    name: 'Dolmen Mall Clifton',
    area: 'Marine Drive, Block 4 Clifton, Karachi',
    query: 'Dolmen Mall Clifton, Karachi',
    lat: 24.8022,
    lon: 67.0301,
  },
  {
    id: 'sea-view',
    name: 'Clifton Sea View Beach',
    area: 'Abdul Sattar Edhi Ave, Clifton, Karachi',
    query: 'Clifton Sea View, Karachi',
    lat: 24.7937,
    lon: 67.0338,
  },
  {
    id: 'dha-phase-6',
    name: 'DHA Phase 6 (Bukhari Commercial)',
    area: 'Defence Housing Authority, Karachi',
    query: 'DHA Phase 6 Bukhari Commercial, Karachi',
    lat: 24.7985,
    lon: 67.0642,
  },
  {
    id: 'dha-phase-8',
    name: 'DHA Phase 8 Marina Club',
    area: 'Defence Housing Authority, Karachi',
    query: 'DHA Phase 8, Karachi',
    lat: 24.7824,
    lon: 67.0815,
  },
  {
    id: 'zamzama',
    name: 'Zamzama Commercial Boulevard',
    area: 'DHA Phase 5, Karachi',
    query: 'Zamzama Boulevard DHA Phase 5, Karachi',
    lat: 24.8126,
    lon: 67.0439,
  },
  {
    id: 'cantt-station',
    name: 'Karachi Cantt Railway Station',
    area: 'Civil Lines, Karachi',
    query: 'Karachi Cantt Railway Station, Karachi',
    lat: 24.8442,
    lon: 67.0411,
  },
  {
    id: 'saddar',
    name: 'Saddar / Empress Market',
    area: 'Saddar Town, Karachi',
    query: 'Empress Market Saddar, Karachi',
    lat: 24.8615,
    lon: 67.0286,
  },
  {
    id: 'chundrigar',
    name: 'I.I. Chundrigar Road Financial District',
    area: 'Saddar / City Center, Karachi',
    query: 'I.I. Chundrigar Road, Karachi',
    lat: 24.8508,
    lon: 67.0099,
  },
  {
    id: 'port-grand',
    name: 'Port Grand Food & Entertainment',
    area: 'Native Jetty Bridge, Keamari, Karachi',
    query: 'Port Grand, Karachi',
    lat: 24.8445,
    lon: 66.9896,
  },
  {
    id: 'tariq-road',
    name: 'Tariq Road (Dolmen Mall PECHS)',
    area: 'PECHS Block 2, Karachi',
    query: 'Tariq Road PECHS, Karachi',
    lat: 24.8719,
    lon: 67.0596,
  },
  {
    id: 'shahrah-faisal',
    name: 'Shahrah-e-Faisal (Nursery / PECHS)',
    area: 'PECHS Block 6, Karachi',
    query: 'Shahrah-e-Faisal Nursery, Karachi',
    lat: 24.8632,
    lon: 67.0747,
  },
  {
    id: 'bahadurabad',
    name: 'Bahadurabad Chowrangi',
    area: 'Bahadur Yar Jang Society, Karachi',
    query: 'Bahadurabad, Karachi',
    lat: 24.8825,
    lon: 67.0694,
  },
  {
    id: 'aga-khan',
    name: 'Aga Khan University Hospital',
    area: 'Stadium Road, Karachi',
    query: 'Aga Khan University Hospital, Karachi',
    lat: 24.8918,
    lon: 67.0747,
  },
  {
    id: 'expo-center',
    name: 'Karachi Expo Centre',
    area: 'Main University Rd, Gulshan-e-Iqbal, Karachi',
    query: 'Karachi Expo Centre, Karachi',
    lat: 24.9016,
    lon: 67.0767,
  },
  {
    id: 'gulshan-nipa',
    name: 'Gulshan-e-Iqbal (NIPA Chowrangi)',
    area: 'Block 10, Main University Rd, Karachi',
    query: 'Gulshan-e-Iqbal NIPA, Karachi',
    lat: 24.9178,
    lon: 67.0971,
  },
  {
    id: 'luckyone-mall',
    name: 'LuckyOne Mall',
    area: 'Main Rashid Minhas Rd, FB Area, Karachi',
    query: 'LuckyOne Mall, Karachi',
    lat: 24.9324,
    lon: 67.0872,
  },
  {
    id: 'gulistan-johar',
    name: 'Gulistan-e-Johar (Johar Chowrangi)',
    area: 'Block 15, Gulistan-e-Johar, Karachi',
    query: 'Gulistan-e-Johar, Karachi',
    lat: 24.918,
    lon: 67.1319,
  },
  {
    id: 'north-nazimabad',
    name: 'North Nazimabad (Hyderi Market)',
    area: 'Block G, North Nazimabad, Karachi',
    query: 'North Nazimabad Hyderi, Karachi',
    lat: 24.9372,
    lon: 67.0419,
  },
  {
    id: 'aptech-garden',
    name: 'Aptech Learning Garden Center',
    area: 'APWA Complex, Garden East, Karachi',
    query: 'Aptech Learning Garden Center, Karachi',
    lat: 24.8726,
    lon: 67.0221,
  },
  {
    id: 'aptech-sfc',
    name: 'Aptech Learning Shahrah-e-Faisal',
    area: 'Progressive Center, PECHS Block 6, Karachi',
    query: 'Aptech Learning Shahrah-e-Faisal, Karachi',
    lat: 24.8634,
    lon: 67.0748,
  },
  {
    id: 'aptech-nn',
    name: 'Aptech Learning North Nazimabad',
    area: 'Block A, North Nazimabad, Karachi',
    query: 'Aptech Learning North Nazimabad, Karachi',
    lat: 24.9272,
    lon: 67.0332,
  },
  {
    id: 'korangi',
    name: 'Korangi Industrial Area',
    area: 'Korangi Road, Karachi',
    query: 'Korangi Industrial Area, Karachi',
    lat: 24.8358,
    lon: 67.1292,
  },
  {
    id: 'malir-cantt',
    name: 'Malir Cantt Checkpost',
    area: 'Malir Cantonment, Karachi',
    query: 'Malir Cantt, Karachi',
    lat: 24.9488,
    lon: 67.2072,
  },
  {
    id: 'bahria-town',
    name: 'Bahria Town Karachi (Main Gate)',
    area: 'Super Highway M-9, Karachi',
    query: 'Bahria Town Karachi',
    lat: 25.0068,
    lon: 67.3315,
  },
];

export const parseMaxGuests = (capacityStr = '', fallback = 3) => {
  const nums = String(capacityStr).match(/\d+/g);
  if (nums && nums.length > 0) {
    return Number(nums[nums.length - 1]) || fallback;
  }
  return fallback;
};

export const buildSortedFleet = (fleetList = DEFAULT_PER_KM_FLEET) => {
  const list =
    Array.isArray(fleetList) && fleetList.length > 0 ? fleetList : DEFAULT_PER_KM_FLEET;

  return [...list]
    .map((v, idx) => {
      const maxGuests = parseMaxGuests(v.capacity, idx === 0 ? 3 : idx === 1 ? 5 : 10);
      const perKm = Math.max(0, Number(v.ratePerKm ?? v.rate) || 0);
      return {
        ...v,
        id: v.id || `fleet-${idx + 1}`,
        name: v.name || `Vehicle ${idx + 1}`,
        maxGuests,
        capacityLabel: v.capacity?.trim() || `Up to ${maxGuests} Guests`,
        ratePerKm: perKm,
        rate: perKm,
      };
    })
    .sort((a, b) => a.maxGuests - b.maxGuests);
};

export const pickVehicleForGuests = (guestCount, sortedFleet) => {
  const list =
    Array.isArray(sortedFleet) && sortedFleet.length > 0
      ? sortedFleet
      : buildSortedFleet(DEFAULT_PER_KM_FLEET);
  const safeCount = Math.max(1, Number(guestCount) || 1);
  return list.find((v) => safeCount <= v.maxGuests) || list[list.length - 1];
};

export const getBookingTotalGuests = (booking) => {
  if (!booking) return 1;
  return Math.max(1, (Number(booking.adults) || 1) + (Number(booking.children) || 0));
};

export const calculateTransferFare = (distanceKm, ratePerKm) => {
  const km = Math.max(0, Number(distanceKm) || 0);
  const rate = Math.max(0, Number(ratePerKm) || 0);
  return Math.max(0, Math.round(km * rate));
};

export const formatMinutes = (mins) => {
  const m = Math.max(3, Math.round(Number(mins) || 5));
  if (m < 60) return `${m} mins`;
  const hrs = Math.floor(m / 60);
  const rem = m % 60;
  return rem > 0 ? `${hrs} hr ${rem} mins` : `${hrs} hr`;
};

// Instant Haversine road-adjusted fallback (1.35x Karachi road factor)
export const estimateRoadRouteLocal = (origin, destination) => {
  if (
    !origin ||
    !destination ||
    typeof origin.lat !== 'number' ||
    typeof origin.lon !== 'number' ||
    typeof destination.lat !== 'number' ||
    typeof destination.lon !== 'number'
  ) {
    return { distanceKm: 8.5, estimatedDuration: '18 mins', isLiveRoad: false };
  }

  // Exact Airport <-> Hotel benchmark
  const isHotelAirport =
    (origin.id === HOTEL_LOCATION.id && destination.id === AIRPORT_LOCATION.id) ||
    (origin.id === AIRPORT_LOCATION.id && destination.id === HOTEL_LOCATION.id);
  if (isHotelAirport) {
    return {
      distanceKm: AIRPORT_LOCATION.defaultDistanceKm,
      estimatedDuration: AIRPORT_LOCATION.defaultDuration,
      isLiveRoad: true,
    };
  }

  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(destination.lat - origin.lat);
  const dLon = toRad(destination.lon - origin.lon);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(origin.lat)) *
      Math.cos(toRad(destination.lat)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const straightKm = 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const roadKm = Number(Math.max(1.2, straightKm * 1.35).toFixed(1));
  const estMins = Math.max(4, Math.round((roadKm / 26) * 60));

  return {
    distanceKm: roadKm,
    estimatedDuration: formatMinutes(estMins),
    isLiveRoad: false,
  };
};

// Fetch real driving distance & ETA via public OSRM routing with fast local fallback
export const fetchExactRoadRoute = async (origin, destination, signal) => {
  const localEst = estimateRoadRouteLocal(origin, destination);

  if (
    !origin ||
    !destination ||
    typeof origin.lat !== 'number' ||
    typeof destination.lat !== 'number'
  ) {
    return localEst;
  }

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${origin.lon},${origin.lat};${destination.lon},${destination.lat}?overview=false`;
    const res = await fetch(url, { signal });
    if (!res.ok) return localEst;

    const data = await res.json();
    const route = data?.routes?.[0];
    if (!route || typeof route.distance !== 'number') return localEst;

    const roadKm = Number(Math.max(1.0, route.distance / 1000).toFixed(1));
    // Adjust raw OSRM time slightly for realistic Karachi traffic
    const estMins = Math.max(4, Math.round((route.duration / 60) * 1.25));

    return {
      distanceKm: roadKm,
      estimatedDuration: formatMinutes(estMins),
      isLiveRoad: true,
    };
  } catch {
    return localEst;
  }
};

// Match a typed text string against curated Karachi places
export const findCuratedPlaceByText = (text = '') => {
  const q = String(text || '').trim().toLowerCase();
  if (!q) return null;
  if (q.includes('luxurystay') || q.includes('hotel main lobby')) return HOTEL_LOCATION;
  if (q.includes('jinnah') || q.includes('airport') || q.includes('khi')) return AIRPORT_LOCATION;

  return (
    KARACHI_PLACES.find(
      (p) =>
        p.name.toLowerCase() === q ||
        p.name.toLowerCase().includes(q) ||
        q.includes(p.name.toLowerCase())
    ) || null
  );
};

// Local instant filter for autocomplete
export const getLocalKarachiSuggestions = (query = '') => {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return KARACHI_PLACES.slice(1, 8);

  return KARACHI_PLACES.filter(
    (p) =>
      p.name.toLowerCase().includes(q) ||
      p.area.toLowerCase().includes(q)
  ).slice(0, 6);
};

// Live OpenStreetMap Nominatim Karachi search (merged with curated matches)
export const searchKarachiLocations = async (query, signal) => {
  const cleaned = String(query || '').trim();
  const localMatches = getLocalKarachiSuggestions(cleaned);
  if (cleaned.length < 2) return localMatches;

  try {
    const searchStr = cleaned.toLowerCase().includes('karachi')
      ? cleaned
      : `${cleaned}, Karachi`;
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=6&countrycodes=pk&addressdetails=1&viewbox=66.85,25.15,67.35,24.75&q=${encodeURIComponent(
      searchStr
    )}`;

    const res = await fetch(url, {
      signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return localMatches;

    const data = await res.json();
    const remoteMatches = (Array.isArray(data) ? data : []).map((item) => {
      const parts = String(item.display_name || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const primary = parts[0] || cleaned;
      const secondary = parts.slice(1, 4).join(', ') || 'Karachi, Pakistan';
      return {
        id: `osm-${item.place_id}`,
        name: primary,
        area: secondary,
        query: parts.slice(0, 3).join(', ') || searchStr,
        lat: Number(item.lat),
        lon: Number(item.lon),
      };
    });

    const merged = [...localMatches];
    remoteMatches.forEach((rm) => {
      const exists = merged.some(
        (m) =>
          m.name.toLowerCase() === rm.name.toLowerCase() ||
          (Math.abs(m.lat - rm.lat) < 0.0015 && Math.abs(m.lon - rm.lon) < 0.0015)
      );
      if (!exists) merged.push(rm);
    });

    return merged.slice(0, 8);
  } catch {
    return localMatches;
  }
};

// Live embedded Google Maps driving route URL
export const buildGoogleMapsEmbedUrl = (pickupText, dropoffText) => {
  const origin = String(pickupText || '').trim();
  const dest = String(dropoffText || '').trim();

  if (origin && dest) {
    const safeOrigin = origin.toLowerCase().includes('karachi') ? origin : `${origin}, Karachi`;
    const safeDest = dest.toLowerCase().includes('karachi') ? dest : `${dest}, Karachi`;
    return `https://maps.google.com/maps?saddr=${encodeURIComponent(
      safeOrigin
    )}&daddr=${encodeURIComponent(safeDest)}&t=m&z=12&output=embed`;
  }

  return `https://maps.google.com/maps?q=${encodeURIComponent(
    HOTEL_LOCATION.query
  )}&t=m&z=14&output=embed`;
};

export const buildGoogleMapsExternalUrl = (pickupText, dropoffText) => {
  const origin = String(pickupText || HOTEL_LOCATION.query).trim();
  const dest = String(dropoffText || AIRPORT_LOCATION.query).trim();
  const safeOrigin = origin.toLowerCase().includes('karachi') ? origin : `${origin}, Karachi`;
  const safeDest = dest.toLowerCase().includes('karachi') ? dest : `${dest}, Karachi`;
  return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
    safeOrigin
  )}&destination=${encodeURIComponent(safeDest)}`;
};
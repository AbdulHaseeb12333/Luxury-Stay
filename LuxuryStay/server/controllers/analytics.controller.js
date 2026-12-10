const Booking = require('../models/booking.model');
const Room = require('../models/room.model');
const HousekeepingTask = require('../models/housekeepingTask.model');
const MaintenanceRequest = require('../models/maintenanceRequest.model');
const GuestFeedback = require('../models/guestFeedback.model');
const SystemSettings = require('../models/systemSettings.model');
const { generateFeedbackToken } = require('../utils/sendFeedbackEmail');

const ROOM_TYPES = ['Standard', 'Deluxe', 'Executive Suite', 'Presidential Suite'];

const ROOM_TYPE_SETTINGS_KEY = {
  Standard: 'standard',
  Deluxe: 'deluxe',
  'Executive Suite': 'executiveSuite',
  'Presidential Suite': 'presidentialSuite',
};

const DAY_MS = 24 * 60 * 60 * 1000;

const startOfDay = (d) => {
  const dt = new Date(d);
  dt.setHours(0, 0, 0, 0);
  return dt;
};

const endOfDay = (d) => {
  const dt = new Date(d);
  dt.setHours(23, 59, 59, 999);
  return dt;
};

const formatShortDate = (d) =>
  new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });

const formatDayShort = (d) =>
  new Date(d).toLocaleDateString('en-US', { weekday: 'short' });

// Compute overlap nights between a booking and a [rangeStart, rangeEnd] window
const getOverlapNights = (checkIn, checkOut, windowStart, windowEnd) => {
  const bStart = startOfDay(checkIn).getTime();
  const bEnd = startOfDay(checkOut).getTime();
  const wStart = startOfDay(windowStart).getTime();
  const wEndExclusive = startOfDay(windowEnd).getTime() + DAY_MS;

  const overlapStart = Math.max(bStart, wStart);
  const overlapEnd = Math.min(bEnd, wEndExclusive);
  if (overlapEnd <= overlapStart) return 0;
  return Math.round((overlapEnd - overlapStart) / DAY_MS);
};

// Normalize service category (Excludes Airport Transfer completely)
const normalizeServiceCategory = (rawCat = '') => {
  const clean = String(rawCat).trim();
  if (!clean || clean.toLowerCase() === 'airport transfer') return null;
  if (clean === 'Extra Bed / Mattress' || clean === 'Extra Mattress') return 'Extra Mattress';
  return clean;
};

// Compute accurate booking revenue matching BillingFolioModal & InvoiceModal
const computeBookingFinancials = (booking, defaultTaxPercent = 15) => {
  const roomTariff = Number(booking.totalAmount || 0);
  const keyFine = Number(booking.roomKey?.replacementFee || 0);

  const filteredServices = (Array.isArray(booking.serviceCharges) ? booking.serviceCharges : []).filter(
    (s) => normalizeServiceCategory(s.category) !== null
  );
  const servicesTotal = filteredServices.reduce((sum, s) => sum + (Number(s.total) || 0), 0);

  const taxPercent =
    booking.taxPercent !== undefined && booking.taxPercent !== null && Number(booking.taxPercent) > 0
      ? Number(booking.taxPercent)
      : defaultTaxPercent;

  const subtotal = roomTariff + keyFine + servicesTotal;
  const taxAmount = Math.round((subtotal * taxPercent) / 100);
  const discountAmount = Math.max(0, Number(booking.discountAmount || 0));
  const grandTotal = Math.max(0, subtotal + taxAmount - discountAmount);

  const initialRoomWithTax = roomTariff + Math.round((roomTariff * taxPercent) / 100);
  const collectedAmount =
    booking.paymentStatus === 'Paid'
      ? grandTotal
      : booking.paymentStatus === 'Partial'
      ? Math.round(initialRoomWithTax * 0.5)
      : 0;

  return {
    roomTariff,
    keyFine,
    servicesTotal,
    filteredServices,
    taxAmount,
    discountAmount,
    grandTotal,
    collectedAmount,
    pendingAmount: Math.max(0, grandTotal - collectedAmount),
  };
};

// 1. GET /api/analytics/report
exports.getExecutiveReport = async (req, res) => {
  try {
    const { range = '30d', startDate, endDate, roomType = 'All' } = req.query;

    const today = startOfDay(new Date());
    let rangeEnd = endOfDay(today);
    let rangeStart = startOfDay(today);

    if (range === 'custom' && startDate && endDate) {
      rangeStart = startOfDay(new Date(startDate));
      rangeEnd = endOfDay(new Date(endDate));
      if (rangeEnd < rangeStart) {
        rangeEnd = endOfDay(rangeStart);
      }
    } else {
      const daysMap = { '7d': 7, '30d': 30, '90d': 90, '365d': 365 };
      const daysBack = daysMap[range] || 30;
      rangeStart = startOfDay(new Date(today.getTime() - (daysBack - 1) * DAY_MS));
    }

    const totalDaysInRange = Math.max(
      1,
      Math.round((startOfDay(rangeEnd).getTime() - rangeStart.getTime()) / DAY_MS) + 1
    );

    const [allRooms, allBookings, hkTasks, mntRequests, feedbacks, settings] = await Promise.all([
      Room.find().select('roomNumber floor type pricePerNight status'),
      Booking.find()
        .populate('room', 'roomNumber floor type pricePerNight status')
        .sort({ createdAt: -1 }),
      HousekeepingTask.find({ createdAt: { $gte: rangeStart, $lte: rangeEnd } }).select(
        'taskType status priority requestSource createdAt completedAt'
      ),
      MaintenanceRequest.find({ createdAt: { $gte: rangeStart, $lte: rangeEnd } })
        .populate('room', 'roomNumber floor type')
        .select('category priority status reporterType room createdAt resolvedAt'),
      GuestFeedback.find()
        .populate('guest', 'firstName lastName')
        .populate('room', 'roomNumber type')
        .populate('booking', 'bookingCode guestModel')
        .sort({ createdAt: -1 }),
      SystemSettings.findOne({ singletonKey: 'HOTEL_CONFIG' }),
    ]);

    const currency = settings?.hotelIdentity?.currency || 'PKR';
    const defaultTaxPercent =
      settings?.taxPercent !== undefined && settings?.taxPercent !== null
        ? Number(settings.taxPercent)
        : 15;

    // Filter rooms by selected roomType
    const scopedRooms =
      roomType && roomType !== 'All'
        ? allRooms.filter((r) => r.type === roomType)
        : allRooms;

    const scopedRoomCount = scopedRooms.length;
    const totalAvailableRoomNights = scopedRoomCount * totalDaysInRange;

    // Bookings relevant to the selected date range & room type
    const scopedAllBookings = allBookings.filter((b) => {
      if (roomType && roomType !== 'All' && b.room?.type !== roomType) return false;
      const overlap = getOverlapNights(b.checkInDate, b.checkOutDate, rangeStart, rangeEnd);
      const createdInRange =
        new Date(b.createdAt) >= rangeStart && new Date(b.createdAt) <= rangeEnd;
      return overlap > 0 || createdInRange;
    });

    const activeRevenueBookings = scopedAllBookings.filter((b) => b.status !== 'Cancelled');
    const cancelledBookings = scopedAllBookings.filter((b) => b.status === 'Cancelled');

    // KPI Aggregations
    let soldRoomNights = 0;
    let totalRoomRevenue = 0;
    let totalServicesRevenue = 0;
    let totalKeyFines = 0;
    let totalTaxCollected = 0;
    let totalDiscounts = 0;
    let totalGrossRevenue = 0;
    let totalCollectedRevenue = 0;
    let totalPendingReceivables = 0;
    let totalStayNightsSum = 0;

    // Service Breakdown Map (excluding Airport Transfer)
    const serviceMap = {
      'Food & Dining': { category: 'Food & Dining', orders: 0, quantity: 0, revenue: 0 },
      'Laundry & Dry Cleaning': {
        category: 'Laundry & Dry Cleaning',
        orders: 0,
        quantity: 0,
        revenue: 0,
      },
      'Extra Mattress': { category: 'Extra Mattress', orders: 0, quantity: 0, revenue: 0 },
      'Room Service': { category: 'Room Service', orders: 0, quantity: 0, revenue: 0 },
      'Conference / Business': {
        category: 'Conference / Business',
        orders: 0,
        quantity: 0,
        revenue: 0,
      },
      Other: { category: 'Other', orders: 0, quantity: 0, revenue: 0 },
    };

    const staysWithServicesSet = new Set();

    activeRevenueBookings.forEach((b) => {
      const overlap = getOverlapNights(b.checkInDate, b.checkOutDate, rangeStart, rangeEnd);
      soldRoomNights += overlap;
      totalStayNightsSum += Number(b.nights || 1);

      const fin = computeBookingFinancials(b, defaultTaxPercent);
      totalRoomRevenue += fin.roomTariff;
      totalServicesRevenue += fin.servicesTotal;
      totalKeyFines += fin.keyFine;
      totalTaxCollected += fin.taxAmount;
      totalDiscounts += fin.discountAmount;
      totalGrossRevenue += fin.grandTotal;
      totalCollectedRevenue += fin.collectedAmount;
      totalPendingReceivables += fin.pendingAmount;

      if (fin.filteredServices.length > 0) {
        staysWithServicesSet.add(String(b._id));
      }

      fin.filteredServices.forEach((item) => {
        const cat = normalizeServiceCategory(item.category);
        if (!cat) return;
        if (!serviceMap[cat]) {
          serviceMap[cat] = { category: cat, orders: 0, quantity: 0, revenue: 0 };
        }
        serviceMap[cat].orders += 1;
        serviceMap[cat].quantity += Number(item.quantity || 1);
        serviceMap[cat].revenue += Number(item.total || 0);
      });
    });

    const occupancyRate =
      totalAvailableRoomNights > 0
        ? Math.min(100, Number(((soldRoomNights / totalAvailableRoomNights) * 100).toFixed(1)))
        : 0;

    const liveOccupiedCount = scopedRooms.filter((r) => r.status === 'Occupied').length;
    const liveOccupancyRate =
      scopedRoomCount > 0 ? Number(((liveOccupiedCount / scopedRoomCount) * 100).toFixed(1)) : 0;

    const adr = soldRoomNights > 0 ? Math.round(totalRoomRevenue / soldRoomNights) : 0;
    const revPar =
      totalAvailableRoomNights > 0 ? Math.round(totalRoomRevenue / totalAvailableRoomNights) : 0;

    const cancellationRate =
      scopedAllBookings.length > 0
        ? Number(((cancelledBookings.length / scopedAllBookings.length) * 100).toFixed(1))
        : 0;

    const avgLengthOfStay =
      activeRevenueBookings.length > 0
        ? Number((totalStayNightsSum / activeRevenueBookings.length).toFixed(1))
        : 0;

    // ==================== TREND CHART SERIES (UP TO 14 CLEAN BUCKETS) ====================
    const bucketCount = totalDaysInRange <= 14 ? totalDaysInRange : 12;
    const bucketSpanDays = Math.max(1, Math.ceil(totalDaysInRange / bucketCount));
    const revenueTrend = [];

    for (let i = 0; i < bucketCount; i++) {
      const bStart = startOfDay(new Date(rangeStart.getTime() + i * bucketSpanDays * DAY_MS));
      if (bStart > rangeEnd) break;
      const rawEnd = startOfDay(
        new Date(rangeStart.getTime() + ((i + 1) * bucketSpanDays - 1) * DAY_MS)
      );
      const bEnd = rawEnd > rangeEnd ? startOfDay(rangeEnd) : rawEnd;
      const bDays = Math.max(1, Math.round((bEnd.getTime() - bStart.getTime()) / DAY_MS) + 1);

      let bSoldNights = 0;
      let bRevenue = 0;

      activeRevenueBookings.forEach((bk) => {
        const ov = getOverlapNights(bk.checkInDate, bk.checkOutDate, bStart, bEnd);
        if (ov > 0) {
          bSoldNights += ov;
          const totalNights = Math.max(1, Number(bk.nights || 1));
          const fin = computeBookingFinancials(bk, defaultTaxPercent);
          bRevenue += Math.round((fin.grandTotal / totalNights) * ov);
        }
      });

      const bCap = scopedRoomCount * bDays;
      const bOccPct = bCap > 0 ? Math.min(100, Math.round((bSoldNights / bCap) * 100)) : 0;

      revenueTrend.push({
        label: bDays === 1 ? formatShortDate(bStart) : `${formatShortDate(bStart)}`,
        fullLabel:
          bDays === 1
            ? formatShortDate(bStart)
            : `${formatShortDate(bStart)} – ${formatShortDate(bEnd)}`,
        revenue: bRevenue,
        occupancyPct: bOccPct,
        soldNights: bSoldNights,
      });
    }

    // ==================== ROOM CATEGORY PERFORMANCE ====================
    const roomTypePerformance = ROOM_TYPES.map((type) => {
      const typeRooms = allRooms.filter((r) => r.type === type);
      const typeBookings = allBookings.filter(
        (b) =>
          b.status !== 'Cancelled' &&
          b.room?.type === type &&
          (getOverlapNights(b.checkInDate, b.checkOutDate, rangeStart, rangeEnd) > 0 ||
            (new Date(b.createdAt) >= rangeStart && new Date(b.createdAt) <= rangeEnd))
      );

      let typeSoldNights = 0;
      let typeRoomRev = 0;
      let typeGrandRev = 0;

      typeBookings.forEach((b) => {
        typeSoldNights += getOverlapNights(b.checkInDate, b.checkOutDate, rangeStart, rangeEnd);
        const fin = computeBookingFinancials(b, defaultTaxPercent);
        typeRoomRev += fin.roomTariff;
        typeGrandRev += fin.grandTotal;
      });

      const typeCapacity = typeRooms.length * totalDaysInRange;
      const typeOcc =
        typeCapacity > 0
          ? Math.min(100, Number(((typeSoldNights / typeCapacity) * 100).toFixed(1)))
          : 0;
      const typeAdr = typeSoldNights > 0 ? Math.round(typeRoomRev / typeSoldNights) : 0;

      return {
        type,
        roomCount: typeRooms.length,
        bookingsCount: typeBookings.length,
        soldNights: typeSoldNights,
        occupancyPct: typeOcc,
        adr: typeAdr,
        revenue: typeGrandRev,
      };
    });

    const totalAllCatRev = roomTypePerformance.reduce((s, x) => s + x.revenue, 0);
    roomTypePerformance.forEach((item) => {
      item.revenueSharePct =
        totalAllCatRev > 0 ? Number(((item.revenue / totalAllCatRev) * 100).toFixed(1)) : 0;
    });

    // ==================== 14-DAY DEMAND FORECAST ENGINE ====================
    const weekdayWeights = [0, 0, 0, 0, 0, 0, 0];
    allBookings
      .filter((b) => b.status !== 'Cancelled')
      .forEach((b) => {
        const start = startOfDay(b.checkInDate);
        const nights = Math.min(30, Math.max(1, Number(b.nights || 1)));
        for (let n = 0; n < nights; n++) {
          const d = new Date(start.getTime() + n * DAY_MS);
          weekdayWeights[d.getDay()] += 1;
        }
      });

    const maxWd = Math.max(1, ...weekdayWeights);
    const totalRoomsAll = Math.max(1, scopedRoomCount);

    const demandForecast = [];
    for (let offset = 0; offset < 14; offset++) {
      const fDate = startOfDay(new Date(today.getTime() + offset * DAY_MS));
      const dow = fDate.getDay();
      const isWeekend = dow === 5 || dow === 6 || dow === 0;

      const confirmedRooms = allBookings.filter((b) => {
        if (!['Reserved', 'Checked-In'].includes(b.status)) return false;
        if (roomType && roomType !== 'All' && b.room?.type !== roomType) return false;
        return getOverlapNights(b.checkInDate, b.checkOutDate, fDate, fDate) > 0;
      }).length;

      const confirmedPct = Math.min(100, Math.round((confirmedRooms / totalRoomsAll) * 100));

      const histSignal = Math.round((weekdayWeights[dow] / maxWd) * 28);
      const weekendLift = isWeekend ? 14 : 4;
      const horizonFactor = offset <= 3 ? 0.5 : 1;
      const projectedPct = Math.min(
        98,
        Math.max(confirmedPct, Math.round(confirmedPct + (histSignal + weekendLift) * horizonFactor))
      );

      let demandLevel = 'Low';
      if (projectedPct >= 80) demandLevel = 'Peak';
      else if (projectedPct >= 60) demandLevel = 'High';
      else if (projectedPct >= 38) demandLevel = 'Moderate';

      demandForecast.push({
        date: fDate.toISOString(),
        label: formatShortDate(fDate),
        dayName: formatDayShort(fDate),
        isWeekend,
        confirmedRooms,
        totalRooms: scopedRoomCount,
        confirmedPct,
        projectedPct,
        demandLevel,
      });
    }

    // ==================== DYNAMIC PRICING OPTIMIZER ====================
    const pricingRecommendations = ROOM_TYPES.map((type) => {
      const catRooms = allRooms.filter((r) => r.type === type);
      const settingsKey = ROOM_TYPE_SETTINGS_KEY[type];
      const avgRoomDbPrice =
        catRooms.length > 0
          ? Math.round(
              catRooms.reduce((sum, r) => sum + Number(r.pricePerNight || 0), 0) / catRooms.length
            )
          : 0;
      const currentRate =
        Number(settings?.roomRates?.[settingsKey]) || avgRoomDbPrice || 15000;

      let futureConfirmedNights = 0;
      const futureCap = Math.max(1, catRooms.length * 14);
      const forecastEnd = startOfDay(new Date(today.getTime() + 13 * DAY_MS));

      allBookings.forEach((b) => {
        if (!['Reserved', 'Checked-In'].includes(b.status)) return;
        if (b.room?.type !== type) return;
        futureConfirmedNights += getOverlapNights(b.checkInDate, b.checkOutDate, today, forecastEnd);
      });

      const upcomingOccPct =
        catRooms.length > 0
          ? Math.min(100, Number(((futureConfirmedNights / futureCap) * 100).toFixed(1)))
          : 0;

      const histPerf = roomTypePerformance.find((p) => p.type === type);
      const blendedDemandPct = Math.round(upcomingOccPct * 0.65 + (histPerf?.occupancyPct || 0) * 0.35);

      let adjustmentPct = 0;
      let strategy = 'Hold Optimal Rate';
      let reason = 'Balanced occupancy and strong ADR stability. Maintain current tariff.';

      if (blendedDemandPct >= 75) {
        adjustmentPct = 12;
        strategy = 'Peak Demand Surge';
        reason = `High booking velocity (${blendedDemandPct}% blended demand). Capture higher RevPAR with a +12% yield uplift.`;
      } else if (blendedDemandPct >= 55) {
        adjustmentPct = 6;
        strategy = 'Moderate Uplift';
        reason = `Healthy suite demand (${blendedDemandPct}%). A +6% adjustment increases margin without hurting conversion.`;
      } else if (blendedDemandPct < 25 && catRooms.length > 0) {
        adjustmentPct = -8;
        strategy = 'Occupancy Booster';
        reason = `Low short-term pace (${blendedDemandPct}%). A -8% promotional tariff helps convert direct online bookings.`;
      }

      const rawSuggested = currentRate * (1 + adjustmentPct / 100);
      const suggestedRate = Math.max(1000, Math.round(rawSuggested / 500) * 500);

      return {
        roomType: type,
        roomCount: catRooms.length,
        currentRate,
        suggestedRate,
        adjustmentPct,
        upcomingOccPct,
        historicalOccPct: histPerf?.occupancyPct || 0,
        blendedDemandPct,
        strategy,
        reason,
      };
    });

    // ==================== SERVICE OFFERINGS & OPERATIONS INSIGHTS ====================
    const serviceBreakdown = Object.values(serviceMap).sort((a, b) => b.revenue - a.revenue);
    const serviceAttachRate =
      activeRevenueBookings.length > 0
        ? Number(((staysWithServicesSet.size / activeRevenueBookings.length) * 100).toFixed(1))
        : 0;

    const hkCompleted = hkTasks.filter((t) => t.status === 'Completed').length;
    const hkPending = hkTasks.filter((t) => t.status === 'Pending').length;
    const hkGuestRequests = hkTasks.filter((t) => t.requestSource === 'Guest').length;
    const hkCompletionRate =
      hkTasks.length > 0 ? Number(((hkCompleted / hkTasks.length) * 100).toFixed(1)) : 100;

    const mntResolved = mntRequests.filter((r) => r.status === 'Resolved').length;
    const mntOpen = mntRequests.filter((r) => r.status !== 'Resolved').length;
    const mntGuestComplaints = mntRequests.filter((r) => r.reporterType === 'Guest').length;
    const mntResolutionRate =
      mntRequests.length > 0 ? Number(((mntResolved / mntRequests.length) * 100).toFixed(1)) : 100;

    const mntCategoryCounts = {};
    mntRequests.forEach((r) => {
      const cat = r.category || 'Other';
      mntCategoryCounts[cat] = (mntCategoryCounts[cat] || 0) + 1;
    });
    const maintenanceHotspots = Object.entries(mntCategoryCounts)
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    const serviceInsights = [];

    if (serviceAttachRate < 40) {
      serviceInsights.push({
        type: 'upsell',
        title: 'Increase In-Room Dining & Laundry Attach Rate',
        detail: `Only ${serviceAttachRate}% of stays include add-on services. Offer a complimentary welcome beverage or 15% express laundry bundle at check-in to lift ancillary revenue.`,
      });
    } else {
      serviceInsights.push({
        type: 'positive',
        title: 'Strong Ancillary Service Adoption',
        detail: `${serviceAttachRate}% of stays purchase add-on services (generating ${currency} ${totalServicesRevenue.toLocaleString()}). Consider introducing curated Dining + Extra Mattress family packages.`,
      });
    }

    const topService = serviceBreakdown.find((s) => s.revenue > 0);
    if (topService) {
      serviceInsights.push({
        type: 'revenue',
        title: `Top Ancillary Performer: ${topService.category}`,
        detail: `${topService.category} leads extra revenue at ${currency} ${topService.revenue.toLocaleString()} across ${topService.orders} order(s). Promote it prominently in Guest Portal & check-in vouchers.`,
      });
    }

    if (maintenanceHotspots.length > 0) {
      const topIssue = maintenanceHotspots[0];
      serviceInsights.push({
        type: 'maintenance',
        title: `Preventive Engineering Alert: ${topIssue.category}`,
        detail: `${topIssue.category} accounts for ${topIssue.count} ticket(s) in this period. Schedule proactive floor-wide inspection to prevent repeat guest complaints.`,
      });
    }

    if (cancellationRate > 15) {
      serviceInsights.push({
        type: 'warning',
        title: 'Elevated Cancellation Rate Detected',
        detail: `Cancellations reached ${cancellationRate}% in this window. Reviewing minimum advance deposit policy in System Settings can reduce last-minute drop-offs.`,
      });
    }

    // ==================== GUEST FEEDBACK ANALYTICS (ONLINE + WALK-IN) ====================
    const scopedFeedbacks = feedbacks.filter((f) => {
      if (roomType && roomType !== 'All' && f.room?.type !== roomType) return false;
      return true;
    });

    const fbCount = scopedFeedbacks.length;
    const avgOf = (field) =>
      fbCount > 0
        ? Number(
            (scopedFeedbacks.reduce((s, f) => s + Number(f[field] || 0), 0) / fbCount).toFixed(1)
          )
        : 0;

    const feedbackSummary = {
      totalReviews: fbCount,
      avgOverall: avgOf('overallRating'),
      avgCleanliness: avgOf('cleanlinessRating'),
      avgService: avgOf('serviceRating'),
      avgComfort: avgOf('comfortRating'),
      recentReviews: scopedFeedbacks.slice(0, 6).map((f) => {
        const resolvedGuestName =
          f.guestName ||
          (f.guest ? `${f.guest.firstName || ''} ${f.guest.lastName || ''}`.trim() : 'Verified Guest');
        const resolvedSource =
          f.source || (f.booking?.guestModel === 'GuestProfile' ? 'Walk-In' : 'Online');

        return {
          _id: f._id,
          guestName: resolvedGuestName,
          source: resolvedSource,
          roomLabel: f.room ? `Suite #${f.room.roomNumber} (${f.room.type})` : 'Luxury Suite',
          bookingCode: f.booking?.bookingCode || '',
          overallRating: f.overallRating,
          cleanlinessRating: f.cleanlinessRating,
          serviceRating: f.serviceRating,
          comfortRating: f.comfortRating,
          comment: f.comment,
          createdAt: f.createdAt,
        };
      }),
    };

    res.status(200).json({
      meta: {
        currency,
        range,
        roomType,
        startDate: rangeStart.toISOString(),
        endDate: rangeEnd.toISOString(),
        totalDays: totalDaysInRange,
        totalRooms: scopedRoomCount,
        hotelName: settings?.hotelIdentity?.hotelName || 'LuxuryStay Hospitality',
      },
      kpis: {
        occupancyRate,
        liveOccupancyRate,
        liveOccupiedCount,
        soldRoomNights,
        totalAvailableRoomNights,
        totalGrossRevenue,
        totalRoomRevenue,
        totalServicesRevenue,
        totalKeyFines,
        totalTaxCollected,
        totalDiscounts,
        totalCollectedRevenue,
        totalPendingReceivables,
        adr,
        revPar,
        totalBookings: scopedAllBookings.length,
        confirmedBookings: activeRevenueBookings.length,
        cancelledBookings: cancelledBookings.length,
        cancellationRate,
        avgLengthOfStay,
        serviceAttachRate,
      },
      revenueTrend,
      roomTypePerformance,
      serviceBreakdown,
      demandForecast,
      pricingRecommendations,
      operations: {
        housekeeping: {
          total: hkTasks.length,
          completed: hkCompleted,
          pending: hkPending,
          guestRequests: hkGuestRequests,
          completionRate: hkCompletionRate,
        },
        maintenance: {
          total: mntRequests.length,
          resolved: mntResolved,
          open: mntOpen,
          guestComplaints: mntGuestComplaints,
          resolutionRate: mntResolutionRate,
          hotspots: maintenanceHotspots,
        },
      },
      serviceInsights,
      feedbackSummary,
    });
  } catch (error) {
    console.error('getExecutiveReport error:', error);
    res.status(500).json({ message: 'Failed to generate analytics report', error: error.message });
  }
};

// 2. POST /api/analytics/apply-pricing (1-Click Dynamic Pricing Apply -> SystemSettings + Live Rooms)
exports.applyDynamicPricing = async (req, res) => {
  try {
    const { roomType, newPrice } = req.body;
    const parsedPrice = Math.round(Number(newPrice));

    if (!ROOM_TYPE_SETTINGS_KEY[roomType]) {
      return res.status(400).json({ message: 'Invalid room category selected.' });
    }
    if (Number.isNaN(parsedPrice) || parsedPrice < 1000) {
      return res.status(400).json({ message: 'Please provide a valid nightly tariff (>= 1,000).' });
    }

    const settingsKey = ROOM_TYPE_SETTINGS_KEY[roomType];

    await SystemSettings.findOneAndUpdate(
      { singletonKey: 'HOTEL_CONFIG' },
      {
        $set: {
          [`roomRates.${settingsKey}`]: parsedPrice,
          updatedBy: req.user?.id || req.user?._id,
        },
      },
      { new: true, upsert: true }
    );

    const roomUpdate = await Room.updateMany(
      { type: roomType },
      { $set: { pricePerNight: parsedPrice } }
    );

    res.status(200).json({
      message: `${roomType} tariff updated to PKR ${parsedPrice.toLocaleString()} across ${
        roomUpdate.modifiedCount || 0
      } suite(s) & System Settings!`,
      roomType,
      newPrice: parsedPrice,
      modifiedRooms: roomUpdate.modifiedCount || 0,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to apply dynamic pricing', error: error.message });
  }
};

// 3. POST /api/analytics/feedback (Strict 1-Time Stay Review for Checked-Out Online Stays)
exports.submitGuestFeedback = async (req, res) => {
  try {
    const guestId = req.user?.id || req.user?._id;
    const {
      bookingId,
      overallRating,
      cleanlinessRating = 5,
      serviceRating = 5,
      comfortRating = 5,
      comment = '',
    } = req.body;

    if (!bookingId || !overallRating) {
      return res.status(400).json({ message: 'Booking and overall rating are required.' });
    }

    const booking = await Booking.findOne({ _id: bookingId, guest: guestId }).populate('room');
    if (!booking || !booking.room) {
      return res.status(404).json({ message: 'Booking not found for your account.' });
    }

    if (booking.status !== 'Checked-Out') {
      return res.status(400).json({
        message: 'Stay rating is available once your stay is Checked-Out.',
      });
    }

    // 1-Time Lock: Already rated stays cannot be edited or re-submitted
    const alreadyRated = await GuestFeedback.findOne({ booking: booking._id });
    if (alreadyRated) {
      return res.status(400).json({
        message: 'You have already submitted a rating for this stay. Ratings cannot be edited.',
      });
    }

    const clamp = (v) => Math.min(5, Math.max(1, Math.round(Number(v) || 5)));
    const resolvedGuestName =
      `${req.user?.firstName || ''} ${req.user?.lastName || ''}`.trim() || 'Verified Guest';

    const feedback = await GuestFeedback.create({
      booking: booking._id,
      room: booking.room._id,
      guest: guestId,
      guestModel: 'User',
      guestName: resolvedGuestName,
      source: 'Online',
      overallRating: clamp(overallRating),
      cleanlinessRating: clamp(cleanlinessRating),
      serviceRating: clamp(serviceRating),
      comfortRating: clamp(comfortRating),
      comment: String(comment || '').trim(),
    });

    res.status(201).json({
      message: `Thank you for rating Suite #${booking.room.roomNumber}! Your review has been saved.`,
      feedback,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to submit feedback', error: error.message });
  }
};

// 4. GET /api/analytics/my-feedback (Guest Views Own Submitted Reviews)
exports.getMyGuestFeedback = async (req, res) => {
  try {
    const guestId = req.user?.id || req.user?._id;
    const feedbacks = await GuestFeedback.find({ guest: guestId }).select(
      'booking overallRating cleanlinessRating serviceRating comfortRating comment createdAt'
    );
    res.status(200).json({ feedbacks });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load your feedback', error: error.message });
  }
};

// 5. GET /api/analytics/public-feedback/:bookingId?token=xxx (Walk-In Magic-Link Verification)
exports.getPublicWalkInBookingForReview = async (req, res) => {
  try {
    const { bookingId } = req.params;
    const { token } = req.query;

    if (!token || token !== generateFeedbackToken(bookingId)) {
      return res.status(403).json({ message: 'Invalid or expired review link.' });
    }

    const booking = await Booking.findById(bookingId)
      .populate('room', 'roomNumber type floor bedType images')
      .populate('guest', 'firstName lastName');

    if (!booking) {
      return res.status(404).json({ message: 'Stay record not found.' });
    }
    if (booking.status !== 'Checked-Out') {
      return res.status(400).json({ message: 'Stay feedback is available after check-out.' });
    }

    const existingFeedback = await GuestFeedback.findOne({ booking: booking._id });
    const guestName = booking.guest
      ? `${booking.guest.firstName || ''} ${booking.guest.lastName || ''}`.trim()
      : 'Valued Guest';

    res.status(200).json({
      booking: {
        _id: booking._id,
        bookingCode: booking.bookingCode,
        checkInDate: booking.checkInDate,
        checkOutDate: booking.checkOutDate,
        nights: booking.nights,
        room: booking.room,
        guestName,
      },
      alreadySubmitted: Boolean(existingFeedback),
      existingFeedback,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to verify review link', error: error.message });
  }
};

// 6. POST /api/analytics/public-feedback/:bookingId (Walk-In Guest Submits 1-Time Review)
exports.submitPublicWalkInFeedback = async (req, res) => {
  try {
    const { bookingId } = req.params;
    const {
      token,
      overallRating,
      cleanlinessRating = 5,
      serviceRating = 5,
      comfortRating = 5,
      comment = '',
    } = req.body;

    if (!token || token !== generateFeedbackToken(bookingId)) {
      return res.status(403).json({ message: 'Invalid or unauthorized review token.' });
    }
    if (!overallRating) {
      return res.status(400).json({ message: 'Overall rating is required.' });
    }

    const booking = await Booking.findById(bookingId)
      .populate('room')
      .populate('guest', 'firstName lastName');

    if (!booking || !booking.room) {
      return res.status(404).json({ message: 'Stay record not found.' });
    }
    if (booking.status !== 'Checked-Out') {
      return res.status(400).json({ message: 'Stay must be Checked-Out before submitting feedback.' });
    }

    const alreadyRated = await GuestFeedback.findOne({ booking: booking._id });
    if (alreadyRated) {
      return res.status(400).json({
        message: 'You have already submitted a rating for this stay. Ratings cannot be edited.',
      });
    }

    const clamp = (v) => Math.min(5, Math.max(1, Math.round(Number(v) || 5)));
    const resolvedGuestName = booking.guest
      ? `${booking.guest.firstName || ''} ${booking.guest.lastName || ''}`.trim()
      : 'Walk-In Guest';

    const feedback = await GuestFeedback.create({
      booking: booking._id,
      room: booking.room._id,
      guest: booking.guest?._id || null,
      guestModel: booking.guestModel || 'GuestProfile',
      guestName: resolvedGuestName,
      source: booking.guestModel === 'User' ? 'Online' : 'Walk-In',
      overallRating: clamp(overallRating),
      cleanlinessRating: clamp(cleanlinessRating),
      serviceRating: clamp(serviceRating),
      comfortRating: clamp(comfortRating),
      comment: String(comment || '').trim(),
    });

    res.status(201).json({
      message: `Thank you ${resolvedGuestName}! Your rating for Suite #${booking.room.roomNumber} has been saved.`,
      feedback,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to submit feedback', error: error.message });
  }
};
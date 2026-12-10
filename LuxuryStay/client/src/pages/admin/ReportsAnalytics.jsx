import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  TrendingUp,
  BedDouble,
  Wallet,
  Star,
  Download,
  Printer,
  RefreshCw,
  Sparkles,
  Wrench,
  Sliders,
  CheckCircle2,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  Lightbulb,
  AlertTriangle,
  MessageSquare,
  UtensilsCrossed,
  Shirt,
  Layers,
  Activity,
  Calendar,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import api from '../../services/api';
import LuxuryLoader from '../../components/common/LuxuryLoader';
import styles from './ReportsAnalytics.module.css';

const RANGE_PRESETS = [
  { key: '7d', label: '7D' },
  { key: '30d', label: '30D' },
  { key: '90d', label: '90D' },
  { key: '365d', label: '1Y' },
  { key: 'custom', label: 'Custom' },
];

const ROOM_FILTER_OPTIONS = [
  'All',
  'Standard',
  'Deluxe',
  'Executive Suite',
  'Presidential Suite',
];

const FOLIO_SERVICE_META = {
  'Food & Dining': {
    label: 'Food & Dining',
    subtitle: 'À La Carte & In-Room Dining',
    icon: UtensilsCrossed,
    accent: 'gold',
  },
  'Laundry & Dry Cleaning': {
    label: 'Laundry & Dry Cleaning',
    subtitle: 'Valet Press & Garment Care',
    icon: Shirt,
    accent: 'teal',
  },
  'Extra Mattress': {
    label: 'Extra Mattress',
    subtitle: 'Rollaway Bedding Add-on',
    icon: BedDouble,
    accent: 'navy',
  },
  Other: {
    label: 'Other',
    subtitle: 'Custom Desk & Concierge Charges',
    icon: Layers,
    accent: 'slate',
  },
};

const formatDate = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '—';

const formatCompactCurrency = (num) => {
  const n = Number(num) || 0;
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `${Math.round(n / 1000)}k`;
  return String(n);
};

const escapeHtml = (v = '') =>
  String(v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

/* ==================== SMOOTH COUNT-UP NUMBER HOOK ==================== */
const AnimatedValue = ({ value = 0, decimals = 0, prefix = '', suffix = '' }) => {
  const [display, setDisplay] = useState(0);
  const prevRef = useRef(0);

  useEffect(() => {
    const startVal = prevRef.current;
    const endVal = Number(value) || 0;
    const duration = 680;
    const startTime = performance.now();
    let frameId;

    const tick = (now) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = startVal + (endVal - startVal) * eased;
      setDisplay(current);
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      } else {
        prevRef.current = endVal;
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [value]);

  const formatted =
    decimals > 0
      ? display.toFixed(decimals)
      : Math.round(display).toLocaleString();

  return (
    <>
      {prefix}
      {formatted}
      {suffix}
    </>
  );
};

/* ==================== ANIMATED SVG RADIAL GAUGE ==================== */
const RadialRing = ({
  percent = 0,
  size = 76,
  stroke = 7,
  color = '#169894',
  trackColor = '#e2e8f0',
  label = '',
}) => {
  const safePct = Math.min(100, Math.max(0, Number(percent) || 0));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (safePct / 100) * circumference;

  return (
    <div className={styles.radialWrap} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={styles.radialSvg}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className={styles.radialProgress}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className={styles.radialCenter}>
        <strong>{Math.round(safePct)}%</strong>
        {label && <span>{label}</span>}
      </div>
    </div>
  );
};

/* ==================== UPGRADED CLEAN INTERACTIVE REVENUE & OCCUPANCY CHART ==================== */
const RevenueOccupancyChart = ({ data = [], currency = 'PKR' }) => {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [chartStyle, setChartStyle] = useState('area'); // 'area' | 'bars'
  const [showOccupancyLine, setShowOccupancyLine] = useState(true);

  const W = 780;
  const H = 278;
  const pad = { top: 24, right: 48, bottom: 38, left: 62 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const stats = useMemo(() => {
    if (!data.length) return { peak: null, avgRev: 0, avgOcc: 0 };
    let peak = data[0];
    let revSum = 0;
    let occSum = 0;
    data.forEach((d) => {
      const r = Number(d.revenue) || 0;
      const o = Number(d.occupancyPct) || 0;
      revSum += r;
      occSum += o;
      if (r > (Number(peak.revenue) || 0)) peak = d;
    });
    return {
      peak,
      avgRev: Math.round(revSum / data.length),
      avgOcc: Math.round(occSum / data.length),
    };
  }, [data]);

  const maxRev = useMemo(() => {
    const raw = Math.max(1000, ...data.map((d) => Number(d.revenue) || 0));
    const step = raw >= 100000 ? 25000 : raw >= 20000 ? 5000 : 1000;
    return Math.ceil((raw * 1.12) / step) * step;
  }, [data]);

  const points = useMemo(() => {
    if (!data.length) return [];
    const slotW = plotW / data.length;
    return data.map((d, i) => {
      const x =
        chartStyle === 'bars'
          ? pad.left + slotW * i + slotW / 2
          : data.length === 1
          ? pad.left + plotW / 2
          : pad.left + (i / (data.length - 1)) * plotW;

      const revY = pad.top + plotH - ((Number(d.revenue) || 0) / maxRev) * plotH;
      const occY = pad.top + plotH - (Math.min(100, Number(d.occupancyPct) || 0) / 100) * plotH;
      return { ...d, x, revY, occY, idx: i };
    });
  }, [data, maxRev, plotW, plotH, chartStyle]);

  const buildSmoothPath = (pts, yKey) => {
    if (pts.length === 0) return '';
    if (pts.length === 1) return `M ${pts[0].x} ${pts[0][yKey]}`;
    let d = `M ${pts[0].x} ${pts[0][yKey]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const tension = (p1.x - p0.x) * 0.42;
      d += ` C ${p0.x + tension} ${p0[yKey]}, ${p1.x - tension} ${p1[yKey]}, ${p1.x} ${p1[yKey]}`;
    }
    return d;
  };

  const revLinePath = useMemo(() => buildSmoothPath(points, 'revY'), [points]);
  const occLinePath = useMemo(() => buildSmoothPath(points, 'occY'), [points]);

  const revAreaPath = useMemo(() => {
    if (points.length === 0) return '';
    const baseY = pad.top + plotH;
    if (points.length === 1) {
      const p = points[0];
      return `M ${p.x - 28} ${baseY} L ${p.x - 28} ${p.revY} L ${p.x + 28} ${p.revY} L ${p.x + 28} ${baseY} Z`;
    }
    return `${revLinePath} L ${points[points.length - 1].x} ${baseY} L ${points[0].x} ${baseY} Z`;
  }, [points, revLinePath, plotH]);

  const activePoint = hoveredIdx !== null ? points[hoveredIdx] : null;
  const barWidth = Math.max(14, Math.min(34, plotW / Math.max(1, data.length) - 16));

  if (!data.length) {
    return (
      <div className={styles.emptyChartState}>
        <Activity size={24} />
        <span>No revenue activity recorded in this date window.</span>
      </div>
    );
  }

  return (
    <div className={styles.svgChartShell}>
      {/* Compact Insights Mini-Strip */}
      <div className={styles.chartMetricsStrip}>
        <div className={styles.chartMiniStat}>
          <span>Peak Interval</span>
          <strong>
            {stats.peak ? `${currency} ${Number(stats.peak.revenue || 0).toLocaleString()}` : '—'}
          </strong>
          {stats.peak && <small>{stats.peak.label}</small>}
        </div>
        <div className={styles.chartMiniDivider} />
        <div className={styles.chartMiniStat}>
          <span>Average / Interval</span>
          <strong>
            {currency} {stats.avgRev.toLocaleString()}
          </strong>
        </div>
        <div className={styles.chartMiniDivider} />
        <div className={styles.chartMiniStat}>
          <span>Avg Occupancy</span>
          <strong className={styles.chartMiniGold}>{stats.avgOcc}%</strong>
        </div>
      </div>

      {/* Controls & Legend */}
      <div className={styles.chartLegendRow}>
        <div className={styles.legendGroup}>
          <span className={styles.legendItem}>
            <span className={styles.dotTeal} /> Gross Revenue ({currency})
          </span>
          <button
            type="button"
            className={`${styles.legendToggleBtn} ${
              showOccupancyLine ? styles.legendToggleActive : ''
            }`}
            onClick={() => setShowOccupancyLine((v) => !v)}
          >
            <span className={styles.dotGold} /> Occupancy Line (%)
          </button>
        </div>

        <div className={styles.chartStyleSwitch}>
          <button
            type="button"
            className={`${styles.chartModeBtn} ${
              chartStyle === 'area' ? styles.chartModeBtnActive : ''
            }`}
            onClick={() => setChartStyle('area')}
          >
            Area
          </button>
          <button
            type="button"
            className={`${styles.chartModeBtn} ${
              chartStyle === 'bars' ? styles.chartModeBtnActive : ''
            }`}
            onClick={() => setChartStyle('bars')}
          >
            Columns
          </button>
        </div>
      </div>

      {/* Clean SVG Canvas */}
      <div className={styles.svgCanvasWrap}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className={styles.svgChart}
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <defs>
            <linearGradient id="lsCleanAreaFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0f766e" stopOpacity="0.18" />
              <stop offset="85%" stopColor="#0f766e" stopOpacity="0.02" />
              <stop offset="100%" stopColor="#0f766e" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Subtle Y-Axis Gridlines */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
            const y = pad.top + plotH - ratio * plotH;
            const revVal = Math.round(maxRev * ratio);
            const occVal = Math.round(100 * ratio);
            return (
              <g key={idx}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={W - pad.right}
                  y2={y}
                  stroke={ratio === 0 ? '#cbd5e1' : '#eef2f6'}
                  strokeDasharray={ratio === 0 ? undefined : '4 4'}
                  strokeWidth="1"
                />
                <text
                  x={pad.left - 10}
                  y={y + 4}
                  textAnchor="end"
                  className={styles.axisTick}
                >
                  {formatCompactCurrency(revVal)}
                </text>
                {showOccupancyLine && (
                  <text
                    x={W - pad.right + 10}
                    y={y + 4}
                    textAnchor="start"
                    className={styles.axisTickGold}
                  >
                    {occVal}%
                  </text>
                )}
              </g>
            );
          })}

          {/* MODE A: CLEAN SMOOTH AREA CURVE */}
          {chartStyle === 'area' && (
            <>
              <path d={revAreaPath} fill="url(#lsCleanAreaFill)" className={styles.areaFadeIn} />
              {points.length > 1 && (
                <path
                  d={revLinePath}
                  fill="none"
                  stroke="#0f766e"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  className={styles.lineDrawAnim}
                />
              )}
            </>
          )}

          {/* MODE B: CRISP ARCHITECTURAL COLUMNS */}
          {chartStyle === 'bars' &&
            points.map((p) => {
              const h = Math.max(3, pad.top + plotH - p.revY);
              const isHovered = hoveredIdx === p.idx;
              return (
                <rect
                  key={`col-${p.idx}`}
                  x={p.x - barWidth / 2}
                  y={p.revY}
                  width={barWidth}
                  height={h}
                  rx="7"
                  fill={isHovered ? '#dca442' : '#0f766e'}
                  fillOpacity={hoveredIdx !== null && !isHovered ? 0.35 : 0.92}
                  className={styles.cleanBarRect}
                />
              );
            })}

          {/* Optional Clean Gold Occupancy Line */}
          {showOccupancyLine && points.length > 1 && (
            <path
              d={occLinePath}
              fill="none"
              stroke="#dca442"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeDasharray="5 4"
              className={styles.lineDrawAnimSlow}
            />
          )}

          {/* Active Crosshair */}
          {activePoint && (
            <line
              x1={activePoint.x}
              y1={pad.top}
              x2={activePoint.x}
              y2={pad.top + plotH}
              stroke="#0b1920"
              strokeOpacity="0.18"
              strokeDasharray="3 3"
              strokeWidth="1.2"
            />
          )}

          {/* Interactive Nodes + X-Axis Labels */}
          {points.map((p) => {
            const isHovered = hoveredIdx === p.idx;
            const showLabel =
              points.length <= 8 ||
              p.idx === 0 ||
              p.idx === points.length - 1 ||
              p.idx % 2 === 0;

            return (
              <g key={`pt-${p.idx}`}>
                {/* Active Halo Ring */}
                {isHovered && chartStyle === 'area' && (
                  <circle
                    cx={p.x}
                    cy={p.revY}
                    r={11}
                    fill="#0f766e"
                    fillOpacity="0.14"
                    className={styles.nodeDot}
                  />
                )}

                {/* Revenue Node */}
                {chartStyle === 'area' && (
                  <circle
                    cx={p.x}
                    cy={p.revY}
                    r={isHovered ? 5.5 : 3.5}
                    fill={isHovered ? '#0f766e' : '#ffffff'}
                    stroke="#0f766e"
                    strokeWidth="2.4"
                    className={styles.nodeDot}
                  />
                )}

                {/* Occupancy Node */}
                {showOccupancyLine && (
                  <circle
                    cx={p.x}
                    cy={p.occY}
                    r={isHovered ? 5 : 3}
                    fill={isHovered ? '#dca442' : '#ffffff'}
                    stroke="#dca442"
                    strokeWidth="2"
                    className={styles.nodeDot}
                  />
                )}

                {/* X-Axis Label */}
                {showLabel && (
                  <text
                    x={p.x}
                    y={H - 10}
                    textAnchor="middle"
                    className={isHovered ? styles.axisTickActive : styles.axisTick}
                  >
                    {p.label}
                  </text>
                )}

                {/* Generous Hover Hitbox */}
                <rect
                  x={p.x - plotW / Math.max(2, points.length * 2)}
                  y={pad.top}
                  width={plotW / Math.max(1, points.length)}
                  height={plotH + 22}
                  fill="transparent"
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => setHoveredIdx(p.idx)}
                />
              </g>
            );
          })}
        </svg>

        {/* Smart Floating Obsidian Tooltip */}
        {activePoint && (
          <div
            className={styles.floatingTooltip}
            style={{
              left: `${Math.min(80, Math.max(20, (activePoint.x / W) * 100))}%`,
            }}
          >
            <div className={styles.ttHeader}>{activePoint.fullLabel}</div>
            <div className={styles.ttRow}>
              <span className={styles.dotTeal} />
              <span>Revenue:</span>
              <strong>
                {currency} {activePoint.revenue.toLocaleString()}
              </strong>
            </div>
            <div className={styles.ttRow}>
              <span className={styles.dotGold} />
              <span>Occupancy:</span>
              <strong>{activePoint.occupancyPct}%</strong>
            </div>
            <div className={styles.ttSub}>
              {activePoint.soldNights} room-night(s) sold
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/* ==================== INTERACTIVE OBSIDIAN SVG DONUT CHART ==================== */
const RevenueDonutCard = ({ kpis, currency = 'PKR' }) => {
  const [activeSeg, setActiveSeg] = useState(null);

  const segments = useMemo(() => {
    const raw = [
      { key: 'room', label: 'Room Accommodation', val: kpis.totalRoomRevenue || 0, color: '#DCA442' },
      { key: 'services', label: 'Additional Services', val: kpis.totalServicesRevenue || 0, color: '#169894' },
      { key: 'tax', label: 'Hotel GST / Tax', val: kpis.totalTaxCollected || 0, color: '#38BDF8' },
      { key: 'fines', label: 'Key Replacement Fines', val: kpis.totalKeyFines || 0, color: '#F87171' },
    ];
    const total = raw.reduce((s, x) => s + x.val, 0);
    const radius = 64;
    const circumference = 2 * Math.PI * radius;

    let cumulative = 0;
    return {
      total,
      radius,
      circumference,
      items: raw.map((item) => {
        const pct = total > 0 ? (item.val / total) * 100 : 0;
        const dash = (pct / 100) * circumference;
        const offset = -cumulative;
        cumulative += dash;
        return {
          ...item,
          pct: Number(pct.toFixed(1)),
          dash,
          offset,
        };
      }),
    };
  }, [kpis]);

  const focused = segments.items.find((i) => i.key === activeSeg) || null;

  return (
    <section className={styles.darkSummaryCard}>
      <div className={styles.darkHeader}>
        <div>
          <span className={styles.darkEyebrow}>Financial Breakdown</span>
          <h2 className={styles.darkTitle}>Revenue Composition</h2>
        </div>
        <span className={styles.darkBadge}>{currency}</span>
      </div>

      <div className={styles.donutStage}>
        <svg width="172" height="172" viewBox="0 0 172 172" className={styles.donutSvg}>
          <circle
            cx="86"
            cy="86"
            r={segments.radius}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="16"
          />
          {segments.total > 0 &&
            segments.items.map((seg) => {
              if (seg.val <= 0) return null;
              const isFocused = activeSeg === seg.key;
              return (
                <circle
                  key={seg.key}
                  cx="86"
                  cy="86"
                  r={segments.radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={isFocused ? 20 : 16}
                  strokeDasharray={`${Math.max(2, seg.dash - 2)} ${segments.circumference}`}
                  strokeDashoffset={seg.offset}
                  transform="rotate(-90 86 86)"
                  className={styles.donutSlice}
                  onMouseEnter={() => setActiveSeg(seg.key)}
                  onMouseLeave={() => setActiveSeg(null)}
                />
              );
            })}
        </svg>

        <div className={styles.donutCenter}>
          <small>{focused ? focused.label.split(' ')[0] : 'Gross Total'}</small>
          <strong>
            {focused ? `${focused.pct}%` : formatCompactCurrency(segments.total)}
          </strong>
          <span>
            {focused
              ? `${currency} ${focused.val.toLocaleString()}`
              : `${currency} Total`}
          </span>
        </div>
      </div>

      <div className={styles.mixList}>
        {segments.items.map((item) => {
          const isFocused = activeSeg === item.key;
          return (
            <div
              key={item.key}
              className={`${styles.mixRow} ${isFocused ? styles.mixRowActive : ''}`}
              onMouseEnter={() => setActiveSeg(item.key)}
              onMouseLeave={() => setActiveSeg(null)}
            >
              <div className={styles.mixLeft}>
                <span className={styles.mixSwatch} style={{ background: item.color }} />
                <span>{item.label}</span>
              </div>
              <div className={styles.mixRight}>
                <strong>
                  {currency} {item.val.toLocaleString()}
                </strong>
                <small>{item.pct}%</small>
              </div>
            </div>
          );
        })}
      </div>

      <div className={styles.darkFooterTotals}>
        <div>
          <span>Pending Receivables</span>
          <strong style={{ color: kpis.totalPendingReceivables > 0 ? '#FCA5A5' : '#5EEAD4' }}>
            {currency} {kpis.totalPendingReceivables.toLocaleString()}
          </strong>
        </div>
        <div>
          <span>Cancellation Rate</span>
          <strong>{kpis.cancellationRate}%</strong>
        </div>
      </div>
    </section>
  );
};

/* ==================== MAIN COMPONENT ==================== */
const ReportsAnalytics = () => {
  const [activeView, setActiveView] = useState('dashboard');
  const [range, setRange] = useState('30d');
  const [roomType, setRoomType] = useState('All');
  const [customStart, setCustomStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 29);
    return d.toISOString().split('T')[0];
  });
  const [customEnd, setCustomEnd] = useState(() => new Date().toISOString().split('T')[0]);

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState({ text: '', type: 'success' });

  const [customRates, setCustomRates] = useState({});
  const [applyingType, setApplyingType] = useState(null);
  const [hoveredForecastIdx, setHoveredForecastIdx] = useState(null);

  const showToast = (text, type = 'success') => {
    setToast({ text, type });
    setTimeout(() => setToast({ text: '', type: 'success' }), 3800);
  };

  const fetchReport = async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);

    try {
      const params = { range, roomType };
      if (range === 'custom') {
        params.startDate = customStart;
        params.endDate = customEnd;
      }

      const res = await api.get('/analytics/report', { params });
      const data = res.data;
      setReport(data);

      const rateDrafts = {};
      (data?.pricingRecommendations || []).forEach((item) => {
        rateDrafts[item.roomType] = item.suggestedRate;
      });
      setCustomRates(rateDrafts);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load analytics report', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (range !== 'custom') {
      fetchReport(Boolean(report));
    }
  }, [range, roomType]);

  // Normalize Additional Services strictly to the 4 Reservation / Folio Categories
  const syncedServiceBreakdown = useMemo(() => {
    const rawList = report?.serviceBreakdown || [];
    const buckets = {
      'Food & Dining': { category: 'Food & Dining', orders: 0, quantity: 0, revenue: 0 },
      'Laundry & Dry Cleaning': {
        category: 'Laundry & Dry Cleaning',
        orders: 0,
        quantity: 0,
        revenue: 0,
      },
      'Extra Mattress': { category: 'Extra Mattress', orders: 0, quantity: 0, revenue: 0 },
      Other: { category: 'Other', orders: 0, quantity: 0, revenue: 0 },
    };

    rawList.forEach((item) => {
      const cat = String(item.category || '').trim();
      let targetKey = 'Other';
      if (cat === 'Food & Dining' || cat === 'Room Service') {
        targetKey = 'Food & Dining';
      } else if (cat === 'Laundry & Dry Cleaning') {
        targetKey = 'Laundry & Dry Cleaning';
      } else if (cat === 'Extra Mattress' || cat === 'Extra Bed / Mattress') {
        targetKey = 'Extra Mattress';
      }

      buckets[targetKey].orders += Number(item.orders) || 0;
      buckets[targetKey].quantity += Number(item.quantity) || 0;
      buckets[targetKey].revenue += Number(item.revenue) || 0;
    });

    const ordered = Object.values(buckets).sort((a, b) => b.revenue - a.revenue);
    const totalRev = ordered.reduce((sum, s) => sum + s.revenue, 0);

    return ordered.map((s) => ({
      ...s,
      sharePct: totalRev > 0 ? Math.round((s.revenue / totalRev) * 100) : 0,
    }));
  }, [report]);

  const handleApplyDynamicRate = async (recRoomType, targetPrice) => {
    const numericPrice = Math.round(Number(targetPrice));
    if (!numericPrice || numericPrice < 1000) {
      showToast('Enter a valid tariff of at least PKR 1,000', 'error');
      return;
    }

    setApplyingType(recRoomType);
    try {
      const res = await api.post('/analytics/apply-pricing', {
        roomType: recRoomType,
        newPrice: numericPrice,
      });
      showToast(res.data?.message || `${recRoomType} rate updated live!`, 'success');
      await fetchReport(true);
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not update tariff', 'error');
    } finally {
      setApplyingType(null);
    }
  };

  const handleNudgeRate = (typeKey, baseRate, pctDelta) => {
    const nudged = Math.max(1000, Math.round((Number(baseRate) * (1 + pctDelta / 100)) / 500) * 500);
    setCustomRates((prev) => ({ ...prev, [typeKey]: nudged }));
  };

  const handleExportCSV = () => {
    if (!report) return;
    const { meta, kpis, roomTypePerformance, demandForecast } = report;
    const c = meta.currency || 'PKR';

    const lines = [
      [`"${meta.hotelName} - Executive Reporting & Analytics"`],
      [`"Period: ${formatDate(meta.startDate)} to ${formatDate(meta.endDate)}"`, `"Category: ${meta.roomType}"`],
      [],
      ['EXECUTIVE KPI SUMMARY'],
      ['Metric', 'Value'],
      ['Occupancy Rate', `${kpis.occupancyRate}%`],
      ['Live Today Occupancy', `${kpis.liveOccupancyRate}%`],
      ['Total Gross Revenue', `${c} ${kpis.totalGrossRevenue}`],
      ['Room Accommodation Revenue', `${c} ${kpis.totalRoomRevenue}`],
      ['Additional Services Revenue', `${c} ${kpis.totalServicesRevenue}`],
      ['Average Daily Rate (ADR)', `${c} ${kpis.adr}`],
      ['RevPAR', `${c} ${kpis.revPar}`],
      ['Cancellation Rate', `${kpis.cancellationRate}%`],
      ['Average Length of Stay', `${kpis.avgLengthOfStay} Nights`],
      [],
      ['ROOM CATEGORY PERFORMANCE'],
      ['Category', 'Rooms', 'Bookings', 'Nights Sold', 'Occupancy %', `ADR (${c})`, `Revenue (${c})`, 'Share %'],
      ...roomTypePerformance.map((r) => [
        r.type,
        r.roomCount,
        r.bookingsCount,
        r.soldNights,
        `${r.occupancyPct}%`,
        r.adr,
        r.revenue,
        `${r.revenueSharePct}%`,
      ]),
      [],
      ['ADDITIONAL SERVICES BREAKDOWN'],
      ['Service Category', 'Orders', 'Total Qty', `Revenue (${c})`, 'Share %'],
      ...syncedServiceBreakdown.map((s) => [
        s.category,
        s.orders,
        s.quantity,
        s.revenue,
        `${s.sharePct}%`,
      ]),
      [],
      ['14-DAY DEMAND FORECAST'],
      ['Date', 'Day', 'Confirmed Suites', 'Confirmed Occ %', 'Projected Occ %', 'Demand Level'],
      ...demandForecast.map((f) => [
        f.label,
        f.dayName,
        `${f.confirmedRooms}/${f.totalRooms}`,
        `${f.confirmedPct}%`,
        `${f.projectedPct}%`,
        f.demandLevel,
      ]),
    ];

    const csvContent = lines.map((row) => row.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `LuxuryStay_Analytics_Report_${range}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Executive CSV report downloaded!');
  };

  const handlePrintExecutivePDF = () => {
    if (!report) return;
    const { meta, kpis, roomTypePerformance, pricingRecommendations, feedbackSummary } = report;
    const c = meta.currency || 'PKR';

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8" />
        <title>Executive Analytics Report — ${escapeHtml(meta.hotelName)}</title>
        <link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@700;800&family=Outfit:wght@400;600;700&display=swap" rel="stylesheet" />
        <style>
          @page { size: A4; margin: 10mm; }
          * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          body { margin: 0; font-family: 'Outfit', sans-serif; color: #0b1920; background: #fff; }
          .header { background: #0b1920; color: #fff; padding: 20px 24px; border-bottom: 3px solid #dca442; display: flex; justify-content: space-between; align-items: center; }
          .header h1 { font-family: 'Cinzel', serif; font-size: 20px; margin: 0; color: #fff; }
          .header span { font-size: 10px; letter-spacing: 2px; color: #dca442; text-transform: uppercase; font-weight: 700; }
          .header-right { text-align: right; font-size: 11px; color: #cbd5e1; }
          .body { padding: 18px 20px; }
          .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 18px; }
          .kpi { border: 1px solid #cbd5e1; border-top: 3px solid #0f766e; border-radius: 8px; padding: 10px 12px; }
          .kpi.gold { border-top-color: #dca442; }
          .kpi small { display: block; font-size: 9px; text-transform: uppercase; letter-spacing: 1px; color: #64748b; font-weight: 700; }
          .kpi strong { display: block; font-family: 'Cinzel', serif; font-size: 16px; margin-top: 4px; color: #0b1920; }
          h2 { font-family: 'Cinzel', serif; font-size: 13px; margin: 16px 0 8px; color: #0b1920; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
          table { width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 14px; }
          th { background: #0b1920; color: #f3d48c; padding: 8px 10px; text-align: left; font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.8px; }
          td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; }
          tr:nth-child(even) td { background: #f8fafc; }
          .right { text-align: right; }
          .footer { margin-top: 16px; border-top: 1px solid #e2e8f0; padding-top: 8px; font-size: 10px; color: #64748b; display: flex; justify-content: space-between; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <span>Executive Intelligence Report</span>
            <h1>${escapeHtml(meta.hotelName)}</h1>
          </div>
          <div class="header-right">
            <div>Period: ${formatDate(meta.startDate)} – ${formatDate(meta.endDate)}</div>
            <div>Scope: ${escapeHtml(meta.roomType)} Suites (${meta.totalRooms} Inventory)</div>
          </div>
        </div>
        <div class="body">
          <div class="kpi-grid">
            <div class="kpi gold"><small>Occupancy Rate</small><strong>${kpis.occupancyRate}%</strong></div>
            <div class="kpi"><small>Total Revenue</small><strong>${c} ${kpis.totalGrossRevenue.toLocaleString()}</strong></div>
            <div class="kpi gold"><small>ADR / RevPAR</small><strong>${c} ${kpis.adr.toLocaleString()}</strong></div>
            <div class="kpi"><small>Guest Rating</small><strong>${feedbackSummary.avgOverall > 0 ? `${feedbackSummary.avgOverall} / 5.0` : 'No Reviews'}</strong></div>
          </div>

          <h2>Room Category Performance</h2>
          <table>
            <thead>
              <tr><th>Category</th><th>Suites</th><th>Bookings</th><th>Nights Sold</th><th>Occupancy</th><th class="right">ADR</th><th class="right">Revenue</th></tr>
            </thead>
            <tbody>
              ${roomTypePerformance
                .map(
                  (r) =>
                    `<tr><td><strong>${escapeHtml(r.type)}</strong></td><td>${r.roomCount}</td><td>${r.bookingsCount}</td><td>${r.soldNights}</td><td>${r.occupancyPct}%</td><td class="right">${c} ${r.adr.toLocaleString()}</td><td class="right"><strong>${c} ${r.revenue.toLocaleString()}</strong></td></tr>`
                )
                .join('')}
            </tbody>
          </table>

          <h2>Dynamic Pricing &amp; Yield Optimization</h2>
          <table>
            <thead>
              <tr><th>Category</th><th>Blended Demand</th><th class="right">Current Tariff</th><th class="right">Suggested Tariff</th><th>Strategy</th></tr>
            </thead>
            <tbody>
              ${pricingRecommendations
                .map(
                  (p) =>
                    `<tr><td><strong>${escapeHtml(p.roomType)}</strong></td><td>${p.blendedDemandPct}%</td><td class="right">${c} ${p.currentRate.toLocaleString()}</td><td class="right"><strong>${c} ${p.suggestedRate.toLocaleString()}</strong> (${p.adjustmentPct > 0 ? '+' : ''}${p.adjustmentPct}%)</td><td>${escapeHtml(p.strategy)}</td></tr>`
                )
                .join('')}
            </tbody>
          </table>

          <h2>Ancillary Services Revenue</h2>
          <table>
            <thead>
              <tr><th>Service Category</th><th>Orders</th><th>Units</th><th class="right">Revenue</th></tr>
            </thead>
            <tbody>
              ${syncedServiceBreakdown
                .map(
                  (s) =>
                    `<tr><td>${escapeHtml(s.category)}</td><td>${s.orders}</td><td>${s.quantity}</td><td class="right"><strong>${c} ${s.revenue.toLocaleString()}</strong></td></tr>`
                )
                .join('')}
            </tbody>
          </table>

          <div class="footer">
            <span>Generated by LuxuryStay HMS Intelligence Suite</span>
            <span>Printed on ${formatDate(new Date())}</span>
          </div>
        </div>
      </body>
      </html>
    `;

    const old = document.getElementById('ls-analytics-print-frame');
    if (old) old.remove();

    const iframe = document.createElement('iframe');
    iframe.id = 'ls-analytics-print-frame';
    iframe.style.position = 'fixed';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(html);
    doc.close();

    setTimeout(() => {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
      setTimeout(() => iframe.remove(), 1500);
    }, 350);
  };

  if (loading || !report) {
    return <LuxuryLoader message="Compiling Executive Analytics & Forecast..." />;
  }

  const {
    meta,
    kpis,
    revenueTrend,
    roomTypePerformance,
    demandForecast,
    pricingRecommendations,
    operations,
    serviceInsights,
    feedbackSummary,
  } = report;

  const currency = meta.currency || 'PKR';
  const maxServiceRev = Math.max(1, ...syncedServiceBreakdown.map((s) => s.revenue));
  const totalAncillaryRev = syncedServiceBreakdown.reduce((sum, s) => sum + s.revenue, 0);
  const totalAncillaryOrders = syncedServiceBreakdown.reduce((sum, s) => sum + s.orders, 0);

  const peakDaysCount = demandForecast.filter((d) =>
    ['Peak', 'High'].includes(d.demandLevel)
  ).length;
  const avgProjectedOcc = Math.round(
    demandForecast.reduce((s, d) => s + d.projectedPct, 0) / Math.max(1, demandForecast.length)
  );
  const focusedForecast =
    hoveredForecastIdx !== null ? demandForecast[hoveredForecastIdx] : null;

  return (
    <div className={styles.pageWrap}>
      {/* ==================== CLEAN EXECUTIVE HEADER (NO GRADIENT BANNER) ==================== */}
      <header className={styles.pageHeader}>
        <div className={styles.headerLeft}>
          <div className={styles.headerEyebrowRow}>
            <span className={styles.eyebrowLine} />
            <span className={styles.eyebrowText}>Business Intelligence &amp; Yield Command</span>
           
          </div>
          <h1 className={styles.pageTitle}>
            Reporting &amp; <span>Analytics</span>
          </h1>
          <p className={styles.pageSub}>
            Real-time occupancy intelligence, revenue performance, 14-day demand forecasting, and
            live tariff optimization for <strong>{meta.hotelName}</strong>.
          </p>
        </div>

        <div className={styles.headerActions}>
          <button
            type="button"
            className={styles.refreshActionBtn}
            disabled={refreshing}
            onClick={() => fetchReport(true)}
          >
            <RefreshCw size={14} className={refreshing ? styles.spinIcon : ''} />
            <span>{refreshing ? 'Syncing...' : 'Refresh'}</span>
          </button>

          <button type="button" className={styles.exportCsvBtn} onClick={handleExportCSV}>
            <Download size={14} />
            <span>Export CSV</span>
          </button>

          <button type="button" className={styles.printPdfBtn} onClick={handlePrintExecutivePDF}>
            <Printer size={14} />
            <span>Executive PDF</span>
          </button>
        </div>
      </header>

      {/* TOAST BANNER */}
      {toast.text && (
        <div
          className={`${styles.toastBanner} ${
            toast.type === 'error' ? styles.toastError : styles.toastSuccess
          }`}
        >
          <CheckCircle2 size={16} />
          <span>{toast.text}</span>
        </div>
      )}

      {/* ==================== CONTROL DOCK: FILTERS + VIEW SWITCHER ==================== */}
      <section className={styles.controlDock}>
        <div className={styles.dockLeft}>
          <div className={styles.rangeSeg}>
            {RANGE_PRESETS.map((p) => (
              <button
                key={p.key}
                type="button"
                className={`${styles.rangeSegBtn} ${
                  range === p.key ? styles.rangeSegActive : ''
                }`}
                onClick={() => setRange(p.key)}
              >
                {p.label}
              </button>
            ))}
          </div>

          {range === 'custom' && (
            <div className={styles.customDateGroup}>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className={styles.dateInput}
              />
              <span className={styles.dateSep}>→</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className={styles.dateInput}
              />
              <button
                type="button"
                className={styles.applyRangeBtn}
                onClick={() => fetchReport(true)}
              >
                Apply
              </button>
            </div>
          )}

          <div className={styles.selectWrap}>
            <BedDouble size={14} className={styles.selectIcon} />
            <select
              value={roomType}
              onChange={(e) => setRoomType(e.target.value)}
              className={styles.roomSelect}
            >
              {ROOM_FILTER_OPTIONS.map((rt) => (
                <option key={rt} value={rt}>
                  {rt === 'All' ? 'All Suite Categories' : rt}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className={styles.viewTabBar}>
          <button
            type="button"
            className={`${styles.viewTab} ${activeView === 'dashboard' ? styles.viewTabActive : ''}`}
            onClick={() => setActiveView('dashboard')}
          >
            <BarChart3 size={15} />
            <span>Overview</span>
          </button>

          <button
            type="button"
            className={`${styles.viewTab} ${activeView === 'forecast' ? styles.viewTabActive : ''}`}
            onClick={() => setActiveView('forecast')}
          >
            <Sliders size={15} />
            <span>Forecast &amp; Pricing</span>
          </button>

          <button
            type="button"
            className={`${styles.viewTab} ${activeView === 'insights' ? styles.viewTabActive : ''}`}
            onClick={() => setActiveView('insights')}
          >
            <Lightbulb size={15} />
            <span>Services &amp; Ops</span>
          </button>
        </div>
      </section>

      {/* ==================== 4 ANIMATED EXECUTIVE KPI CARDS ==================== */}
      <section className={styles.kpiGrid}>
        <article className={`${styles.kpiCard} ${styles.kpiGold}`} style={{ animationDelay: '30ms' }}>
          <div className={styles.kpiBody}>
            <span className={styles.kpiLabel}>Occupancy Rate</span>
            <div className={styles.kpiValue}>
              <AnimatedValue value={kpis.occupancyRate} decimals={1} suffix="%" />
            </div>
            <div className={styles.kpiSub}>
              Live now: <strong>{kpis.liveOccupancyRate}%</strong> ({kpis.liveOccupiedCount}/
              {meta.totalRooms})
            </div>
          </div>
          <RadialRing
            percent={kpis.occupancyRate}
            size={60}
            stroke={6}
            color="#dca442"
            trackColor="#f3ebd8"
          />
        </article>

        <article className={`${styles.kpiCard} ${styles.kpiTeal}`} style={{ animationDelay: '90ms' }}>
          <div className={styles.kpiBody}>
            <span className={styles.kpiLabel}>Total Gross Revenue</span>
            <div className={styles.kpiValue}>
              <AnimatedValue value={kpis.totalGrossRevenue} prefix={`${currency} `} />
            </div>
            <div className={styles.kpiSub}>
              Collected:{' '}
              <strong>
                {currency} {kpis.totalCollectedRevenue.toLocaleString()}
              </strong>
            </div>
          </div>
          <div className={styles.kpiIconTeal}>
            <Wallet size={21} />
          </div>
        </article>

        <article className={`${styles.kpiCard} ${styles.kpiNavy}`} style={{ animationDelay: '150ms' }}>
          <div className={styles.kpiBody}>
            <span className={styles.kpiLabel}>ADR &amp; RevPAR</span>
            <div className={styles.kpiValue}>
              <AnimatedValue value={kpis.adr} prefix={`${currency} `} />
            </div>
            <div className={styles.kpiSub}>
              RevPAR: <strong>{currency} {kpis.revPar.toLocaleString()}</strong> • Avg{' '}
              {kpis.avgLengthOfStay}N
            </div>
          </div>
          <div className={styles.kpiIconNavy}>
            <TrendingUp size={21} />
          </div>
        </article>

        <article className={`${styles.kpiCard} ${styles.kpiGold}`} style={{ animationDelay: '210ms' }}>
          <div className={styles.kpiBody}>
            <span className={styles.kpiLabel}>Guest Satisfaction</span>
            <div className={styles.kpiValue}>
              {feedbackSummary.avgOverall > 0 ? (
                <AnimatedValue value={feedbackSummary.avgOverall} decimals={1} suffix=" / 5" />
              ) : (
                '—'
              )}
            </div>
            <div className={styles.kpiSub}>
              {feedbackSummary.totalReviews > 0
                ? `${feedbackSummary.totalReviews} verified stay review(s)`
                : 'Awaiting verified ratings'}
            </div>
          </div>
          <div className={styles.kpiIconGold}>
            <Star size={21} fill={feedbackSummary.avgOverall > 0 ? '#dca442' : 'none'} />
          </div>
        </article>
      </section>

      {/* ==================== VIEW 1: EXECUTIVE REPORTING OVERVIEW ==================== */}
      {activeView === 'dashboard' && (
        <div className={styles.viewStage}>
          <div className={styles.twoColWide}>
            <section className={styles.panelCard}>
              <div className={styles.panelHeader}>
                <div>
                  <span className={styles.panelEyebrow}>Interactive Performance Curve</span>
                  <h2 className={styles.panelTitle}>
                    Revenue &amp; Occupancy ({formatDate(meta.startDate)} – {formatDate(meta.endDate)})
                  </h2>
                </div>
                <span className={styles.badgeTeal}>
                  <Calendar size={12} /> {kpis.soldRoomNights} Room-Nights Sold
                </span>
              </div>

              <RevenueOccupancyChart data={revenueTrend} currency={currency} />
            </section>

            <RevenueDonutCard kpis={kpis} currency={currency} />
          </div>

          <section className={styles.panelCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.panelEyebrow}>Suite Category Yield Matrix</span>
                <h2 className={styles.panelTitle}>Room Category Performance</h2>
              </div>
              <span className={styles.badgeGold}>{meta.totalRooms} Active Suites</span>
            </div>

            <div className={styles.tableScroll}>
              <table className={styles.dataTable}>
                <thead>
                  <tr>
                    <th>Suite Category</th>
                    <th>Inventory</th>
                    <th>Bookings</th>
                    <th>Nights Sold</th>
                    <th>Occupancy Rate</th>
                    <th className={styles.rightAlign}>ADR</th>
                    <th className={styles.rightAlign}>Total Revenue</th>
                    <th className={styles.rightAlign}>Revenue Share</th>
                  </tr>
                </thead>
                <tbody>
                  {roomTypePerformance.map((row, idx) => (
                    <tr
                      key={row.type}
                      className={styles.tableRowAnim}
                      style={{ animationDelay: `${idx * 55}ms` }}
                    >
                      <td>
                        <div className={styles.catNameCell}>
                          <span className={styles.catDot} />
                          <strong>{row.type}</strong>
                        </div>
                      </td>
                      <td>{row.roomCount} suites</td>
                      <td>{row.bookingsCount}</td>
                      <td>{row.soldNights}</td>
                      <td>
                        <div className={styles.inlineMeter}>
                          <div className={styles.inlineTrack}>
                            <div
                              className={styles.inlineFill}
                              style={{ width: `${row.occupancyPct}%` }}
                            />
                          </div>
                          <strong>{row.occupancyPct}%</strong>
                        </div>
                      </td>
                      <td className={styles.rightAlign}>
                        {currency} {row.adr.toLocaleString()}
                      </td>
                      <td className={`${styles.rightAlign} ${styles.boldCell}`}>
                        {currency} {row.revenue.toLocaleString()}
                      </td>
                      <td className={styles.rightAlign}>
                        <span className={styles.shareBadge}>{row.revenueSharePct}%</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className={styles.panelCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.panelEyebrow}>Voice of the Guest</span>
                <h2 className={styles.panelTitle}>Guest Satisfaction &amp; Verified Reviews</h2>
              </div>
              <span className={styles.badgeTeal}>
                <ShieldCheck size={13} /> {feedbackSummary.totalReviews} Verified Review(s)
              </span>
            </div>

            <div className={styles.feedbackGrid}>
              <div className={styles.ratingScoreCard}>
                <div className={styles.bigScore}>
                  {feedbackSummary.avgOverall > 0 ? feedbackSummary.avgOverall : '—'}
                </div>
                <div className={styles.starsRow}>
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      size={17}
                      fill={s <= Math.round(feedbackSummary.avgOverall) ? '#DCA442' : 'none'}
                      color="#DCA442"
                    />
                  ))}
                </div>
                <div className={styles.scoreCaption}>Overall Hospitality Index</div>

                <div className={styles.subRatingsList}>
                  {[
                    { label: 'Cleanliness', val: feedbackSummary.avgCleanliness },
                    { label: 'Hospitality', val: feedbackSummary.avgService },
                    { label: 'Suite Comfort', val: feedbackSummary.avgComfort },
                  ].map((sr) => (
                    <div key={sr.label} className={styles.subRatingRow}>
                      <span>{sr.label}</span>
                      <div className={styles.subRatingTrack}>
                        <div
                          className={styles.subRatingFill}
                          style={{ width: `${(sr.val / 5) * 100}%` }}
                        />
                      </div>
                      <strong>{sr.val > 0 ? sr.val : '—'}</strong>
                    </div>
                  ))}
                </div>
              </div>

              <div className={styles.reviewsGrid}>
                {feedbackSummary.recentReviews.length === 0 ? (
                  <div className={styles.emptyBox}>
                    <div className={styles.emptyIconCircle}>
                      <MessageSquare size={22} />
                    </div>
                    <h4>No Verified Reviews Yet</h4>
                    <p>
                      Guest ratings submitted via the Guest Portal will appear here with category
                      scores and remarks.
                    </p>
                  </div>
                ) : (
                  feedbackSummary.recentReviews.map((rev, i) => {
                    const revInitials = (rev.guestName || 'G')
                      .split(' ')
                      .map((w) => w[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase();
                    return (
                      <article
                        key={rev._id}
                        className={styles.reviewCard}
                        style={{ animationDelay: `${i * 50}ms` }}
                      >
                        <div className={styles.reviewHead}>
                          <div className={styles.reviewAuthorWrap}>
                            <div className={styles.reviewAvatar}>{revInitials}</div>
                            <div>
                              <strong>{rev.guestName}</strong>
                              <span>
                                {rev.roomLabel} • {formatDate(rev.createdAt)}
                              </span>
                            </div>
                          </div>
                          <span className={styles.reviewStarPill}>
                            <Star size={12} fill="#DCA442" color="#DCA442" />
                            {rev.overallRating}.0
                          </span>
                        </div>
                        {rev.comment && <p className={styles.reviewComment}>“{rev.comment}”</p>}
                        <div className={styles.reviewMiniScores}>
                          <span>Cleanliness: {rev.cleanlinessRating}/5</span>
                          <span>Service: {rev.serviceRating}/5</span>
                          <span>Comfort: {rev.comfortRating}/5</span>
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* ==================== VIEW 2: 14-DAY DEMAND FORECAST & DYNAMIC PRICING ==================== */}
      {activeView === 'forecast' && (
        <div className={styles.viewStage}>
          <section className={styles.panelCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.panelEyebrow}>Predictive Occupancy Engine</span>
                <h2 className={styles.panelTitle}>14-Day Demand Forecast Timeline</h2>
              </div>
              <div className={styles.forecastMetaChips}>
                <span className={styles.badgeGold}>{peakDaysCount} Peak / High Days</span>
                <span className={styles.badgeTeal}>Avg Projected: {avgProjectedOcc}%</span>
              </div>
            </div>

            <div className={styles.fcSpotlightBar}>
              <div className={styles.fcLegend}>
                <span>
                  <i className={styles.swatchConfirmed} /> On-The-Books Confirmed
                </span>
                <span>
                  <i className={styles.swatchPeak} /> Peak (80%+)
                </span>
                <span>
                  <i className={styles.swatchHigh} /> High (60–79%)
                </span>
                <span>
                  <i className={styles.swatchModerate} /> Moderate (38–59%)
                </span>
                <span>
                  <i className={styles.swatchLow} /> Low (&lt;38%)
                </span>
              </div>

              <div className={styles.fcFocusedReadout}>
                {focusedForecast ? (
                  <>
                    <strong>
                      {focusedForecast.dayName}, {focusedForecast.label}:
                    </strong>{' '}
                    {focusedForecast.confirmedRooms}/{focusedForecast.totalRooms} confirmed (
                    {focusedForecast.confirmedPct}%) → Projected{' '}
                    <strong>{focusedForecast.projectedPct}%</strong> ({focusedForecast.demandLevel})
                  </>
                ) : (
                  <span>Hover any day bar to inspect confirmed vs projected demand</span>
                )}
              </div>
            </div>

            <div className={styles.fcTimeline}>
              {demandForecast.map((day, idx) => {
                const levelCls =
                  day.demandLevel === 'Peak'
                    ? styles.fcPeak
                    : day.demandLevel === 'High'
                    ? styles.fcHigh
                    : day.demandLevel === 'Moderate'
                    ? styles.fcModerate
                    : styles.fcLow;
                const isHovered = hoveredForecastIdx === idx;

                return (
                  <div
                    key={day.date}
                    className={`${styles.fcCol} ${day.isWeekend ? styles.fcWeekendCol : ''} ${
                      isHovered ? styles.fcColActive : ''
                    }`}
                    style={{ animationDelay: `${idx * 35}ms` }}
                    onMouseEnter={() => setHoveredForecastIdx(idx)}
                    onMouseLeave={() => setHoveredForecastIdx(null)}
                  >
                    <div className={styles.fcPctTop}>{day.projectedPct}%</div>

                    <div className={styles.fcBarRail}>
                      <div
                        className={`${styles.fcProjectedBar} ${levelCls}`}
                        style={{ height: `${Math.max(8, day.projectedPct)}%` }}
                      />
                      {day.confirmedPct > 0 && (
                        <div
                          className={styles.fcConfirmedBar}
                          style={{ height: `${Math.max(6, day.confirmedPct)}%` }}
                        />
                      )}
                    </div>

                    <div className={styles.fcDayLabel}>{day.dayName}</div>
                    <div className={styles.fcDateLabel}>{day.label}</div>
                    <span className={`${styles.fcDotTag} ${levelCls}`}>{day.demandLevel}</span>
                  </div>
                );
              })}
            </div>
          </section>

          <section className={styles.panelCard}>
            <div className={styles.panelHeader}>
              <div>
                <span className={styles.panelEyebrow}>Automated Yield Optimization</span>
                <h2 className={styles.panelTitle}>Dynamic Pricing Studio</h2>
              </div>
              <span className={styles.badgeGold}>Updates System Settings &amp; Live Inventory</span>
            </div>

            <div className={styles.pricingGrid}>
              {pricingRecommendations.map((rec, idx) => {
                const isUp = rec.adjustmentPct > 0;
                const isDown = rec.adjustmentPct < 0;
                const draftVal = Number(customRates[rec.roomType] ?? rec.suggestedRate);
                const diffFromCurrent = draftVal - rec.currentRate;

                return (
                  <article
                    key={rec.roomType}
                    className={styles.pricingCard}
                    style={{ animationDelay: `${idx * 70}ms` }}
                  >
                    <div className={styles.pricingCardTop}>
                      <div>
                        <h3>{rec.roomType}</h3>
                        <span className={styles.pricingSubMeta}>
                          {rec.roomCount} suites • Next 14d Booked: {rec.upcomingOccPct}%
                        </span>
                      </div>

                      <span
                        className={`${styles.strategyBadge} ${
                          isUp ? styles.stratUp : isDown ? styles.stratDown : styles.stratHold
                        }`}
                      >
                        {isUp ? (
                          <ArrowUpRight size={13} />
                        ) : isDown ? (
                          <ArrowDownRight size={13} />
                        ) : (
                          <Minus size={13} />
                        )}
                        {rec.strategy}
                      </span>
                    </div>

                    <div className={styles.demandMeterWrap}>
                      <div className={styles.demandMeterTop}>
                        <span>Blended Demand Index</span>
                        <strong>{rec.blendedDemandPct}%</strong>
                      </div>
                      <div className={styles.demandMeterTrack}>
                        <div
                          className={styles.demandMeterFill}
                          style={{ width: `${rec.blendedDemandPct}%` }}
                        />
                      </div>
                    </div>

                    <p className={styles.pricingReason}>{rec.reason}</p>

                    <div className={styles.rateCompareStrip}>
                      <div>
                        <small>Current Tariff</small>
                        <strong>
                          {currency} {rec.currentRate.toLocaleString()}
                        </strong>
                      </div>
                      <ArrowRight size={16} className={styles.rateArrow} />
                      <div style={{ textAlign: 'right' }}>
                        <small>AI Suggested ({rec.adjustmentPct > 0 ? '+' : ''}{rec.adjustmentPct}%)</small>
                        <strong className={styles.suggestedAmt}>
                          {currency} {rec.suggestedRate.toLocaleString()}
                        </strong>
                      </div>
                    </div>

                    <div className={styles.nudgeRow}>
                      <button
                        type="button"
                        className={styles.nudgeChip}
                        onClick={() => handleNudgeRate(rec.roomType, rec.currentRate, -5)}
                      >
                        -5%
                      </button>
                      <button
                        type="button"
                        className={styles.nudgeChipGold}
                        onClick={() =>
                          setCustomRates((p) => ({ ...p, [rec.roomType]: rec.suggestedRate }))
                        }
                      >
                        Suggested
                      </button>
                      <button
                        type="button"
                        className={styles.nudgeChip}
                        onClick={() => handleNudgeRate(rec.roomType, rec.currentRate, 5)}
                      >
                        +5%
                      </button>
                      <button
                        type="button"
                        className={styles.nudgeChip}
                        onClick={() => handleNudgeRate(rec.roomType, rec.currentRate, 10)}
                      >
                        +10%
                      </button>
                    </div>

                    <div className={styles.rateInputRow}>
                      <div className={styles.rateFieldWrap}>
                        <span>{currency}</span>
                        <input
                          type="number"
                          min={1000}
                          step={500}
                          value={customRates[rec.roomType] ?? rec.suggestedRate}
                          onChange={(e) =>
                            setCustomRates((prev) => ({
                              ...prev,
                              [rec.roomType]: e.target.value,
                            }))
                          }
                        />
                      </div>

                      <button
                        type="button"
                        className={styles.applyRateBtn}
                        disabled={applyingType === rec.roomType}
                        onClick={() => handleApplyDynamicRate(rec.roomType, draftVal)}
                      >
                        {applyingType === rec.roomType
                          ? 'Syncing...'
                          : diffFromCurrent === 0
                          ? 'Confirm Rate'
                          : 'Apply Live'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* ==================== VIEW 3: SERVICE OFFERINGS & OPERATIONS ==================== */}
      {activeView === 'insights' && (
        <div className={styles.viewStage}>
          <section className={styles.insightsGrid}>
            {serviceInsights.map((ins, idx) => (
              <article
                key={idx}
                className={`${styles.insightCard} ${
                  ins.type === 'maintenance' || ins.type === 'warning'
                    ? styles.insightWarn
                    : styles.insightTeal
                }`}
                style={{ animationDelay: `${idx * 60}ms` }}
              >
                <div className={styles.insightIcon}>
                  {ins.type === 'maintenance' || ins.type === 'warning' ? (
                    <AlertTriangle size={18} />
                  ) : (
                    <Lightbulb size={18} />
                  )}
                </div>
                <div>
                  <h4>{ins.title}</h4>
                  <p>{ins.detail}</p>
                </div>
              </article>
            ))}
          </section>

          <div className={styles.twoColEqual}>
            {/* UPGRADED ANCILLARY SERVICES CARD (SYNCED WITH 4 FOLIO SERVICES) */}
            <section className={styles.panelCard}>
              <div className={styles.panelHeader}>
                <div>
                  <span className={styles.panelEyebrow}>Ancillary Revenue Intelligence</span>
                  <h2 className={styles.panelTitle}>Additional Services Performance</h2>
                </div>
                <span className={styles.badgeTeal}>Attach Rate: {kpis.serviceAttachRate}%</span>
              </div>

              <div className={styles.srvSummaryStrip}>
                <div className={styles.srvSummaryCell}>
                  <span>Ancillary Revenue</span>
                  <strong>
                    {currency} {totalAncillaryRev.toLocaleString()}
                  </strong>
                </div>
                <div className={styles.srvSummaryDivider} />
                <div className={styles.srvSummaryCell}>
                  <span>Folio Orders</span>
                  <strong>{totalAncillaryOrders} Order(s)</strong>
                </div>
                <div className={styles.srvSummaryDivider} />
                <div className={styles.srvSummaryCell}>
                  <span>Top Service</span>
                  <strong className={styles.srvTopLeader}>
                    {totalAncillaryRev > 0 ? syncedServiceBreakdown[0]?.category : '—'}
                  </strong>
                </div>
              </div>

              <div className={styles.srvCardsGrid}>
                {syncedServiceBreakdown.map((srv, i) => {
                  const metaCfg = FOLIO_SERVICE_META[srv.category] || FOLIO_SERVICE_META.Other;
                  const IconComp = metaCfg.icon;
                  const pct = Math.round((srv.revenue / maxServiceRev) * 100);
                  const isActive = srv.revenue > 0;

                  const iconThemeCls =
                    metaCfg.accent === 'gold'
                      ? styles.srvIconGold
                      : metaCfg.accent === 'teal'
                      ? styles.srvIconTeal
                      : metaCfg.accent === 'navy'
                      ? styles.srvIconNavy
                      : styles.srvIconSlate;

                  return (
                    <div
                      key={srv.category}
                      className={`${styles.srvTile} ${isActive ? styles.srvTileActive : ''}`}
                      style={{ animationDelay: `${i * 55}ms` }}
                    >
                      <div className={styles.srvTileTop}>
                        <div className={styles.srvTileLeft}>
                          <span className={`${styles.srvTileIcon} ${iconThemeCls}`}>
                            <IconComp size={16} />
                          </span>
                          <div>
                            <div className={styles.srvTileTitle}>{metaCfg.label}</div>
                            <div className={styles.srvTileSub}>{metaCfg.subtitle}</div>
                          </div>
                        </div>

                        <div className={styles.srvTileRight}>
                          <div className={styles.srvTileAmount}>
                            {currency} {srv.revenue.toLocaleString()}
                          </div>
                          <div className={styles.srvTileMeta}>
                            <span>{srv.orders} order(s)</span>
                            <span className={styles.srvSharePill}>{srv.sharePct}% share</span>
                          </div>
                        </div>
                      </div>

                      <div className={styles.srvTrack}>
                        <div
                          className={styles.srvFill}
                          style={{ width: `${isActive ? Math.max(8, pct) : 0}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* OPERATIONS HEALTH WITH RADIAL GAUGES */}
            <section className={styles.panelCard}>
              <div className={styles.panelHeader}>
                <div>
                  <span className={styles.panelEyebrow}>Operational Excellence</span>
                  <h2 className={styles.panelTitle}>Housekeeping &amp; Engineering Health</h2>
                </div>
              </div>

              <div className={styles.opsGaugeGrid}>
                <div className={styles.opsGaugeCard}>
                  <RadialRing
                    percent={operations.housekeeping.completionRate}
                    size={82}
                    stroke={7}
                    color="#0f766e"
                    trackColor="#e2e8f0"
                    label="Done"
                  />
                  <div className={styles.opsGaugeMeta}>
                    <div className={styles.opsGaugeTitle}>
                      <Sparkles size={14} color="#0f766e" /> Housekeeping
                    </div>
                    <p>
                      <strong>{operations.housekeeping.completed}</strong> completed •{' '}
                      <strong>{operations.housekeeping.pending}</strong> pending
                    </p>
                    <span className={styles.opsTag}>
                      {operations.housekeeping.guestRequests} Guest-Requested
                    </span>
                  </div>
                </div>

                <div className={styles.opsGaugeCard}>
                  <RadialRing
                    percent={operations.maintenance.resolutionRate}
                    size={82}
                    stroke={7}
                    color="#dca442"
                    trackColor="#f3ebd8"
                    label="Fixed"
                  />
                  <div className={styles.opsGaugeMeta}>
                    <div className={styles.opsGaugeTitle}>
                      <Wrench size={14} color="#b48a3e" /> Engineering
                    </div>
                    <p>
                      <strong>{operations.maintenance.resolved}</strong> resolved •{' '}
                      <strong>{operations.maintenance.open}</strong> open
                    </p>
                    <span className={styles.opsTagGold}>
                      {operations.maintenance.guestComplaints} Guest Tickets
                    </span>
                  </div>
                </div>
              </div>

              <div className={styles.hotspotsWrap}>
                <div className={styles.hotspotsTitle}>Maintenance Issue Hotspots</div>
                {operations.maintenance.hotspots.length === 0 ? (
                  <div className={styles.hotspotsEmpty}>
                    Zero maintenance incidents recorded in this period.
                  </div>
                ) : (
                  <div className={styles.hotspotChips}>
                    {operations.maintenance.hotspots.map((h) => (
                      <span key={h.category} className={styles.hotspotChip}>
                        <span>{h.category}</span>
                        <strong>{h.count}</strong>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};

export default ReportsAnalytics;
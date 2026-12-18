// Temperature tab › Cooling Expense Monitor › "Cooling cost over time" (14 Dec 2026, the developer's request
// with a heat line chart example): the whole fleet's cooling cost (SAR) along the period: one point per hour
// for Today / Yesterday, one per day for Last 7 / 30 days. The line and the area under it take a heat colour
// by value (green low → yellow → orange → red high); dashed lines mark the peak; hover shows each point.
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { ChartTip, useHideOutside, type TipLine } from './chartHover';

export interface HeatPoint {
  /** x-axis label (hour or date) */
  label: string;
  /** hover title (time range or date) */
  title: string;
  /** cooling cost, SAR */
  v: number;
  /** cooling hours in this point */
  h: number;
  /** vehicles cooling in this point */
  n: number;
  /** km driven while the reefer ran in this point */
  km?: number;
}

const ML = 44; // left margin (y labels)
const MR = 14;
const MT = 14;
const MB = 22; // x labels

/** Heat colour of a share 0..1: green → yellow → orange → red. */
const STOPS: [number, [number, number, number]][] = [
  [0, [16, 185, 129]],
  [0.45, [250, 204, 21]],
  [0.72, [249, 115, 22]],
  [1, [239, 68, 68]],
];
export function heat(f: number): string {
  const x = Math.max(0, Math.min(1, f));
  for (let i = 1; i < STOPS.length; i++) {
    const [b, cb] = STOPS[i]!;
    const [a, ca] = STOPS[i - 1]!;
    if (x <= b) {
      const k = (x - a) / (b - a || 1);
      const c = ca.map((v, j) => Math.round(v + (cb[j]! - v) * k));
      return `rgb(${c[0]},${c[1]},${c[2]})`;
    }
  }
  return 'rgb(239,68,68)';
}

/** 1, 2, 2.5, 5 × 10^k: a round axis step. */
function niceStep(raw: number): number {
  const p = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 0.1))));
  const f = raw / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
}

/** Smooth path through the points (Catmull-Rom as cubic Béziers), y kept inside [top, base]. */
function smooth(pts: [number, number][], top: number, base: number): string {
  if (!pts.length) return '';
  if (pts.length === 1) return `M${pts[0]![0]},${pts[0]![1]}`;
  const cl = (y: number) => Math.max(top, Math.min(base, y));
  let d = `M${pts[0]![0]},${pts[0]![1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]!;
    const p1 = pts[i]!;
    const p2 = pts[i + 1]!;
    const p3 = pts[i + 2] ?? p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = cl(p1[1] + (p2[1] - p0[1]) / 6);
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = cl(p2[1] - (p3[1] - p1[1]) / 6);
    d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

export function CostHeatChart({
  points,
  slots,
  every,
  money,
  lines,
  empty,
}: {
  points: HeatPoint[];
  /** places on the x axis (24 for a day, so Today ends at the current hour) */
  slots: number;
  /** show every n-th x label */
  every: number;
  money: (v: number) => string;
  lines: (p: HeatPoint) => TipLine[];
  empty: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<[number, number]>([600, 220]);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize([Math.max(200, el.clientWidth), Math.max(120, el.clientHeight)]));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const [W, H] = size;
  const [cur, setCur] = useState<number | null>(null);
  const hide = useRef(() => setCur(null)).current;
  useHideOutside(box, cur != null, hide);
  const id = useMemo(() => 'chg' + Math.random().toString(36).slice(2, 8), []);

  const max = Math.max(0, ...points.map((p) => p.v));
  const step = niceStep(Math.max(max, 1) / 4);
  const top = step * Math.ceil(Math.max(max, 1) / step);
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, k) => k * step);
  const base = H - MB;
  const pw = W - ML - MR;
  const xOf = (i: number) => ML + (slots <= 1 ? pw / 2 : (i / (slots - 1)) * pw);
  const yOf = (v: number) => base - (v / top) * (base - MT);
  const pts: [number, number][] = points.map((p, i) => [xOf(i), yOf(p.v)]);
  const line = smooth(pts, MT, base);
  const last = pts[pts.length - 1];
  const area = last ? `${line} L${last[0].toFixed(1)},${base} L${pts[0]![0].toFixed(1)},${base} Z` : '';
  const peak = points.reduce((b, p, i) => (p.v > (points[b]?.v ?? -1) ? i : b), 0);
  const hasData = max > 0;

  // the heat colours along x: one stop per point, by its value
  const x0 = pts[0]?.[0] ?? ML;
  const x1 = last?.[0] ?? W - MR;
  const stops = points.map((p, i) => ({ o: x1 > x0 ? (pts[i]![0] - x0) / (x1 - x0) : 0, c: heat(max ? p.v / max : 0) }));

  const onMove = (e: React.MouseEvent) => {
    const el = box.current;
    if (!el || !points.length) return;
    const r = el.getBoundingClientRect();
    // the dashboard is zoomed: page px → this box's own px
    const x = (e.clientX - r.left) * (el.clientWidth / r.width);
    const i = Math.round(((x - ML) / (pw || 1)) * (slots - 1));
    setCur(i >= 0 && i < points.length ? i : null);
  };
  const lbl: CSSProperties = { fontSize: 9.5, fill: '#94A0AF' } as CSSProperties;
  const p = cur != null ? points[cur] : null;

  return (
    <div
      ref={box}
      dir="ltr"
      onMouseMove={onMove}
      onMouseLeave={() => setCur(null)}
      style={{ flex: 1, minHeight: 0, position: 'relative', cursor: hasData ? 'crosshair' : undefined }}
    >
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ display: 'block', position: 'absolute', inset: 0 }}>
        <defs>
          <linearGradient id={id + 'x'} x1={x0} x2={x1} y1="0" y2="0" gradientUnits="userSpaceOnUse">
            {stops.map((s, i) => (
              <stop key={i} offset={s.o} stopColor={s.c} />
            ))}
          </linearGradient>
          <linearGradient id={id + 'f'} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
            <stop offset="1" stopColor="#fff" stopOpacity="0.25" />
          </linearGradient>
          <mask id={id + 'm'}>
            <rect x="0" y="0" width={W} height={H} fill={`url(#${id}f)`} />
          </mask>
        </defs>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={ML} x2={W - MR} y1={yOf(v)} y2={yOf(v)} stroke={v === 0 ? '#D5DAE1' : '#EEF0F2'} strokeDasharray={v === 0 ? undefined : '3 3'} />
            <text x={ML - 6} y={yOf(v) + 3} textAnchor="end" style={lbl}>
              {money(v)}
            </text>
          </g>
        ))}
        {Array.from({ length: slots }, (_, i) => i)
          .filter((i) => i % every === 0 || i === slots - 1)
          .map((i) => (
            <text key={i} x={xOf(i)} y={H - 6} textAnchor="middle" style={lbl}>
              {points[i]?.label ?? labelAt(points, i)}
            </text>
          ))}
        {hasData && (
          <>
            <path d={area} fill={`url(#${id}x)`} mask={`url(#${id}m)`} />
            <path d={line} fill="none" stroke={`url(#${id}x)`} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
            <path d={line} fill="none" stroke="#fff" strokeOpacity={0.7} strokeWidth={1} />
            {/* the peak, as the example: dashed lines to both axes and its value */}
            {pts[peak] && (
              <g>
                <line x1={ML} x2={W - MR} y1={pts[peak]![1]} y2={pts[peak]![1]} stroke="#EF4444" strokeDasharray="4 3" strokeOpacity={0.7} />
                <line x1={pts[peak]![0]} x2={pts[peak]![0]} y1={MT} y2={base} stroke="#EF4444" strokeDasharray="4 3" strokeOpacity={0.7} />
                <circle cx={pts[peak]![0]} cy={pts[peak]![1]} r={4} fill="#fff" stroke="#EF4444" strokeWidth={2} />
              </g>
            )}
            {cur != null && pts[cur] && (
              <g pointerEvents="none">
                <line x1={pts[cur]![0]} x2={pts[cur]![0]} y1={MT} y2={base} stroke="#0B1B2B" strokeOpacity={0.35} />
                <circle cx={pts[cur]![0]} cy={pts[cur]![1]} r={4.5} fill={heat(max ? points[cur]!.v / max : 0)} stroke="#fff" strokeWidth={2} />
              </g>
            )}
          </>
        )}
      </svg>
      {hasData && pts[peak] && (
        <span
          style={{
            position: 'absolute',
            right: 2,
            top: Math.max(0, pts[peak]![1] - 9),
            padding: '1px 6px',
            borderRadius: 6,
            background: '#EF4444',
            color: '#fff',
            fontSize: 10,
            fontWeight: 700,
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
          }}
        >
          {money(points[peak]!.v)}
        </span>
      )}
      {!hasData && (
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: 12, color: '#8A97A5' }}>{empty}</div>
      )}
      {p && cur != null && pts[cur] && <ChartTip x={pts[cur]![0]} w={W} title={p.title} lines={lines(p)} />}
    </div>
  );
}

/** x label for a place with no point yet (the rest of Today): the hour. */
const labelAt = (_p: HeatPoint[], i: number) => String(i).padStart(2, '0') + ':00';

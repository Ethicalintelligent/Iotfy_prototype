// Vehicle Details › Fuel, second row (9 Dec 2026, dev/irfan; the developer's EIT Fuel monitoring prototype ›
// Grid View, version of 9 Dec 16:01): "Fuel vs Odometer" (fuel filled and distance driven per day, last 7 / 15 /
// 30 days, two bars per day on their own axes) and "Average Fleet Mileage" (km/L per day, last 7 days). Both read
// the vehicle's shared fuel history (screens/shared/fuel.ts `history90`, demo), as the design does.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { FuelHistoryDay, FuelRecord } from '../../shared/fuel';
import { num } from '../model';
import { I } from './kit';
import { pt } from './locales';
import { unitText } from '../locales';
// The period dropdown's styles; imported here too because Map View and Centralized Tracking open these popups.
import '../fuel.css';

const ODO_ICON = '<path d="M3 12h4l3 8 4-16 3 8h4"/>';
const FUEL_ICON =
  '<path d="M3 22h12M4 9h10M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18"/><path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 4 0V9.83a2 2 0 0 0-.59-1.42L18 5"/>';
const OPTS: [string, string][] = [
  ['7', 'p7'],
  ['15', 'p15'],
  ['30', 'p30'],
];
const fmt = (n: number) => n.toLocaleString('en-US');
const noYear = (d: string) => d.replace(/ \d{4}$/, '');
const CARD: CSSProperties = {
  borderRadius: 12,
  boxShadow: 'inset 0 0 0 1px #E9ECEF',
  padding: 14,
  display: 'flex',
  flexDirection: 'column',
  gap: 12,
  minWidth: 0,
};
const TRUNC: CSSProperties = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };

/** A bar with rounded top corners (the design's path). */
const barPath = (x: number, w: number, base: number, h: number, r: number) => {
  const y = base - h;
  return `M${x},${base}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${base}Z`;
};
const niceStep = (x: number) => {
  if (x <= 0) return 10;
  const p = Math.pow(10, Math.floor(Math.log10(x)));
  const f = x / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
};

interface OdoDay {
  fl: number;
  km: number;
  lab: string;
  full: string;
}
/** The design's odoChart: fuel filled (green, litres, left axis) and odometer distance (teal, km, right axis). */
function OdoChart({ days }: { days: OdoDay[] }) {
  const W = 560;
  const H = 250;
  const L = 40;
  const R = 46;
  const T = 30;
  const B = 32;
  const iw = W - L - R;
  const ih = H - T - B;
  const n = days.length;
  const mF = niceStep(Math.max(...days.map((d) => d.fl)) / 4) * 4;
  const mK = niceStep(Math.max(...days.map((d) => d.km)) / 4) * 4;
  const slot = iw / n;
  const bw = Math.max(4, Math.min(22, slot * 0.3));
  const gap = Math.min(3, slot * 0.06);
  const base = T + ih;
  const bar = (x: number, h: number, fill: string) =>
    h > 0 ? <path d={barPath(x, bw, base, h, Math.min(4, bw / 2, h))} fill={fill} /> : null;
  const step = n > 20 ? 5 : n > 10 ? 3 : 1;
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width="100%"
      style={{ display: 'block', height: 'auto' }}
      role="img"
      aria-label={pt('fuel.odoChartAria')}
    >
      <defs>
        <linearGradient id="gvof" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3FBF8C" />
          <stop offset="1" stopColor="#0B9467" />
        </linearGradient>
        <linearGradient id="gvok" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5EC2CC" />
          <stop offset="1" stopColor="#2B98A5" />
        </linearGradient>
      </defs>
      {[0, 1, 2, 3, 4].map((i) => {
        const y = T + ih - (ih * i) / 4;
        return (
          <g key={'g' + i}>
            <line x1={L} x2={W - R} y1={y} y2={y} stroke="#E3E7EC" strokeWidth={1} strokeDasharray={i ? '3 3' : undefined} />
            <text x={L - 7} y={y + 4} textAnchor="end" style={{ fill: '#0B9467', fontSize: 12, fontWeight: 600 }}>
              {Math.round((mF * i) / 4)}
            </text>
            <text x={W - R + 7} y={y + 4} style={{ fill: '#0E7490', fontSize: 12, fontWeight: 600 }}>
              {Math.round((mK * i) / 4).toLocaleString('en-US')}
            </text>
          </g>
        );
      })}
      <text x={4} y={T - 14} style={{ fill: '#0B9467', fontSize: 12, fontWeight: 700 }}>
        {pt('fuel.litres')}
      </text>
      <text x={W - R + 7} y={T - 14} style={{ fill: '#0E7490', fontSize: 12, fontWeight: 700 }}>
        {pt('fuel.km')}
      </text>
      {days.map((d, i) => {
        const cx = L + slot * i + slot / 2;
        return (
          <g key={d.full}>
            {bar(cx - gap / 2 - bw, (d.fl / mF) * ih, 'url(#gvof)')}
            {bar(cx + gap / 2, (d.km / mK) * ih, 'url(#gvok)')}
            {(n - 1 - i) % step === 0 && (
              <text x={cx} y={H - 12} textAnchor="middle" style={{ fill: '#4B5563', fontSize: 12, fontWeight: 500 }}>
                {d.lab}
              </text>
            )}
            <rect x={L + slot * i} y={T} width={slot} height={ih} fill="transparent" style={{ cursor: 'default' }}>
              <title>{pt('fuel.tipOdo', { d: d.full, fl: unitText(d.fl + ' L'), km: unitText(d.km.toLocaleString('en-US') + ' km') })}</title>
            </rect>
          </g>
        );
      })}
    </svg>
  );
}

interface MgDay {
  lab: string;
  kmpl: number;
  km: number;
  l: number;
}
/** The design's mgChart: mileage (km/L) per day as blue bars. */
function MgChart({ days }: { days: MgDay[] }) {
  const W = 560;
  const H = 270;
  const L = 58;
  const R = 12;
  const T = 14;
  const B = 40;
  const iw = W - L - R;
  const ih = H - T - B;
  const n = days.length;
  const mx = Math.max(...days.map((d) => d.kmpl), 1);
  const stp = (() => {
    const r = mx / 4;
    const p = Math.pow(10, Math.floor(Math.log10(r)));
    const f = r / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
  })();
  const top = stp * 4;
  const slot = iw / n;
  const bw = Math.min(56, slot * 0.34);
  const base = T + ih;
  const lines: ReactNode[] = [];
  for (let i = 0; i <= 8; i++) {
    const y = T + ih - (ih * i) / 8;
    lines.push(<line key={'l' + i} x1={L} x2={W - R} y1={y} y2={y} stroke="#E6E9EE" strokeWidth={1} />);
    if (i % 2 === 0)
      lines.push(
        <text key={'t' + i} x={L - 10} y={y + 4} textAnchor="end" style={{ fill: '#4B5563', fontSize: 12 }}>
          {i ? +((stp * i) / 2).toFixed(2) : 0}
        </text>,
      );
  }
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width="100%"
      style={{ display: 'block', height: 'auto' }}
      role="img"
      aria-label={pt('fuel.mgAria')}
    >
      {lines}
      <line x1={L} x2={L} y1={T} y2={T + ih} stroke="#E6E9EE" />
      <text
        transform={`translate(16 ${T + ih / 2}) rotate(-90)`}
        textAnchor="middle"
        style={{ fill: '#4B5563', fontSize: 13 }}
      >
        {pt('fuel.mgAxis')}
      </text>
      {days.map((d, i) => {
        const cx = L + slot * i + slot / 2;
        const h = (d.kmpl / top) * ih;
        return (
          <g key={d.lab + i}>
            {h > 0 && <path d={barPath(cx - bw / 2, bw, base, h, Math.min(3, h))} fill="#03A1F0" />}
            <text x={cx} y={H - 14} textAnchor="middle" style={{ fill: '#4B5563', fontSize: 12 }}>
              {d.lab}
            </text>
            <rect x={L + slot * i} y={T} width={slot} height={ih} fill="transparent">
              <title>{pt('fuel.tipMg', { d: d.lab, m: d.kmpl, km: unitText(d.km + ' km'), l: unitText(d.l + ' L') })}</title>
            </rect>
          </g>
        );
      })}
    </svg>
  );
}

const Head = ({ icon, bg, fg, title, sub, right }: { icon: string; bg: string; fg: string; title: string; sub: string; right: ReactNode }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
    <span style={{ width: 30, height: 30, borderRadius: 8, background: bg, color: fg, display: 'grid', placeItems: 'center' }}>
      <I d={icon} size={16} />
    </span>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ fontSize: 16, fontWeight: 700, color: '#0B1B2B' }}>{title}</div>
      <div style={{ fontSize: 13, color: '#4B5563', fontWeight: 500 }}>{sub}</div>
    </div>
    {right}
  </div>
);

/** The second row of the Fuel section: Fuel vs Odometer | Average Fleet Mileage. */
export function FuelTrends({ fu, odometer }: { fu: FuelRecord; odometer: string }) {
  const [odoP, setOdoP] = useState('7');
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', away, true);
    return () => document.removeEventListener('pointerdown', away, true);
  }, [open]);

  const h90: FuelHistoryDay[] = fu.history90 ?? fu.history30 ?? fu.history ?? [];
  // Fuel vs Odometer: the period's days, oldest first, ending yesterday.
  const n = +odoP;
  const src = h90.slice(0, n).reverse();
  const days: OdoDay[] = src.map((d, i) => ({
    fl: d.refuelled || 0,
    km: d.distance || 0,
    lab: i === src.length - 1 ? pt('fuel.yesterday') : noYear(d.date).replace(/^0/, ''),
    full: d.date,
  }));
  const fl = days.reduce((x, d) => x + d.fl, 0);
  const km = days.reduce((x, d) => x + d.km, 0);
  const fills = days.filter((d) => d.fl > 0).length;
  const end = Math.max(0, Math.round((num(odometer) ?? 0) - (fu.distToday || 0)));
  const start = Math.max(0, end - km);
  const label = pt('fuel.' + OPTS.find((o) => o[0] === odoP)![1]);
  // Average Fleet Mileage: last 7 days.
  const lab = (ds: string) => {
    const p = ds.split(' ');
    return `${p[0]}.${p[1]}.${(p[2] ?? '').slice(2)}`;
  };
  const mg: MgDay[] = h90
    .slice(0, 7)
    .reverse()
    .map((d) => ({ lab: lab(d.date), kmpl: d.kmpl || 0, km: d.distance || 0, l: d.consumed || 0 }));
  const mgKm = mg.reduce((x, d) => x + d.km, 0);
  const mgL = mg.reduce((x, d) => x + d.l, 0);
  const avg = pt('fuel.kmpl', { v: mgL ? +(mgKm / mgL).toFixed(2) : 0 });

  const swatch = (bg: string) => <span style={{ width: 11, height: 11, borderRadius: 3, background: bg }} />;
  return (
    <div
      style={{
        borderTop: '1px solid #EEF0F3',
        paddingTop: 14,
        display: 'grid',
        gridTemplateColumns: 'repeat(2,minmax(0,1fr))',
        gap: 16,
        alignItems: 'stretch',
      }}
    >
      <div style={CARD}>
        <Head
          icon={ODO_ICON}
          bg="#E5F6F7"
          fg="#0E7490"
          title={pt('fuel.fvo')}
          sub={
            days.length ? pt('fuel.fvoSub', { d: noYear(days[0]!.full) }) : pt('fuel.fvoNone')
          }
          right={
            <div ref={box} style={{ position: 'relative' }}>
              <button
                type="button"
                className="gvf-odo-btn"
                aria-label={pt('fuel.period')}
                aria-haspopup="listbox"
                aria-expanded={open}
                onClick={() => setOpen((o) => !o)}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="15"
                  height="15"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ display: 'block', flexShrink: 0 }}
                  aria-hidden="true"
                >
                  <rect x="3" y="4" width="18" height="18" rx="2" />
                  <path d="M16 2v4M8 2v4M3 10h18" />
                </svg>
                <span style={{ flex: 1, minWidth: 0, textAlign: 'start', fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap' }}>
                  {label}
                </span>
                <svg
                  viewBox="0 0 24 24"
                  width="14"
                  height="14"
                  fill="none"
                  stroke="#0E7F5E"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ display: 'block', flexShrink: 0, transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }}
                  aria-hidden="true"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
              {open && (
                <div className="gvf-odo-menu" role="listbox" aria-label={pt('fuel.periodList')}>
                  {OPTS.map(([k, l]) => (
                    <button
                      key={k}
                      type="button"
                      role="option"
                      aria-selected={k === odoP}
                      className="gvf-odo-opt"
                      style={{
                        background: k === odoP ? '#E6F5EF' : undefined,
                        color: k === odoP ? '#0E7F5E' : '#0B1B2B',
                      }}
                      onClick={() => {
                        setOdoP(k);
                        setOpen(false);
                      }}
                    >
                      {pt('fuel.' + l)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          }
        />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div style={{ padding: '12px 14px', borderRadius: 12, background: '#E6F5EF', minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: '#2B3644' }}>{pt('fuel.totalFilled')}</div>
            <div style={{ fontSize: 22, fontWeight: 700, color: '#0B9467' }}>{unitText(fmt(fl) + ' L')}</div>
            <div style={{ ...TRUNC, fontSize: 12.5, color: '#4B5563' }}>
              {pt(fills === 1 ? 'fuel.refuels1' : 'fuel.refuelsN', { n: fills, d: n })}
            </div>
          </div>
          <div style={{ padding: '12px 14px', borderRadius: 12, background: '#E5F6F7', minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: '#2B3644' }}>{pt('fuel.odoDist')}</div>
            <div style={{ fontSize: 22, fontWeight: 700, color: '#0E7490' }}>{unitText(fmt(km) + ' km')}</div>
            <div style={{ ...TRUNC, fontSize: 12.5, color: '#4B5563' }}>
              {pt('fuel.odoRange', { a: fmt(start), b: unitText(fmt(end) + ' km') })}
            </div>
          </div>
        </div>
        <div style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
          {days.length ? <OdoChart days={days} /> : null}
        </div>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: 16,
            fontSize: 13,
            fontWeight: 500,
            color: '#4B5563',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {swatch('#0B9467')}
            {pt('fuel.filledL')}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {swatch('#2B98A5')}
            {pt('fuel.odoKm')}
          </span>
        </div>
      </div>
      <div style={CARD}>
        <Head
          icon={FUEL_ICON}
          bg="#E1F3FD"
          fg="#0284C7"
          title={pt('fuel.avgMileage')}
          sub={pt('fuel.avgSub')}
          right={
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                fontSize: 13,
                fontWeight: 600,
                color: '#2B3644',
                whiteSpace: 'nowrap',
              }}
            >
              <span style={{ width: 11, height: 11, borderRadius: '50%', background: '#03A1F0' }} />
              {avg}
            </div>
          }
        />
        <div style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
          {mg.length ? <MgChart days={mg} /> : null}
        </div>
      </div>
    </div>
  );
}

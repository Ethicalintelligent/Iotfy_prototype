// Fuel Details (formerly Vehicle Details › Fuel), a widget row (9 Dec 2026, dev/irfan; the developer's EIT Fuel monitoring prototype ›
// Grid View, version of 9 Dec 16:01): "Fuel vs Odometer" (fuel filled and distance driven per day, last 7 / 15 /
// 30 days, two bars per day on their own axes) and "Average Fleet Mileage" (km/L per day, last 7 days). Both read
// the vehicle's shared fuel history (screens/shared/fuel.ts `history90`, demo), as the design does.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { SAR0, type FuelHistoryDay, type FuelRecord } from '../../shared/fuel';
import { num } from '../model';
import { I, SectionHead } from './kit';
import { pt } from './locales';
import { unitText } from '../locales';
// The Dashboard Fuel tab's dark chart tooltip (11 Dec 2026, the developer's request: "hover like dashboard").
import { CTip, type TipAt } from '../../dash/fuel/parts';
import { gr } from '../../dash/fuel/model';
// The period dropdown's styles; imported here too because Map View and Centralized Tracking open these popups.
import '../fuel.css';
// `.dft-ctip` (the tooltip's look; every rule in this sheet is prefixed, so nothing else changes).
import '../../dash/fuel.css';

/** The hovered column's tooltip, hidden when anything scrolls (as on the Dashboard). */
function useChartTip() {
  const [tip, setTip] = useState<TipAt>(null);
  useEffect(() => {
    if (!tip) return;
    const hide = () => setTip(null);
    document.addEventListener('scroll', hide, true);
    return () => document.removeEventListener('scroll', hide, true);
  }, [tip]);
  const on = (html: ReactNode) => ({
    onMouseEnter: (e: { currentTarget: Element }) => setTip({ el: e.currentTarget as HTMLElement, html }),
    onMouseLeave: () => setTip(null),
  });
  return { tip, on };
}
/** One tooltip row as on the Dashboard: label, share bar, value, cost (or empty). */
const TipRow = ({ label, share, color, value, cost }: { label: string; share: number; color: string; value: string; cost?: string }) => (
  <div className="ctt">
    <span>{label}</span>
    <span className="ctb">
      <i style={{ width: `${share > 0 ? Math.max(3, share * 100) : 0}%`, background: gr(color, 0) }} />
    </span>
    <b>{value}</b>
    <em>{cost ?? ''}</em>
  </div>
);
const TipHead = ({ text }: { text: string }) => (
  <div className="ct1">
    <span>{text}</span>
  </div>
);

const ODO_ICON = '<path d="M3 12h4l3 8 4-16 3 8h4"/>';
const FUEL_ICON =
  '<path d="M3 22h12M4 9h10M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18"/><path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 4 0V9.83a2 2 0 0 0-.59-1.42L18 5"/>';
// 11 Dec 2026 (the developer's request): Today · Last 7 days · Last 30 days · Last month (Last 15 days removed).
const OPTS: [string, string][] = [
  ['today', 'pToday'],
  ['7', 'p7'],
  ['30', 'p30'],
  ['month', 'pMonth'],
];
/** A period's days from the fuel history (h90[i] is i + 1 days ago), oldest first; null for Today. */
function historyDays(h90: FuelHistoryDay[], p: string): FuelHistoryDay[] | null {
  if (p === 'today') return null;
  if (p !== 'month') return h90.slice(0, +p).reverse();
  // Last month: the whole previous calendar month.
  const now = new Date();
  const mid = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const ago = (d: Date) => Math.round((mid - d.getTime()) / 86_400_000);
  const first = ago(new Date(now.getFullYear(), now.getMonth() - 1, 1));
  const last = ago(new Date(now.getFullYear(), now.getMonth(), 0));
  return h90.slice(last - 1, first).reverse();
}
const todayText = () => {
  const d = new Date();
  return String(d.getDate()).padStart(2, '0') + ' ' + d.toLocaleString('en-US', { month: 'short' }) + ' ' + d.getFullYear();
};
const fmt = (n: number) => n.toLocaleString('en-US');
const noYear = (d: string) => d.replace(/ \d{4}$/, '');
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
function OdoChart({ days, rate }: { days: OdoDay[]; rate: number }) {
  const { tip, on } = useChartTip();
  const flMax = Math.max(1, ...days.map((d) => d.fl));
  const kmMax = Math.max(1, ...days.map((d) => d.km));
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
    <>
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
            <rect
              x={L + slot * i}
              y={T}
              width={slot}
              height={ih}
              fill="transparent"
              style={{ cursor: 'default' }}
              {...on(
                <>
                  <TipHead text={d.full} />
                  <div className="ct2">
                    <TipRow
                      label={pt('fuel.tipFilled')}
                      share={d.fl / flMax}
                      color="#0B9467"
                      value={unitText(fmt(d.fl) + ' L')}
                      cost={rate ? SAR0(d.fl * rate) : ''}
                    />
                    <TipRow
                      label={pt('fuel.tipOdometer')}
                      share={d.km / kmMax}
                      color="#2B98A5"
                      value={unitText(fmt(d.km) + ' km')}
                    />
                  </div>
                </>,
              )}
            />
          </g>
        );
      })}
    </svg>
    <CTip at={tip} />
    </>
  );
}

interface MgDay {
  lab: string;
  kmpl: number;
  km: number;
  l: number;
}
/** The design's mgChart: mileage (km/L) per day as blue bars. */
function MgChart({ days, rate }: { days: MgDay[]; rate: number }) {
  const { tip, on } = useChartTip();
  const kmMax = Math.max(1, ...days.map((d) => d.km));
  const lMax = Math.max(1, ...days.map((d) => d.l));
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
  const bw = Math.max(4, Math.min(56, slot * 0.34));
  const base = T + ih;
  // 15 / 30 days: every 3rd / 5th date, counted back from the newest so the last bar is always labelled.
  const step = n > 20 ? 5 : n > 10 ? 3 : 1;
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
    <>
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width="100%"
      style={{ display: 'block', height: 'auto' }}
      role="img"
      aria-label={pt('fuel.mgAria')}
    >
      <defs>
        <linearGradient id="gvmg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3FBF8C" />
          <stop offset="1" stopColor="#0B9467" />
        </linearGradient>
      </defs>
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
            {h > 0 && <path d={barPath(cx - bw / 2, bw, base, h, Math.min(3, h))} fill="url(#gvmg)" />}
            {(n - 1 - i) % step === 0 && (
              <text x={cx} y={H - 14} textAnchor="middle" style={{ fill: '#4B5563', fontSize: 12 }}>
                {d.lab}
              </text>
            )}
            <rect
              x={L + slot * i}
              y={T}
              width={slot}
              height={ih}
              fill="transparent"
              {...on(
                <>
                  <TipHead text={d.lab} />
                  <div className="ct2">
                    <TipRow
                      label={pt('fuel.tipMileage')}
                      share={d.kmpl / top}
                      color="#0B9467"
                      value={pt('fuel.kmpl', { v: d.kmpl })}
                    />
                    <TipRow
                      label={pt('fuel.tipDistance')}
                      share={d.km / kmMax}
                      color="#2B98A5"
                      value={unitText(fmt(d.km) + ' km')}
                    />
                    <TipRow
                      label={pt('fuel.tipUsed')}
                      share={d.l / lMax}
                      color="#C2410C"
                      value={unitText(fmt(d.l) + ' L')}
                      cost={rate ? SAR0(d.l * rate) : ''}
                    />
                  </div>
                </>,
              )}
            />
          </g>
        );
      })}
    </svg>
    <CTip at={tip} />
    </>
  );
}

/** Since 10 Dec 2026 each trend is its own widget with Vehicle Details' heading (SectionHead). */
const Head = ({ icon, tone, title, sub, right }: { icon: string; tone: string; title: string; sub: string; right: ReactNode }) => (
  <SectionHead
    icon={<I d={icon} size={16} />}
    tone={tone}
    title={title}
    sub={sub}
    extra={<span style={{ marginLeft: 'auto' }}>{right}</span>}
  />
);

/** The period dropdown (Last 7 / 15 / 30 days) of both trend widgets; each widget keeps its own choice. */
function PeriodPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', away, true);
    document.addEventListener('keydown', esc, true);
    return () => {
      document.removeEventListener('pointerdown', away, true);
      document.removeEventListener('keydown', esc, true);
    };
  }, [open]);
  const label = pt('fuel.' + OPTS.find((o) => o[0] === value)![1]);
  return (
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
              aria-selected={k === value}
              className="gvf-odo-opt"
              style={{
                background: k === value ? '#E6F5EF' : undefined,
                color: k === value ? '#0E7F5E' : '#0B1B2B',
              }}
              onClick={() => {
                onChange(k);
                setOpen(false);
              }}
            >
              {pt('fuel.' + l)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Fuel vs Odometer | Average Fleet Mileage: one widget row of the Fuel Details popup. */
export function FuelTrends({ fu, odometer, rate = 0 }: { fu: FuelRecord; odometer: string; rate?: number }) {
  const [odoP, setOdoP] = useState('7');
  const [mgP, setMgP] = useState('7');
  const periodText = (p: string) => pt('fuel.' + OPTS.find((o) => o[0] === p)![1]).toLowerCase();

  const h90: FuelHistoryDay[] = fu.history90 ?? fu.history30 ?? fu.history ?? [];
  // Fuel vs Odometer: the period's days, oldest first (7 / 30 days end yesterday; Today is today so far).
  const src = historyDays(h90, odoP);
  const days: OdoDay[] = src
    ? src.map((d, i) => ({
        fl: d.refuelled || 0,
        km: d.distance || 0,
        lab: i === src.length - 1 && odoP !== 'month' ? pt('fuel.yesterday') : noYear(d.date).replace(/^0/, ''),
        full: d.date,
      }))
    : [{ fl: fu.refuel || 0, km: fu.distToday || 0, lab: pt('fuel.pToday'), full: todayText() }];
  const n = days.length;
  const fl = days.reduce((x, d) => x + d.fl, 0);
  const km = days.reduce((x, d) => x + d.km, 0);
  const fills = days.filter((d) => d.fl > 0).length;
  const end = Math.max(0, Math.round((num(odometer) ?? 0) - (odoP === 'today' ? 0 : fu.distToday || 0)));
  const start = Math.max(0, end - km);
  // Average Fleet Mileage: the period's days (Last 7 / 15 / 30 days, its own filter), oldest first.
  const lab = (ds: string) => {
    const p = ds.split(' ');
    return `${p[0]}.${p[1]}.${(p[2] ?? '').slice(2)}`;
  };
  const mgSrc = historyDays(h90, mgP);
  const mg: MgDay[] = mgSrc
    ? mgSrc.map((d) => ({ lab: lab(d.date), kmpl: d.kmpl || 0, km: d.distance || 0, l: d.consumed || 0 }))
    : [{ lab: lab(todayText()), kmpl: fu.kmpl || 0, km: fu.distToday || 0, l: fu.consumed || 0 }];
  const mgKm = mg.reduce((x, d) => x + d.km, 0);
  const mgL = mg.reduce((x, d) => x + d.l, 0);
  const avg = pt('fuel.kmpl', { v: mgL ? +(mgKm / mgL).toFixed(2) : 0 });

  const swatch = (bg: string) => <span style={{ width: 11, height: 11, borderRadius: 3, background: bg }} />;
  return (
    <div className="fd-row fd-row--two">
      <div className="pp-card fd-card">
        <Head
          icon={ODO_ICON}
          tone="teal"
          title={pt('fuel.fvo')}
          sub={
            days.length ? pt('fuel.fvoSub', { p: periodText(odoP) }) : pt('fuel.fvoNone')
          }
          right={
            <PeriodPicker value={odoP} onChange={setOdoP} />
          }
        />
        {/* 11 Dec 2026 (the developer's request): two lines per box (label, value), shorter boxes; the
            refuel count and the odometer range are in the box's tooltip */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div
            title={pt(fills === 1 ? 'fuel.refuels1' : 'fuel.refuelsN', { n: fills, d: n })}
            style={{ padding: '7px 12px', borderRadius: 10, background: '#E6F5EF', minWidth: 0 }}
          >
            <div style={{ ...TRUNC, fontSize: 12, fontWeight: 600, color: '#2B3644' }}>{pt('fuel.totalFilled')}</div>
            <div style={{ ...TRUNC, fontSize: 18, lineHeight: '24px', fontWeight: 700, color: '#0B9467' }}>
              {unitText(fmt(fl) + ' L')}
            </div>
          </div>
          <div
            title={pt('fuel.odoRange', { a: fmt(start), b: unitText(fmt(end) + ' km') })}
            style={{ padding: '7px 12px', borderRadius: 10, background: '#E5F6F7', minWidth: 0 }}
          >
            <div style={{ ...TRUNC, fontSize: 12, fontWeight: 600, color: '#2B3644' }}>{pt('fuel.odoDist')}</div>
            <div style={{ ...TRUNC, fontSize: 18, lineHeight: '24px', fontWeight: 700, color: '#0E7490' }}>
              {unitText(fmt(km) + ' km')}
            </div>
          </div>
        </div>
        <div style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
          {days.length ? <OdoChart days={days} rate={rate} /> : null}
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
      <div className="pp-card fd-card">
        <Head
          icon={FUEL_ICON}
          tone="green"
          title={pt('fuel.avgMileage')}
          sub={pt('fuel.avgSub', { p: periodText(mgP) })}
          right={
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 12 }}>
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
              <span style={{ width: 11, height: 11, borderRadius: '50%', background: '#0B9467' }} />
              {avg}
            </div>
            <PeriodPicker value={mgP} onChange={setMgP} />
            </div>
          }
        />
        <div style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
          {mg.length ? <MgChart days={mg} rate={rate} /> : null}
        </div>
      </div>
    </div>
  );
}

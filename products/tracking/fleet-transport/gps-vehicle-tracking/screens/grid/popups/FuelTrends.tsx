// Fuel Details (formerly Vehicle Details › Fuel), a widget row (9 Dec 2026, dev/irfan; the developer's EIT Fuel
// monitoring prototype › Grid View, version of 9 Dec 16:01): "Fuel vs Odometer" (fuel filled and distance driven
// per day, two bars per day on their own axes) and, since 14 Dec 2026 (the developer's request, replacing
// "Average Fleet Mileage"), "Fuel Consumption vs Cost" (litres used and their cost at the vehicle's fuel price
// per day, the same chart). Both read the vehicle's shared fuel history (screens/shared/fuel.ts `history90`, demo).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { SAR, currencyText, type FuelHistoryDay, type FuelRecord } from '../../shared/fuel';
import { num } from '../model';
import { km1 } from '../../shared/distance';
import { I, SectionHead } from './kit';
import { pt } from './locales';
import { unitText } from '../locales';
// The Dashboard Fuel tab's dark chart tooltip (11 Dec 2026, the developer's request: "hover like dashboard").
import { CTip, type TipAt } from '../../dash/fuel/parts';
import { gr } from '../../dash/fuel/model';
import { ft, uKm, uL } from '../../dash/fuel/locales';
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
/** One tooltip row as on the Dashboard: label, share bar, value. No cost column (14 Dec 2026, the
 *  developer's request), so the box is the narrow `ftr-ctip` (styles in `../fuel.css`). */
const TipRow = ({ label, share, color, value }: { label: string; share: number; color: string; value: string }) => (
  <div className="ctt">
    <span>{label}</span>
    <span className="ctb">
      <i style={{ width: `${share > 0 ? Math.max(3, share * 100) : 0}%`, background: gr(color, 0) }} />
    </span>
    <b>{value}</b>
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
// 11 Dec 2026 (the developer's request): Today Â· Last 7 days Â· Last 30 days Â· Last month (Last 15 days removed).
// 23 Dec 2026 (the developer's request; P-0049): Yesterday after Today, and every fuel widget starts on Yesterday.
const OPTS: [string, string][] = [
  ['today', 'pToday'],
  ['yesterday', 'pYesterday'],
  ['7', 'p7'],
  ['30', 'p30'],
  ['month', 'pMonth'],
];
/** Fuel History's periods (the Fuel Details top row's table, 15 Dec 2026): the same choices without Today
 *  (and without Yesterday, which P-0049 added only to the five chart widgets). */
export const HIST_OPTS: [string, string][] = OPTS.slice(2);
/** Fuel Expenses vs Idling Losses and Mileage vs Target (no Today): Yesterday, Last 7 / 30 days, Last month (P-0049). */
export const DAY_OPTS: [string, string][] = OPTS.slice(1);
/** A period's days from the fuel history (h90[i] is i + 1 days ago), oldest first; null for Today. */
export function historyDays(h90: FuelHistoryDay[], p: string): FuelHistoryDay[] | null {
  if (p === 'today') return null;
  if (p === 'yesterday') return h90.slice(0, 1);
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

/** A day of a two-bar chart: `fl` on the left axis, `km` on the right one (names from Fuel vs Odometer). */
interface OdoDay {
  fl: number;
  km: number;
  lab: string;
  full: string;
}
/** One side of a two-bar chart: axis title, tooltip label, colours (bar gradient top / bottom, text), value text. */
interface Side {
  axis: string;
  tip: string;
  top: string;
  bottom: string;
  fg: string;
  value: (n: number) => string;
}
// 18 Dec 2026 (as the Dashboard's Fuel vs Odometer, CP-27): fuel consumed (was filled), the axis titles
// "Fuel (L)" and "Odometer distance (km)", hover row "Consumed".
const ODO_SIDES = (): [Side, Side] => [
  { axis: ft('odo.axisL', { u: uL() }), tip: ft('odo.consumed'), top: "#1FA97A", bottom: "#005965", fg: "var(--stx-fg-0b6e58, #0B6E58)", value: (n) => unitText(fmt(n) + " L") },
  { axis: ft('odo.axisR', { u: uKm() }), tip: pt("fuel.tipOdometer"), top: "#9BE3C3", bottom: "#3FBF8C", fg: "var(--stx-fg-0b9467, #0B9467)", value: (n) => unitText(km1(n) + " km") },
];
/** The design's odoChart: two bars per day on their own axes (Fuel vs Odometer: fuel filled, green, litres,
 *  left; odometer distance, teal, km, right). Since 14 Dec 2026 also Fuel Consumption vs Cost (litres used,
 *  left; their cost, right), through `sides`. No SAR value in Fuel vs Odometer's hover box (14 Dec 2026). */
function OdoChart({ days, sides = ODO_SIDES(), id = "gvo", aria = pt("fuel.odoChartAria") }: { days: OdoDay[]; sides?: [Side, Side]; id?: string; aria?: string }) {
  const { tip, on } = useChartTip();
  const [sa, sb] = sides;
  const flMax = Math.max(1, ...days.map((d) => d.fl));
  const kmMax = Math.max(1, ...days.map((d) => d.km));
  // 18 Dec 2026 (as the Dashboard): the axis titles are written upwards beside the numbers (they were above
  // the plot), so the chart is a little wider and less tall; the plot keeps its size.
  const W = 588;
  const H = 188;
  const L = 54;
  const R = 60;
  const T = 14;
  const B = 28;
  const iw = W - L - R;
  const ih = H - T - B;
  const n = days.length;
  const mF = niceStep(Math.max(...days.map((d) => d.fl)) / 4) * 4;
  const mK = niceStep(Math.max(...days.map((d) => d.km)) / 4) * 4;
  const axisNum = (n: number) => (n % 1 ? +n.toFixed(1) : n).toLocaleString("en-US");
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
      aria-label={aria}
    >
      <defs>
        <linearGradient id={id + "f"} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sa.top} />
          <stop offset="1" stopColor={sa.bottom} />
        </linearGradient>
        <linearGradient id={id + "k"} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sb.top} />
          <stop offset="1" stopColor={sb.bottom} />
        </linearGradient>
      </defs>
      {[0, 1, 2, 3, 4].map((i) => {
        const y = T + ih - (ih * i) / 4;
        return (
          <g key={'g' + i}>
            <line x1={L} x2={W - R} y1={y} y2={y} style={{ stroke: 'var(--stx-ln-e3e7ec, #E3E7EC)' }} strokeWidth={1} strokeDasharray={i ? '3 3' : undefined} />
            <text x={L - 7} y={y + 4} textAnchor="end" style={{ fill: sa.fg, fontSize: 10, fontWeight: 600 }}>
              {axisNum((mF * i) / 4)}
            </text>
            <text x={W - R + 7} y={y + 4} style={{ fill: sb.fg, fontSize: 10, fontWeight: 600 }}>
              {axisNum((mK * i) / 4)}
            </text>
          </g>
        );
      })}
      {/* Y axis titles written upwards (the Dashboard's `.odat`: 11px, semibold, grey) */}
      <text
        transform={`translate(14 ${T + ih / 2}) rotate(-90)`}
        textAnchor="middle"
        style={{ fill: 'var(--stx-fg-6b7685, #6B7685)', fontSize: 11, fontWeight: 600 }}
      >
        {sa.axis}
      </text>
      <text
        transform={`translate(${W - 4} ${T + ih / 2}) rotate(-90)`}
        textAnchor="middle"
        style={{ fill: 'var(--stx-fg-6b7685, #6B7685)', fontSize: 11, fontWeight: 600 }}
      >
        {sb.axis}
      </text>
      {days.map((d, i) => {
        const cx = L + slot * i + slot / 2;
        return (
          <g key={d.full}>
            {bar(cx - gap / 2 - bw, (d.fl / mF) * ih, `url(#${id}f)`)}
            {bar(cx + gap / 2, (d.km / mK) * ih, `url(#${id}k)`)}
            {(n - 1 - i) % step === 0 && (
              <text x={cx} y={H - 10} textAnchor="middle" style={{ fill: 'var(--stx-fg-4b5563, #4B5563)', fontSize: 11, fontWeight: 500 }}>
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
                    <TipRow label={sa.tip} share={d.fl / flMax} color={sa.bottom} value={sa.value(d.fl)} />
                    <TipRow label={sb.tip} share={d.km / kmMax} color={sb.bottom} value={sb.value(d.km)} />
                  </div>
                </>,
              )}
            />
          </g>
        );
      })}
    </svg>
    <CTip at={tip} className="ftr-ctip" />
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

/** The period dropdown of both trend widgets and of Fuel History (its own `opts`, 15 Dec 2026); each
 *  widget keeps its own choice. */
export function PeriodPicker({
  value,
  onChange,
  opts = OPTS,
}: {
  value: string;
  onChange: (v: string) => void;
  opts?: [string, string][];
}) {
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
  const label = pt('fuel.' + opts.find((o) => o[0] === value)![1]);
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
          {opts.map(([k, l]) => (
            <button
              key={k}
              type="button"
              role="option"
              aria-selected={k === value}
              className="gvf-odo-opt"
              style={{
                background: k === value ? 'var(--stx-bg-e6f5ef, #E6F5EF)' : undefined,
                color: k === value ? 'var(--stx-fg-0e7f5e, #0E7F5E)' : 'var(--stx-fg-0b1b2b, #0B1B2B)',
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

/** Fuel vs Odometer or Fuel Consumption vs Cost (`part`), one card each: since 14 Dec 2026 they sit in different
 *  rows of the Fuel Details popup (FuelSection.tsx), so the caller places each card. */
// `rate`: the vehicle's fuel price per litre, for Fuel Consumption vs Cost (Fuel vs Odometer shows no SAR value).
export function FuelTrends({
  fu,
  odometer,
  rate,
  part,
}: {
  fu: FuelRecord;
  odometer: string;
  rate?: number;
  part: 'odo' | 'cost';
}) {
  const [odoP, setOdoP] = useState('yesterday');
  const [cP, setCP] = useState('yesterday');
  const price = rate || 0;
  const periodText = (p: string) => pt('fuel.' + OPTS.find((o) => o[0] === p)![1]).toLowerCase();

  const h90: FuelHistoryDay[] = fu.history90 ?? fu.history30 ?? fu.history ?? [];
  // Fuel vs Odometer: the period's days, oldest first (7 / 30 days end yesterday; Today is today so far).
  const src = historyDays(h90, odoP);
  // 18 Dec 2026 (as the Dashboard): litres consumed per day (were litres filled).
  const days: OdoDay[] = src
    ? src.map((d, i) => ({
        fl: d.consumed || 0,
        km: d.distance || 0,
        lab: i === src.length - 1 && odoP !== 'month' ? pt('fuel.yesterday') : noYear(d.date).replace(/^0/, ''),
        full: d.date,
      }))
    : [{ fl: fu.noData ? 0 : fu.consumed || 0, km: fu.distToday || 0, lab: pt('fuel.pToday'), full: todayText() }];
  const fl = Math.round(days.reduce((x, d) => x + d.fl, 0) * 10) / 10;
  const km = days.reduce((x, d) => x + d.km, 0);
  // The period as dates only, as the Dashboard's subtitle ("11 Dec 2026 – 17 Dec 2026"; Today: "Today, 18 Dec 2026").
  const d1 = (s: string) => s.replace(/^0/, '');
  const odoSpan = src
    ? src.length
      ? d1(src[0]!.date) + (src.length > 1 ? ' – ' + d1(src[src.length - 1]!.date) : '')
      : ''
    : ft('period.today') + ', ' + d1(todayText());
  const end = Math.max(0, Math.round((num(odometer) ?? 0) - (odoP === 'today' ? 0 : fu.distToday || 0)));
  const start = Math.max(0, end - km);
  // Fuel Consumption vs Cost (14 Dec 2026, dev/irfan, the developer's request; replaces Average Fleet Mileage):
  // litres used per day and their cost at the vehicle's fuel price, its own period filter.
  const cSrc = historyDays(h90, cP);
  const cDays: OdoDay[] = cSrc
    ? cSrc.map((d, i) => ({
        fl: d.consumed || 0,
        km: Math.round((d.consumed || 0) * price * 100) / 100,
        lab: i === cSrc.length - 1 && cP !== "month" ? pt("fuel.yesterday") : noYear(d.date).replace(/^0/, ""),
        full: d.date,
      }))
    : [{ fl: fu.consumed || 0, km: Math.round((fu.consumed || 0) * price * 100) / 100, lab: pt("fuel.pToday"), full: todayText() }];
  const cL = Math.round(cDays.reduce((x, d) => x + d.fl, 0) * 10) / 10;
  const cCost = cDays.reduce((x, d) => x + d.km, 0);
  const cur = currencyText();
  const cSides: [Side, Side] = [
    // axis titles written upwards as Fuel vs Odometer's (18 Dec 2026): "Fuel (L)", "Fuel cost (SAR)"
    { axis: ft('odo.axisL', { u: uL() }), tip: pt("fuel.tipUsed"), top: "#1FA97A", bottom: "#005965", fg: "var(--stx-fg-0b6e58, #0B6E58)", value: (n) => unitText(fmt(n) + " L") },
    { axis: pt("fuel.costCur", { c: cur }), tip: pt("fuel.tipCost"), top: "#9BE3C3", bottom: "#3FBF8C", fg: "var(--stx-fg-0b9467, #0B9467)", value: (n) => SAR(n) },
  ];

  const swatch = (bg: string) => <span style={{ width: 10, height: 10, borderRadius: 3, background: bg }} />;
  const odoCard = (
      // `data-dft`: the Dashboard Fuel tab's `.odtt` box styles (18 Dec 2026)
      <div className="pp-card fd-card" data-dft="">
        <Head
          icon={ODO_ICON}
          tone="green"
          title={pt('fuel.fvo')}
          // 18 Dec 2026 (as the Dashboard): "Fuel consumed and odometer distance · <dates>"
          sub={odoSpan ? ft('odo.sub') + ' · ' + odoSpan : ft('odo.sub')}
          right={
            <PeriodPicker value={odoP} onChange={setOdoP} />
          }
        />
        {/* 18 Dec 2026 (as the Dashboard's Fuel vs Odometer boxes, CP-27): one line each, label left and value
            right, the Fuel Consumption & Refuelling boxes' mint look; "Fuel consumed" (was "Total fuel filled").
            No vehicle count box (one vehicle). The odometer range stays in the distance box's tooltip. */}
        <div className="odtt" style={{ gridTemplateColumns: 'repeat(2,minmax(0,1fr))' }}>
          <div>
            <span>{ft('col.fuelConsumed')}</span>
            <b>
              {fmt(fl)}
              <small>{uL()}</small>
            </b>
          </div>
          <div title={pt('fuel.odoRange', { a: fmt(start), b: unitText(fmt(end) + ' km') })}>
            <span>{ft('odo.distance')}</span>
            <b>
              {/* one decimal, as the Dashboard and Track History (bug sheet row 4) */}
              {km1(km)}
              <small>{uKm()}</small>
            </b>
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
            gap: 14,
            fontSize: 12,
            fontWeight: 500,
            color: 'var(--stx-fg-4b5563, #4B5563)',
          }}
        >
          {/* 18 Dec 2026 (as the Dashboard): "Fuel consumed (L) · left axis", "Odometer distance (km) · right axis" */}
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {swatch('#005965')}
            {ft('odo.legFill')}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {swatch('#3FBF8C')}
            {ft('odo.legKm')}
          </span>
        </div>
      </div>
  );
  const costCard = (
      // `data-dft`: the Dashboard's `.odtt` boxes, the one figure-box look of the Fuel popup (18 Dec 2026)
      <div className="pp-card fd-card" data-dft="">
        <Head
          icon={FUEL_ICON}
          tone="green"
          title={pt("fuel.fvc")}
          sub={pt("fuel.fvcSub", { p: periodText(cP) })}
          right={<PeriodPicker value={cP} onChange={setCP} />}
        />
        {/* 18 Dec 2026 (the developer's request): one line each (label left, value right), the same size and
            colours as the other boxes in the popup (was two lines, 15px green values) */}
        <div className="odtt" style={{ gridTemplateColumns: "repeat(2,minmax(0,1fr))" }}>
          <div>
            <span>{pt("fuel.totalUsed")}</span>
            <b>
              {fmt(cL)}
              <small>{uL()}</small>
            </b>
          </div>
          <div title={price ? undefined : pt("fuel.fvcNoPrice")}>
            <span>{pt("fuel.totalCost")}</span>
            <b>{price ? SAR(cCost) : "—"}</b>
          </div>
        </div>
        <div style={{ minWidth: 0, flex: 1, display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
          <OdoChart days={cDays} sides={cSides} id="gvc" aria={pt("fuel.fvcAria")} />
        </div>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            gap: 14,
            fontSize: 12,
            fontWeight: 500,
            color: "var(--stx-fg-4b5563, #4B5563)",
          }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            {swatch("#005965")}
            {pt("fuel.usedL")}
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            {swatch("#3FBF8C")}
            {pt("fuel.costCur", { c: cur })}
          </span>
        </div>
      </div>
  );
  return part === 'odo' ? odoCard : costCard;
}

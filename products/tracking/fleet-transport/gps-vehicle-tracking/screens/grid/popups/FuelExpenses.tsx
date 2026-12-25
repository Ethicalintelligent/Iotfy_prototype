// Fuel Details popup › Fuel Expenses vs Idling Losses (15 Dec 2026, dev/irfan, the developer's request with a
// screenshot of the widget). Fuel Expenses = the money spent on refuels (litres filled × the vehicle's price per
// litre); Idling Losses = fuel burnt with the engine on and the vehicle not moving (idle litres × price). Both from
// the same daily figures as Fuel Cost by Day (`useVehicleFuelDays`), so the cards agree. Demo data, as the rest of
// the popup.
// Since 15 Dec 2026 (the developer's requests): a period dropdown (Last 7 days by day; since 23 Dec 2026 Yesterday first and the default, P-0049; Last 30 days and
// Last month by calendar week, Sunday to Saturday, cut to the period), and the card is laid out like the popup's
// other trend widgets (Fuel Consumption vs Cost, `FuelTrends.tsx`): heading with the dropdown on the right, two
// total boxes, a stacked column chart with dashed grid lines, rounded gradient bars and the currency as the axis
// title, the legend centred under it, the Dashboard's dark hover tooltip. Theme colours only. Since 15 Dec 2026 the
// two figures are side-by-side bars (as Fuel Consumption vs Cost), not one stacked column.
import { useEffect, useState, type ReactNode } from 'react';
import { currencyText, type FuelCost } from '../../shared/fuel';
import { cost2 } from '../../shared/fuelPriceText';
import { monthShort } from '../../shared/time';
import { CTip, type TipAt } from '../../dash/fuel/parts';
import { gr } from '../../dash/fuel/model';
import { useVehicleFuelDays, xDate } from './FuelCostDay';
import { DAY_OPTS, PeriodPicker } from './FuelTrends';
import { I, SectionHead, type PV } from './kit';
import { pt } from './locales';
import '../fuel.css';
import '../../dash/fuel.css';

const ICON = '<path d="M3 3v18h18"/><rect x="7" y="11" width="3" height="7"/><rect x="14" y="6" width="3" height="12"/>';
/** Theme colours (as Fuel Consumption vs Cost): Fuel Expenses deep teal, Idling Losses mint. */
const FUEL = { top: '#1FA97A', bottom: '#005965', fg: 'var(--stx-fg-0b6e58, #0B6E58)' };
const IDLE = { top: '#9BE3C3', bottom: '#3FBF8C', fg: 'var(--stx-fg-0b9467, #0B9467)' };
const DAYS = 30;

/** "8 Dec" (month in the language shown) */
const dShort = (d: Date) => d.getDate() + ' ' + monthShort(d.getMonth() + 1);
/** "8 Dec 2026" */
const dFull = (d: Date) => dShort(d) + ' ' + d.getFullYear();
/** A round axis step giving four grid lines over `max` (as the trend widgets). */
const niceTop = (max: number) => {
  if (max <= 0) return 4;
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const n = raw / mag;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag * 4;
};
const axisNum = (n: number) => (n % 1 ? +n.toFixed(1) : n).toLocaleString('en-US');
/** A column with rounded top corners. */
const barPath = (x: number, w: number, base: number, h: number, r: number) =>
  `M${x} ${base}V${base - h + r}Q${x} ${base - h} ${x + r} ${base - h}H${x + w - r}Q${x + w} ${base - h} ${x + w} ${base - h + r}V${base}Z`;

/** The period's days as "days ago" (1 = yesterday), oldest first: Last 7 / 30 days end yesterday, Last month is
 *  the whole previous calendar month (as the trend widgets' `historyDays`). */
export function periodDays(p: string): number[] {
  if (p === 'yesterday') return [1];
  if (p !== 'month') return Array.from({ length: +p }, (_, i) => +p - i);
  const now = new Date();
  const mid = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const ago = (d: Date) => Math.round((mid - d.getTime()) / 86_400_000);
  const first = ago(new Date(now.getFullYear(), now.getMonth() - 1, 1));
  const last = ago(new Date(now.getFullYear(), now.getMonth(), 0));
  return Array.from({ length: first - last + 1 }, (_, i) => first - i);
}

interface Col {
  from: Date;
  to: Date;
  fuel: number;
  idle: number;
}

export function FuelExpenses({ v, cost }: { v: PV; cost: FuelCost }) {
  const [per, setPer] = useState('yesterday');
  const span = periodDays(per);
  const byDay = per === '7' || per === 'yesterday';
  const days = useVehicleFuelDays(v, cost, Math.max(DAYS, span[0] ?? DAYS));
  // No fuel price for this vehicle (bug sheet row 19): amounts show "—" (chart tip) or "No fuel price set"
  // (the two totals) instead of "SAR 0.00".
  const priced = cost.rate > 0;
  const SAR = (n: number) => cost2(n, priced);
  const [tip, setTip] = useState<TipAt>(null);
  useEffect(() => {
    if (!tip) return;
    const hide = () => setTip(null);
    document.addEventListener('scroll', hide, true);
    return () => document.removeEventListener('scroll', hide, true);
  }, [tip]);
  if (!days.length) return null;

  // Oldest first; Last 7 days has a column per day, the longer periods a column per week (starting on Sunday).
  const cols: Col[] = [];
  for (const n of span) {
    const d = xDate(n);
    const z = days[n];
    let c = cols[cols.length - 1];
    if (!c || byDay || d.getDay() === 0) {
      c = { from: d, to: d, fuel: 0, idle: 0 };
      cols.push(c);
    }
    c.to = d;
    c.fuel += z?.fill ?? 0;
    c.idle += z?.id ?? 0;
  }
  const totFuel = cols.reduce((s, c) => s + c.fuel, 0);
  const totIdle = cols.reduce((s, c) => s + c.idle, 0);
  const full = (c: Col) => (byDay ? dFull(c.from) : dFull(c.from) + ' – ' + dFull(c.to));

  // The chart, in the trend widgets' drawing size (560 × 250, scaled to the card).
  const W = 560;
  const H = 200;
  const L = 46;
  const R = 12;
  const T = 26;
  const B = byDay ? 28 : 38;
  const iw = W - L - R;
  const ih = H - T - B;
  const base = T + ih;
  // Two bars side by side per day / week on one money axis (15 Dec 2026, the developer's request: "double bar
  // chart like Fuel Consumption vs Cost"; was one stacked column), the trend widgets' bar width and gap.
  const top = niceTop(Math.max(0, ...cols.map((c) => Math.max(c.fuel, c.idle))));
  const slot = iw / cols.length;
  const bw = Math.max(4, Math.min(22, slot * 0.3));
  const gap = Math.min(3, slot * 0.06);
  const hOf = (val: number) => (val / top) * ih;
  const muted = 'var(--stx-fg-4b5563, #4B5563)';

  const tipBody = (c: Col): ReactNode => {
    const t = c.fuel + c.idle;
    const row = (label: string, val: number, color: string) => (
      <div className="ctt">
        <span>{label}</span>
        <span className="ctb">
          <i style={{ width: `${val > 0 && t ? Math.max(3, (val / t) * 100) : 0}%`, background: gr(color, 0) }} />
        </span>
        <b>{SAR(val)}</b>
      </div>
    );
    return (
      <>
        <div className="ct1">
          <span>{full(c)}</span>
        </div>
        <div className="ct2">
          {row(pt('fuel.expFuel'), c.fuel, FUEL.bottom)}
          {row(pt('fuel.expIdle'), c.idle, IDLE.bottom)}
          {row(pt('fuel.expTotal'), t, '#009863')}
        </div>
      </>
    );
  };
  // 18 Dec 2026 (the developer's request): the Fuel popup's one figure-box look, the Dashboard's `.odtt` box (one
  // line, label left 10.5px grey, value right bold 14px dark, mint fill); was two lines with 15px coloured values.
  const box = (label: string, value: string) => (
    <div>
      <span>{label}</span>
      <b>
        <bdi>{value}</bdi>
      </b>
    </div>
  );
  const swatch = (bg: string) => <span style={{ width: 10, height: 10, borderRadius: 3, background: bg }} />;

  return (
    <section aria-label={pt('fuel.expTitle')} className="pp-card fd-card fd-exp" data-dft="">
      <SectionHead
        icon={<I d={ICON} size={16} />}
        tone="green"
        title={pt('fuel.expTitle')}
        // A plain description without the period (the dropdown shows it; 18 Dec 2026, the developer's request; P-0037).
        sub={pt('fuel.expSub')}
        extra={
          <span style={{ marginInlineStart: 'auto' }}>
            <PeriodPicker value={per} onChange={setPer} opts={DAY_OPTS} />
          </span>
        }
      />
      <div className="odtt" style={{ gridTemplateColumns: 'repeat(2,minmax(0,1fr))' }}>
        {box(pt('fuel.expTotFuel'), cost2(totFuel, priced, pt('fuel.noPrice')))}
        {box(pt('fuel.expTotIdle'), cost2(totIdle, priced, pt('fuel.noPrice')))}
      </div>
      <div style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', direction: 'ltr' }}>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block', height: 'auto' }} role="img" aria-label={pt('fuel.expTitle')}>
          <defs>
            <linearGradient id="gvef" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={FUEL.top} />
              <stop offset="1" stopColor={FUEL.bottom} />
            </linearGradient>
            <linearGradient id="gvei" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={IDLE.top} />
              <stop offset="1" stopColor={IDLE.bottom} />
            </linearGradient>
          </defs>
          {[0, 1, 2, 3, 4].map((i) => {
            const y = base - (ih * i) / 4;
            return (
              <g key={'g' + i}>
                <line x1={L} x2={W - R} y1={y} y2={y} style={{ stroke: 'var(--stx-ln-e3e7ec, #E3E7EC)' }} strokeWidth={1} strokeDasharray={i ? '3 3' : undefined} />
                <text x={L - 7} y={y + 4} textAnchor="end" style={{ fill: FUEL.fg, fontSize: 11, fontWeight: 600 }}>
                  {axisNum((top * i) / 4)}
                </text>
              </g>
            );
          })}
          <text x={4} y={T - 12} style={{ fill: FUEL.fg, fontSize: 11, fontWeight: 700 }}>
            {currencyText()}
          </text>
          {cols.map((c, i) => {
            const cx = L + slot * i + slot / 2;
            const hi = hOf(c.idle);
            const hf = hOf(c.fuel);
            return (
              // Keyed by calendar day, not `toISOString()`: `xDate` carries the current time, so an ISO key changed on
              // every render, the bars were re-created on hover and the tooltip measured a removed element (it showed
              // in the window's top-left corner instead of over the bar).
              <g key={c.from.toDateString()}>
                {/* Fuel Expenses on the left, Idling Losses on the right, each with rounded top corners */}
                {hf > 0 && <path d={barPath(cx - gap / 2 - bw, bw, base, hf, Math.min(4, bw / 2, hf))} fill="url(#gvef)" />}
                {hi > 0 && <path d={barPath(cx + gap / 2, bw, base, hi, Math.min(4, bw / 2, hi))} fill="url(#gvei)" />}
                {byDay ? (
                  <text x={cx} y={H - 10} textAnchor="middle" style={{ fill: muted, fontSize: 11, fontWeight: 500 }}>
                    {dShort(c.from)}
                  </text>
                ) : (
                  <text x={cx} y={H - 21} textAnchor="middle" style={{ fill: muted, fontSize: 11, fontWeight: 500 }}>
                    <tspan x={cx}>{dShort(c.from) + ' –'}</tspan>
                    <tspan x={cx} dy={12}>
                      {dShort(c.to)}
                    </tspan>
                  </text>
                )}
                <rect
                  x={L + slot * i}
                  y={T}
                  width={slot}
                  height={ih}
                  fill="transparent"
                  onMouseEnter={(e) => setTip({ el: e.currentTarget as unknown as HTMLElement, html: tipBody(c) })}
                  onMouseLeave={() => setTip(null)}
                />
              </g>
            );
          })}
        </svg>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 14, fontSize: 12, fontWeight: 500, color: muted }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          {swatch(FUEL.bottom)}
          {pt('fuel.expLegFuel')}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          {swatch(IDLE.bottom)}
          {pt('fuel.expLegIdle')}
        </span>
      </div>
      <CTip at={tip} className="ftr-ctip" />
    </section>
  );
}

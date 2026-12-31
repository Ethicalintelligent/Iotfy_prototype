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
// two figures are side-by-side bars (as Fuel Consumption vs Cost), not one stacked column. Since 30 Dec 2026 (P-0190)
// four categories, one accumulated bar each for the whole period (see FuelExpenses below).
import { useEffect, useState, type ReactNode } from 'react';
import { currencyText, litres2, type FuelCost } from '../../shared/fuel';
import { cost2 } from '../../shared/fuelPriceText';
import { monthShort } from '../../shared/time';
import { CTip, type TipAt } from '../../dash/fuel/parts';
import { useVehicleFuelDays, xDate } from './FuelCostDay';
import { DAY_OPTS, PeriodPicker } from './FuelTrends';
import { I, SectionHead, type PV } from './kit';
import { pt } from './locales';
import { unitText } from '../locales';
import '../fuel.css';
import '../../dash/fuel.css';

const ICON = '<path d="M3 3v18h18"/><rect x="7" y="11" width="3" height="7"/><rect x="14" y="6" width="3" height="12"/>';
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

type CatKey = 'fill' | 'cons' | 'idle' | 'high' | 'theft';
interface Cat {
  k: CatKey;
  litres: number;
  money: number;
  /** bar gradient, light top to dark bottom */
  top: string;
  bottom: string;
}
/** P-0191: one colour per category (the Fuel tab's tones): filled green, consumed blue, idle violet, high
 *  consumption amber (P-0193), theft red. */
const CAT_COL: Record<CatKey, { top: string; bottom: string }> = {
  // P-0204: the Day-wise Overall Fuel Status tile gradients
  fill: { top: '#009863', bottom: '#005965' },
  cons: { top: '#74AAFF', bottom: '#0363FF' },
  idle: { top: '#B96CE0', bottom: '#7C4DFF' },
  high: { top: '#FFD15C', bottom: '#F5A70A' },
  theft: { top: '#FF8887', bottom: '#F90507' },
};

// P-0190 (30 Dec 2026, the developer's request: "not only fuel expenses and idle losses: show filled, consumed, idle,
// theft; for Last 7 days, Last 30 days or Last month show one figure, not per date, accumulated"): ONE bar per
// category with the period's total (Yesterday, Last 7 days, Last 30 days and Last month alike), in money (litres
// when the vehicle has no fuel price), the litres and money in the hover and in four boxes. Replaces the per-day /
// per-week Fuel expenses vs Idling losses columns. P-0193 (the developer: "high consumption missing and remove that 4
// card"): a fifth bar, High consumption (litres over the mileage target), and no figure boxes (the bars carry the values).
export function FuelExpenses({ v, cost }: { v: PV; cost: FuelCost }) {
  const [per, setPer] = useState('yesterday');
  const span = periodDays(per);
  const days = useVehicleFuelDays(v, cost, Math.max(DAYS, span[0] ?? DAYS));
  // No fuel price for this vehicle (bug sheet row 19): money shows "—" / "No fuel price set" and the bars use litres.
  const priced = cost.rate > 0;
  const [tip, setTip] = useState<TipAt>(null);
  useEffect(() => {
    if (!tip) return;
    const hide = () => setTip(null);
    document.addEventListener('scroll', hide, true);
    return () => document.removeEventListener('scroll', hide, true);
  }, [tip]);
  if (!days.length) return null;

  const sum = (f: (z: (typeof days)[number]) => number) => span.reduce((s, n) => s + (days[n] ? f(days[n]!) : 0), 0);
  const cats: Cat[] = [
    { k: 'fill', litres: sum((z) => z.fillL), money: sum((z) => z.fill), ...CAT_COL.fill },
    // P-0197: Fuel consumed = driving + idle + high consumption + theft
    { k: 'cons', litres: sum((z) => z.consL + z.thL), money: sum((z) => z.cons + z.th), ...CAT_COL.cons },
    { k: 'idle', litres: sum((z) => z.idL), money: sum((z) => z.id), ...CAT_COL.idle },
    { k: 'high', litres: sum((z) => z.hcL), money: sum((z) => z.hc), ...CAT_COL.high },
    { k: 'theft', litres: sum((z) => z.thL), money: sum((z) => z.th), ...CAT_COL.theft },
  ];
  const valOf = (c: Cat) => (priced ? c.money : c.litres);
  const first = xDate(span[0] ?? 1);
  const last = xDate(span[span.length - 1] ?? 1);
  const period = span.length > 1 ? dFull(first) + ' – ' + dFull(last) : dFull(first);
  const L_ = (n: number) => unitText(litres2(n) + ' L');
  const short = (c: Cat) => (priced ? cost2(c.money, true) : L_(c.litres));

  // The chart, in the trend widgets' drawing size (560 wide, scaled to the card).
  const W = 560;
  const H = 200;
  const L = 46;
  const R = 12;
  const T = 26;
  const B = 28;
  const iw = W - L - R;
  const ih = H - T - B;
  const base = T + ih;
  const top = niceTop(Math.max(0, ...cats.map(valOf)));
  const slot = iw / cats.length;
  const bw = Math.min(56, slot * 0.46);
  const hOf = (val: number) => (val / top) * ih;
  const muted = 'var(--stx-fg-4b5563, #4B5563)';
  const name = (c: Cat) => pt('fuel.expCat.' + c.k);

  const tipBody = (c: Cat): ReactNode => (
    <>
      <div className="ct1">
        <span>{period}</span>
      </div>
      <div className="ct2">
        <div className="ctt">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <i style={{ width: 8, height: 8, borderRadius: 2, background: c.bottom, display: 'inline-block' }} />
            {name(c)}
          </span>
          <span />
          <b>{L_(c.litres)}</b>
        </div>
        <div className="ctt">
          <span>{pt('fuel.expCost')}</span>
          <span />
          <b>{cost2(c.money, priced)}</b>
        </div>
      </div>
    </>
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
      <div style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', direction: 'ltr' }}>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block', height: 'auto' }} role="img" aria-label={pt('fuel.expTitle')}>
          <defs>
            {cats.map((c) => (
              <linearGradient key={c.k} id={'gvec-' + c.k} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={c.top} />
                <stop offset="1" stopColor={c.bottom} />
              </linearGradient>
            ))}
          </defs>
          {[0, 1, 2, 3, 4].map((i) => {
            const y = base - (ih * i) / 4;
            return (
              <g key={'g' + i}>
                <line x1={L} x2={W - R} y1={y} y2={y} style={{ stroke: 'var(--stx-ln-e3e7ec, #E3E7EC)' }} strokeWidth={1} strokeDasharray={i ? '3 3' : undefined} />
                <text x={L - 7} y={y + 4} textAnchor="end" style={{ fill: muted, fontSize: 11, fontWeight: 600 }}>
                  {axisNum((top * i) / 4)}
                </text>
              </g>
            );
          })}
          <text x={4} y={T - 12} style={{ fill: muted, fontSize: 11, fontWeight: 700 }}>
            {priced ? currencyText() : pt('fuel.dcrAxis')}
          </text>
          {cats.map((c, i) => {
            const cx = L + slot * i + slot / 2;
            const h = hOf(valOf(c));
            return (
              <g key={c.k}>
                {h > 0 && <path d={barPath(cx - bw / 2, bw, base, h, Math.min(6, bw / 2, h))} fill={`url(#gvec-${c.k})`} />}
                <text x={cx} y={base - h - 6} textAnchor="middle" style={{ fill: 'var(--stx-fg-011d32, #011D32)', fontSize: 11, fontWeight: 700 }}>
                  {short(c)}
                </text>
                <text x={cx} y={H - 10} textAnchor="middle" style={{ fill: muted, fontSize: 11, fontWeight: 500 }}>
                  {name(c)}
                </text>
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
        {cats.map((c) => (
          <span key={c.k} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {swatch(c.bottom)}
            {name(c)}
          </span>
        ))}
      </div>
      <CTip at={tip} className="ftr-ctip" />
    </section>
  );
}

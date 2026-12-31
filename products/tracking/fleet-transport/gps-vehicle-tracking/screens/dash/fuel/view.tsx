// IT-0089. Dashboard Fuel tab: everything on the tab, worked out for one period (the design's
// `view(range)`), as React with the design's markup. Calculations are the design's, unchanged.
import { Fragment, useEffect, useRef, useState, type ReactNode, type CSSProperties } from 'react';
import { SAR, currencyText, dayStr, hhmm, hsh, litres2, r2 } from '../../shared/fuel';
import { cost0, cost2 } from '../../shared/fuelPriceText';
import { km1 } from '../../shared/distance';
import { fuelAlertText, highParts } from '../../shared/fuelAlertText';
import { minKmplOf } from './model';
import type { FuelLimits, FuelThreshold } from './data';
import {
  GRAD,
  HIGHP,
  MAXP,
  MINP,
  PILL,
  STRIPE,
  T,
  TKEYS,
  buckets,
  dayLabel,
  buildVehicles,
  ftCol,
  msCol,
  ftyCol,
  fmt,
  gr,
  grPair,
  idleShare,
  idleLph,
  inStep,
  ktile,
  leakShare,
  lit,
  overlap,
  periodBefore,
  periods,
  periodDays,
  periodLabel,
  r1,
  sevTone,
  shareOfUse,
  stTone,
  stepText,
  sum,
  type Bucket,
  type DayKey,
  type FEv,
  type FV,
  type FleetVehicle,
  type Model,
  type TKey,
} from './model';
import {
  BarChart,
  BandPill,
  CTip,
  Card,
  DTable,
  Dd,
  Donut,
  FtLegend,
  HBarsPaged,
  Ic,
  LvBar,
  Mini,
  Mu,
  nice,
  Pill,
  Seg,
  Spark,
  Stats,
  TPill,
  VCard,
  type Bar,
  type DSeg,
  type Opt,
  type Row,
  type TipAt,
} from './parts';
import { LiveMap, type LivePin } from './LiveMap';
import {
  dayMonth,
  evName,
  ft,
  fv,
  locDT,
  locDate,
  locTime,
  uKm,
  uL,
  vehN,
  weekdayLong,
} from './locales';
import { Icon } from '../../smart-track/kit';
import { CarouselWidget, type CarouselItem, type WidgetHead } from '../widgets';

/** Periods of the Performance, Overall Consumption / Refilled / Theft / Drain / Idle cards and their Top 10
 *  cards: Today · Yesterday · Last 7 days · Last 30 days · Last month (bug sheet row 20, 25 Dec 2026; Today
 *  was left out since 10 Dec 2026). Each card still starts on Yesterday (FuelTab.tsx `S0`). Today = midnight
 *  to now, as on the tab's other cards. */
const periods6 = () => periods();
import type { FuelCost, VehicleFuel } from '../../shared/fuel';

export interface Filters {
  veh: string;
  grp: string;
  rgn: string;
  drv: string;
  fuel: string;
  evt: string;
  sen: string;
  vst: string;
}
export const F0: Filters = {
  veh: '',
  grp: '',
  rgn: '',
  drv: '',
  fuel: '',
  evt: '',
  sen: '',
  vst: '',
};
export interface State {
  f: Filters;
  cp: string;
  /** Fuel vs Odometer's own period (design 9 Dec) */
  op: string;
  /** Vehicles by Fuel Level's own day (10 Dec) */
  rp?: string;
  /** Own periods (10 Dec, the developer's request): Fuel Theft, Fuel Drain, Idle Fuel cards and
   *  their Top 10 cards. Yesterday · Last 7 Days · Last 30 Days · Last Month, default Yesterday. */
  thp?: string;
  drp?: string;
  idp?: string;
  tthp?: string;
  tdrp?: string;
  tidp?: string;
  /** Top 10 Fuel Consumption Vehicles' own period (14 Dec 2026), default Yesterday */
  ttcp?: string;
  /** Own periods of Vehicle Fuel Performance (pfp) and Top Fuel Consumption (tcp) (11 Dec 2026,
   *  the developer's request): the same choices, default Yesterday. */
  pfp?: string;
  tcp?: string;
  /** Own periods of Overall Fuel Filled (tfp) and Top 10 Fuel Filled Vehicles (ttfp) (16 Dec 2026),
   *  default Yesterday */
  tfp?: string;
  ttfp?: string;
  /** Fuel Cost by Day: how many days back the first day tab is (0 = today) */
  xd: number;
  /** Fuel Cost by Day: the selected day (days back, 0 = today) */
  xs?: number;
  pp: string;
  cby: string;
  perf: string;
  act: string;
  kft: string;
  lft: string;
  lp: string;
  lvm: string;
  cft: string;
  vft: string;
  xft: string;
  cm: string;
  lvl: string;
  /** Fuel Consumption by hour: '24' = last 24 hours, '0' = today (design 10 Dec) */
  h24d?: string;
  dv: string | null;
  dtab: string;
  full: string | null;
}

export interface Ctx {
  s: State;
  set: (p: Partial<State>) => void;
  saved: Record<string, string>;
  model: Model;
  fleet: FleetVehicle[];
  fuel: Map<string, VehicleFuel>;
  costOf: (v: FleetVehicle, fuelType: string) => FuelCost;
  /** Demo positions for the Real-Time Fuel Status map. */
  positions: Map<string, [number, number]>;
  /** Fuel Min / Max Threshold per vehicle, from Manage › Alert Configuration. */
  fuelLimits: Map<string, FuelLimits>;
  open: (plate: string) => void;
  onFull: (k: string) => void;
  onRates: (plate?: string) => void;
  onDetailed: (plate: string) => void;
  onStatus: (id: string, v: string) => void;
}

export interface View {
  kpis: ReactNode;
  vLoss: ReactNode;
  vLive: ReactNode;
  vCost: ReactNode;
  vAlerts: ReactNode;
  vH24: ReactNode;
  vConsumption: ReactNode;
  vPerf: ReactNode;
  vOdo: ReactNode;
  vBreak: ReactNode;
  vBands: ReactNode;
  vAlertSum: ReactNode;
  vIdle: ReactNode;
  vTheft: ReactNode;
  vDrain: ReactNode;
  vTopTheft: ReactNode;
  vTopDrain: ReactNode;
  vTopIdle: ReactNode;
  vTopCons: ReactNode;
  vFill: ReactNode;
  vTopFill: ReactNode;
  fullPanel: ReactNode;
  drill: ReactNode;
}

/* No fuel price set (bug sheet row 19, 25 Dec 2026): when no vehicle in the view has a price (no vehicle
   price, no city price, no default price: every rate 0), the tab's cost figures show "—" (tiles, pills,
   cells, chart tips) or "No fuel price set" (list rows) instead of "SAR 0"; litre figures unchanged.
   A single vehicle's cost uses that vehicle's own price (`vehCost`). `PRICED` is set by `computeView`,
   which runs before any of the tab's parts render. */
let PRICED = true;
const SAR0 = (n: number) => cost0(n, PRICED);
/** A fleet cost in a list row: "SAR 1,234" or "No fuel price set". */
const costRow = (n: number) => cost0(n, PRICED, ft('noPrice'));
/** A fleet amount with 2 decimals: "SAR 1.66" or "—". */
const SARp = (n: number) => cost2(n, PRICED);
/** One vehicle's cost at its own price: "SAR 12.40" or "—" when the vehicle has no price. */
const vehCost = (V: { rate: number }, litres: number) => cost2(litres * V.rate, V.rate > 0);

const Vb = ({ p }: { p: string }) => <span className="vb">{p}</span>;
const VbName = ({ V }: { V: FV }) => (
  <>
    <Vb p={V.plate} /> <span className="mu">{V.name}</span>
  </>
);
const Trunc = ({ w, children }: { w: number; children: ReactNode }) => (
  <span className="tr" style={{ display: 'inline-block', maxWidth: w, verticalAlign: 'middle' }}>
    {children}
  </span>
);
const Rate = ({ V, children }: { V: FV; children: ReactNode }) => (
  <span title={V.rateBasis}>{children}</span>
);

interface OdoStep {
  label: string;
  bold: boolean;
  fl: number;
  flC: number;
  km: number;
}
/** Fuel vs Odometer chart (design 9 Dec 16:01): fuel filled (green, litres, left axis) and odometer
 *  distance (teal, km, right axis) per step; one invisible column per step carries the hover box. */
function OdoChart({ steps, xLabel }: { steps: OdoStep[]; xLabel?: string }) {
  const [tip, setTip] = useState<TipAt>(null);
  useEffect(() => {
    if (!tip) return;
    const hide = () => setTip(null);
    document.addEventListener('scroll', hide, true);
    return () => document.removeEventListener('scroll', hide, true);
  }, [tip]);
  const oStep = (v: number) => {
    const st = Math.max(v, 1) / 4;
    const k = Math.pow(10, Math.floor(Math.log10(st)));
    return [1, 2, 2.5, 5, 10].map((m) => m * k).find((m) => m >= st)!;
  };
  const oLs = oStep(Math.max(1, ...steps.map((b) => b.fl)));
  const oKs = oStep(Math.max(1, ...steps.map((b) => b.km)));
  // 18 Dec 2026 (the developer's request): axis titles, as the other Overall charts: left "Fuel filled (L)",
  // right "Odometer distance (km)" (both written vertically), X "Date" / "Time (hours)" under the labels; the
  // chart got the room for them (wider sides, taller bottom), the plot keeps its size.
  const OW = 508;
  const OH = xLabel ? 236 : 222;
  const oPL = 48;
  const oPR = 54;
  const oPT = 10;
  const oPB = xLabel ? 38 : 24;
  const oN = steps.length;
  const oSW = (OW - oPL - oPR) / Math.max(1, oN);
  const oBW = Math.min(18, oSW * 0.32);
  const oGap = 2;
  const oYL = (v: number) => r1(OH - oPB - (v / (oLs * 4)) * (OH - oPT - oPB));
  const oYK = (v: number) => r1(OH - oPB - (v / (oKs * 4)) * (OH - oPT - oPB));
  const oXc = (i: number) => r1(oPL + oSW * (i + 0.5));
  // 30 Dec 2026 (prompt P-0173, the developer's request): consumed bars red, odometer bars green (were green / teal)
  // 18 Dec 2026 (the developer's requests): the left bars are fuel CONSUMED (were fuel filled); they keep the
  // card's green (blue was tried and reverted the same day)
  // P-0186 (the developer's screenshot of Vehicle Fuel Performance's bars): consumed in the tab's red gradient
  // #F90507 → #FF8887 (`grPair('#E1181B')`), not the near-solid dark red of P-0173
  // P-0190: consumed in the Day-wise Fuel consumed blue #0363FF → #74AAFF (was P-0186's red)
  const oFG = grPair('#0363FF');
  // P-0186: odometer in Grid View's Fuel Details popup green, #34D399 (top) → #0B9467 (bottom)
  const oKG: [string, string] = ['#0B9467', '#34D399'];
  const ODO_GR = 'linear-gradient(90deg,#0B9467 0%,#34D399 100%)';
  const OKC = '#0B7A55';
  const flMax = Math.max(...steps.map((x) => x.fl), 1);
  const kmMax = Math.max(...steps.map((x) => x.km), 1);
  const oFill = sum(steps, (b) => b.fl);
  const html = (b: OdoStep) => (
    <div className="ct2">
      <div className="ctt">
        <span>{ft('odo.consumed')}</span>
        <span className="ctb">
          <i
            style={{
              width: `${oFill ? Math.max(b.fl ? 3 : 0, (b.fl / flMax) * 100) : 0}%`,
              background: gr('#0363FF', 0),
            }}
          />
        </span>
        <b>{litres2(b.fl)} {uL()}</b>
        <em>{SAR0(b.flC)}</em>
      </div>
      <div className="ctt">
        <span>{ft('odo.odometer')}</span>
        <span className="ctb">
          <i
            style={{
              width: `${Math.max(b.km ? 3 : 0, (b.km / kmMax) * 100)}%`,
              background: ODO_GR,
            }}
          />
        </span>
        <b>{km1(b.km)} {uKm()}</b>
        <em />
      </div>
    </div>
  );
  return (
    <>
      <svg
        className="odcb"
        viewBox={`0 0 ${OW} ${OH}`}
        role="img"
        aria-label={ft('odo.aria')}
      >
        <defs>
          <linearGradient id="odfg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={oFG[1]} />
            <stop offset="1" stopColor={oFG[0]} />
          </linearGradient>
          <linearGradient id="odkg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={oKG[1]} />
            <stop offset="1" stopColor={oKG[0]} />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3, 4].map((i) => (
          <Fragment key={'g' + i}>
            <line
              x1={oPL}
              x2={OW - oPR}
              y1={oYL(oLs * i)}
              y2={oYL(oLs * i)}
              stroke={i ? '#EEF1F4' : '#C9CFD6'}
            />
            <text
              x={oPL - 5}
              y={oYL(oLs * i) + 3}
              textAnchor="end"
              className="odt odty"
              style={{ fill: '#B91C1C' }}
            >
              {fmt(oLs * i)}
            </text>
            <text x={OW - oPR + 5} y={oYL(oLs * i) + 3} className="odt odty" style={{ fill: OKC }}>
              {fmt(oKs * i)}
            </text>
          </Fragment>
        ))}
        {steps.map((b, i) => (
          <Fragment key={'b' + i}>
            <rect
              x={r1(oXc(i) - oBW - oGap / 2)}
              y={oYL(b.fl)}
              width={r1(oBW)}
              height={r1(OH - oPB - oYL(b.fl))}
              rx="3"
              fill="url(#odfg)"
            />
            <rect
              x={r1(oXc(i) + oGap / 2)}
              y={oYK(b.km)}
              width={r1(oBW)}
              height={r1(OH - oPB - oYK(b.km))}
              rx="3"
              fill="url(#odkg)"
            />
            <text
              x={oXc(i)}
              y={OH - oPB + 16}
              textAnchor="middle"
              className="odt"
              style={b.bold ? { fontWeight: 700, fill: '#0B1B2B' } : undefined}
            >
              {b.label}
            </text>
          </Fragment>
        ))}
        <text
          className="odat"
          textAnchor="middle"
          transform={`translate(12 ${r1(oPT + (OH - oPT - oPB) / 2)}) rotate(-90)`}
        >
          {ft('odo.axisL', { u: uL() })}
        </text>
        <text
          className="odat"
          textAnchor="middle"
          transform={`translate(${OW - 8} ${r1(oPT + (OH - oPT - oPB) / 2)}) rotate(-90)`}
        >
          {ft('odo.axisR', { u: uKm() })}
        </text>
        {xLabel ? (
          <text className="odat" x={r1(oPL + (OW - oPL - oPR) / 2)} y={OH - 4} textAnchor="middle">
            {xLabel}
          </text>
        ) : null}
        {steps.map((b, i) => (
          <rect
            key={'h' + i}
            className="odhit"
            x={r1(oPL + oSW * i)}
            y={oPT}
            width={r1(oSW)}
            height={OH - oPT - oPB}
            fill="transparent"
            onMouseEnter={(e) =>
              setTip({ el: e.currentTarget as unknown as HTMLElement, html: html(b) })
            }
            onMouseLeave={() => setTip(null)}
          />
        ))}
      </svg>
      <CTip at={tip} />
    </>
  );
}

/** One hour of the Fuel Consumption chart: [label, next label, days back, hour of day]. */
type H24Slot = [string, string, number, number];
/** One point of Fuel Consumption & Refuelling (11 Dec 2026, the developer's approved design): an hour
 *  (a day for Last 7 days) with the litres used and filled in it; `used` null = not reached yet (Today). */
export interface FlowPt {
  label: string;
  when: string;
  used: number | null;
  usedC: number;
  fill: number;
  fillC: number;
  who: string[];
}
// 14 Dec 2026 (the developer's request: one colour per fuel measure on the whole tab): fuel filled is the
// tab's filling green and fuel used the consumed blue (they were the other way round on this chart).
const FLOW_FILL = '#0B9467';
const FLOW_USED = '#0363FF';
/** The flow chart's series colours: fuel used (`used` for the area and dots, `usedA` → `usedB` along the
 *  line) and fuel filled (`fill`). */
export interface FlowPal {
  used: string;
  usedA: string;
  usedB: string;
  fill: string;
}
// P-0190: the Day-wise tiles' blue (#74AAFF → #0363FF) and green
const FLOW_PAL: FlowPal = { used: FLOW_USED, usedA: '#74AAFF', usedB: '#0363FF', fill: FLOW_FILL };
/** Fuel Consumption & Refuelling (11 Dec 2026, replaces Fuel Consumption · Last 24 Hours and Fuel Filled
 *  vs Consumed): two running totals on one scale, fuel used (blue area line, the tab's consumed colour) and
 *  fuel filled (green step line, the tab's filling colour), refuel pins above the hour they happened, totals at the line ends,
 *  "Now", and one hover column per point with both totals and that point's own litres. Also used by Grid View's
 *  Fuel Details popup for one vehicle (grid/popups/FuelFlow.tsx, 14 Dec 2026). */
export function FlowChart({
  pts,
  cost,
  now,
  title,
  every,
  day,
  height = 300,
  pal = FLOW_PAL,
  xLabel,
  yLabel,
  fillName,
}: {
  pts: FlowPt[];
  cost: boolean;
  now: number | null;
  title: string;
  every: number;
  day: boolean;
  /** drawing height in px (Grid View's Fuel Details popup draws it lower) */
  height?: number;
  /** line, area and dot colours (15 Dec 2026: Grid View's Fuel Details popup passes the theme green-teal
   *  gradient; the Dashboard keeps its blue / green) */
  pal?: FlowPal;
  /** axis titles (16 Dec 2026, the developer's request; the Dashboard card only): X under the dates / hours,
   *  Y written upwards on the left, in the look of the Idle / Drain / Theft cards' titles */
  xLabel?: string;
  yLabel?: string;
  /** the filled line's end tag name (default "Filled"; the Dashboard card says "Refilled" since 18 Dec 2026) */
  fillName?: string;
}) {
  const [tip, setTip] = useState<TipAt>(null);
  const [wid, setWid] = useState(0);
  // The chart is drawn at its real width, so its text keeps its size on a full-width card.
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    if (el.clientWidth) setWid(el.clientWidth);
    if (typeof ResizeObserver === 'undefined') return;
    const o = new ResizeObserver((es) => {
      const w = Math.round(es[0]?.contentRect.width || 0);
      if (w) setWid(w);
    });
    o.observe(el);
    return () => o.disconnect();
  }, []);
  useEffect(() => {
    if (!tip) return;
    const hide = () => setTip(null);
    document.addEventListener('scroll', hide, true);
    return () => document.removeEventListener('scroll', hide, true);
  }, [tip]);
  const W = Math.max(360, wid || 900);
  // An X title adds its own line under the axis labels, so the plot keeps its height.
  const H = height + (xLabel ? 16 : 0);
  // 14 Dec 2026 (the developer's request): the same gap on the left and the right of the plot; the totals
  // at the line ends are tags inside the plot (they had a 92px column of their own on the right).
  const R = 44;
  // A Y title takes its own column left of the numbers.
  const L = yLabel ? 60 : R;
  const TP = 46;
  const B = 30 + (xLabel ? 16 : 0);
  const iw = W - L - R;
  const ih = H - TP - B;
  const span = Math.max(1, pts.length - 1);
  const xk = (k: number) => L + (iw * k) / span;
  let n = 0;
  while (n < pts.length && pts[n]!.used != null) n++;
  const cuL: number[] = [];
  const cuC: number[] = [];
  const cfL: number[] = [];
  const cfC: number[] = [];
  for (let k = 0; k < n; k++) {
    const p = pts[k]!;
    cuL.push((cuL[k - 1] ?? 0) + (p.used ?? 0));
    cuC.push((cuC[k - 1] ?? 0) + p.usedC);
    cfL.push((cfL[k - 1] ?? 0) + p.fill);
    cfC.push((cfC[k - 1] ?? 0) + p.fillC);
  }
  const cu = cost ? cuC : cuL;
  const cf = cost ? cfC : cfL;
  const mx = Math.max(1, cu[n - 1] ?? 0, cf[n - 1] ?? 0);
  const step = nice(mx, 4);
  const top = step * Math.max(1, Math.ceil((mx * 1.08) / step));
  const y = (v: number) => TP + ih - (ih * v) / top;
  const xy = cu.map((v, k) => [xk(k), y(v)] as const);
  const line = xy
    .map((p, i) => {
      if (!i) return 'M' + p[0].toFixed(1) + ' ' + p[1].toFixed(1);
      const q = xy[i - 1]!;
      const c = (p[0] - q[0]) / 2;
      return `C${(q[0] + c).toFixed(1)} ${q[1].toFixed(1)} ${(p[0] - c).toFixed(1)} ${p[1].toFixed(1)} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
    })
    .join(' ');
  const area = n
    ? `${line} L${xy[n - 1]![0].toFixed(1)} ${TP + ih} L${xy[0]![0].toFixed(1)} ${TP + ih} Z`
    : '';
  let fillPath = n ? `M${xk(0).toFixed(1)} ${y(cf[0]!).toFixed(1)}` : '';
  for (let k = 1; k < n; k++) fillPath += ` H${xk(k).toFixed(1)} V${y(cf[k]!).toFixed(1)}`;
  const grid: number[] = [];
  for (let v = 0; v <= top + 1e-9; v += step) grid.push(v);
  const money = (l: number, c: number) =>
    cost ? SAR0(c) : `${litres2(l)} ${uL()}`;
  // Refuel pins: one per point with fuel filled; a pin that would overlap the one before moves right
  // (a grey dashed guide joins each pin to its refuel step, 16 Dec 2026).
  let lastRight = -Infinity;
  const pins = pts.slice(0, n).flatMap((p, k) => {
    if (!p.fill) return [];
    const text = '+' + money(p.fill, p.fillC);
    const w = text.length * 6.4 + 30;
    // Last 30 days / Last month: a pin with no room beside the one before is left out (its day's tooltip
    // still shows the refuel), so the pins don't pile up at the right edge.
    if (day && pts.length > 8 && xk(k) - w / 2 < lastRight + 4) return [];
    const cx = Math.min(W - w / 2 - 2, Math.max(xk(k), lastRight + 4 + w / 2));
    lastRight = cx + w / 2;
    return [{ k, text, w, cx }];
  });
  // Totals at the line ends, kept 30px apart.
  let yU = xy[n - 1]?.[1] ?? TP + ih;
  let yF = n ? y(cf[n - 1]!) : TP + ih;
  if (Math.abs(yU - yF) < 30) {
    const m = (yU + yF) / 2;
    const up = yF <= yU ? -1 : 1;
    yF = m + 15 * up;
    yU = m - 15 * up;
  }
  // The tags stay under the plot's top (and under the "Now" label when it is shown).
  const minY = TP + (now != null ? 30 : 11);
  const lift = minY - Math.min(yU, yF);
  if (lift > 0) {
    yU += lift;
    yF += lift;
  }
  // Each total is a one-line tag beside its end point: on the right when it fits inside the card,
  // otherwise on the left (the card background hides the line under it).
  const endPt = n ? xk(n - 1) : L;
  const ends = (
    n
      ? ([
          [fillName || ft('h24.endFilled'), yF, money(cfL[n - 1]!, cfC[n - 1]!), 'var(--h24-end-f, #009863)', y(cf[n - 1]!)],
          [ft('h24.endUsed'), yU, money(cuL[n - 1]!, cuC[n - 1]!), 'var(--h24-end-u, #0363FF)', xy[n - 1]![1]],
        ] as [string, number, string, string, number][])
      : []
  ).map(([l, yy, v, c, dy]) => {
    const w = l.length * 6 + v.length * 7.4 + 20;
    // 16 Dec 2026 (the developer's request): a short line joins each tag to its end point, so the tag sits
    // a little further from the point to leave room for it.
    const gap = 22;
    const x0 = endPt + gap + w <= W - 4 ? endPt + gap : Math.max(L + 4, endPt - gap - w);
    const lx = x0 > endPt ? x0 : x0 + w;
    return { l, yy, v, c, w, x0, dy, lx };
  });
  // Axis labels every `every` points plus the last one; when the last is too close to the one before
  // (half-width card), that one is left out so the last point keeps its label.
  const xl = pts.map((_, k) => k).filter((k) => k % every === 0 || k === span);
  if (xl.length > 2 && ((xl[xl.length - 1]! - xl[xl.length - 2]!) * iw) / span < 70) xl.splice(xl.length - 2, 1);
  return (
    <div ref={box} style={{ width: '100%' }}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        role="img"
        aria-label={ft('h24.aria2', {
          title,
          u: n ? money(cuL[n - 1]!, cuC[n - 1]!) : '—',
          f: n ? money(cfL[n - 1]!, cfC[n - 1]!) : '—',
        })}
        style={{ display: 'block', overflow: 'visible' }}
      >
        <defs>
          <linearGradient id="h24g" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={pal.used} stopOpacity=".22" />
            <stop offset="1" stopColor={pal.used} stopOpacity="0" />
          </linearGradient>
          <linearGradient id="h24s" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor={pal.usedA} />
            <stop offset="1" stopColor={pal.usedB} />
          </linearGradient>
        </defs>
        {grid.map((v) => (
          <Fragment key={'g' + v}>
            <line x1={L} x2={W - R} y1={y(v).toFixed(1)} y2={y(v).toFixed(1)} style={{ stroke: 'var(--stx-ln-eef0f2, #EEF0F2)' }} strokeWidth="1" />
            <text x={L - 8} y={(y(v) + 4).toFixed(1)} textAnchor="end" fontSize="12" style={{ fill: 'var(--stx-fg-6b7685, #6B7685)' }}>
              {fmt(r1(v))}
            </text>
          </Fragment>
        ))}
        {xl.map((k) => (
          <text
            key={'x' + k}
            x={xk(k).toFixed(1)}
            y={TP + ih + 22}
            textAnchor={k === span && pts.length > 8 ? 'end' : 'middle'}
            fontSize="12"
            style={{ fill: 'var(--stx-fg-6b7685, #6B7685)' }}
          >
            {pts[k]!.label}
          </text>
        ))}
        {yLabel ? (
          <text
            x={10}
            y={(TP + ih / 2).toFixed(1)}
            transform={`rotate(-90 10 ${(TP + ih / 2).toFixed(1)})`}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize="11"
            fontWeight="600"
            style={{ fill: 'var(--stx-fg-6b7685, #6B7685)' }}
          >
            {yLabel}
          </text>
        ) : null}
        {xLabel ? (
          <text
            x={(L + iw / 2).toFixed(1)}
            y={H - 2}
            textAnchor="middle"
            fontSize="11"
            fontWeight="600"
            style={{ fill: 'var(--stx-fg-6b7685, #6B7685)' }}
          >
            {xLabel}
          </text>
        ) : null}
        {now != null && (
          <>
            <line
              x1={xk(now).toFixed(1)}
              x2={xk(now).toFixed(1)}
              y1={TP}
              y2={TP + ih}
              stroke="#C3C9D2"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            <text
              x={(xk(now) + (now >= span ? -6 : 6)).toFixed(1)}
              y={TP + 12}
              textAnchor={now >= span ? 'end' : 'start'}
              fontSize="11"
              fontWeight="700"
              style={{ fill: 'var(--stx-fg-4b5563, #4B5563)' }}
            >
              {ft('h24.now')}
            </text>
          </>
        )}
        {area && <path d={area} fill="url(#h24g)" />}
        {fillPath && (
          <path d={fillPath} fill="none" stroke={pal.fill} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        )}
        {line && (
          <path d={line} fill="none" stroke="url(#h24s)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        )}
        {pins.map((p) => (
          <g key={'p' + p.k}>
            {/* 16 Dec 2026 (the developer's request, with a screenshot): a thin grey dashed guide, the "Now" line's look,
                from the pin's bottom down to the top of its refuel step; a pin moved right to avoid the one before
                bends back to its hour at the plot's top */}
            <path
              d={`M${p.cx.toFixed(1)} 32 L${xk(p.k).toFixed(1)} ${TP} V${Math.max(TP, y(cf[p.k]!) - 4).toFixed(1)}`}
              fill="none"
              stroke="#C3C9D2"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            <rect x={(p.cx - p.w / 2).toFixed(1)} y={8} width={p.w.toFixed(1)} height={24} rx={12} style={{ fill: 'var(--stx-bg-e6f5ef, #E6F5EF)', stroke: 'var(--h24-pin-ln, #A7DCC4)' }} />
            <g transform={`translate(${(p.cx - p.w / 2 + 9).toFixed(1)} 14) scale(.5)`} fill="none" style={{ stroke: 'var(--h24-pin-fg, #009863)' }} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M7 8h4M14 10h2a2 2 0 0 1 2 2v4a1.5 1.5 0 0 0 3 0V8l-3-3" />
            </g>
            <text x={(p.cx - p.w / 2 + 24).toFixed(1)} y={24} fontSize="11" fontWeight="700" style={{ fill: 'var(--h24-pin-fg, #009863)' }}>
              {p.text}
            </text>
          </g>
        ))}
        {ends.map(({ l, yy, c, dy, lx }) => (
          <line key={'ln' + l} x1={lx.toFixed(1)} y1={yy.toFixed(1)} x2={endPt.toFixed(1)} y2={dy.toFixed(1)} style={{ stroke: c }} strokeWidth="1.5" strokeLinecap="round" />
        ))}
        {n > 0 && (
          <>
            <circle cx={xk(n - 1).toFixed(1)} cy={y(cf[n - 1]!).toFixed(1)} r="4.5" fill={pal.fill} stroke="#fff" strokeWidth="2" />
            <circle cx={xy[n - 1]![0].toFixed(1)} cy={xy[n - 1]![1].toFixed(1)} r="4.5" fill={pal.used} stroke="#fff" strokeWidth="2" />
          </>
        )}
        {ends.map(({ l, yy, v, c, w, x0 }) => (
          <g key={l}>
            <rect
              x={x0.toFixed(1)}
              y={(yy - 11).toFixed(1)}
              width={w.toFixed(1)}
              height={22}
              rx={11}
              style={{ fill: 'var(--stx-bg-ffffff, #FFFFFF)', stroke: c }}
              strokeOpacity=".35"
            />
            <text x={(x0 + 10).toFixed(1)} y={(yy + 4).toFixed(1)} style={{ fill: c }} fontSize="11" fontWeight="600">
              {l}
              <tspan dx="4" fontSize="13" fontWeight="700">
                {v}
              </tspan>
            </text>
          </g>
        ))}
        {pts.slice(0, n).map((p, k) => {
          const w = iw / span;
          const x0 = Math.max(L, xk(k) - w / 2);
          const x1 = Math.min(W - R, xk(k) + w / 2);
          const html = (
            <>
              <div className="ct1">
                <span dir="ltr">{p.when}</span>
              </div>
              {/* 16 Dec 2026 (the developer's request): no "so far" rows; the period, consumed and refuelled only. */}
              <div className="ct2 ctxs">
                <div className="ct1r ctx">
                  <span>{ft(day ? 'h24.usedDay' : 'h24.usedHour')}</span>
                  <b>
                    {litres2(p.used ?? 0)} {uL()}
                  </b>
                  <em className="h24tu">{SAR0(p.usedC)}</em>
                </div>
                {p.fill > 0 && (
                  <div className="ct1r ctx">
                    <span>
                      {ft(day ? 'h24.filledDay' : 'h24.filledHour')} ·{' '}
                      {p.who.length === 1 ? p.who[0] : ft('h24.nVeh', { n: p.who.length })}
                    </span>
                    <b>
                      +{litres2(p.fill)} {uL()}
                    </b>
                    <em className="h24tf">{SAR0(p.fillC)}</em>
                  </div>
                )}
              </div>
            </>
          );
          return (
            <g
              key={'h' + k}
              className="h24h"
              onMouseEnter={(e) => {
                const dot = (e.currentTarget as SVGGElement).querySelector('circle.h24d');
                setTip({ el: (dot ?? e.currentTarget) as unknown as HTMLElement, html });
              }}
              onMouseLeave={() => setTip(null)}
            >
              <rect x={x0.toFixed(1)} y={TP} width={(x1 - x0).toFixed(1)} height={ih} fill="transparent" />
              {/* no dashed guide line on hover (16 Dec 2026, the developer's request): the two dots only */}
              <circle cx={xk(k).toFixed(1)} cy={y(cf[k]!).toFixed(1)} r="5" fill={pal.fill} stroke="#fff" strokeWidth="2" />
              <circle className="h24d" cx={xk(k).toFixed(1)} cy={xy[k]![1].toFixed(1)} r="5" fill={pal.used} stroke="#fff" strokeWidth="2" />
            </g>
          );
        })}
      </svg>
      <CTip at={tip} />
    </div>
  );
}

export function computeView(range: string, x: Ctx): View {
  const { s, set, saved, model } = x;
  const { dayRec, eventsOf } = model;
  const F = s.f;
  const ALL = buildVehicles(x.fleet, x.fuel, x.costOf, range === 't');
  PRICED = ALL.some((V) => V.rate > 0);
  const ns = periodDays(range);
  const len = ns.length;
  const rangeLabel = periodLabel(range, ns);
  const prevNs = periodBefore(range, ns);

  const vMatch = (V: FV) =>
    (!F.veh || V.plate === F.veh) &&
    (!F.grp || V.group === F.grp) &&
    (!F.rgn || V.region === F.rgn) &&
    (!F.drv || V.driver === F.drv) &&
    (!F.fuel || V.fuelType === F.fuel) &&
    (!F.vst || V.vstatus === F.vst) &&
    (!F.sen || V.sensor === F.sen);
  const VS = ALL.filter(vMatch);
  const SV = VS.filter((V) => V.sensed);
  const LIVE = SV.filter((V) => !V.f.noData);
  const EV: FEv[] = [];
  SV.forEach((V) =>
    ns.forEach((n) =>
      eventsOf(V, n, saved).forEach((e) => {
        if (!F.evt || e.type === F.evt) EV.push(e);
      }),
    ),
  );
  EV.sort((a, b) => a.n - b.n || b.t - a.t);
  const byT = {} as Record<TKey, FEv[]>;
  TKEYS.forEach((k) => {
    byT[k] = EV.filter((e) => e.type === k);
  });
  const tot = (V: FV, key: DayKey, days?: number[]) => sum(days || ns, (n) => dayRec(V, n)[key]);
  // P-0184: fuel consumed shown = driving + idle + high consumption + theft (DayRec `used`)
  const consL = r2(sum(LIVE, (V) => tot(V, 'used')));
  const distT = sum(LIVE, (V) => tot(V, 'distance'));
  const lossL = sum(byT.theft, lit);
  const leakL = sum(byT.leak, lit);
  const leakC = sum(byT.leak, (e) => lit(e) * e.V.rate);
  const consC = sum(LIVE, (V) => tot(V, 'used') * V.rate);
  const lossC = sum(byT.theft, (e) => lit(e) * e.V.rate);
  const vOpen = (p: string) => () => x.open(p);

  /** High fuel consumption of vehicle V on day n: litres used over its Mileage target on a day its mileage fell
   *  below the target less the vehicle's Consumption threshold (%) (Manage › Fuel data configuration; empty = 18 %;
   *  P-0203, was a fixed 82 %), the same rule as its Fuel High Consumption alerts (loss pie, Day-wise Overall Fuel
   *  Status, KPI High Fuel Consumption card). */
  const hcOf = (V: FV, n: number) => {
    const f = n === 0 ? V.ft : V.fy;
    const d = dayRec(V, n);
    if (f.noData || !d.kmpl || d.kmpl >= minKmplOf(V.target, V.consPct)) return null;
    return { t: n === 0 ? 11.5 : 18.5, n, l: r2(d.consumed - d.distance / V.target) };
  };
  /** A vehicle's idle share of its consumed fuel (earlier days have no idle figure stored). */
  const lsIdle = (V: FV) => {
    const f = V.f;
    return (
      (f.consumed ? Math.min(0.3, (f.idleL || 0) / f.consumed) : 0.06 + (V.h % 8) / 100) || 0.08
    );
  };
  /** Litres of high consumption (never below 0) of vehicle V on day n. */
  const hcL = (V: FV, n: number) => Math.max(0, hcOf(V, n)?.l ?? 0);

  /* 2. KPI cards: today and yesterday side by side; the fuel type dropdown filters only these */
  const kTypes = [...new Set(VS.map((V) => V.fuelType).filter((t) => t && t !== '—'))].sort();
  const kft = kTypes.includes(s.kft) ? s.kft : '';
  const kVS = VS.filter((V) => !kft || V.fuelType === kft);
  const kSV = kVS.filter((V) => V.sensed);
  const kLIVE = kSV.filter((V) => !V.f.noData);
  const inK = (e: FEv) => !kft || e.V.fuelType === kft;
  const kFl = byT.fill.filter(inK);
  const kTh = byT.theft.filter(inK);
  // Yesterday: the full day's records.
  const yC = r2(sum(kLIVE, (V) => tot(V, 'used')));
  interface KD {
    consL: number;
    fillL: number;
    fillC: number;
    consC: number;
    theftL: number;
    theftC: number;
    /** P-0193: Total Idle Consumption and Total High Fuel Consumption cards (litres and money). */
    idleL: number;
    idleC: number;
    highL: number;
    highC: number;
    /** P-0199 (the developer's rule; replaces P-0196's Actual + high): Standard Consumption = Fuel consumed − theft −
     *  idle − high consumption (never below 0) = the Day-wise "Actual consumed", so Standard + Idle + High + Theft =
     *  Total Fuel Consumed. (P-0192's Total Fuel Lost is now the Fuel Theft card: theft only.) */
    stdL: number;
    stdC: number;
  }
  // Yesterday's idle and high consumption, per vehicle at its own price (as Day-wise Overall Fuel Status).
  const yIdle = (V: FV) => sum(ns, (n) => r2((dayRec(V, n).consumed || 0) * lsIdle(V)));
  const yHigh = (V: FV) => sum(ns, (n) => hcL(V, n));
  const yTheftL = sum(kTh, lit);
  const yTheftC = sum(kTh, (e) => lit(e) * e.V.rate);
  const yIdleL = r2(sum(kLIVE, yIdle));
  const yIdleC = sum(kLIVE, (V) => yIdle(V) * V.rate);
  const yHighL = r2(sum(kLIVE, yHigh));
  const yHighC = sum(kLIVE, (V) => yHigh(V) * V.rate);
  const kYest: KD = {
    consL: yC,
    fillL: sum(kFl, lit),
    fillC: sum(kFl, (e) => lit(e) * e.V.rate),
    consC: sum(kLIVE, (V) => tot(V, 'used') * V.rate),
    theftL: yTheftL,
    idleL: yIdleL,
    idleC: yIdleC,
    highL: yHighL,
    highC: yHighC,
    stdL: Math.max(0, r2(yC - yTheftL - yIdleL - yHighL)),
    stdC: Math.max(0, sum(kLIVE, (V) => tot(V, 'used') * V.rate) - yTheftC - yIdleC - yHighC),
    theftC: yTheftC,
  };
  // Today so far: the live records Grid View uses.
  const TL = kLIVE.map((V) => ({ V, t: V.ft }));
  const td = (fn: (q: (typeof TL)[number]) => number) => sum(TL, fn);
  const tdCons = r2(td((q) => q.t.consumed + q.t.theft)); // P-0184: + theft
  const tIdleL = r2(td((q) => q.t.idleL || 0));
  const tIdleC = td((q) => (q.t.idleL || 0) * q.V.rate);
  const tHighL = r2(td((q) => hcL(q.V, 0)));
  const tHighC = td((q) => hcL(q.V, 0) * q.V.rate);
  const tTheftL = td((q) => q.t.theft);
  const tTheftC = td((q) => q.t.theft * q.V.rate);
  const kToday: KD = {
    consL: tdCons,
    fillL: td((q) => q.t.refuel),
    fillC: td((q) => q.t.refuel * q.V.rate),
    consC: td((q) => (q.t.consumed + q.t.theft) * q.V.rate),
    theftL: tTheftL,
    idleL: tIdleL,
    idleC: tIdleC,
    highL: tHighL,
    highC: tHighC,
    stdL: Math.max(0, r2(tdCons - tTheftL - tIdleL - tHighL)),
    stdC: Math.max(0, td((q) => (q.t.consumed + q.t.theft) * q.V.rate) - tTheftC - tIdleC - tHighC),
    theftC: tTheftC,
  };
  type Cell = [ReactNode, string, ReactNode, string?];
  // 14 Dec 2026 (dev/irfan, the developer's request): the SAR cost sits on the value line, after the
  // litres, so each column is two lines (label, value · SAR) and the cards are lower.
  const KC = ({ when, c }: { when: string; c: Cell }) => (
    <div className="kdc">
      <span className="kdw">{when}</span>
      <div className="kdv">
        <span className="kv">{c[0]}</span>
        <span className="ku">{c[1]}</span>
        {c[2] ? (
          <span className="ks kd3" style={c[3] ? { color: c[3] } : undefined}>
            {c[2]}
          </span>
        ) : null}
      </div>
    </div>
  );
  // `cols` replaces the Today | Yesterday pair with the card's own columns (Vehicles with Fuel Sensors).
  const K2 = (
    label: string,
    icon: string,
    hue: string,
    cell: (d: KD) => Cell,
    cols?: [string, Cell][],
  ) => (
    <div className="k" key={label}>
      <div className="kh">
        <span className="kic" style={{ background: ktile(hue) }}>
          <Ic k={icon} s={18} />
        </span>
        <span className="kl w2" title={label}>{label}</span>
      </div>
      <div className={cols ? 'kd kd--plain' : 'kd'}>
        {cols ? (
          cols.map(([w, c]) => <KC key={w} when={w} c={c} />)
        ) : (
          <>
            <KC when={ft('period.today')} c={cell(kToday)} />
            <KC when={ft('period.yesterday')} c={cell(kYest)} />
          </>
        )}
      </div>
    </div>
  );
  const kN = (t: string) => VS.filter((V) => V.sensed && (!t || V.fuelType === t)).length;
  const ftDd = (id: string, key: 'kft' | 'lft' | 'cft' | 'vft' | 'xft', cur: string) => {
    // Design 10 Dec: one fuel type ("Fuel"), so the fuel type choice shows only with two or more.
    if (kTypes.length < 2) return null;
    const opts: Opt[] = [['', ft('allFuelTypes'), kN('')], ...kTypes.map((t): Opt => [t, fv(t), kN(t)])];
    return (
      <Dd
        id={id}
        cur={cur}
        opts={opts}
        label={ft('fuelType')}
        icon="fuel"
        onPick={(v) => set({ [key]: v || '' })}
      />
    );
  };
  const ddl = (id: string, key: 'cp' | 'pp' | 'lp' | 'op', cur: string) => (
    <Dd id={id} cur={cur} onPick={(v) => set({ [key]: v })} />
  );
  // 18 Dec 2026 (dev/irfan, the developer's request; prompt P-0033): no "Today … so far vs Yesterday … full
  // day" line above the KPI tiles. The row stays only for the fuel type choice (shown with two or more types).
  const kftDd = ftDd('kpi-fuel', 'kft', kft);
  const kpis = (
    <section className="kps" aria-label={ft('kpi.aria')}>
      {kftDd && (
        <div className="kph">
          <span className="kftl">{kftDd}</span>
        </div>
      )}
      <div className="kpis">
        {K2(
          ft('kpi.withSensors'),
          'car',
          '#0B1B2B',
          () => ['', '', ''],
          [
            [ft('kpi.totalVehicles'), [String(kVS.length), '', '']],
            [ft('kpi.withSensor'), [String(kSV.length), '', '']],
          ],
        )}
        {/* P-0195 (the developer's order and labels): Vehicles with Fuel Sensors, Total Fuel Filled, Total Fuel Consumed,
            Standard Consumption (teal gauge; P-0199: consumed − theft − idle − high = Actual consumed), Idle Consumption,
            High Fuel Consumption, Fuel Theft (theft only; was Total Fuel Lost). Consumed = Standard + Idle + High + Theft. */}
        {K2(
          ft('kpi.filled'),
          'refuel',
          '#0B9467',
          (d) => [
            litres2(d.fillL),
            uL(),
            <>
              <b className="kcost">{SAR0(d.fillC)}</b>
            </>,
          ],
        )}
        {K2(
          ft('kpi.consumed'),
          'fuel',
          '#0363FF',
          (d) => [
            litres2(d.consL),
            uL(),
            <>
              <b className="kcost">{SAR0(d.consC)}</b>
            </>,
          ],
        )}
        {K2(
          ft('kpi.std'),
          'gauge',
          '#0E7490',
          (d) => [
            litres2(d.stdL),
            uL(),
            <>
              <b className="kcost">{SAR0(d.stdC)}</b>
            </>,
          ],
        )}
        {K2(
          ft('kpi.idle'),
          'pulse',
          '#6D3FE0',
          (d) => [
            litres2(d.idleL),
            uL(),
            <>
              <b className="kcost">{SAR0(d.idleC)}</b>
            </>,
          ],
        )}
        {K2(
          ft('kpi.high'),
          'high',
          '#F59E0B',
          (d) => [
            litres2(d.highL),
            uL(),
            <>
              <b className="kcost">{SAR0(d.highC)}</b>
            </>,
          ],
        )}
        {K2(
          ft('kpi.theft'),
          'theft',
          '#E1181B',
          (d) => [
            litres2(d.theftL),
            uL(),
            <>
              <b className="kcost" style={d.theftL ? { color: '#C21416' } : undefined}>{SAR0(d.theftC)}</b>
            </>,
          ],
        )}
      </div>
    </section>
  );

  /* Fuel loss overview (design 10 Dec): theft, idle fuel and high consumption per step, drain hours
     beside it; leakage is no longer shown. Own period (lp) and fuel type (lft). With All fuel, each
     part is split by fuel type. High consumption = litres used over the vehicle's Mileage target on a
     day its mileage fell below 82% of the target (the design's 'high' events). It is a measure here,
     not an alert: Fuel Consumption High stays out of the alert lists (the developer's request, 9 Dec).
     `hcOf` and `lsIdle` are defined above the KPI cards (P-0192: Total Fuel Lost uses them too). */
  const lft = kTypes.includes(s.lft) ? s.lft : '';
  const lTypes = lft ? [lft] : kTypes;
  const lSV = SV.filter((V) => !lft || V.fuelType === lft);
  const lLIVE = lSV.filter((V) => !V.f.noData);
  const LS: ['th' | 'id' | 'hc', string, string][] = [
    ['th', 'theft', ft('loss.theft')],
    ['id', 'idle', ft('loss.idle')],
    ['hc', 'high', ft('loss.high')],
  ];
  const lsEv = { th: new Set<string>(), hc: new Set<string>() };
  type By3 = Record<string, { th: number; id: number; hc: number }>;
  const lsBk = buckets(range, ns).map((b) => {
    const evs: FEv[] = [];
    lSV.forEach((V) => b.days.forEach((n) => eventsOf(V, n, saved).forEach((e) => evs.push(e))));
    const thE = evs.filter((e) => e.type === 'theft' && inStep(e, b));
    const hcE = lSV.flatMap((V) =>
      b.days.flatMap((n) => {
        const h = hcOf(V, n);
        return h && h.l > 0 && (!b.hours || (h.t >= b.from && h.t < b.to)) ? [{ ...h, V }] : [];
      }),
    );
    const idV = lLIVE.map((V) => ({
      V,
      l: tot(V, 'consumed', b.days) * idleShare(V, b) * lsIdle(V),
    }));
    const by: By3 = {};
    lTypes.forEach((t) => {
      by[t] = { th: 0, id: 0, hc: 0 };
    });
    thE.forEach((e) => {
      const o = by[e.V.fuelType];
      if (o) o.th += lit(e);
    });
    hcE.forEach((e) => {
      const o = by[e.V.fuelType];
      if (o) o.hc += e.l;
      lsEv.hc.add(e.V.plate);
    });
    idV.forEach((q) => {
      const o = by[q.V.fuelType];
      if (o) o.id += q.l;
    });
    const dr = evs
      .filter((e) => e.type === 'drain')
      .map((e) => {
        const a = e.n === 0 ? 0 : e.t;
        const z = e.n === 0 ? 12 : e.t + (e.hours || 0);
        return { p: e.V.plate, h: b.hours ? overlap(b.from, b.to, a, z) : z - a };
      })
      .filter((q) => q.h > 0);
    thE.forEach((e) => lsEv.th.add(e.V.plate));

    return {
      ...b,
      by,
      th: r2(sum(thE, lit)),
      thC: sum(thE, (e) => lit(e) * e.V.rate),
      id: r2(sum(idV, (q) => q.l)),
      hc: r2(sum(hcE, (e) => e.l)),
      cost:
        sum(thE, (e) => lit(e) * e.V.rate) +
        sum(hcE, (e) => e.l * e.V.rate) +
        sum(idV, (q) => q.l * q.V.rate),
      drH: r1(sum(dr, (q) => q.h)),
      drP: [...new Set(dr.map((q) => q.p))],
    };
  });
  // Period totals per fuel type; idle fuel is rounded per vehicle, as on the Idle Fuel card.
  const lsBy: By3 = {};
  lTypes.forEach((t) => {
    lsBy[t] = {
      th: sum(lsBk, (b) => b.by[t]!.th),
      hc: sum(lsBk, (b) => b.by[t]!.hc),
      id: sum(
        lLIVE.filter((V) => V.fuelType === t),
        (V) => r2(tot(V, 'consumed') * lsIdle(V)),
      ),
    };
  });
  const lsT = {
    th: r2(sum(lsBk, (b) => b.th)),
    id: r2(sum(lLIVE, (V) => r2(tot(V, 'consumed') * lsIdle(V)))),
    hc: r2(sum(lsBk, (b) => b.hc)),
    drH: r1(sum(lsBk, (b) => b.drH)),
    cost: sum(lsBk, (b) => b.cost),
  };
  // 14 Dec 2026 (dev/irfan, the developer's request): each row shows ▲ / ▼ against the period before the
  // card's own (Today → yesterday, Yesterday → the day before, Last 7 / 30 days → the 7 / 30 days before,
  // Last month → the month before; `periodBefore`), worked out with the same rules as the row's figure.
  const lsPrev = prevNs.length
    ? (() => {
        const one = range === 't' || range === 'y';
        const pe: FEv[] = [];
        lSV.forEach((V) => prevNs.forEach((n) => eventsOf(V, n, saved).forEach((e) => pe.push(e))));
        return {
          th: r2(sum(pe.filter((e) => e.type === 'theft'), lit)),
          id: r2(sum(lLIVE, (V) => r2(tot(V, 'consumed', prevNs) * lsIdle(V)))),
          hc: r2(
            sum(lSV, (V) =>
              sum(prevNs, (n) => {
                const h = hcOf(V, n);
                return h && h.l > 0 ? h.l : 0;
              }),
            ),
          ),
          drH: r1(
            sum(
              pe.filter((e) => e.type === 'drain'),
              (e) => {
                const z = e.t + (e.hours || 0);
                return one ? overlap(0, 24, e.t, z) : z - e.t;
              },
            ),
          ),
        };
      })()
    : null;
  const lsPrevName = ft('loss.prev.' + (['t', 'y', '7', '30', 'm'].includes(range) ? range : '7'));
  const lsChg = (k: 'th' | 'id' | 'hc' | 'drH', cur: number, unit: string) => {
    if (!lsPrev) return null;
    const b = lsPrev[k];
    const tip = `${lsPrevName}: ${k === 'drH' ? fmt(b) : litres2(b)} ${unit}`;
    if (!b)
      return (
        <span className="lzc" title={tip}>
          {cur ? ft('x.new') : ft('x.noChange')}
        </span>
      );
    const p = Math.round(((cur - b) / b) * 100);
    // More fuel lost is bad (red ▲), less is good (green ▼).
    const cl = !p ? '' : p > 0 ? ' bad' : ' good';
    return (
      <span className={'lzc' + cl} title={tip}>
        {p > 0 ? '▲' : p < 0 ? '▼' : ''}
        {Math.abs(p)}%
      </span>
    );
  };
  const lsDrN = new Set(lsBk.flatMap((b) => b.drP)).size;
  const vs = vehN;
  const lsTot = lsT.th + lsT.id + lsT.hc;
  const pct = (v: number) => (lsTot ? Math.round((v / lsTot) * 100) : 0);
  // 14 Dec 2026 (the developer's request: this card did not match the rest of the tab): slices and row
  // tiles take the tab's bright measure gradients, the same as the card heading tiles, Fuel Cost by Day
  // and the KPI cards (theft red, idle violet, high consumption amber, drain orange; `msCol` in model.ts),
  // instead of the darker split-bar shades. Since the same day the charts and Top 10 cards use them too.
  const lsCol = msCol;
  const lsSegs: DSeg[] = LS.flatMap(([k, m, l]) =>
    lTypes.map((t) => ({
      l: `${l} · ${fv(t)}`,
      v: lsBy[t]![k],
      c: lsCol(m, t),
      t: `${l} · ${fv(t)}: ${litres2(lsBy[t]![k])} ${uL()} (${pct(lsBy[t]![k])}%)`,
    })),
  );
  const lsPie = lsTot ? (
    <Donut segs={lsSegs} big={litres2(lsTot)} small={ft('loss.litresLost')} px={172} lab />
  ) : (
    <div className="empty">{ft('loss.none')}</div>
  );
  // Each row's icon tile takes its pie slice's colour (11 Dec 2026, the developer's request).
  const lsIcon: Record<string, string> = { th: 'theft', id: 'pulse', hc: 'high' };
  // Vehicles behind each row, shown as just "N vehicles" (11 Dec 2026, the developer's request).
  const lsVehN: Record<string, number> = {
    th: lsEv.th.size,
    id: lLIVE.filter((V) => r1(tot(V, 'consumed') * lsIdle(V)) > 0).length,
    hc: lsEv.hc.size,
  };
  const lsTile = (m: string) => gr(lsCol(m, lTypes[0] ?? 'Fuel'), 135);
  const lsKey = LS.map(([k, m, l]) => {
    const tv = lsT[k] || 0;
    return (
      <div className="lzt" key={k}>
        <span className="lzi" style={{ background: lsTile(m) }}>
          <Ic k={lsIcon[k]!} s={15} />
        </span>
        <span className="lzn">
          <span className="lznh">
            <b title={l}>{l}</b>
            {lsChg(k, tv, uL())}
          </span>
          <em>{vs(lsVehN[k] ?? 0)}</em>
        </span>
        <span className="lzv">
          <span>
            {litres2(tv)}
            <small>{uL()}</small>
          </span>
          <span className="lzp">{pct(tv)}%</span>
        </span>
        {lTypes.length > 1 && (
          <div className="lzb">
            <div
              className="lzbt"
              title={`${l}: ${lTypes.map((t) => fv(t) + ' ' + litres2(lsBy[t]![k]) + ' ' + uL()).join(' · ')}`}
            >
              {lTypes.map((t) => (
                <i
                  key={t}
                  style={{ flex: `${lsBy[t]![k] || 0} 1 0`, background: gr(lsCol(m, t)) }}
                />
              ))}
            </div>
            <div className="lzbl">
              {lTypes.map((t) => (
                <span key={t}>
                  <span className="lsd" style={{ background: gr(lsCol(m, t)) }} />
                  {fv(t)} <b>{litres2(lsBy[t]![k])} {uL()}</b>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  });
  // Fuel drain sits under High consumption as a row of its own (not a pie slice: no fuel lost).
  const lsDrain = (
    <div className="lzt" key="dr">
      <span className="lzi" style={{ background: lsTile('drain') }}>
        <Ic k="drain" s={15} />
      </span>
      <span className="lzn">
        <span className="lznh">
          <b title={ft('loss.drain')}>{ft('loss.drain')}</b>
          {lsChg('drH', lsT.drH, ft('loss.hFlatUnit'))}
        </span>
        <em>{vs(lsDrN)}</em>
      </span>
      <span className="lzv">
        <span>
          {fmt(lsT.drH)}
          <small>{ft('loss.hFlatUnit')}</small>
        </span>
      </span>
    </div>
  );
  const vLoss = (
    <VCard
      icon={<Ic k="theft" />}
      g="red"
      title={ft('loss.title')}
      sub={
        ft('loss.sub') +
        (lft ? ' · ' + ft('typeVehicles', { t: fv(lft) }) : '')
      }
      right={
        <>
          {ftDd('loss-fuel', 'lft', lft)}
          {ddl('card-loss', 'lp', range)}
        </>
      }
    >
      <div className="pz">
        <div className="pzc">{lsPie}</div>
        <div className="lzk">
          {lsKey}
          {lsDrain}
        </div>
      </div>
    </VCard>
  );

  /* 3. Fuel activity overview: filled vs consumed */
  const bk = buckets(range, ns);
  const ftOf = (plate: string) => SV.find((V) => V.plate === plate)?.fuelType;
  const consCol = (k: string) =>
    s.cby === 'veh' ? ftCol('cons', ftOf(k)) : s.cby === 'fuel' ? ftCol('cons', k) : '#0363FF';
  type By2 = Record<string, { fill: number; cons: number }>;
  // The same steps split by fuel type, so the View all chart uses the dashboard's colours.
  const bkvT = bk.map((b) => {
    const by: By2 = {};
    kTypes.forEach((t) => {
      by[t] = { fill: 0, cons: 0 };
    });
    if (b.hours)
      byT.fill
        .filter((e) => inStep(e, b))
        .forEach((e) => {
          const o = by[e.V.fuelType];
          if (o) o.fill += lit(e);
        });
    else
      LIVE.forEach((V) => {
        const o = by[V.fuelType];
        if (o) o.fill += tot(V, 'refuelled', b.days);
      });
    LIVE.forEach((V) => {
      const o = by[V.fuelType];
      if (o) o.cons += tot(V, 'used', b.days) * shareOfUse(b);
    });
    return {
      ...b,
      by,
      fill: sum(kTypes, (t) => by[t]!.fill),
      cons: sum(kTypes, (t) => by[t]!.cons),
    };
  });
  // `col`: the colour key of the card's icon gradient (GR in model.ts), used instead of the measure's
  // own shade (17 Dec 2026: Overall Fuel Consumption / Filled bars in their card icon's gradient);
  // a fuel type outside FT_ORDER stays grey.
  const ftBarC = (b: (typeof bkvT)[number], k: 'fill' | 'cons', m: string, label: string, col?: string): Bar => ({
    v: b[k],
    tip:
      `${b.name || b.label} · ${label}: ${litres2(b[k])} ${uL()}` +
      (kTypes.length > 1
        ? ` (${kTypes.map((t) => fv(t) + ' ' + litres2(b.by[t]![k]) + ' ' + uL()).join(' · ')})`
        : ''),
    segs: kTypes.map((t) => {
      const c = ftCol(m, t);
      return { v: b.by[t]![k], c: col && c !== '#8A94A6' ? col : c };
    }),
  });
  const actChart = (
    <BarChart
      groups={bkvT.map((b) => ({
        label: b.label,
        bold: b.bold,
        bars: [
          ftBarC(b, 'fill', 'fill', ft('col.fuelFilled')),
          ftBarC(b, 'cons', 'cons', ft('col.fuelConsumed')),
        ],
      }))}
      barW={bk.length > 12 ? 12 : 26}
    />
  );
  const act = s.act;
  const actRows = LIVE.map((V) => {
    const ev = EV.filter((e) => e.V.plate === V.plate);
    const fills = ev.filter((e) => e.type === 'fill');
    return {
      V,
      fill: tot(V, 'refuelled'),
      cons: r2(tot(V, 'used')),
      leak: sum(
        ev.filter((e) => e.type === 'leak'),
        lit,
      ),
      loss: sum(
        ev.filter((e) => e.type === 'theft'),
        lit,
      ),
      drain: ev.some((e) => e.type === 'drain'),
      fills: fills.length,
      last: fills[0],
    };
  })
    .filter(
      (r) =>
        act === 'all' ||
        (act === 'fill' && r.fills) ||
        (act === 'theft' && r.loss) ||
        (act === 'leak' && r.leak) ||
        (act === 'drain' && r.drain) ||
        (act === 'low' && r.V.band === 'low'),
    )
    .sort((a, b) => b.cons - a.cons);
  const yOnly = len === 1;
  const actTable = (
    <DTable
      cols={[
        { h: ft('col.vehicle') },
        {
          h:
            range === 't'
              ? ft('col.tankToday')
              : yOnly
                ? ft('col.tankYesterday')
                : ft('col.filledVsConsumed'),
        },
        { h: ft('col.fuelFilled'), r: true },
        { h: ft('col.fuelConsumed'), r: true },
        { h: ft('col.fuelCost'), r: true },
        { h: ft('col.fillings'), r: true },
        { h: ft('col.lastFilling') },
        { h: ft('col.levelNow') },
      ]}
      rows={actRows.map((r): Row => {
        const mx = Math.max(r.fill, r.cons, 1);
        const viz = yOnly ? (
          <div style={{ minWidth: 280 }}>
            <Spark f={r.V.f} />
          </div>
        ) : (
          <div style={{ minWidth: 220, display: 'flex', flexDirection: 'column', gap: 3 }}>
            <span
              style={{
                display: 'block',
                height: 7,
                width: `${(r.fill / mx) * 100}%`,
                background: gr(ftCol('fill', r.V.fuelType)),
                borderRadius: 3,
              }}
            />
            <span
              style={{
                display: 'block',
                height: 7,
                width: `${(r.cons / mx) * 100}%`,
                background: gr(ftCol('cons', r.V.fuelType)),
                borderRadius: 3,
              }}
            />
          </div>
        );
        return {
          plate: r.V.plate,
          cells: [
            <VbName V={r.V} />,
            viz,
            litres2(r.fill) + ' ' + uL(),
            litres2(r.cons) + ' ' + uL(),
            <Rate V={r.V}>{vehCost(r.V, r.cons)}</Rate>,
            r.fills,
            r.last ? locDT(`${r.last.date}, ${r.last.time}`) : <Mu />,
            <LvBar V={r.V} />,
          ],
        };
      })}
      empty={ft('empty.noMatch')}
    />
  );

  /* 5. Fuel consumption analysis (View all of Fuel Filled vs Consumed) */
  const prevCons = r2(sum(LIVE, (V) => tot(V, 'used', prevNs)));
  const chg = prevCons ? Math.round(((consL - prevCons) / prevCons) * 100) : 0;
  const vehDays = LIVE.length * len;
  const dims: Record<string, (V: FV) => string> = {
    veh: (V) => V.plate,
    drv: (V) => V.driver,
    grp: (V) => V.group,
    fuel: (V) => V.fuelType,
    rgn: (V) => V.region,
  };
  const agg: Record<string, { k: string; c: number; d: number; n: number; m: number; e: number }> = {};
  LIVE.forEach((V) => {
    const k = (dims[s.cby] ?? dims.veh!)(V);
    const a = (agg[k] = agg[k] || { k, c: 0, d: 0, n: 0, m: 0, e: 0 });
    a.c += tot(V, 'used');
    a.e += tot(V, 'consumed'); // P-0185: L/100 km from the engine's fuel
    a.d += tot(V, 'distance');
    a.m += tot(V, 'used') * V.rate;
    a.n++;
  });
  const aggL = Object.values(agg).sort((a, b) => b.c - a.c);
  const aggMax = aggL.length ? aggL[0]!.c : 1;
  const CBY: Record<string, string> = {
    veh: ft('col.vehicle'),
    drv: ft('col.driver'),
    grp: ft('col.vehicleGroup'),
    fuel: ft('fuelType'),
    rgn: ft('col.region'),
  };
  const consumption = (
    <Card
      icon={<Ic k="trend" />}
      g="blue"
      title={ft('cons.fullTitle')}
      sub={ft('cons.fullSub') + ' · ' + rangeLabel}
    >
      <Stats
        list={[
          [
            range === 't' ? ft('cons.avgSoFar') : ft('cons.avgPerDay'),
            litres2(consL / (vehDays || 1)) + ' ' + uL(),
          ],
          [ft('cons.per100'), litres2((consL / (distT || 1)) * 100) + ' ' + uL()],
          [ft('cons.cost100'), cost2((consC / (distT || 1)) * 100, PRICED, ft('noPrice'))],
          range === 't'
            ? [
                ft('cons.ofYesterday', { n: litres2(prevCons) }),
                Math.round((consL / (prevCons || 1)) * 100) + '%',
                '',
              ]
            : [
                prevNs.length
                  ? range === 'm'
                    ? ft('cons.vsPrevMonth', { n: litres2(prevCons) })
                    : ft(len === 1 ? 'cons.vsPrevDay' : 'cons.vsPrevDays', { d: len, n: litres2(prevCons) })
                  : ft('cons.vsPrevPeriod'),
                prevNs.length ? (chg > 0 ? '+' : '') + chg + '%' : '—',
                chg > 5 ? '#FDECEC' : chg < -5 ? '#E6F5EF' : '',
              ],
        ]}
      />
      <div className="two">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
              flexWrap: 'wrap',
            }}
          >
            <span className="ct" style={{ fontSize: 12 }}>
              {ft('cons.filledVsConsumed')}
            </span>
            {ddl('pop-cons', 'pp', range)}
          </div>
          <div className="lsl">
            <FtLegend
              groups={[
                [
                  'fill',
                  ft('col.fuelFilled'),
                  kTypes.map((t): [string, number] => [t, sum(bkvT, (b) => b.by[t]!.fill)]),
                ],
                [
                  'cons',
                  ft('col.fuelConsumed'),
                  kTypes.map((t): [string, number] => [t, sum(bkvT, (b) => b.by[t]!.cons)]),
                ],
              ]}
            />
          </div>
          {actChart}
          <span className="ks">{ft('cons.litresStep', { s: stepText(range) }).trim()}</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
              flexWrap: 'wrap',
            }}
          >
            <span className="ct" style={{ fontSize: 12 }}>
              {ft('cons.comparison')}
            </span>
            <Seg
              items={[
                ['veh', ft('col.vehicle')],
                ['drv', ft('col.driver')],
                ['grp', ft('col.vehicleGroup')],
                ['rgn', ft('col.region')],
              ]}
              cur={s.cby}
              onPick={(v) => set({ cby: v })}
            />
          </div>
          <div
            className="hb"
            style={{ height: 22, fontSize: 10, fontWeight: 700, color: '#6B7685' }}
          >
            <span>{CBY[s.cby]}</span>
            <span>{ft('cons.litresConsumed')}</span>
            <span style={{ textAlign: 'end' }}>{ft('cons.colsHead')}</span>
          </div>
          {aggL.length ? (
            aggL.slice(0, 10).map((a) => (
              <div
                key={a.k}
                className="hb"
                {...(s.cby === 'veh'
                  ? {
                      onClick: vOpen(a.k),
                      title: ft('openDetails', { plate: a.k }),
                      style: { cursor: 'pointer' },
                    }
                  : {})}
              >
                <span className="tr" style={{ fontSize: 11, fontWeight: 700 }}>
                  {s.cby === 'fuel' ? fv(a.k) : a.k}
                  {s.cby !== 'veh' && (
                    <>
                      {' '}
                      <span className="mu" style={{ fontWeight: 500 }}>
                        ({a.n})
                      </span>
                    </>
                  )}
                </span>
                <span
                  style={{ height: 12, borderRadius: 4, background: '#F1F3F5', overflow: 'hidden' }}
                >
                  <span
                    style={{
                      display: 'block',
                      height: '100%',
                      width: `${(a.c / aggMax) * 100}%`,
                      background: gr(consCol(a.k)),
                      borderRadius: 4,
                    }}
                  />
                </span>
                <span
                  style={{
                    textAlign: 'end',
                    fontSize: 11,
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {litres2(a.c)} {uL()}{' '}
                  <span className="mu" style={{ fontWeight: 500 }}>
                    · {litres2((a.e / (a.d || 1)) * 100)} · {SAR0(a.m)}
                  </span>
                </span>
              </div>
            ))
          ) : (
            <div className="empty">{ft('cons.none')}</div>
          )}
        </div>
      </div>
      <div
        style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginTop: 4 }}
      >
        <span className="ct" style={{ fontSize: 12 }}>
          {ft('cons.vehicleActivity')}
        </span>
        <Seg
          items={[
            ['all', ft('act.all')],
            ['fill', ft('act.filled')],
            ['theft', ft('act.theft')],
            ['leak', ft('act.leakage')],
            ['drain', ft('act.drain')],
            ['low', ft('act.lowLevel')],
          ]}
          cur={act}
          onPick={(v) => set({ act: v })}
        />
      </div>
      {actTable}
    </Card>
  );

  /* 6–7. Vehicle fuel performance */
  const perf = LIVE.map((V) => {
    const c = r2(tot(V, 'used')); // P-0184: litres shown = consumed + theft
    const e = r2(tot(V, 'consumed')); // P-0185: mileage, L/100 km and excess from the engine's fuel only
    const d = tot(V, 'distance');
    return { V, c, e, d, per100: r2((e / (d || 1)) * 100), kmpl: r1(d / (e || 1)) };
  }).filter((p) => r1(p.c) > 0);
  const rank = (i: number, bg: string, fg: string) => (
    <span
      style={{
        display: 'inline-grid',
        placeItems: 'center',
        width: 24,
        height: 24,
        borderRadius: 7,
        background: i < 3 ? bg : '#F1F3F5',
        color: i < 3 ? fg : '#4B5563',
        fontSize: 10.5,
        fontWeight: 800,
      }}
    >
      {i + 1}
    </span>
  );
  const effL = perf
    .map((p) => ({
      ...p,
      diff: r1(p.kmpl - p.V.target),
      ach: Math.round((p.kmpl / p.V.target) * 100),
    }))
    .sort((a, b) => b.ach - a.ach);
  const meet = effL.filter((p) => p.ach >= 100).length;
  const fleetMil = r1(sum(effL, (p) => p.d) / (sum(effL, (p) => p.c) || 1));
  const best = effL[0];
  const worst = effL[effL.length - 1];
  // Only Best and Worst (15 Dec 2026, the developer's request: "Highest use" removed); a saved
  // older choice falls back to Best.
  const perfV = s.perf === 'worst' ? 'worst' : 'best';
  const pList = perfV === 'best' ? effL : effL.slice().reverse();
  const efficient = (
    <Card
      icon={<Ic k="leaf" />}
      g="green"
      title={ft('perf.title')}
      sub={ft('perf.fullSub') + ' · ' + rangeLabel}
      right={
        <Seg
          items={[
            ['best', ft('perf.best')],
            ['worst', ft('perf.worst')],
          ]}
          cur={perfV}
          onPick={(v) => set({ perf: v })}
        />
      }
    >
      <Stats
        list={[
          [ft('perf.bestVehicle'), best ? `${best.V.plate} · ${best.ach}%` : '—', '#E6F5EF'],
          [
            ft('perf.worstVehicle'),
            worst ? `${worst.V.plate} · ${worst.ach}%` : '—',
            '#FFF0E8',
          ],
          [ft('perf.fleetMileage'), fmt(fleetMil) + ' ' + ft('unit.kmL')],
          [ft('perf.meeting'), meet],
          [ft('perf.below'), effL.length - meet],
        ]}
      />
      <DTable
        cols={[
          { h: ft('col.rank') },
          { h: ft('col.vehicleNumber') },
          { h: ft('col.vehicleName') },
          { h: ft('col.driver') },
          { h: ft('col.distance'), r: true },
          { h: ft('col.fuelConsumed'), r: true },
          { h: ft('col.fuelCost'), r: true },
          { h: ft('col.per100'), r: true },
          { h: ft('col.actualMileage'), r: true },
          { h: ft('col.mileageTarget'), r: true },
          { h: ft('col.difference'), r: true },
          { h: ft('col.achievement') },
        ]}
        rows={pList.map((p, i) => ({
          plate: p.V.plate,
          cells: [
            rank(
              i,
              perfV === 'best' ? '#E6F5EF' : '#FFF0E8',
              perfV === 'best' ? '#0B7A55' : '#C2410C',
            ),
            <Vb p={p.V.plate} />,
            p.V.name || '—',
            p.V.driver,
            km1(p.d) + ' ' + uKm(),
            litres2(p.c) + ' ' + uL(),
            <Rate V={p.V}>{vehCost(p.V, p.c)}</Rate>,
            litres2(p.per100),
            <b>{fmt(p.kmpl)} {ft('unit.kmL')}</b>,
            fmt(p.V.target) + ' ' + ft('unit.kmL'),
            <span style={{ color: p.diff >= 0 ? '#0B7A55' : '#C2410C', fontWeight: 700 }}>
              {p.diff >= 0 ? '+' : ''}
              {fmt(p.diff)}
            </span>,
            <Pill t={p.ach + '%'} tone={p.ach >= 100 ? 'green' : p.ach >= 90 ? 'amber' : 'red'} />,
          ],
        }))}
        empty={ft('empty.noFuelUsed')}
      />
    </Card>
  );

  /* Idle fuel: fuel burnt with the engine on and the vehicle not moving */
  const idleRows = LIVE.map((V) => {
    const f = V.f;
    const sh = f.consumed
      ? Math.min(0.3, (f.idleL || 0) / f.consumed)
      : 0.06 + (hsh(V.plate) % 8) / 100;
    const c = r2(tot(V, 'consumed'));
    const il = r2(c * (sh || 0.08));
    return { V, c, il, sh: Math.round((c ? il / c : 0) * 100) };
  })
    .filter((r) => r1(r.c) > 0)
    .sort((a, b) => b.il - a.il);
  const idleT = r2(sum(idleRows, (r) => r.il));
  const idleC = sum(idleRows, (r) => r.il * r.V.rate);
  const idleSh = Math.round((idleT / (sum(idleRows, (r) => r.c) || 1)) * 100);
  const idleX = idleRows.filter((r) => r.sh > 12).length;
  const idleN = idleRows.filter((r) => r1(r.il) > 0).length;
  // Total idle hours (demo estimate: each vehicle's idle litres / its idle burn rate, `idleLph`)
  const idleH = r1(sum(idleRows, (r) => r.il / idleLph(r.V)));
  const idleMax = idleRows.length ? idleRows[0]!.il : 1;
  const idle = (
    <Card
      icon={<Ic k="pulse" />}
      g="violet"
      title={ft('idle.title')}
      sub={ft('idle.sub') + ' · ' + rangeLabel + ' · ' + ft('idle.flagged')}
    >
      <Stats
        list={[
          [ft('loss.idle'), litres2(idleT) + ' ' + uL(), '#F1ECFF'],
          [ft('idle.cost'), costRow(idleC)],
          [ft('idle.share'), idleSh + '%'],
          [ft('idle.tooMuch'), idleX, idleX ? '#FDECEC' : ''],
        ]}
      />
      <DTable
        cols={[
          { h: ft('col.vehicle') },
          { h: ft('col.driver') },
          { h: ft('col.fuelUsed'), r: true },
          { h: ft('loss.idle'), r: true },
          { h: ft('col.idleShare') },
          { h: ft('col.idleCost'), r: true },
          { h: ft('col.status') },
        ]}
        rows={idleRows.map((r) => ({
          plate: r.V.plate,
          cells: [
            <VbName V={r.V} />,
            r.V.driver,
            litres2(r.c) + ' ' + uL(),
            <b>{litres2(r.il)} {uL()}</b>,
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 160 }}>
              <span
                style={{
                  flex: 1,
                  height: 7,
                  borderRadius: 4,
                  background: '#F1F3F5',
                  overflow: 'hidden',
                }}
              >
                <span
                  style={{
                    display: 'block',
                    height: '100%',
                    width: `${(r.il / idleMax) * 100}%`,
                    background: gr(msCol('idle', r.V.fuelType)),
                  }}
                />
              </span>
              <span style={{ fontSize: 11, fontWeight: 600, width: 34, textAlign: 'end' }}>
                {r.sh}%
              </span>
            </div>,
            vehCost(r.V, r.il),
            <Pill t={fv(r.sh > 12 ? 'Excessive' : 'Normal')} tone={r.sh > 12 ? 'amber' : 'green'} />,
          ],
        }))}
        empty={ft('empty.noFuel')}
      />
    </Card>
  );

  /* 9. Fuel theft and drain analysis */
  const LOSS = EV.filter((e) => e.type === 'theft' || e.type === 'drain');
  const pv: Record<string, { k: string; n: number; l: number; t: number; d: number }> = {};
  LOSS.forEach((e) => {
    const k = e.V.plate;
    const o = (pv[k] = pv[k] || { k, n: 0, l: 0, t: 0, d: 0 });
    o.n++;
    o.l += lit(e);
    if (e.type === 'theft') o.t++;
    else o.d++;
  });
  const pvL = Object.values(pv);
  const hiLoss = pvL.slice().sort((a, b) => b.l - a.l)[0];
  const repList = (l: typeof pvL, k: 't' | 'd'): ReactNode =>
    !l.length ? (
      ft('none')
    ) : l.length === 1 ? (
      `${l[0]!.k} (${l[0]![k]})`
    ) : (
      <span title={l.map((q) => `${q.k} (${q[k]})`).join(', ')}>{vehN(l.length)}</span>
    );
  const repT = pvL.filter((q) => q.t >= 2);
  const repD = pvL.filter((q) => q.d >= 2);
  type ByL = Record<string, { th: number; lk: number; id: number; dr: number; dn: number }>;
  /** A drain event is going on in a step when its flat period (start + hours, to midnight at most) overlaps the step;
   *  any drain on the day for day steps (16 Dec 2026, the drain chart counts vehicles). */
  const drainIn = (e: FEv, b: Bucket) =>
    e.type === 'drain' && (!b.hours || overlap(b.from, b.to, e.t, Math.min(24, e.t + Math.max(e.hours || 0, 0.1))) > 0);
  const lossOf = (steps: Bucket[]) =>
    steps.map((b) => {
      const inB: FEv[] = [];
      SV.forEach((V) => b.days.forEach((n) => eventsOf(V, n, saved).forEach((e) => inB.push(e))));
      const by: ByL = {};
      kTypes.forEach((t) => {
        by[t] = { th: 0, lk: 0, id: 0, dr: 0, dn: 0 };
      });
      inB.forEach((e) => {
        const o = by[e.V.fuelType];
        if (!o) return;
        if (e.type === 'theft' && inStep(e, b)) o.th += lit(e);
        else if (e.type === 'leak') o.lk += lit(e) * leakShare(e, b);
        else if (e.type === 'drain' && inStep(e, b)) o.dr += e.hours || 0;
      });
      SV.forEach((V) => {
        const o = by[V.fuelType];
        if (o) o.id += sum(b.days, (n) => r2(dayRec(V, n).consumed * lsIdle(V))) * shareOfUse(b);
      });
      kTypes.forEach((t) => {
        by[t]!.id = r2(by[t]!.id);
        by[t]!.dr = r1(by[t]!.dr);
      });
      const drs = inB.filter((e) => e.type === 'drain' && inStep(e, b));
      // Vehicles in fuel drain during the step, per fuel type and in all
      const drOn = inB.filter((e) => drainIn(e, b));
      kTypes.forEach((t) => {
        by[t]!.dn = new Set(drOn.filter((e) => e.V.fuelType === t).map((e) => e.V.plate)).size;
      });
      return {
        ...b,
        by,
        id: r2(sum(kTypes, (t) => by[t]!.id)),
        dr: r1(sum(kTypes, (t) => by[t]!.dr)),
        drV: new Set(drs.map((e) => e.V.plate)).size,
        drN: new Set(drOn.map((e) => e.V.plate)).size,
        th: sum(
          inB.filter((e) => e.type === 'theft' && inStep(e, b)),
          lit,
        ),
        // Vehicles with a theft in the step (16 Dec 2026, the developer's request: shown in the bar's hover)
        thV: new Set(inB.filter((e) => e.type === 'theft' && inStep(e, b)).map((e) => e.V.plate)).size,
        lk: r2(
          sum(
            inB.filter((e) => e.type === 'leak'),
            (e) => lit(e) * leakShare(e, b),
          ),
        ),
      };
    });
  // Pop-ups and the Fuel Theft / Drain / Idle cards follow their period (one-day charts name no step in their subtitle).
  const lbk = lossOf(buckets(range, ns));
  type LB = (typeof lbk)[number];
  // `extra`: more " · Name: value" rows after the litres (e.g. the theft card's vehicle count)
  const ftBar = (b: LB, k: 'th' | 'lk' | 'id', m: string, label: string, extra = ''): Bar => ({
    v: b[k],
    tip:
      `${b.name || b.label} · ${label}: ${litres2(b[k])} ${uL()}` +
      extra +
      (kTypes.length > 1
        ? ` (${kTypes.map((t) => fv(t) + ' ' + litres2(b.by[t]![k]) + ' ' + uL()).join(' · ')})`
        : ''),
    segs: kTypes.map((t) => ({ v: b.by[t]![k], c: msCol(m, t) })),
  });
  const ftKey = (m: string, label: string, list: LB[], k: 'th' | 'lk' | 'id') => (
    <div className="lsl">
      <FtLegend
        groups={[
          [m, label, kTypes.map((t): [string, number] => [t, sum(list, (b) => b.by[t]![k])])],
        ]}
      />
    </div>
  );
  const vLink = (e: FEv) => (
    <a onClick={vOpen(e.V.plate)} style={{ cursor: 'pointer' }} className="vb">
      {e.V.plate}
    </a>
  );
  const evRow = (e: FEv): ReactNode[] => [
    locDT(`${e.date}, ${e.time}`),
    vLink(e),
    <Trunc w={240}>{e.loc}</Trunc>,
  ];
  const stSel = (e: FEv) => (
    <select
      className="sm"
      value={e.status}
      onChange={(ev) => x.onStatus(e.id, ev.target.value)}
      onClick={(ev) => ev.stopPropagation()}
      style={{ color: PILL[stTone(e.status)]![1], fontWeight: 700 }}
    >
      {['Open', 'Investigating', 'Resolved'].map((o) => (
        <option key={o} value={o}>
          {fv(o)}
        </option>
      ))}
    </select>
  );
  const theft = (
    <Card
      icon={<Ic k="theft" />}
      g="red"
      title={ft('theft.title')}
      sub={ft('theft.sub') + ' · ' + rangeLabel}
      right={ddl('pop-theft', 'pp', range)}
    >
      <Stats
        list={[
          [ft('theft.events'), byT.theft.length, byT.theft.length ? '#FDECEC' : ''],
          [ft('theft.lost'), litres2(lossL) + ' ' + uL()],
          [ft('valueLost'), costRow(lossC), lossC && PRICED ? '#FDECEC' : ''],
          [
            ft('theft.highest'),
            hiLoss && hiLoss.l ? `${hiLoss.k} · ${litres2(hiLoss.l)} ${uL()}` : '—',
          ],
          [ft('theft.repeated'), repList(repT, 't')],
        ]}
      />
      {ftKey('theft', ft('theft.stolen'), lbk, 'th')}
      <BarChart
        groups={lbk.map((b) => ({
          label: b.label,
          bold: b.bold,
          bars: [ftBar(b, 'th', 'theft', ft('theft.stolen'), ` · ${ft('theft.vehicles')}: ${b.thV}`)],
        }))}
        barW={lbk.length > 12 ? 12 : 24}
        h={180}
      />
      <DTable
        cols={[
          { h: ft('col.dateTime') },
          { h: ft('col.vehicle') },
          { h: ft('col.location') },
          { h: ft('col.levelBefore'), r: true },
          { h: ft('col.levelAfter'), r: true },
          { h: ft('col.fuelLost'), r: true },
          { h: ft('col.valueLost'), r: true },
          { h: ft('col.severity') },
          { h: ft('col.eventStatus') },
        ]}
        rows={byT.theft.map((e) => ({
          cells: [
            ...evRow(e),
            litres2(e.before) + ' ' + uL(),
            litres2(e.after) + ' ' + uL(),
            <b style={{ color: '#C21416' }}>−{litres2(e.litres)} {uL()}</b>,
            <Rate V={e.V}>{vehCost(e.V, lit(e))}</Rate>,
            <Pill t={fv(e.sev)} tone={sevTone(e.sev)} />,
            stSel(e),
          ],
        }))}
        empty={ft('theft.none')}
      />
    </Card>
  );
  const drainH = sum(byT.drain, (e) => e.hours || 0);
  const drainV = new Set(byT.drain.map((e) => e.V.plate)).size;
  const lkV = new Set(byT.leak.map((e) => e.V.plate)).size;
  const leak = (
    <Card
      icon={<Ic k="leak" />}
      g="cyan"
      title={ft('leak.title')}
      sub={ft('leak.sub') + ' · ' + rangeLabel}
      right={ddl('pop-leak', 'pp', range)}
    >
      <Stats
        list={[
          [ft('leak.events'), byT.leak.length, byT.leak.length ? '#E0F3F7' : ''],
          [ft('leak.lost'), litres2(leakL) + ' ' + uL()],
          [ft('valueLost'), costRow(leakC), leakC && PRICED ? '#E0F3F7' : ''],
          [ft('affected'), lkV],
        ]}
      />
      {ftKey('leak', ft('leak.leaked'), lbk, 'lk')}
      <BarChart
        groups={lbk.map((b) => ({
          label: b.label,
          bold: b.bold,
          bars: [ftBar(b, 'lk', 'leak', ft('leak.leaked'))],
        }))}
        barW={lbk.length > 12 ? 12 : 24}
        h={180}
      />
      <DTable
        cols={[
          { h: ft('col.date') },
          { h: ft('col.vehicle') },
          { h: ft('col.location') },
          { h: ft('col.fromTo') },
          { h: ft('col.levelBefore'), r: true },
          { h: ft('col.levelAfter'), r: true },
          { h: ft('col.fuelLost'), r: true },
          { h: ft('col.expectedUse'), r: true },
          { h: ft('col.valueLost'), r: true },
          { h: ft('col.severity') },
          { h: ft('col.eventStatus') },
        ]}
        rows={byT.leak.map((e) => ({
          cells: [
            locDate(e.date),
            vLink(e),
            <Trunc w={240}>{e.loc}</Trunc>,
            <span dir="ltr">{locTime(`${hhmm(e.t)} – ${hhmm(e.tEnd ?? e.t)}`)}</span>,
            litres2(e.before) + ' ' + uL(),
            litres2(e.after) + ' ' + uL(),
            <b style={{ color: '#006F86' }}>−{litres2(e.litres)} {uL()}</b>,
            litres2(e.expected) + ' ' + uL(),
            <Rate V={e.V}>{vehCost(e.V, lit(e))}</Rate>,
            <Pill t={fv(e.sev)} tone={sevTone(e.sev)} />,
            stSel(e),
          ],
        }))}
        empty={ft('leak.none')}
      />
    </Card>
  );
  const drain = (
    <Card
      icon={<Ic k="drain" />}
      g="orange"
      title={ft('drain.title')}
      sub={ft('drain.sub') + ' · ' + rangeLabel}
    >
      <Stats
        list={[
          [ft('drain.events'), byT.drain.length, byT.drain.length ? '#FFF0E8' : ''],
          [ft('affected'), drainV],
          [ft('drain.totalFlat'), fmt(drainH) + ' ' + ft('unit.h')],
          [ft('drain.repeated'), repList(repD, 'd')],
        ]}
      />
      <DTable
        cols={[
          { h: ft('col.flatSince') },
          { h: ft('col.vehicle') },
          { h: ft('col.location') },
          { h: ft('col.level'), r: true },
          { h: ft('col.lowThreshold'), r: true },
          { h: ft('col.flatFor'), r: true },
          { h: ft('col.severity') },
          { h: ft('col.eventStatus') },
        ]}
        rows={byT.drain.map((e) => ({
          cells: [
            ...evRow(e),
            litres2(e.after) + ' ' + uL(),
            litres2((e.V.cap * MINP) / 100) + ' ' + uL() + ' / ' + MINP + '%',
            <b style={{ color: '#C2410C' }}>
              {e.hours} {ft('unit.h')}
            </b>,
            <Pill t={fv(e.sev)} tone={sevTone(e.sev)} />,
            stSel(e),
          ],
        }))}
        empty={ft('drain.none')}
      />
    </Card>
  );

  /* 12. Vehicle drill-down */
  let drill: ReactNode = null;
  const D = s.dv ? ALL.find((V) => V.plate === s.dv) : undefined;
  if (D) {
    const Kv = ({ list }: { list: [string, ReactNode][] }) => (
      <div className="kvg">
        {list.map(([k, v]) => (
          <div key={k}>
            <span>{k}</span>
            <b title={typeof v === 'string' ? v : undefined}>{v}</b>
          </div>
        ))}
      </div>
    );
    const Sec = ({ title, children }: { title: ReactNode; children: ReactNode }) => (
      <div className="c">
        <div className="ch" style={{ minHeight: 44 }}>
          <span className="ct" style={{ fontSize: 12 }}>
            {title}
          </span>
        </div>
        <div className="cb">{children}</div>
      </div>
    );
    const info: [string, ReactNode][] = [
      [ft('col.vehicleNumber'), D.plate],
      [ft('col.vehicleName'), D.name || '—'],
      [ft('col.vehicleType'), D.vtype],
      [ft('col.vehicleGroup'), D.group],
      [ft('col.driverName'), D.driver],
      [ft('fuelType'), fv(D.fuelType)],
    ];
    let inner: ReactNode;
    if (!D.sensed)
      inner = (
        <>
          <Sec title={ft('dv.info')}>
            <Kv list={info} />
          </Sec>
          <div className="empty">{ft('dv.noSensor')}</div>
        </>
      );
    else {
      const dev: FEv[] = [];
      ns.forEach((n) => eventsOf(D, n, saved).forEach((e) => dev.push(e)));
      dev.sort((a, b) => a.n - b.n || b.t - a.t);
      const of = (...k: TKey[]) => dev.filter((e) => k.includes(e.type));
      const dF = sum(of('fill'), lit);
      const dC = r2(tot(D, 'used'));
      // P-0202: Total lost / Value lost = theft only (as the KPI Fuel Theft card); actual mileage = distance ÷ the
      // engine's fuel (`consumed`, no theft: P-0185)
      const dL = sum(of('theft'), lit);
      const dE = r2(tot(D, 'consumed'));
      const dD = tot(D, 'distance');
      const lastAt = (k: TKey) => {
        const e = of(k)[0];
        return e ? (
          <>
            {e.loc}{' '}
            <span className="mu" style={{ fontWeight: 500 }}>
              · {locDT(e.date + ', ' + e.time)}
            </span>
          </>
        ) : (
          <span className="mu">{ft('dv.noneInRange')}</span>
        );
      };
      const evTbl = (list: FEv[]) => (
        <DTable
          cols={[
            { h: ft('col.date') },
            { h: ft('col.time') },
            { h: ft('col.event') },
            { h: ft('col.before'), r: true },
            { h: ft('col.after'), r: true },
            { h: ft('col.quantity'), r: true },
            { h: ft('col.location') },
            { h: ft('col.status') },
          ]}
          rows={list.map((e) => ({
            cells: [
              locDate(e.date),
              locTime(e.time),
              <TPill k={e.type} />,
              e.before == null ? '—' : litres2(e.before) + ' ' + uL(),
              e.after == null ? '—' : litres2(e.after) + ' ' + uL(),
              e.litres == null ? '—' : (e.type === 'fill' ? '+' : '−') + litres2(e.litres) + ' ' + uL(),
              <Trunc w={170}>{e.loc}</Trunc>,
              <Pill t={fv(e.status)} tone={stTone(e.status)} />,
            ],
          }))}
          empty={ft('dv.noneInRangeDot')}
        />
      );
      const hist: Record<string, () => ReactNode> = {
        fill: () => evTbl(of('fill')),
        theft: () => evTbl(of('theft')),
        leak: () => evTbl(of('leak')),
        drain: () => evTbl(of('drain')),
        thr: () => evTbl(of('min', 'max')),
        disc: () => evTbl(of('disc')),
        cons: () => (
          <DTable
            cols={[
              { h: ft('col.date') },
              { h: ft('col.distance'), r: true },
              { h: ft('col.fuelConsumed'), r: true },
              { h: ft('odo.filled'), r: true },
              { h: ft('col.mileage'), r: true },
              { h: ft('col.vsTarget') },
            ]}
            rows={ns
              .map((n) => dayRec(D, n))
              .map((d) => ({
                cells: [
                  locDate(d.date),
                  km1(d.distance) + ' ' + uKm(),
                  litres2(d.used) + ' ' + uL(),
                  d.refuelled ? '+' + litres2(d.refuelled) + ' ' + uL() : '—',
                  d.kmpl ? d.kmpl + ' ' + ft('unit.kmL') : '—',
                  d.kmpl ? (
                    <Pill
                      t={Math.round((d.kmpl / D.target) * 100) + '%'}
                      tone={d.kmpl >= D.target ? 'green' : 'amber'}
                    />
                  ) : (
                    '—'
                  ),
                ],
              }))}
          />
        ),
      };
      inner = (
        <>
          <Sec title={ft('dv.info')}>
            <Kv list={[...info, [ft('dv.tankCapacity'), litres2(D.cap) + ' ' + uL()], [ft('col.region'), D.region]]} />
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                marginTop: 10,
                padding: '8px 10px',
                borderRadius: 8,
                background: '#E5F6F7',
              }}
            >
              <span style={{ fontSize: 10, fontWeight: 500, color: '#6B7685' }}>
                {ft('dv.costPerLitre')}
              </span>
              <b style={{ fontSize: 12 }}>{D.rate ? SAR(D.rate) : ft('notSet')}</b>
              <span className="mu" style={{ fontSize: 10.5, flex: 1 }}>
                {D.rateBasis}
              </span>
              <button
                type="button"
                className="btn"
                onClick={() => x.onRates(D.plate)}
                style={{ height: 26, padding: '0 10px' }}
              >
                {ft('edit')}
              </button>
            </div>
          </Sec>
          <Sec
            title={
              <>
                {ft('dv.currentStatus')}{' '}
                <span className="mu" style={{ fontWeight: 500 }}>
                  · {range === 't' ? ft('dv.today12') : ft('dv.endOfYesterday')}
                </span>
              </>
            }
          >
            <Kv
              list={[
                [ft('dv.levelL'), D.disc ? '—' : litres2(D.f.levelL) + ' ' + uL()],
                [ft('dv.levelPct'), D.disc ? '—' : D.f.levelPct + '%'],
                [ft('dv.levelStatus'), <BandPill b={D.band} />],
                [ft('dv.minThreshold'), `${litres2((D.cap * MINP) / 100)} ${uL()} / ${MINP}%`],
                [ft('dv.maxThreshold'), `${litres2((D.cap * MAXP) / 100)} ${uL()} / ${MAXP}%`],
                [ft('dv.lastUpdated'), D.lastUpd],
              ]}
            />
          </Sec>
          <Sec
            title={
              <>
                {ft('dv.performance')}{' '}
                <span className="mu" style={{ fontWeight: 500 }}>
                  · {rangeLabel}
                </span>
              </>
            }
          >
            <Kv
              list={[
                [ft('dv.totalFilled'), litres2(dF) + ' ' + uL()],
                [ft('dv.totalConsumed'), litres2(dC) + ' ' + uL()],
                [ft('dv.totalLost'), litres2(dL) + ' ' + uL()],
                [ft('col.fuelCost'), cost2(dC * D.rate, D.rate > 0, ft('noPrice'))],
                [ft('valueLost'), cost2(dL * D.rate, D.rate > 0, ft('noPrice'))],
                [ft('dv.totalDistance'), km1(dD) + ' ' + uKm()],
                [ft('col.actualMileage'), fmt(r1(dD / (dE || 1))) + ' ' + ft('unit.kmL')],
                [ft('col.mileageTarget'), D.target + ' ' + ft('unit.kmL')],
              ]}
            />
          </Sec>
          <Sec title={ft('dv.history')}>
            <Seg
              items={[
                ['fill', ft('dv.refuelling')],
                ['theft', ft('loss.theft')],
                ['leak', ft('dv.leakage')],
                ['drain', ft('dv.drain')],
                ['cons', ft('dv.consumption')],
                ['thr', ft('dv.thresholdAlerts')],
                ['disc', ft('dv.sensorDisc')],
              ]}
              cur={s.dtab}
              onPick={(v) => set({ dtab: v })}
            />
            {(hist[s.dtab] ?? hist.fill!)()}
          </Sec>
          <Sec title={ft('dv.locInfo')}>
            <Kv
              list={[
                [ft('dv.locNow'), D.loc],
                [ft('dv.locFill'), lastAt('fill')],
                [ft('dv.locTheft'), lastAt('theft')],
                [ft('dv.locLeak'), lastAt('leak')],
                [ft('dv.locDrain'), lastAt('drain')],
              ]}
            />
          </Sec>
        </>
      );
    }
    drill = (
      <div
        className="ov"
        onClick={(e) => {
          if (e.target === e.currentTarget) set({ dv: null });
        }}
      >
        <div className="pn" role="dialog" aria-label={ft('dv.aria', { plate: D.plate })}>
          <div className="pnh">
            <span className="ci" style={{ background: GRAD.green }}>
              <Ic k="car" />
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="ct">
                {D.name ? `${D.plate} · ${D.name}` : D.plate}
              </div>
              <div className="cs">
                {ft('dv.sub')} · {rangeLabel}
              </div>
            </div>
            <button type="button" className="btn" onClick={() => x.onDetailed(D.plate)}>
              {ft('dv.openGrid')}
            </button>
            <button
              type="button"
              className="btn"
              aria-label={ft('close')}
              style={{ padding: '0 8px' }}
              onClick={() => set({ dv: null })}
            >
              <Ic k="x" s={16} />
            </button>
          </div>
          <div style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {inner}
          </div>
        </div>
      </div>
    );
  }

  /* ---------- visual overview: charts first, full tables open from View all ---------- */
  // Fuel Filled vs Consumed: own fuel type (cft) and unit (cm: l = litres, c = cost in the company's currency).
  const cft = kTypes.includes(s.cft) ? s.cft : '';
  const cTypes = cft ? [cft] : kTypes;
  const cLIVE = LIVE.filter((V) => cTypes.includes(V.fuelType));
  const cm = s.cm === 'c' ? 'c' : 'l';
  type By4 = Record<string, { fill: number; cons: number; fillC: number; consC: number }>;
  const cbk = bk.map((b) => {
    const by: By4 = {};
    cTypes.forEach((t) => {
      by[t] = { fill: 0, cons: 0, fillC: 0, consC: 0 };
    });
    if (b.hours)
      byT.fill
        .filter((e) => inStep(e, b))
        .forEach((e) => {
          const o = by[e.V.fuelType];
          if (o) {
            o.fill += lit(e);
            o.fillC += lit(e) * e.V.rate;
          }
        });
    else
      cLIVE.forEach((V) => {
        const l = tot(V, 'refuelled', b.days);
        by[V.fuelType]!.fill += l;
        by[V.fuelType]!.fillC += l * V.rate;
      });
    cLIVE.forEach((V) => {
      const l = tot(V, 'used', b.days) * shareOfUse(b);
      by[V.fuelType]!.cons += l;
      by[V.fuelType]!.consC += l * V.rate;
    });
    const S = (k: 'fill' | 'cons' | 'fillC' | 'consC') => sum(cTypes, (t) => by[t]![k]);
    return { ...b, by, fill: S('fill'), cons: S('cons'), fillC: S('fillC'), consC: S('consC') };
  });
  type CB = (typeof cbk)[number];
  const cK = (k: 'fill' | 'cons') => (cm === 'c' ? (`${k}C` as const) : k);
  const cT = (k: 'fill' | 'cons' | 'fillC' | 'consC') => sum(cbk, (b) => b[k]);
  const cTip = (b: CB, k: 'fill' | 'cons') =>
    `${litres2(b[k])} ${uL()}, ${SAR0(b[`${k}C`])}` +
    (cTypes.length > 1
      ? ' (' +
        cTypes
          .map((t) => `${fv(t)} ${litres2(b.by[t]![k])} ${uL()}, ${SAR0(b.by[t]![`${k}C`])}`)
          .join(' · ') +
        ')'
      : '');
  // Tooltip (design 10 Dec): one line, litres and cost of the hovered bar.
  const cHtml = (b: CB, k: 'fill' | 'cons') => (
    <div className="ct1r">
      <span>{k === 'fill' ? ft('col.fuelFilled') : ft('col.fuelConsumed')}</span>
      <b>{litres2(b[k] || 0)} {uL()}</b>
      <em>{SAR0(b[`${k}C`])}</em>
    </div>
  );
  // Summary under the chart: totals, average cost per litre and average use per day.
  const cDays = Math.max(1, len);
  const cAvg = cT('cons') ? cT('consC') / cT('cons') : 0;
  // Two lines per box (label, then value with its cost), the Fuel Consumption card's height
  // (11 Dec 2026, the developer's request); the rest of each figure is in its tooltip.
  const cFillAt = ft('cf.filledAt', { sar: cT('fill') ? SARp(cT('fillC') / cT('fill')) : SARp(0) });
  const cStats = (
    <div className="cfs cfs2">
      <div title={ft('cf.filledTip')}>
        <span>{ft('dv.totalFilled')}</span>
        <b>
          {litres2(cT('fill'))}
          <small>{uL()}</small>
          <em>· {SAR0(cT('fillC'))}</em>
        </b>
      </div>
      <div title={ft('cf.consumedTip')}>
        <span>{ft('dv.totalConsumed')}</span>
        <b>
          {litres2(cT('cons'))}
          <small>{uL()}</small>
          <em>· {SAR0(cT('consC'))}</em>
        </b>
      </div>
      <div title={ft('cf.avgCostTip') + ' · ' + cFillAt}>
        <span>{ft('cf.avgCost')}</span>
        <b>
          {SARp(cAvg)}
          {PRICED && <small>/ {uL()}</small>}
        </b>
      </div>
      <div
        title={
          ft('cf.perDayTip') +
          ' · ' +
          ft('cf.sarPerDay', { sar: SAR0(cT('consC') / cDays) }) +
          ' ' +
          ft(cDays === 1 ? 'cf.overDay' : 'cf.overDays', { n: cDays })
        }
      >
        <span>{ft('cf.perDay')}</span>
        <b>
          {litres2(cT('cons') / cDays)}
          <small>{uL()}</small>
          <em>· {SAR0(cT('consC') / cDays)}</em>
        </b>
      </div>
    </div>
  );

  const cLeg = (
    <div className="cflg">
      <span>
        <i style={{ background: gr('#0B9467', 0) }} />
        {ft('cf.solid')}
      </span>
      <span>
        <i style={{ background: STRIPE + ',' + gr('#0363FF', 0) }} />
        {ft('cf.striped')}
      </span>
      {/* P-0190: the colour now tells filled (green) from consumed (blue), so the fuel type swatch is gone */}
    </div>
  );
  const vConsumption = (
    <VCard
      icon={<Ic k="trend" />}
      g="green"
      title={ft('cf.title')}
      sub={
        (cm === 'c' ? ft('cf.costStep', { s: stepText(range), cur: currencyText() }).trim() : ft('cons.litresStep', { s: stepText(range) }).trim()) +
        ' · ' +
        rangeLabel +
        (cft ? ' · ' + ft('typeVehicles', { t: fv(cft) }) : '')
      }
      right={
        <>
          <Seg
            items={[
              ['l', ft('cf.litres')],
              ['c', currencyText()],
            ]}
            cur={cm}
            onPick={(v) => set({ cm: v })}
          />
          {ftDd('cons-fuel', 'cft', cft)}
          {ddl('card-cons', 'cp', range)}
        </>
      }
    >
      <div className="cfw">
        {cStats}
        <BarChart
          groups={cbk.map((b) => ({
            label: b.label,
            bold: b.bold,
            tip: ft('cf.groupTip', { b: b.name || b.label, f: cTip(b, 'fill'), c: cTip(b, 'cons') }),
            bars: (['fill', 'cons'] as const).map((k): Bar => ({
              v: b[cK(k)],
              html: cHtml(b, k),
              tip:
                `${b.name || b.label} · ${k === 'fill' ? ft('col.fuelFilled') : ft('col.fuelConsumed')}: ` +
                (cm === 'c'
                  ? `${SAR0(b[`${k}C`])}, ${litres2(b[k])} ${uL()}` +
                    (cTypes.length > 1
                      ? ' (' +
                        cTypes
                          .map((t) => `${fv(t)} ${SAR0(b.by[t]![`${k}C`])}, ${litres2(b.by[t]![k])} ${uL()}`)
                          .join(' · ') +
                        ')'
                      : '')
                  : cTip(b, k)),
              // P-0190: filled green, consumed blue (the Day-wise tiles), consumed still striped
              segs: cTypes.map((t) => ({ v: b.by[t]![cK(k)], c: k === 'cons' ? '#0363FF' : '#0B9467', pat: k === 'cons' })),
            })),
          }))}
          barW={bk.length > 12 ? 12 : 24}
          h={250}
          fill
        />
        <div className="lsb" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {cLeg}
        </div>
      </div>
    </VCard>
  );

  // 16 Dec 2026 (the developer's request): every vehicle, 5 at a time (scroll for the next 5),
  // "Assigned N km/L · Actual N km/L" beside the plate; the scale comes from the whole list so the
  // bars keep their length when more vehicles load.
  const pMax = Math.max(1, ...pList.map((p) => p.ach));
  const vPerf = (
    <VCard
      icon={<Ic k="leaf" />}
      g="green"
      title={ft('perf.title')}
      sub={ft('perf.subMileage')}
      right={
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Dd
            id="perf-period"
            cur={range}
            opts={periods6()}
            onPick={(v) => set({ pfp: v })}
          />
          <Dd
            id="perf-view"
            cur={perfV}
            opts={[
              ['best', ft('perf.optBest')],
              ['worst', ft('perf.optWorst')],
            ]}
            label={ft('show')}
            icon="ddlist"
            onPick={(v) => set({ perf: v })}
          />
        </span>
      }
    >
      <HBarsPaged
        more={ft('perf.scrollMore')}
        rows={pList.map((p) => ({
          plate: p.V.plate,
          label: p.V.plate,
          sub: ft('perf.assignedActual', { a: fmt(p.kmpl), b: fmt(p.V.target) }),
          // 18 Dec 2026 (the developer's request): an arrow beside the %, as Fuel Cost by Day's changes:
          // ▲ green above the target (over 100%), ▼ red below it, none at exactly 100%
          val: (
            <>
              {p.ach + '%'}
              {p.ach !== 100 && (
                <span className={'xtc ' + (p.ach > 100 ? 'good' : 'bad')}> {p.ach > 100 ? '▲' : '▼'}</span>
              )}
            </>
          ),
          vc: p.ach >= 100 ? '#0B7A55' : p.ach >= 90 ? '#B45309' : '#C21416',
          pct: (p.ach / Math.max(130, pMax)) * 100,
          mark: (100 / Math.max(130, pMax)) * 100,
          markTip: ft('col.mileageTarget'),
          c: p.ach >= 100 ? '#0B9467' : p.ach >= 90 ? '#F59E0B' : '#E1181B',
        }))}
        empty={ft('empty.noFuelUsed')}
      />
    </VCard>
  );

  // Fuel Theft, Fuel Drain and Idle Fuel show their figures and chart only: the vehicle lists
  // (most affected / longest flat / most idling) were removed (10 Dec 2026, the developer's request).
  // Each card has its own period (thp / drp / idp; Yesterday by default, no Today), and its figures,
  // legend and chart follow it (10 Dec 2026, the developer's request). Since 11 Dec 2026 the figures are
  // small cards (`Mini box`) and the legend sits under the chart (the developer's request), and the
  // charts' last day is a plain date like the others ("10 Dec", not a bold "Yesterday" that ran into
  // the label before it); "Yesterday" stays in that bar's tooltip.
  const lbd = lbk.map((b) =>
    b.bold && !b.hours ? { ...b, name: b.name || b.label, label: dayLabel(b.days[0]!), bold: false } : b,
  );
  const perDd = (id: string, key: 'thp' | 'drp' | 'idp') => (
    <Dd id={id} cur={range} opts={periods6()} onPick={(v) => set({ [key]: v })} />
  );
  const vIdle = (
    <VCard
      icon={<Ic k="pulse" />}
      g="violet"
      title={ft('idle.title')}
      sub={ft('idle.cardSub')}
      full="idle"
      onFull={x.onFull}
      right={perDd('card-idle', 'idp')}
    >
      {/* 16 Dec 2026 (the developer's request): plain names; no share or cost under the first box */}
      <div className="figs-plain">
      <Mini
        box
        list={[
          [ft('idle.usedLabel'), litres2(idleT) + ' ' + uL()],
          // 16 Dec 2026 (the developer's request): total vehicles that idled in the period, instead of the
          // Excess idling (over 12%) count; the View all pop-up keeps that count
          [ft('idle.vehTotal'), idleN],
          // 16 Dec 2026 (the developer's request): total idle hours of the period
          [ft('idle.hoursLabel'), fmt(idleH) + ' ' + ft('unit.h')],
        ]}
      />
      </div>
      {/* 16 Dec 2026 (the developer's request): no legend under the chart; X and Y axis titles instead */}
      <BarChart
        groups={lbd.map((b) => ({
          label: b.label,
          bold: b.bold,
          bars: [ftBar(b, 'id', 'idle', ft('loss.idle'))],
        }))}
        barW={lbk.length > 12 ? 10 : 18}
        h={226}
        deg={180}
        axisFont={12}
        yLabel={ft('idle.axisY', { u: uL() })}
        xLabel={ft(lbk[0]?.hours ? 'idle.axisHours' : 'idle.axisDays')}
      />
    </VCard>
  );

  const vTheft = (
    <VCard
      icon={<Ic k="theft" />}
      g="red"
      title={ft('theft.title')}
      sub={ft('theft.cardSubStep', { s: stepText(range) }).trim()}
      full="theft"
      onFull={x.onFull}
      right={perDd('card-theft', 'thp')}
    >
      {/* 16 Dec 2026 (the developer's request): title "Overall Fuel Theft Vehicles" (18 Dec: no "(in Litres)", "Vehicles" added, subtitle "Sudden fuel drops"), a vehicle count box,
          no Theft events box, no legend under the chart and X / Y axis titles, as the Overall Fuel Drain
          Vehicles card */}
      <div className="figs-plain">
      <Mini
        box
        list={[
          [ft('theft.stolen'), litres2(lossL) + ' ' + uL(), lossL ? '#C21416' : ''],
          [ft('col.valueLost'), SAR0(lossC)],
          [ft('theft.vehicles'), new Set(byT.theft.map((e) => e.V.plate)).size],
        ]}
      />
      </div>
      <BarChart
        groups={lbd.map((b) => ({
          label: b.label,
          bold: b.bold,
          // 16 Dec 2026 (the developer's request): the hover also shows the number of vehicles with a theft
          bars: [ftBar(b, 'th', 'theft', ft('theft.stolen'), ` · ${ft('theft.vehicles')}: ${b.thV}`)],
        }))}
        barW={lbk.length > 12 ? 10 : 18}
        h={226}
        deg={180}
        axisFont={12}
        yLabel={ft('theft.axisY', { u: uL() })}
        xLabel={ft(lbk[0]?.hours ? 'idle.axisHours' : 'idle.axisDays')}
      />
    </VCard>
  );
  const vDrain = (
    <VCard
      icon={<Ic k="drain" />}
      g="orange"
      title={ft('drain.title')}
      sub={ft('drain.cardSub')}
      full="drain"
      onFull={x.onFull}
      right={perDd('card-drain', 'drp')}
    >
      {/* 16 Dec 2026 (the developer's request, as the Idle card): plain box names */}
      <div className="figs-plain">
      <Mini
        box
        list={[
          // 16 Dec 2026 (the developer's request): drain hours instead of drain events; the separate
          // "Time spent below low level" box (the same hours) is gone
          [ft('drain.hours'), fmt(drainH) + ' ' + ft('unit.h'), drainH ? '#C2410C' : ''],
          [ft('drain.vehicles'), drainV],
        ]}
      />
      </div>
      <BarChart
        groups={lbd.map((b) => ({
          label: b.label,
          bold: b.bold,
          bars: [
            // 16 Dec 2026 (the developer's request): the bars count the vehicles in fuel drain in that hour step / on
            // that day (was the hours flat)
            {
              v: b.drN,
              tip:
                `${b.name || b.label} · ${ft('drain.tipN', { v: vehN(b.drN) })}` +
                (kTypes.length > 1 ? ` (${kTypes.map((t) => fv(t) + ' ' + b.by[t]!.dn).join(' · ')})` : ''),
              segs: kTypes.map((t) => ({ v: b.by[t]!.dn, c: msCol('drain', t) })),
            },
          ],
        }))}
        barW={lbk.length > 12 ? 10 : 18}
        h={226}
        deg={180}
        axisFont={12}
        // 16 Dec 2026 (the developer's request, as the Idle card): no legend under the chart; axis titles instead
        tick={Math.max(1, Math.ceil(Math.max(0, ...lbd.map((b) => b.drN)) / 4))}
        yLabel={ft('drain.axisY')}
        xLabel={ft(lbk[0]?.hours ? 'idle.axisHours' : 'idle.axisDays')}
      />
    </VCard>
  );

  /* Top 10 Fuel Theft / Fuel Drain / Idle Fuel Vehicles (10 Dec 2026, the developer's request): the
     Overview tab's "Top 10 Overspeed Vehicles" card (CarouselWidget, its `vs-top vs-top--over` look;
     drain and idle take the orange / violet of their fuel cards, `.vs-ftop--*` in dash/fuel.css),
     each with its own period (tthp / tdrp / tidp; Yesterday by default). Figures are the same as the
     Fuel Theft / Fuel Drain / Idle Fuel cards for that period (demo fuel data, after the tab's filters). */
  const imgOf = new Map(x.fleet.map((v) => [v.id, v.image] as const));
  const topHead = (
    id: string,
    mod: string,
    icon: string,
    title: string,
    subtitle: string,
    key: 'tthp' | 'tdrp' | 'tidp' | 'ttcp' | 'ttfp',
  ): WidgetHead => ({
    id,
    className: 'vs-top vs-top--over vs-ftop ' + mod,
    tone: mod.endsWith('drain')
      ? 'orange'
      : mod.endsWith('idle')
        ? 'purple'
        : mod.endsWith('cons')
          ? 'blue'
          : mod.endsWith('fill')
            ? 'green'
            : 'red',
    icon,
    title,
    subtitle,
    period: {
      options: periods6().map(([id, label]) => ({ id, label })),
      value: range,
      onChange: (v) => set({ [key]: v }),
    },
  });
  const byVeh = (list: FEv[]) => {
    const m = new Map<string, { V: FV; ev: FEv[] }>();
    list.forEach((e) => {
      const o = m.get(e.V.id) ?? { V: e.V, ev: [] };
      o.ev.push(e);
      m.set(e.V.id, o);
    });
    return [...m.values()];
  };
  /* Top 10 Fuel Theft Vehicles, Today / Yesterday (16 Dec 2026, dev/irfan, the developer's request): the
     footer shows where and when the fuel was stolen (the vehicle's latest theft in the period: place, then
     date and time; every theft of the period in its hover) instead of "Theft events"; longer periods keep
     "Theft events" and show no place. Demo fuel data. Today was offered in this card's period list and
     removed again the same day (the developer's request): the card offers Yesterday to Last month like
     the other Top 10 cards, so in practice the place and time show for Yesterday. */
  const thOneDay = range === 't' || range === 'y';
  // Only the time (16 Dec 2026, the developer's request): the period is one day, so no date.
  // 18 Dec 2026 (the developer's request): hours, minutes and seconds ("01:00:00 AM"), from the event's hour `t`
  const thWhen = (e: FEv) => {
    const s = Math.round(e.t * 3600) % 86400;
    const H = Math.floor(s / 3600);
    const two = (n: number) => String(n).padStart(2, '0');
    return locTime(
      `${two(((H + 11) % 12) + 1)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)} ${H >= 12 ? 'PM' : 'AM'}`,
    );
  };
  /* The tank level drop of a theft ("62 → 41 L"): only in the footer's hover now. 18 Dec 2026 (the
     developer's request): the label above the litres shows the value of the stolen fuel (litres × the
     vehicle's price, "SAR 63") in every period, like Top 10 Fuel Consumption in Idle Status; it was the
     drop (Today / Yesterday) or "Fuel stolen", with "SAR … lost" under the litres. */
  const thDrop = (e: FEv) => {
    const p = (l: number | null) => (l == null ? '—' : litres2(l));
    return ft('top10.levelDrop', { b: p(e.before), a: p(e.after), u: uL() });
  };
  /* Where the theft happened (23 Dec 2026, the developer's request; P-0051): the place name, else the
     coordinates ("24.77989, 46.72718"), and "Location not reported" only without either. */
  const thPlace = (e: FEv) =>
    (e.loc && e.loc !== ft('val.lastKnownPosition') ? e.loc : '') ||
    (e.V.lat != null && e.V.lng != null ? `${e.V.lat.toFixed(5)}, ${e.V.lng.toFixed(5)}` : '') ||
    ft('top10.noLoc');
  const thTop: CarouselItem[] = byVeh(byT.theft)
    .map((o) => ({ ...o, l: r2(sum(o.ev, lit)) }))
    .filter((o) => o.l > 0)
    .sort((a, b) => b.l - a.l || b.ev.length - a.ev.length)
    .slice(0, 10)
    .map((o) => {
      const evs = [...o.ev].sort((a, b) => a.n - b.n || b.t - a.t);
      const last = evs[0]!;
      return {
        name: o.V.plate,
        image: imgOf.get(o.V.id),
        highlight: {
          label: SAR0(o.l * o.V.rate),
          icon: 'FuelTheft',
          value: litres2(o.l),
          unit: uL(),
        },
        footer: thOneDay
          ? {
              label: thPlace(last),
              value: thWhen(last),
              icon: 'MapPinned',
              className: 'is-place',
              title: evs
                .map(
                  (e) =>
                    `${thWhen(e)} · ${litres2(lit(e))} ${uL()} (${thDrop(e)}) · ${thPlace(e)}`,
                )
                .join('\n'),
            }
          : { label: ft('top10.theftEv'), value: o.ev.length, icon: 'ChartColumn' },
      };
    });
  /* Engine-on burn while the vehicle stands (idle / drain status), used to turn hours into litres and
     back: about 1 L/h per 100 L of tank, 0.8 to 2.5 L/h (demo estimate; the fuel data has neither). */
  const standBurn = (V: FV) => Math.min(2.5, Math.max(0.8, (V.cap || 100) / 100));
  /* Top 10 Fuel Drain Vehicles (16-17 Dec 2026, dev/irfan, the developer's request; mirrors the
     idle card below): the label shows the drain hours
     instead of "Time flat", the big figure the litres used in those hours (hours × `standBurn`, drain
     events carry no litres) and the footer "Fuel cost" (those litres × the vehicle's price). Ranked by
     hours as before. Demo fuel data.
     Later the same day (the developer's requests): the label above the litres shows the vehicle's
     Minimum fuel level (Manage › Vehicle › Fuel monitoring › Fuel Drain, default 1 L), with no caption
     under the litres (was "Lowest level N%"), and the footer shows the drain hours instead of the
     fuel cost.
     17 Dec 2026 (the developer's request): the big figure is the number of drain events in the
     period ("3 events") instead of the estimated litres. */
  const drTop: CarouselItem[] = byVeh(byT.drain)
    .map((o) => ({ ...o, h: r1(sum(o.ev, (e) => e.hours || 0)) }))
    .sort((a, b) => b.h - a.h || b.ev.length - a.ev.length)
    .slice(0, 10)
    .map((o) => {
      const n = o.ev.length;
      return {
        name: o.V.plate,
        image: imgOf.get(o.V.id),
        highlight: {
          label: ft('top10.minLevel', { v: litres2(o.V.drainMin), u: uL() }),
          icon: 'FuelDrain',
          value: fmt(n),
          unit: ft(n === 1 ? 'top10.evOne' : 'top10.evMany'),
        },
        footer: {
          label: ft('top10.drainHours'),
          value: fmt(o.h) + ' ' + ft('top10.h'),
          icon: 'ChartColumn',
        },
      };
    });
  /* Top 10 Fuel Consumption in Idle Status (16 Dec 2026, dev/irfan, the developer's request;
     was "Top 10 Idle Fuel Vehicles"): laid out like Top 10 Fuel Filled Vehicles (17 Dec 2026): the fuel cost
     as the label above the litres, the idle hours in the footer. The fuel data has no idle time, so the hours are the idle litres ÷
     `standBurn`. Demo fuel data. */
  const idleHrs = (r: (typeof idleRows)[number]) => r1(r.il / standBurn(r.V));
  const idTop: CarouselItem[] = idleRows
    .filter((r) => r.il > 0)
    .slice(0, 10)
    .map((r) => ({
      name: r.V.plate,
      image: imgOf.get(r.V.id),
      highlight: {
        // 17 Dec 2026 (the developer's request): the fuel cost on top and the idle hours in the
        // footer, like Top 10 Fuel Filled Vehicles
        label: SAR0(r.il * r.V.rate),
        icon: 'FuelIdle',
        value: litres2(r.il),
        unit: uL(),
        caption: ft('top10.ofUsed', { p: r.sh }),
      },
      footer: {
        label: ft('top10.idleHours'),
        value: fmt(idleHrs(r)) + ' ' + ft('top10.h'),
        icon: 'ChartColumn',
      },
    }));
  /* Top 10 Fuel Consumption Vehicles (14 Dec 2026, the developer's request, beside Top Fuel
     Consumption): litres consumed per vehicle in its own period (ttcp), as Top Fuel Consumption's
     "By vehicle" figures (vehicles with a fuel sensor that reported, after the tab's filters); the
     caption is the cost, the footer the mileage (km driven ÷ litres). Demo fuel data. */
  const csTop: CarouselItem[] = LIVE.map((V) => ({
    V,
    l: r2(tot(V, 'used')),
    e: tot(V, 'consumed'), // P-0185: the footer mileage from the engine's fuel
    d: tot(V, 'distance'),
  }))
    .filter((o) => o.l > 0)
    .sort((a, b) => b.l - a.l)
    .slice(0, 10)
    .map((o) => {
      const act = r1(o.d / (o.e || o.l));
      const asg = r1(o.V.target);
      return {
        name: o.V.plate,
        image: imgOf.get(o.V.id),
        highlight: {
          // 18 Dec 2026 (the developer's request): the fuel cost as the label (was "Fuel used", with the
          // cost as a caption under the litres), like Top 10 Fuel Consumption in Idle Status
          label: SAR0(o.l * o.V.rate),
          icon: 'FuelUsed',
          value: litres2(o.l),
          unit: uL(),
        },
        // 16 Dec 2026 (the developer's request): assigned (the vehicle's Mileage target) and actual mileage.
        // 18 Dec 2026 (the developer's request): an arrow after Actual, as Fuel Cost by Day's changes:
        // ▲ green when the actual mileage is above the assigned one, ▼ red when below, none when equal.
        footer: {
          label: ft('top10.mileageKmpl'),
          value: (
            <span className="mil">
              <span>
                {ft('top10.assigned')} <b>{fmt(asg)}</b>
              </span>
              <span>
                {ft('top10.actual')} <b>{fmt(act)}</b>
                {act !== asg && (
                  <span className={'xtc ' + (act > asg ? 'good' : 'bad')}> {act > asg ? '▲' : '▼'}</span>
                )}
              </span>
            </span>
          ),
          icon: 'ChartColumn',
          className: 'is-mil',
          title: ft('perf.assignedActual', { a: fmt(act), b: fmt(asg) }),
        },
      };
    });
  /* Top 10 Fuel Filled Vehicles (16 Dec 2026, the developer's request, beside Overall Fuel Filled):
     litres refuelled per vehicle in its own period (ttfp), most first; the caption is what that fuel
     cost (litres × the vehicle's price), the footer how many refuels (days with a refuel). Vehicles with
     a fuel sensor that reported, after the tab's filters. Demo fuel data. */
  const flTop: CarouselItem[] = LIVE.map((V) => ({
    V,
    l: r2(tot(V, 'refuelled')),
    n: sum(ns, (n) => ((dayRec(V, n).refuelled || 0) > 0 ? 1 : 0)),
  }))
    .filter((o) => o.l > 0)
    .sort((a, b) => b.l - a.l)
    .slice(0, 10)
    .map((o) => ({
      name: o.V.plate,
      image: imgOf.get(o.V.id),
      // 16 Dec 2026 (the developer's request): the fill cost in place of the "Fuel filled" label
      highlight: {
        label: SAR0(o.l * o.V.rate),
        icon: 'FuelFill',
        value: litres2(o.l),
        unit: uL(),
      },
      footer: { label: ft('top10.refuels'), value: fmt(o.n), icon: 'ChartColumn' },
    }));
  // Each Top 10 card sits beside its own card at half the row (14 Dec 2026): 5 vehicles per page.
  const TOP_PER = 5;
  const vTopFill = (
    <CarouselWidget
      w={topHead('ftop-fill', 'vs-ftop--fill', 'FuelFill', ft('top10.fillT'), ft('top10.fillS'), 'ttfp')}
      accent="green"
      highlightFirst
      perPage={TOP_PER}
      parts={['highlight', 'media', 'title', 'footer']}
      items={flTop}
    />
  );
  const vTopCons = (
    <CarouselWidget
      w={topHead(
        'ftop-cons',
        'vs-ftop--cons',
        'FuelUsed',
        ft('top10.consT'),
        ft('top10.consS'),
        'ttcp',
      )}
      accent="blue"
      highlightFirst
      perPage={TOP_PER}
      parts={['highlight', 'media', 'title', 'footer']}
      items={csTop}
    />
  );
  const vTopTheft = (
    <CarouselWidget
      w={topHead(
        'ftop-theft',
        // the label (the stolen fuel's value) in the normal label size, like the idle card (18 Dec 2026, the
        // developer's request; the larger `is-drop` font was removed)
        'vs-ftop--theft',
        'FuelTheft',
        ft('top10.theftT'),
        ft('top10.theftS'),
        'tthp',
      )}
      accent="red"
      highlightFirst
      perPage={TOP_PER}
      parts={['highlight', 'media', 'title', 'footer']}
      items={thTop}
    />
  );
  const vTopDrain = (
    <CarouselWidget
      w={topHead(
        'ftop-drain',
        'vs-ftop--drain',
        'FuelDrain',
        ft('top10.drainT'),
        ft('top10.drainS'),
        'tdrp',
      )}
      accent="orange"
      highlightFirst
      perPage={TOP_PER}
      parts={['highlight', 'media', 'title', 'footer']}
      items={drTop}
    />
  );
  const vTopIdle = (
    <CarouselWidget
      w={topHead(
        'ftop-idle',
        'vs-ftop--idle',
        'FuelIdle',
        ft('top10.idleT'),
        ft('top10.idleS'),
        'tidp',
      )}
      accent="purple"
      highlightFirst
      perPage={TOP_PER}
      parts={['highlight', 'media', 'title', 'footer']}
      items={idTop}
    />
  );

  /* Top Fuel Consumption as a day-wise bar chart (15 Dec 2026, dev/irfan, the developer's request: "like
     Fuel Theft", "not particular vehicle data, only day wise fuel consumption"; was a top-6 list by
     vehicle / driver / group / region with a Group by dropdown): the fleet's litres consumed per step of
     the card's own period (tcp), the same steps as Fuel Theft (a single day in 2-hour steps, longer
     periods one bar per day), figure boxes above and the legend below, as the Fuel Theft card.
     Vehicles with a fuel sensor that reported, after the tab's filters (demo fuel data). */
  const csL = r2(sum(bkvT, (b) => b.cons));
  const csC = sum(aggL, (a) => a.m);
  const csDays = bkvT.map((b) =>
    b.bold && !b.hours ? { ...b, name: b.name || b.label, label: dayLabel(b.days[0]!), bold: false } : b,
  );
  const vBreak = (
    <VCard
      icon={<Ic k="list" />}
      g="blue"
      title={ft('top.title')}
      sub={ft('top.cardSubStep', { s: stepText(range) }).trim()}
      right={<Dd id="cons-period" cur={range} opts={periods6()} onPick={(v) => set({ tcp: v })} />}
    >
      <Mini
        box
        list={[
          [ft('col.fuelConsumed'), litres2(csL) + ' ' + uL()],
          [ft('col.fuelCost'), SAR0(csC)],
        ]}
      />
      <BarChart
        groups={csDays.map((b) => ({
          label: b.label,
          bold: b.bold,
          bars: [ftBarC(b, 'cons', 'cons', ft('col.fuelConsumed'), '#0363FF')],
        }))}
        barW={bkvT.length > 12 ? 10 : 18}
        h={226}
        deg={180}
        axisFont={12}
        // 16 Dec 2026 (the developer's request): no legend under the chart; X and Y axis titles instead
        yLabel={ft('top.axisY', { u: uL() })}
        xLabel={ft(bkvT[0]?.hours ? 'idle.axisHours' : 'idle.axisDays')}
      />
    </VCard>
  );

  /* Overall Fuel Refilled in Vehicles (18 Dec 2026 title, was "Overall Fuel Filled (in Litres)"; 16 Dec 2026, the developer's request, under Overall Fuel
     Consumption): the fleet's litres refuelled per step of the card's own period (tfp), the same steps
     as Overall Fuel Consumption (a single day in 2-hour steps, longer periods one bar per day), the
     filling green. Boxes: litres filled, what it cost (litres × each vehicle's price), vehicles that
     refuelled. Vehicles with a fuel sensor that reported, after the tab's filters (demo fuel data). */
  const flL = r2(sum(bkvT, (b) => b.fill));
  const flC = sum(LIVE, (V) => tot(V, 'refuelled') * V.rate);
  const flN = LIVE.filter((V) => tot(V, 'refuelled') > 0).length;
  const vFill = (
    <VCard
      icon={<Ic k="refuel" />}
      g="green"
      title={ft('fill.title')}
      sub={ft('fill.cardSubStep', { s: stepText(range) }).trim()}
      right={<Dd id="fill-period" cur={range} opts={periods6()} onPick={(v) => set({ tfp: v })} />}
    >
      <div className="figs-plain">
        <Mini
          box
          list={[
            [ft('col.fuelFilled'), litres2(flL) + ' ' + uL()],
            [ft('col.fuelCost'), SAR0(flC)],
            [ft('fill.vehicles'), flN],
          ]}
        />
      </div>
      <BarChart
        groups={csDays.map((b) => ({
          label: b.label,
          bold: b.bold,
          bars: [ftBarC(b, 'fill', 'fill', ft('col.fuelFilled'), '#0B9467')],
        }))}
        barW={bkvT.length > 12 ? 10 : 18}
        h={226}
        deg={180}
        axisFont={12}
        yLabel={ft('fill.axisY', { u: uL() })}
        xLabel={ft(bkvT[0]?.hours ? 'idle.axisHours' : 'idle.axisDays')}
      />
    </VCard>
  );

  /* End of day Fuel Level Distribution (was Vehicles by Fuel Level; 18 Dec 2026, the developer's
     request: percentage, not litres): how many vehicles have 0–20, 21–40, 41–60, 61–80 and 81–100 %
     of their tank on the card's own day (rp = 'd<n>', 0 = today). Today: each vehicle's latest reading;
     Yesterday: its last reading of yesterday; an earlier day: its last reading of that day (`endPct`
     of the day in the shared fuel data). The level is rounded to a whole percent (0–100) and a band
     includes both ends (20 % counts in 0–20, 21 % in 21–40). Each band has its own colour, red (low)
     to green (full), and a tank icon filled to the band's level. Vehicles with a fuel sensor that have
     ever reported, after the tab's filters. Demo readings until devices report. */
  const BANDS: [string, number, number, string][] = [
    ['0–20', 0, 20, '#E1181B'],
    ['21–40', 21, 40, '#F06A1D'],
    ['41–60', 41, 60, '#F5A70A'],
    ['61–80', 61, 80, '#5BAE3C'],
    ['81–100', 81, 100, '#0B9467'],
  ];
  const lvDay = Math.max(0, Math.min(29, Number(/^d(\d+)$/.exec(s.rp || '')?.[1] ?? 0)));
  const lvDate = (n: number) => locDate(dayStr(n)).replace(/^0/, '');
  const LV_OPTS: Opt[] = Array.from({ length: 30 }, (_, n) => [
    'd' + n,
    n === 0 ? ft('period.today') : n === 1 ? ft('period.yesterday') : lvDate(n),
  ]);
  const pctOn = (V: FV, n: number): number | null => {
    if (V.ft.noData) return null;
    if (n === 0) return V.ft.levelPct;
    if (n === 1) return V.fy.noData ? null : V.fy.levelPct;
    const p = V.ft.history90[n - 1]?.endPct;
    return p == null ? null : p;
  };
  const lvList = SV.flatMap((V) => {
    const p0 = pctOn(V, lvDay);
    if (p0 == null) return [];
    const p = Math.max(0, Math.min(100, Math.round(p0)));
    return [{ V, p, l: r2((V.cap * p) / 100) }];
  });
  const bands = BANDS.map(([label, lo, hi, c], i) => {
    const vs = lvList.filter((u) => u.p >= lo && u.p <= hi).sort((a, b) => b.p - a.p);
    return { label, n: vs.length, vs, c, fill: (i + 1) / BANDS.length };
  });
  const bandMax = Math.max(1, ...bands.map((b) => b.n));
  /* Fuel tank with its level: outline, cap, and a fill to the band's level (currentColor). */
  const tankIc = (fill: number) => (
    <svg viewBox="0 0 16 18" width="14" height="14" aria-hidden="true">
      <rect x="5.5" y="0.75" width="5" height="2.5" rx="0.8" fill="currentColor" />
      <rect x="1.75" y="3.25" width="12.5" height="14" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <rect x="3.5" y={5 + 10.5 * (1 - fill)} width="9" height={10.5 * fill} rx="1" fill="currentColor" />
    </svg>
  );
  const vBands = (
    <VCard
      icon={<Ic k="fuel" />}
      g="blue"
      title={ft('lv.title')}
      sub={ft('lv.sub')}
      right={
        <Dd
          id="card-bands"
          cur={'d' + lvDay}
          opts={LV_OPTS}
          label={ft('h24.day')}
          onPick={(v) => set({ rp: v })}
        />
      }
    >
      {/* Look of the Overview tab's speed card (HBarsWidget, `.vs-speed .td-hbars` in dash.css),
          the developer's request (10 Dec 2026); band colours red to green and the tank icons since
          18 Dec 2026 (`.fcl` in dash/fuel.css). */}
      <div className="vs-speed fcs fcl">
        <h3 className="td-subhead td-subhead--lg">{ft('lv.head')}</h3>
        {lvList.length ? (
          <div className="td-hbars">
            <div className="td-hbars__axis" aria-hidden="true">
              <span>{ft('lv.lower')}</span>
              <i />
              <span>{ft('lv.higher')}</span>
            </div>
            <ul aria-label={ft('lv.aria')}>
              {bands.map((b) => {
                const who = b.vs
                  .map((u) => `${u.V.plate} · ${u.p}% · ${litres2(u.l)} ${uL()}`)
                  .join('\n');
                const lab = b.label + ' %';
                return (
                  <li
                    key={b.label}
                    style={{ '--lc': b.c } as CSSProperties}
                    title={b.n ? `${lab}: ${vehN(b.n)}\n${who}` : `${lab}: ${ft('bands.noVehicles')}`}
                  >
                    <span className="td-hbars__label">{b.label}</span>
                    <span className="td-badge td-badge--round td-badge--sm">{tankIc(b.fill)}</span>
                    <span className="td-hbars__track">
                      <i style={{ width: `${(b.n / bandMax) * 100}%` }} />
                    </span>
                    <b>{fmt(b.n)}</b>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : (
          <div className="empty">{ft('lv.none')}</div>
        )}
      </div>
    </VCard>
  );

  /* Fuel vs Odometer (design 9 Dec): distance from the odometer against fuel used, one dot per
     vehicle, for the card's own period (op). Dashed line = fuel expected at the fleet's Mileage
     target; a dot above it used more fuel than its distance needs. Odometer readings are demo values
     (a start reading per vehicle plus the distance driven). */
  const oAfter: number[] = [];
  for (let n = 0; n < Math.min(...ns); n++) oAfter.push(n);
  type OSt = 'ok' | 'mid' | 'bad';
  const oRows = effL.map((p) => {
    const o1 = Math.round(18000 + (p.V.h % 160000) - tot(p.V, 'distance', oAfter));
    const exp = r2(p.d / p.V.target);
    const st: OSt = p.ach >= 100 ? 'ok' : p.ach >= 90 ? 'mid' : 'bad';
    return { ...p, o1, o0: o1 - Math.round(p.d), exp, xs: r2(p.e - exp), st };
  });
  const OST: Record<OSt, [string, string, string]> = {
    ok: ['#0B9467', 'Meets target', 'green'],
    mid: ['#F59E0B', 'Up to 10% more fuel', 'amber'],
    bad: ['#E1181B', 'Over 10% more fuel', 'red'],
  };
  const oKm = sum(oRows, (p) => p.d);
  const oL = r2(sum(oRows, (p) => p.c));
  const oExpL = sum(oRows, (p) => p.exp);
  const oList = oRows.slice().sort((a, b) => b.xs - a.xs);
  /* Fuel vs Odometer (design 9 Dec 16:01): only the fuel filled and the odometer distance in the
     period, as one chart with two bars per step: fuel filled on the left axis (L) and odometer
     distance on the right axis (km), each axis coloured like its series. */
  const oBuckets = buckets(range, ns);
  const oBk = oBuckets.map((b) => {
    const sh = shareOfUse(b);
    // fuel consumed in the step (18 Dec 2026, the developer's request; was fuel filled), split over the
    // hours like the distance (`sh`), and its cost at each vehicle's price
    const fl = sum(LIVE, (V) => tot(V, 'used', b.days) * sh);
    const flC = sum(LIVE, (V) => tot(V, 'used', b.days) * sh * V.rate);
    return {
      label: b.label,
      bold: !!b.bold,
      fl,
      flC,
      km: sum(LIVE, (V) => tot(V, 'distance', b.days) * sh),
    };
  });
  const oFill = sum(oBk, (b) => b.fl);
  const oKmT = sum(oBk, (b) => b.km);
  // 16 Dec 2026 (the developer's request): vehicles behind the card's figures, those with fuel
  // consumed (filled before 18 Dec 2026) or odometer distance in the card's period.
  const oDays = [...new Set(oBuckets.flatMap((b) => b.days))];
  const oVeh = LIVE.filter(
    (V) => tot(V, 'distance', oDays) > 0 || tot(V, 'used', oDays) > 0,
  ).length;
  const vOdo = (
    <VCard
      icon={<Ic k="odo" />}
      g="teal"
      title={ft('odo.title')}
      // the dates only, without the day count "(7 days)" (18 Dec 2026, the developer's request)
      sub={ft('odo.sub') + ' · ' + rangeLabel.replace(/\s*\([^()]*\)\s*$/, '')}
      right={ddl('card-odo', 'op', range)}
    >
      <div className="odtt">
        <div>
          <span>{ft('col.fuelConsumed')}</span>
          <b>
            {litres2(oFill)}
            <small>{uL()}</small>
          </b>
        </div>
        <div>
          <span>{ft('odo.distance')}</span>
          <b>
            {/* one decimal, as every fuel screen (bug sheet row 4): a short trip is "0.4 km", not "0 km" */}
            {km1(oKmT)}
            <small>{uKm()}</small>
          </b>
        </div>
        {/* No hover text on the Vehicles box (18 Dec 2026, the developer's request; prompt P-0035). */}
        <div>
          <span>{ft('odo.vehicles')}</span>
          <b>
            {fmt(oVeh)}
            <small>/ {fmt(LIVE.length)}</small>
          </b>
        </div>
      </div>
      {!LIVE.length ? (
        <div className="mu" style={{ padding: '40px 0', textAlign: 'center' }}>
          {ft('odo.noSensor')}
        </div>
      ) : (
        <>
          {/* No "Date" X title (18 Dec 2026, the developer's request); "Time (hours)" stays for one day */}
          <OdoChart steps={oBk} xLabel={oBuckets[0]?.hours ? ft('idle.axisHours') : undefined} />
          <div className="cflg odlg">
            <span>
              <i style={{ background: gr('#0363FF', 0) }} />
              {ft('odo.legFill')}
            </span>
            <span>
              <i style={{ background: 'linear-gradient(90deg,#0B9467 0%,#34D399 100%)' }} />
              {ft('odo.legKm')}
            </span>
          </div>
        </>
      )}
    </VCard>
  );
  const odoFull = (
    <Card
      icon={<Ic k="odo" />}
      g="teal"
      title={ft('odo.title')}
      sub={ft('odo.fullSub') + ' · ' + rangeLabel + ' · ' + ft('odo.demo')}
    >
      <Stats
        list={[
          [ft('odo.distance'), km1(oKm) + ' ' + uKm()],
          [ft('col.fuelUsed'), litres2(oL) + ' ' + uL()],
          [ft('odo.expected'), litres2(oExpL) + ' ' + uL()],
          [ft('odo.extra'), litres2(Math.max(0, oL - oExpL)) + ' ' + uL(), oL > oExpL ? '#FDECEC' : ''],
          [ft('odo.over10'), oRows.filter((p) => p.st === 'bad').length],
        ]}
      />
      <DTable
        cols={[
          { h: ft('col.vehicleNumber') },
          { h: ft('col.vehicleName') },
          { h: ft('col.driver') },
          { h: ft('col.odoStart'), r: true },
          { h: ft('col.odoEnd'), r: true },
          { h: ft('col.distance'), r: true },
          { h: ft('col.fuelUsed'), r: true },
          { h: ft('col.expectedFuel'), r: true },
          { h: ft('col.difference'), r: true },
          { h: ft('col.actualMileage'), r: true },
          { h: ft('col.mileageTarget'), r: true },
          { h: ft('col.status') },
        ]}
        rows={oList.map((p): Row => ({
          plate: p.V.plate,
          cells: [
            <Vb p={p.V.plate} />,
            p.V.name || '—',
            p.V.driver,
            fmt(p.o0) + ' ' + uKm(),
            fmt(p.o1) + ' ' + uKm(),
            km1(p.d) + ' ' + uKm(),
            <b>{litres2(p.c)} {uL()}</b>,
            litres2(p.exp) + ' ' + uL(),
            <span style={{ color: p.xs > 0 ? '#C2410C' : '#0B7A55', fontWeight: 700 }}>
              {p.xs > 0 ? '+' : ''}
              {litres2(p.xs)} {uL()}
            </span>,
            fmt(p.kmpl) + ' ' + ft('unit.kmL'),
            fmt(p.V.target) + ' ' + ft('unit.kmL'),
            <Pill t={ft('odo.st.' + p.st)} tone={OST[p.st][2]} />,
          ],
        }))}
        empty={ft('empty.noFuelUsed')}
      />
    </Card>
  );

  const FULL: Record<string, ReactNode> = {
    cons: consumption,
    perf: efficient,
    odo: odoFull,
    idle,
    theft,
    leak,
    drain,
  };
  const FULL_POP: Record<string, [string, number]> = {
    cons: [ft('cons.fullTitle'), 1140],
    perf: [ft('perf.title'), 1140],
    odo: [ft('odo.title'), 1180],
    idle: [ft('idle.title'), 980],
    theft: [ft('theft.title'), 940],
    leak: [ft('leak.title'), 1000],
    drain: [ft('drain.title'), 940],
  };
  const fp = (s.full && FULL_POP[s.full]) || [ft('details'), 960];
  const fullPanel =
    s.full && FULL[s.full] ? (
      <div
        className="ov vpo"
        onClick={(e) => {
          if (e.target === e.currentTarget) set({ full: null });
        }}
      >
        <div
          className="vp"
          role="dialog"
          aria-modal="true"
          aria-label={fp[0]}
          style={{ ['--vpw' as string]: `${fp[1]}px` }}
        >
          {FULL[s.full]}
          <div className="vpf">{ft('clickVehicle')}</div>
          <button
            type="button"
            className="vpx"
            title={ft('close')}
            aria-label={ft('close')}
            onClick={() => set({ full: null })}
          >
            <Ic k="x" s={16} />
          </button>
        </div>
      </div>
    ) : null;

  /* Real-Time Fuel Status: today's latest reading for every vehicle. Vehicles needing attention
     come first; click a row or pin for that vehicle's fuel details. Own fuel type (vft). */
  const vft = kTypes.includes(s.vft) ? s.vft : '';
  const LVST: Record<string, [string, string, number]> = {
    'Theft detected': ['#C21416', '#FDECEC', 0],
    'Fuel leakage': ['#006F86', '#E0F3F7', 1],
    'Fuel drain': ['#C2410C', '#FFF0E8', 2],
    'Low fuel': ['#B45309', '#FEF3C7', 3],
    'Sensor offline': ['#1F2328', '#EEF0F2', 4],
    'No data': ['#748093', '#F2F4F6', 5],
    Normal: ['#009863', '#E7F8EF', 6],
    'No fuel sensor': ['#748093', '#F2F4F6', 7],
  };
  const lvRows = VS.filter((V) => !vft || V.fuelType === vft)
    .map((V) => {
      const t = V.ft;
      // Design 10 Dec: leakage is no longer a status here (shows Normal).
      const st = !V.sensed
        ? 'No fuel sensor'
        : LVST[t.status] && t.status !== 'Fuel leakage'
          ? t.status
          : 'Normal';
      return { V, t, st, o: LVST[st]![2] };
    })
    .sort((a, b) => a.o - b.o || a.V.plate.localeCompare(b.V.plate));
  type LvRow = (typeof lvRows)[number];
  const lvLevel = (r: LvRow) => {
    if (!r.V.sensed || r.t.noData) return <Mu />;
    const p = r.t.levelPct;
    const c = p < 30 ? '#E8590C' : p >= HIGHP ? '#0363FF' : '#0B9467';
    return (
      <>
        <span className="lvb">
          <i style={{ width: `${p}%`, background: gr(c) }} />
        </span>
        <span className="lvp">
          {p}% · {litres2(r.t.levelL)} {uL()}
        </span>
      </>
    );
  };
  const lvUpd = (r: LvRow) =>
    !r.V.sensed || r.t.noData
      ? '—'
      : locTime(r.t.offline ? hhmm(9) : hhmm(12 - (r.V.h % 25) / 60));
  const lvMap = s.lvm !== 'list';
  const LVGR: Record<string, string> = {
    'Theft detected': '#E1181B',
    'Fuel leakage': '#00849E',
    'Fuel drain': '#E8590C',
    'Low fuel': '#F59E0B',
    'Sensor offline': '#1F2328',
    'No data': '#8A94A6',
    Normal: '#0B9467',
    'No fuel sensor': '#8A94A6',
  };
  const lvToggle = (
    <div className="lvtg" role="group" aria-label={ft('live.mapOrList')}>
      <button
        type="button"
        aria-pressed={lvMap}
        title={ft('live.mapView')}
        aria-label={ft('live.mapView')}
        onClick={() => set({ lvm: 'map' })}
      >
        <Ic k="map" s={14} style={{ display: 'block' }} />
      </button>
      <button
        type="button"
        aria-pressed={!lvMap}
        title={ft('live.listView')}
        aria-label={ft('live.listView')}
        onClick={() => set({ lvm: 'list' })}
      >
        <Ic k="rows" s={14} style={{ display: 'block' }} />
      </button>
    </div>
  );
  const pins: LivePin[] = lvRows
    .slice()
    .reverse()
    .flatMap((r) => {
      const at = x.positions.get(r.V.id);
      if (!at) return [];
      const lvl = !r.V.sensed || r.t.noData ? '' : ` · ${r.t.levelPct}% · ${litres2(r.t.levelL)} ${uL()}`;
      return [
        {
          plate: r.V.plate,
          at,
          alert: r.o <= 3,
          color: gr(LVGR[r.st]!, 135),
          label: `${r.V.plate} · ${fv(r.st)}${lvl}`,
          aria: `${r.V.plate}: ${fv(r.st)}${lvl}. ${ft('live.showLive')}`,
        },
      ];
    });
  /* Pin click (design 10 Dec): a small card on the map with the live fuel level, min / max
     thresholds and tank capacity. */
  const lvCard = (plate: string, close: () => void) => {
    const r = lvRows.find((q) => q.V.plate === plate);
    if (!r) return null;
    const { V, t } = r;
    const cap = V.cap || 0;
    const [fg, bg] = LVST[r.st]!;
    /* Min / Max threshold = the vehicle's Fuel Min Threshold / Fuel Max Threshold rules in
       Manage › Alert Configuration (gps.alert_configs threshold + unit). Litres or % are shown as
       litres · % of the tank; any other unit as saved, without a mark on the bar. */
    const lim = x.fuelLimits.get(V.id);
    const thr = (th: FuelThreshold | null | undefined) => {
      if (!th) return null;
      const v = th.value;
      if (th.unit === 'L') {
        const pc = cap ? Math.round((v / cap) * 100) : null;
        return { text: `${litres2(v)} ${uL()}` + (pc != null ? ` · ${pc}%` : ''), pct: pc };
      }
      if (th.unit === '%')
        return { text: (cap ? `${litres2((cap * v) / 100)} ${uL()} · ` : '') + `${fmt(v)}%`, pct: v };
      return { text: `${fmt(v)} ${th.unit}`.trim(), pct: null };
    };
    const mn = thr(lim?.min);
    const mx = thr(lim?.max);
    const has = V.sensed && !t.noData;
    const p = has ? t.levelPct : 0;
    const bar =
      p < (mn?.pct ?? MINP) ? '#E1181B' : p >= (mx?.pct ?? MAXP) ? '#0363FF' : '#0B9467';
    return (
      <div className="lvpc" data-lvpc={V.plate}>
        <div className="lvph">
          <span className="lvpt" title={V.plate}>
            <b>{V.plate}</b>
            <em>{ft('live.updated', { t: lvUpd(r) })}</em>
          </span>
          <span className="lvs" style={{ background: bg, color: fg }}>
            <i style={{ background: fg }} />
            {fv(r.st)}
          </span>
          <button type="button" title={ft('close')} aria-label={ft('close')} onClick={close}>
            <Ic k="x" s={13} />
          </button>
        </div>
        <div className="lvpl">
          <span>{ft('live.liveFuel')}</span>
          {has ? (
            <b>
              {litres2(t.levelL)} {uL()}
              {cap > 0 && (
                <small className="lvpcap" title={ft('dv.tankCapacity')}>
                  / {litres2(cap)} {uL()}
                </small>
              )}{' '}
              <small>{p}%</small>
            </b>
          ) : (
            <b className="mu" style={{ fontSize: 13 }}>
              {fv(V.sensed ? 'No data' : 'No fuel sensor')}
            </b>
          )}
        </div>
        {has && (
          <div className="lvpb">
            <i style={{ width: `${Math.min(100, p)}%`, background: bar }} />
            {mn?.pct != null && (
              <s style={{ insetInlineStart: `${Math.min(100, mn.pct)}%` }} title={ft('live.min')} />
            )}
            {mx?.pct != null && (
              <s style={{ insetInlineStart: `${Math.min(100, mx.pct)}%` }} title={ft('live.max')} />
            )}
          </div>
        )}
        <div className="lvpm">
          <span title={`${ft('live.min')} · ${ft('live.fromManage')}`}>
            {ft('live.minShort')} <b>{mn ? mn.text : ft('live.notSet')}</b>
          </span>
          <span title={`${ft('live.max')} · ${ft('live.fromManage')}`}>
            {ft('live.maxShort')} <b>{mx ? mx.text : ft('live.notSet')}</b>
          </span>
        </div>
        <div className="lvpg">
          <span>{ft('live.refuelCount')}</span>
          <b>{has ? fmt(t.events.filter((e) => e.kind === 'refuel').length) : '—'}</b>
          <span>{ft('live.refuelToday')}</span>
          <b>
            {has && t.refuel > 0
              ? `+${litres2(t.refuel)} ${uL()}` +
                (t.lastRefuel.time ? ` · ${locTime(t.lastRefuel.time)}` : '')
              : has
                ? ft('live.noRefuel')
                : '—'}
          </b>
        </div>
      </div>
    );
  };
  const vLive = (
    <VCard
      icon={<Ic k="fuel" />}
      g="green"
      title={ft('live.title')}
      sub={ft('live.sub')}
      right={
        <>
          {ftDd('live-fuel', 'vft', vft)}
          {lvToggle}
        </>
      }
    >
      {lvMap ? (
        <div className="lvmw">
          {/* No status legend under the map (18 Dec 2026, the developer's request); each pin's
              status shows on hover and in its card. */}
          <LiveMap pins={pins} card={lvCard} />
        </div>
      ) : (
        <div className="lvw">
          <div>
            <table className="lvt">
              <colgroup>
                <col style={{ width: '27%' }} />
                <col />
                <col style={{ width: 134 }} />
                <col style={{ width: 70 }} />
              </colgroup>
              <thead>
                <tr>
                  <th>{ft('col.vehicle')}</th>
                  <th>{ft('live.fuelLevel')}</th>
                  <th>{ft('col.status')}</th>
                  <th className="r">{ft('live.updatedCol')}</th>
                </tr>
              </thead>
              <tbody>
                {lvRows.length ? (
                  lvRows.map((r) => {
                    const [fg, bg] = LVST[r.st]!;
                    return (
                      <tr
                        key={r.V.id}
                        onClick={vOpen(r.V.plate)}
                        title={ft('openDetails', { plate: r.V.plate })}
                      >
                        <td>
                          <div className="lvv">
                            <b>{r.V.plate}</b>
                            <span>
                              {r.V.name ? `${r.V.name} · ${fv(r.V.fuelType)}` : fv(r.V.fuelType)}
                            </span>
                          </div>
                        </td>
                        <td>
                          <div className="lvl">{lvLevel(r)}</div>
                        </td>
                        <td>
                          <span className="lvs" style={{ background: bg, color: fg }}>
                            <i style={{ background: fg }} />
                            {fv(r.st)}
                          </span>
                        </td>
                        <td className="r mu">{lvUpd(r)}</td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={4} className="mu">
                      {ft('live.noneOfType')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </VCard>
  );

  /* Fuel Cost by Day (design 9 Dec 12:52): day tabs, five at a time, with arrows for earlier days
     (last 30 days). The selected day shows its fuel cost and one tile each for fuel filled, theft,
     idle fuel, drain and total lost (leakage removed, design 10 Dec). Today uses today's figures so far; earlier days use
     that day's events (same rules as the Today / Yesterday cards). Own fuel type (xft). */
  const xft = kTypes.includes(s.xft) ? s.xft : '';
  const xTypes = xft ? [xft] : kTypes;
  const XDAYS = 30;
  const xd = Math.max(0, s.xd || 0);
  interface XZ {
    consL: number;
    cons: number;
    /** P-0187: Actual consumed = Fuel consumed − theft − idle − high consumption (the driving itself) */
    stdL: number;
    std: number;
    fillL: number;
    fill: number;
    thL: number;
    th: number;
    idL: number;
    id: number;
    thN: number;
    fillN: number;
    drV: number;
    drH: number;
    lostL: number;
    lost: number;
    hcL: number;
    hc: number;
    hcN: number;
    liveN: number;
    /** vehicles with a theft that day */
    thV: number;
    /** the day's fuel price per litre: what the litres consumed cost at each vehicle's own price
        (vehicles with a price only); with nothing consumed, the average price of the vehicles */
    pr: number;
  }
  const xCache: Record<string, XZ> = {};
  const xDay = (n: number, types: string[]): XZ => {
    const key = n + '|' + types.join(',');
    if (xCache[key]) return xCache[key]!;
    const sv = SV.filter((V) => types.includes(V.fuelType));
    const live = sv.filter((V) => !(n === 0 ? V.ft.noData : V.f.noData));
    const ev: FEv[] = [];
    sv.forEach((V) => eventsOf(V, n, saved).forEach((e) => ev.push(e)));
    const of = (k: TKey) => ev.filter((e) => e.type === k);
    const L = (l: FEv[]) => sum(l, lit);
    const C = (l: FEv[]) => sum(l, (e) => lit(e) * e.V.rate);
    const z = { consL: 0, cons: 0, fillL: 0, fill: 0, thL: 0, th: 0, idL: 0, id: 0 };
    if (n === 0)
      live.forEach((V) => {
        const t = V.ft;
        const add = (k: 'cons' | 'fill' | 'th' | 'id', src: number | undefined) => {
          z[`${k}L`] += src || 0;
          z[k] += (src || 0) * V.rate;
        };
        add('cons', t.consumed);
        add('fill', t.refuel);
        add('th', t.theft);
        add('id', t.idleL);
      });
    else {
      live.forEach((V) => {
        const c = dayRec(V, n).consumed || 0;
        const il = r2(c * lsIdle(V));
        z.consL += c;
        z.cons += c * V.rate;
        z.idL += il;
        z.id += il * V.rate;
      });
      z.fillL = L(of('fill'));
      z.fill = C(of('fill'));
      z.thL = L(of('theft'));
      z.th = C(of('theft'));
    }
    // P-0184: Fuel consumed = driving + idle + high consumption + theft
    z.consL += z.thL;
    z.cons += z.th;
    const dr = of('drain');
    // High fuel consumption: litres over the Mileage target that day (as the loss pie's "High consumption").
    const hcV = live.map((V) => ({ V, h: hcOf(V, n) })).filter((q) => q.h && q.h.l > 0);
    // Fuel price per litre of the day (16 Dec 2026, the developer's request): litres consumed by
    // vehicles that have a price, at their own price; else the plain average of those prices.
    const priced = live.filter((V) => V.rate > 0);
    const prL = n === 0
      ? sum(priced, (V) => V.ft.consumed || 0)
      : sum(priced, (V) => dayRec(V, n).consumed || 0);
    const prC = n === 0
      ? sum(priced, (V) => (V.ft.consumed || 0) * V.rate)
      : sum(priced, (V) => (dayRec(V, n).consumed || 0) * V.rate);
    const pr = prL ? prC / prL : priced.length ? sum(priced, (V) => V.rate) / priced.length : 0;
    const hcL0 = r2(sum(hcV, (q) => q.h!.l));
    const hc0 = sum(hcV, (q) => q.h!.l * q.V.rate);
    const r: XZ = {
      ...z,
      // P-0187: z.consL already holds the theft (P-0184), so Actual consumed = consL − theft − idle − high
      stdL: Math.max(0, r2(z.consL - z.thL - z.idL - hcL0)),
      std: Math.max(0, z.cons - z.th - z.id - hc0),
      hcL: hcL0,
      hc: hc0,
      hcN: hcV.length,
      liveN: live.length,
      thN: of('theft').length,
      thV: new Set(of('theft').map((e) => e.V.plate)).size,
      pr,
      fillN: new Set(of('fill').map((e) => e.V.plate)).size,
      drV: new Set(dr.map((e) => e.V.plate)).size,
      drH: r1(sum(dr, (e) => e.hours || 0)),
      lostL: z.thL + z.idL,
      lost: z.th + z.id,
    };
    return (xCache[key] = r);
  };
  const xDate = (n: number) => {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return d;
  };
  const xLbl = (n: number) =>
    n === 0 ? ft('period.today') : n === 1 ? ft('period.yesterday') : weekdayLong(xDate(n));
  const xSD = (n: number) => dayMonth(xDate(n));
  const xn = (k: number, w: 'vehicle' | 'event') =>
    ft(k === 1 ? 'x.' + w + 'One' : 'x.' + w + 'Many', { n: k });
  // Day tabs (5 at a time since 18 Dec 2026, the developer's request; 4 since 16 Dec; arrows for earlier
  // days) and the selected day's cost with one tile per measure; changes are against the day before.
  const XVIEW = 5;
  const XMAXS = XDAYS - XVIEW;
  const xw = Math.min(xd, XMAXS);
  const xs = Math.max(xw, Math.min(xw + XVIEW - 1, s.xs ?? 0));
  // "Vs prev" compares the litres (drain: hours flat) of the two days, never the cost: with no fuel
  // price every cost is 0 and the change read "no change" (bug sheet row 3, 25 Dec 2026).
  const xChg = (a: number, b: number, bad?: boolean) => {
    if (!b) return <span className="xtc">{a ? ft('x.new') : ft('x.noChange')}</span>;
    const p = Math.round(((a - b) / b) * 100);
    const cl = !p || !bad ? '' : p > 0 ? ' bad' : ' good';
    return (
      <span className={'xtc' + cl}>
        {p > 0 ? '▲ ' : p < 0 ? '▼ ' : ''}
        {Math.abs(p)}%
      </span>
    );
  };
  const xSvg = (d: string, n: number) => (
    <svg
      viewBox="0 0 24 24"
      width={n}
      height={n}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ display: 'block' }}
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
  const xTab = (n: number) => {
    const z = xDay(n, xTypes);
    return (
      <button
        key={n}
        type="button"
        className={n === xs ? 'xtab on' : 'xtab'}
        data-dfa="xsel"
        data-v={n}
        aria-pressed={n === xs}
        aria-label={`${xLbl(n)}, ${locDate(dayStr(n))}${n === 0 ? ' ' + ft('x.soFar') : ''}: ${SAR0(z.cons)} · ${litres2(z.consL)} ${uL()}${z.pr ? ' · ' + ft('x.price', { p: SAR(z.pr), u: uL() }) : ''}`}
        onClick={() => set({ xs: n })}
      >
        {/* Two rows (18 Dec 2026, the developer's request): only the date ("18 Dec"; no day word, no price),
            then only the day's fuel price per litre ("SAR 3.22 / L"; the day's total cost is no longer shown). */}
        <span className="xtr">
          <b>{xSD(n)}</b>
        </span>
        <em className="xtp">{z.pr ? ft('x.price', { p: SAR(z.pr), u: uL() }) : '—'}</em>
      </button>
    );
  };
  const xNav = (dir: 'newer' | 'older') => {
    const d = Math.max(0, Math.min(XMAXS, xw + (dir === 'older' ? 1 : -1)));
    set({ xd: d, xs: Math.max(d, Math.min(d + XVIEW - 1, xs)) });
  };
  const xArrow = (dir: 'newer' | 'older', dis: boolean, lbl: string, d: string) => (
    <button
      type="button"
      className="xtn"
      data-dfa="xnav"
      data-v={dir}
      disabled={dis}
      aria-label={lbl}
      onClick={() => xNav(dir)}
    >
      {xSvg(d, 14)}
    </button>
  );
  const xTabs = (
    <div className="xtabs">
      {xArrow('newer', xw === 0, ft('x.later'), 'm15 18-6-6 6-6')}
      <div className="xtl" style={{ ['--xview' as string]: XVIEW }}>
        {Array.from({ length: XVIEW }, (_, i) => xw + i).map(xTab)}
      </div>
      {xArrow('older', xw >= XMAXS, ft('x.earlier'), 'm9 18 6-6-6-6')}
    </div>
  );
  const Z = xDay(xs, xTypes);
  const PZ = xDay(xs + 1, xTypes);
  // [label, icon, gradient, tint, ring, value, unit, sub, note, change, split key, split in vehicles]
  type XTile = [
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    ReactNode,
    keyof XZ,
    boolean?,
    string?,
  ];
  // How many vehicles filled / had a theft / were in drain that day (16 Dec 2026, the developer's
  // request), shown under the value.
  const xVeh = (k: 'Filled' | 'Drain', n: number) =>
    ft(`x.veh${k}${n === 1 ? 'One' : 'Many'}`, { n });
  const XT: XTile[] = [
    [
      ft('col.fuelConsumed'),
      'fuel',
      'blue',
      '#EAF2FF',
      '#CFE0FF',
      litres2(Z.consL),
      uL(),
      SAR0(Z.cons),
      Z.consL && PRICED ? SAR(Z.cons / Z.consL) + ' / ' + uL() : '—',
      xChg(Z.consL, PZ.consL),
      'cons',
    ],
    [
      ft('col.fuelFilled'),
      'refuel',
      'green',
      '#E6F5EF',
      '#CDEBDD',
      litres2(Z.fillL),
      uL(),
      SAR0(Z.fill),
      ft(Z.fillN === 1 ? 'kpi.fuelledOne' : 'kpi.fuelledMany', { n: Z.fillN }),
      xChg(Z.fillL, PZ.fillL),
      'fill',
      false,
      xVeh('Filled', Z.fillN),
    ],
    [
      ft('loss.theft'),
      'theft',
      'red',
      '#FDECEC',
      '#F9D2D2',
      litres2(Z.thL),
      uL(),
      SAR0(Z.th),
      xn(Z.thN, 'event'),
      xChg(Z.thL, PZ.thL, true),
      'th',
      false,
      // Only the count ("2 vehicles"; 16 Dec 2026, the developer's request: "2 vehicles with theft" was cut off)
      xn(Z.thV, 'vehicle'),
    ],
    [
      // "Fuel consumption (idle)" (16 Dec 2026, the developer's request; was "Idle fuel")
      ft('x.idleCons'),
      'pulse',
      'violet',
      '#F1ECFF',
      '#E1D7FF',
      litres2(Z.idL),
      uL(),
      SAR0(Z.id),
      ft('x.engineOn'),
      xChg(Z.idL, PZ.idL, true),
      'id',
    ],
    // P-0187 (the developer: "same as Grid View's fuel popup"): no Fuel drain tile (the day's drain is a chip in the
    // card's top-right corner, `xDrain`); a new **Actual consumed** tile = Fuel consumed − theft − idle − high
    // consumption, in the popup's teal with the gauge icon.
    [
      ft('x.actualCons'),
      'gauge',
      'teal',
      '#E6F4F6',
      '#C9E7EB',
      litres2(Z.stdL),
      uL(),
      SAR0(Z.std),
      '',
      xChg(Z.stdL, PZ.stdL),
      'std',
    ],
    [
      ft('x.highCons'),
      'high',
      'amber',
      '#FFF6E0',
      '#FCE3A6',
      litres2(Z.hcL),
      uL(),
      SAR0(Z.hc),
      ft('loss.overTarget', { v: vehN(Z.hcN) }),
      xChg(Z.hcL, PZ.hcL, true),
      'hc',
      false,
      // Vehicles over their mileage target that day (16 Dec 2026, the developer's request)
      xn(Z.hcN, 'vehicle'),
    ],
    // Total lost removed (14 Dec 2026, the developer's request); the six tiles sit on one line.
  ];
  // Card order (18 Dec 2026, the developer's requests): filled, consumed, idle, high consumption, drain, theft
  // P-0187: filled, consumed (total), actual consumed, idle, high consumption, theft (as the popup)
  const XT_ORDER: (keyof XZ)[] = ['fill', 'cons', 'std', 'id', 'hc', 'th'];
  XT.sort((a, b) => XT_ORDER.indexOf(a[10]) - XT_ORDER.indexOf(b[10]));
  // Fuel type split inside each tile (All fuel types only): a share bar and each type's cost
  // (drain: vehicles).
  const xTy = xTypes.length > 1 ? xTypes.map((t) => [t, xDay(xs, [t])] as const) : [];
  const xSp = (k: keyof XZ, veh?: boolean) => {
    if (!xTy.length) return null;
    const tt = sum(xTy, ([, z]) => z[k] || 0);
    return (
      <div className="xtsp">
        <div className="xtsb">
          {xTy.map(([t, z]) => (
            <i
              key={t}
              style={{
                flex: `${tt ? z[k] || 0 : 1} 1 0`,
                background: gr(ftyCol(t), 0),
                ...(tt && !z[k] ? { display: 'none' } : {}),
              }}
            />
          ))}
        </div>
        {xTy.map(([t, z]) => (
          <span key={t}>
            <span className="lsd" style={{ background: gr(ftyCol(t)) }} />
            {fv(t)}
            <b>{veh ? xn(z[k] || 0, 'vehicle') : SAR0(z[k])}</b>
          </span>
        ))}
      </div>
    );
  };
  // Tiles in the Overview's Vehicle Status Summary look (11 Dec 2026, the developer's request): big
  // gradient icon on the left, label, value and a caption in the tile's own colour (--xc).
  const XC: Record<string, string> = {
    blue: '#0363FF',
    green: '#009863',
    red: '#F90507',
    violet: '#7C4DFF',
    orange: '#FF5A14',
    amber: '#D98E04',
    teal: '#2B98A5',
  };
  // P-0187: the day's drain as a chip in the card's top-right corner (the popup's look), was a tile
  const xDrain = (
    <span
      role="note"
      aria-label={`${ft('dv.drain')} · ${xLbl(xs)}: ${fmt(Z.drH)} ${ft('loss.hFlatUnit')} · ${xVeh('Drain', Z.drV)}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: '4px 10px',
        borderRadius: 999,
        background: 'var(--stx-bg-fff1ea, #FFF1EA)',
        boxShadow: 'inset 0 0 0 1px var(--stx-ln-ffd3bd, #FFD3BD)',
        color: 'var(--stx-fg-c2410c, #C2410C)',
        fontSize: 12,
        fontWeight: 600,
        whiteSpace: 'nowrap',
      }}
    >
      <Ic k="drain" s={14} />
      <span>{ft('dv.drain')}</span>
      <b style={{ fontWeight: 700 }}>
        {fmt(Z.drH)} {ft('loss.hFlatUnit')}
      </b>
      <span style={{ opacity: 0.8 }}>· {xVeh('Drain', Z.drV)}</span>
    </span>
  );
  // Cards in the Overview's Distribution Summary look (14 Dec 2026, the developer's request with a
  // screenshot of the Running / Idle / Stopped / Towed cards): the card's own markup and styles
  // (`.vs-dist .td-dist__item` in dash.css): hexagon icon, name in the measure's colour, dashed line,
  // pill (cost, or hours flat for drain), the value large and a bar under it, one colour per measure
  // (--tone). Bar = share of the day's fuel consumed (filled: against consumed, capped at 100%;
  // drain: share of the vehicles reporting fuel). The note and the bar's meaning are in the hover
  // text; the change against the day before sits under the bar. Extras in fuel.css (.xdist).
  const xPct = (k: keyof XZ) => {
    const b = k === 'drV' ? Z.liveN : Z.consL;
    const a = k === 'cons' ? Z.consL : k === 'drV' ? Z.drV : Number(Z[(k + 'L') as keyof XZ] ?? 0);
    return b ? Math.max(0, Math.min(100, Math.round((a / b) * 1000) / 10)) : 0;
  };
  const xTilesG = (
    <div className="vs-dist xdist">
      <div className="td-dist">
        {XT.map(([l, icn, g, , , v, u, sub, note, chg, sk, veh, vl]) => {
          const p = xPct(sk);
          const bar = ft(sk === 'drV' ? 'x.barVeh' : sk === 'cons' ? 'x.barAll' : 'x.barCons', {
            p: fmt(p),
          });
          return (
            <div
              key={l}
              className="td-dist__item"
              style={{
                ['--tone' as string]: XC[g] ?? '#4B5563',
                ['--vs-grad' as string]: GRAD[g],
                ['--pct' as string]: p,
              }}
              role="group"
              aria-label={[`${l} · ${xLbl(xs)}: ${v} ${u}`, vl, sub, note, bar].filter(Boolean).join(' · ')}
            >
              <span className="td-dist__icon">
                <Ic k={icn} s={22} />
              </span>
              <span className="td-dist__label">{l}</span>
              {/* an empty pill (Fuel drain) keeps its place, unseen, so the values stay level */}
              <span className="td-dist__sub" style={sub ? undefined : { visibility: 'hidden' }}>
                {sub || '—'}
              </span>
              <strong className="td-dist__pct">
                {v}
                <em>{u}</em>
              </strong>
              {/* vehicle count line (empty on the other tiles, so the bars stay level) */}
              <span className="xdv">{vl ?? ''}</span>
              {xSp(sk, veh)}
              <span className="xdc">
                <small>{ft('x.vsBefore')}</small>
                {chg}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
  const vCost = (
    <VCard
      icon={<Ic k="cost" />}
      g="grey"
      title={ft('x.title')}
      sub={ft('x.sub') + (xft ? ' · ' + ft('typeVehicles', { t: fv(xft) }) : '')}
      right={
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          {xDrain}
          {ftDd('cost-fuel', 'xft', xft)}
        </span>
      }
    >
      {xTabs}
      {xTilesG}
    </VCard>
  );

  /* Fuel Consumption by hour (design 10 Dec), all vehicles. Day choice: Last 24 hours (rolling, ends
     at the current hour) or Today (so far). Demo: each vehicle's litres for a day are spread over the
     hours with a typical driving pattern (H24P), so the totals match the tab's own daily figures. */
  const H24P = [
    0.2, 0.15, 0.1, 0.1, 0.15, 0.4, 0.9, 1.4, 1.6, 1.3, 1.1, 1.0, 1.1, 1.0, 1.0, 1.1, 1.3, 1.6, 1.5,
    1.1, 0.8, 0.6, 0.4, 0.3,
  ];
  const h24Now = new Date().getHours();
  const hh2 = (h: number) => String((h + 48) % 24).padStart(2, '0') + ':00';
  const h24W = (plate: string, hd: number) =>
    H24P[hd]! * (0.75 + ((hsh(plate + ':' + hd) >>> 3) % 50) / 100);
  /** litres of vehicle V in hour hd of the day n days ago (today: only hours up to now) */
  const hourLit = (V: FV, n: number, hd: number) => {
    if (n === 0 && hd > h24Now) return null;
    let w = 0;
    for (let h = 0; h < 24; h++) if (n > 0 || h <= h24Now) w += h24W(V.plate, h);
    return w ? ((dayRec(V, n).used || 0) * h24W(V.plate, hd)) / w : 0;
  };
  // Last 7 days (10 Dec 2026, the developer's request): the 7 full days before today (as the tab's
  // other "Last 7 days"), one point per hour of the day = that hour's litres added up over the 7 days.
  // Starts on Last 7 days (14 Dec 2026, the developer's request; was Yesterday since 11 Dec).
  // Last 30 days and Last month (16 Dec 2026, the developer's request): one point per day, as Last 7 days.
  const h24Sel = ['0', '7', 'y', '30', 'm'].includes(s.h24d ?? '') ? s.h24d! : '24';
  const h24Multi = h24Sel === '7' || h24Sel === '30' || h24Sel === 'm';
  /** the days of a multi-day choice, oldest first (day numbers: 1 = yesterday) */
  const H24_DAYS = h24Multi ? [...periodDays(h24Sel)].sort((a, b) => b - a) : [];
  const dLab = (n: number) =>
    n < 0
      ? ft('last7')
      : n === 0
        ? ft('period.today')
        : n === 1
          ? ft('period.yesterday')
          : locDate(dayStr(n));
  const slots: H24Slot[] =
    h24Multi
      ? Array.from({ length: 24 }, (_, k): H24Slot => [hh2(k), hh2(k + 1), -1, k])
      : h24Sel === '24'
      ? Array.from({ length: 24 }, (_, k): H24Slot => {
          const abs = h24Now - 23 + k;
          return [hh2(abs), hh2(abs + 1), abs < 0 ? 1 : 0, (abs + 24) % 24];
        })
      : Array.from({ length: 24 }, (_, k): H24Slot => [hh2(k), hh2(k + 1), h24Sel === 'y' ? 1 : 0, k]);
  /** the days a slot covers: its own day, or every day of a multi-day choice */
  const slotDays = (sl: H24Slot) => (sl[2] < 0 ? H24_DAYS : [sl[2]]);
  const h24L = slots.map((sl) => {
    let t: number | null = null;
    LIVE.forEach((V) =>
      slotDays(sl).forEach((n) => {
        const v = hourLit(V, n, sl[3]);
        if (v != null) t = (t ?? 0) + v;
      }),
    );
    return t as number | null;
  });
  const h24C = slots.map((sl) =>
    sum(LIVE, (V) => sum(slotDays(sl), (n) => (hourLit(V, n, sl[3]) || 0) * (V.rate || 0))),
  );
  const h24Shown = h24L.flatMap((v, k) => (v == null ? [] : [[v, k] as const]));
  const h24Tot = sum(h24Shown, (q) => q[0]);
  const h24Cost = sum(h24C, (c) => c);
  const h24Title =
    h24Sel === '7'
      ? ft('h24.last7Title')
      : h24Sel === '30'
        ? ft('period.last30')
        : h24Sel === 'm'
          ? ft('period.lastMonth')
      : h24Sel === '24'
        ? ft('h24.last24Title')
        : h24Sel === 'y'
          ? ft('period.yesterday')
          : ft('period.today');
  // Fuel Consumption & Refuelling (11 Dec 2026, the developer's approved design): this card now also
  // shows the refuels, replacing Fuel Filled vs Consumed. Refuels are the tab's fuel filling events
  // (today and yesterday have their times) in the hour they happened; Last 7 days has one point per
  // day with each day's refuelled litres. Same vehicles as the consumption (LIVE), and only while the
  // tab's event filter allows fuel filling.
  const fillOn = !F.evt || F.evt === 'fill';
  const h24NowF = new Date().getHours() + new Date().getMinutes() / 60;
  const refuelsAt = (n: number, hd: number) => {
    const out: FEv[] = [];
    if (fillOn)
      LIVE.forEach((V) =>
        eventsOf(V, n, saved).forEach((e) => {
          if (e.type === 'fill' && Math.floor(e.t) === hd && (n !== 0 || e.t <= h24NowF)) out.push(e);
        }),
      );
    return out;
  };
  const flow: FlowPt[] =
    h24Multi
      ? H24_DAYS.map((n) => {
          const fl = fillOn ? LIVE.filter((V) => (dayRec(V, n).refuelled || 0) > 0) : [];
          return {
            label: locDate(dayStr(n)),
            when: locDate(dayStr(n)),
            used: sum(LIVE, (V) => dayRec(V, n).used || 0),
            usedC: sum(LIVE, (V) => (dayRec(V, n).used || 0) * (V.rate || 0)),
            fill: sum(fl, (V) => dayRec(V, n).refuelled || 0),
            fillC: sum(fl, (V) => (dayRec(V, n).refuelled || 0) * (V.rate || 0)),
            who: fl.map((V) => V.plate),
          };
        })
      : slots.map((sl, k) => {
          const ev = refuelsAt(sl[2], sl[3]);
          return {
            label: sl[0],
            when: dLab(sl[2]) + ' · ' + sl[0] + ' – ' + sl[1],
            used: h24L[k] ?? null,
            usedC: h24C[k] || 0,
            fill: sum(ev, lit),
            fillC: sum(ev, (e) => lit(e) * (e.V.rate || 0)),
            who: [...new Set(ev.map((e) => e.V.plate))],
          };
        });
  const flowFill = sum(flow, (p) => (p.used == null ? 0 : p.fill));
  const flowFillC = sum(flow, (p) => (p.used == null ? 0 : p.fillC));
  // Vehicle counts for the third box (18 Dec 2026, the developer's request): all vehicles of the card
  // (LIVE, as its subtitle), those that consumed fuel in the shown period, those that refuelled in it.
  const h24VehCons = LIVE.filter((V) =>
    h24Multi
      ? H24_DAYS.some((n) => (dayRec(V, n).used || 0) > 0)
      : slots.some((sl) => (hourLit(V, sl[2], sl[3]) || 0) > 0),
  ).length;
  const h24VehFill = new Set(flow.flatMap((p) => (p.used == null ? [] : p.who))).size;
  const h24Cm = s.cm === 'c';
  // Five figures, two lines each (label, then value with its cost), the first widget's boxes.
  const h24St = (l: string, v: ReactNode, u: string, extra: string) => (
    <div className="h24st" title={extra ? `${l}: ${v} ${u} ${extra}` : l}>
      <span>{l}</span>
      <b>
        {v}
        {u ? (
          <>
            {' '}
            <small>{u}</small>
          </>
        ) : null}
        {extra ? (
          <>
            {' '}
            <small className="h24x">{extra}</small>
          </>
        ) : null}
      </b>
    </div>
  );
  const vH24 = (
    <VCard
      icon={<Ic k="trend" />}
      g="blue"
      // 18 Dec 2026 (the developer's request): the title without the period ("· Today"), and a plain
      // description as the subtitle, without the vehicle count and the date / time span
      title={ft('h24.title')}
      sub={ft(h24Cm ? 'h24.subSar' : 'h24.subL', { cur: currencyText() })}
      right={
        <>
          <Seg
            items={[
              ['l', ft('cf.litres')],
              ['c', currencyText()],
            ]}
            cur={h24Cm ? 'c' : 'l'}
            onPick={(v) => set({ cm: v })}
          />
          <Dd
            id="h24-day"
            cur={h24Sel}
            opts={[
              ['24', ft('h24.last24')],
              ['0', ft('period.today')],
              ['y', ft('period.yesterday')],
              ['7', ft('last7')],
              ['30', ft('last30')],
              ['m', ft('lastMonth')],
            ]}
            label={ft('h24.day')}
            icon="ddlist"
            onPick={(v) => set({ h24d: v })}
          />
        </>
      }
    >
      <div>
        {/* Three separate boxes (18 Dec 2026, the developer's request; were one shared card since 11 Dec):
            total consumed fuel with its cost, total fuel filled with its cost, then the vehicle counts
            (all vehicles · consuming · refilling). Average fuel cost, Peak hour and Off-peak hour were
            removed on 16 Dec 2026. */}
        <div className="h24sts h24s3">
          {/* 18 Dec 2026 (the developer's request): no "Total" in the names, and "-" between litres and cost (was "·") */}
          {h24St(ft('col.fuelConsumed'), litres2(h24Tot), uL(), '(' + SAR0(h24Cost) + ')')}
          {h24St(ft('h24.legRefilled'), litres2(flowFill), uL(), '(' + SAR0(flowFillC) + ')')}
          <div className="h24st h24veh">
            <span>
              {ft('h24.vehAll')} <b>{LIVE.length}</b>
            </span>
            <span>
              {ft('h24.vehCons')} <b>{h24VehCons}</b>
            </span>
            <span>
              {ft('h24.vehFill')} <b>{h24VehFill}</b>
            </span>
          </div>
        </div>
        <FlowChart
          pts={flow}
          cost={h24Cm}
          now={h24Sel === '24' ? 23 : h24Sel === '0' ? h24Now : null}
          title={h24Title}
          every={h24Sel === '7' ? 1 : h24Multi ? 7 : 3}
          day={h24Multi}
          // no "Date" X title for several days (18 Dec 2026, the developer's request); "Time (hours)" stays for one day
          xLabel={h24Multi ? undefined : ft('idle.axisHours')}
          yLabel={h24Cm ? ft('h24.axisYCost', { cur: currencyText() }) : ft('h24.axisY', { u: uL() })}
          fillName={ft('h24.endRefilled')}
        />
        {/* 18 Dec 2026 (the developer's request): the legend reads only "Fuel consumed" and "Fuel filled" (no
            "· running total"), without the Refuel (litres filled) item and without the demo note under it; the
            Fuel tab row still says "Demo data" (root CLAUDE.md §8). Grid View's copy keeps its legend. */}
        <div className="h24lg">
          <div>
            <span>
              <i className="h24lu" />
              {ft('col.fuelConsumed')}
            </span>
            <span>
              <i className="h24lf" />
              {ft('h24.legRefilled')}
            </span>
          </div>
        </div>
      </div>
    </VCard>
  );

  /* Fuel Alerts (design 10 Dec): today's fuel alerts (Fuel Filling, Theft, Drain, Max / Min
     Threshold, Sensor Disconnected) whose time has passed, newest first, in the look of the Overview
     tab's "Alerts · Today" card. Not clickable. Leakage is not an alert; Fuel High Consumption is
     one again since 16 Dec 2026 (the developer's request). */
  const FA_GRAD: Partial<Record<TKey, string>> = {
    fill: 'green',
    theft: 'red',
    drain: 'orange',
    max: 'blue',
    min: 'amber',
    high: 'amber',
    disc: 'grey',
  };
  /* Each alert's line after the plate (18 Dec 2026, the developer's request): fill "Refilled from 10 L to
     30 L", theft "Drop from 18 L to 12 L", drain "Fuel level 9% for 22 h", high consumption "Consumed 17 KMPL
     Vs 21 KMPL" (no target word, no place), max / min "Increased to 152 L (max threshold 150 L)" /
     "Decreased to 10 L (min threshold 20 L)": the tank level against the threshold that raised the alert
     (MAXP / MINP % of the tank, the rule these demo events use). */
  /* 25 Dec 2026 (fuel bug sheet row 14): the one fuel alert wording of the Alerts page and Fuel Details
     (shared/fuelAlertText.ts): levels and thresholds in L and %, whole-number %, the vehicle's own Fuel Min /
     Max Threshold rules and Fuel Drain level. */
  const faTxt = (e: FEv) => {
    const f = e.n === 0 ? e.V.ft : e.V.fy;
    const cap = e.V.cap || 0;
    const pc = (l: number | null) => (cap && l != null ? (l / cap) * 100 : 0);
    const after = e.after ?? 0;
    const p = e.pct ?? pc(e.after);
    if (e.type === 'fill' || e.type === 'theft')
      return fuelAlertText({
        kind: e.type,
        x: e.litres ?? 0,
        a: e.before ?? 0,
        b: after,
        ap: pc(e.before),
        bp: p,
      });
    if (e.type === 'drain')
      return fuelAlertText({ kind: 'drain', x: after, xp: p, y: e.V.drainMin, n: (e.hours ?? 0) * 60 });
    if (e.type === 'min')
      return fuelAlertText({ kind: 'min', x: after, xp: p, y: f.thresholdL, yp: f.threshold });
    if (e.type === 'max')
      return fuelAlertText({ kind: 'max', x: after, xp: p, y: f.maxThresholdL, yp: f.maxThreshold });
    if (e.type === 'high') {
      const d = dayRec(e.V, e.n);
      return fuelAlertText(
        highParts(e.kmpl ?? 0, minKmplOf(e.V.target, e.V.consPct), d.consumed, d.distance, e.litres ?? 0),
      );
    }
    return fuelAlertText({ kind: 'disc', x: f.levelL, xp: f.levelPct });
  };
  const faNowD = new Date();
  const faNow = faNowD.getHours() + faNowD.getMinutes() / 60;
  const faList: FEv[] = [];
  SV.forEach((V) =>
    eventsOf(V, 0, saved).forEach((e) => {
      if (FA_GRAD[e.type] && e.time !== '—' && e.t <= faNow) faList.push(e);
    }),
  );
  faList.sort((a, b) => b.t - a.t);
  const vAlerts = (
    <VCard
      icon={<Ic k="bell" />}
      g="red"
      title={ft('fa.title')}
      sub={ft('fa.sub')}
      right={
        faList.length ? (
          <span className="falc" title={ft('fa.count', { n: faList.length })}>
            {faList.length}
          </span>
        ) : null
      }
    >
      <div className="fal">
        <div className="fals">
          {faList.length ? (
            faList.map((e) => (
              <div className="fali" key={e.id}>
                <span className="ft" style={{ background: GRAD[FA_GRAD[e.type]!] }}>
                  <Ic k={T[e.type].icon} s={16} />
                </span>
                <span className="fm">
                  <b title={evName(e.type, T[e.type].name)}>{evName(e.type, T[e.type].name)}</b>
                  {/* 18 Dec 2026 (the developer's request): the hover shows only the line itself (no place) */}
                  <span title={e.V.plate + ' - ' + faTxt(e)}>
                    {e.V.plate} - {faTxt(e)}
                  </span>
                </span>
                <span className="fw">
                  <Ic k="clock" s={12} />
                  {thWhen(e)}
                </span>
              </div>
            ))
          ) : (
            <div className="empty">{ft('fa.none')}</div>
          )}
        </div>
      </div>
    </VCard>
  );

  /* Fuel Alert Summary (10 Dec 2026, the developer's request; not in the design): the Overview tab's
     Alert Summary table (same markup and look, `.vs-alerts .td-heat` in dash.css) with only the fuel
     alerts of the Fuel Alerts card (FA_GRAD), counted over the vehicles with a fuel sensor for
     Yesterday, Last 7 days and Last 30 days. Since 25 Dec 2026 (bug sheet row 22) Last 7 / 30 days are the
     7 / 30 full days before today (today not included), the days of "Last 7 Days" on the tab's other
     cards; they included today so far + the 6 / 29 days before. Demo events. */
  // P-0200 (31 Dec 2026, the developer's request): a Today column first (today so far: alerts up to now)
  const ASUM_PERIODS: [string, number, number][] = [
    [ft('period.today'), 0, 0],
    [ft('period.yesterday'), 1, 1],
    [ft('last7'), 1, 7],
    [ft('asum.last30'), 1, 30],
  ];
  const asumKeys = Object.keys(FA_GRAD) as TKey[];
  const asumDay = new Map<number, Partial<Record<TKey, number>>>();
  const asumOn = (n: number) => {
    let c = asumDay.get(n);
    if (!c) {
      const m: Partial<Record<TKey, number>> = {};
      SV.forEach((V) =>
        eventsOf(V, n, saved).forEach((e) => {
          if (!FA_GRAD[e.type]) return;
          if (n === 0 && (e.time === '—' || e.t > faNow)) return;
          m[e.type] = (m[e.type] ?? 0) + 1;
        }),
      );
      asumDay.set(n, (c = m));
    }
    return c;
  };
  const asumRows = asumKeys.map((k) => ({
    k,
    values: ASUM_PERIODS.map(([, a, b]) => {
      let t = 0;
      for (let n = a; n <= b; n++) t += asumOn(n)[k] ?? 0;
      return t;
    }),
  }));
  const asumMax = ASUM_PERIODS.map((_, i) => Math.max(...asumRows.map((r) => r.values[i]!)));
  const asumTot = ASUM_PERIODS.map((_, i) => asumRows.reduce((t, r) => t + r.values[i]!, 0));
  const vAlertSum = (
    <VCard
      icon={<Ic k="bell" />}
      g="red"
      title={ft('asum.title')}
      sub={ft('asum.sub')}
    >
      <div className="vs-alerts fas">
        <div className="td-heat-scroll">
          <table className="td-table td-heat">
            <thead>
              <tr>
                <th>{ft('asum.category')}</th>
                {ASUM_PERIODS.map(([p]) => (
                  <th key={p} className="num">
                    <span className="th-icon">
                      <Icon name="CalendarDays" size={13} />
                      {p}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {/* each row's cells take its alert's own colour (the icon's), not the Overview's colour by position */}
              {asumRows.map((r) => (
                <tr key={r.k} style={{ ['--vs-hc' as string]: T[r.k].hue }}>
                  <td>
                    <span
                      className="td-heat__cat"
                      title={evName(r.k, T[r.k].name)}
                      style={{ ['--tone' as string]: T[r.k].hue }}
                    >
                      <Ic k={T[r.k].icon} s={15} />
                      <span>{evName(r.k, T[r.k].name)}</span>
                    </span>
                  </td>
                  {r.values.map((v, i) => (
                    <td key={i} className="num td-heat__td">
                      <span
                        className="td-heat__cell"
                        title={`${evName(r.k, T[r.k].name)} · ${ASUM_PERIODS[i]![0]}: ${v}`}
                        style={{
                          ['--heat' as string]: asumMax[i]
                            ? (0.25 + 0.75 * (v / asumMax[i]!)).toFixed(2)
                            : 0,
                        }}
                      >
                        {fmt(v)}
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>{ft('asum.total')}</td>
                {asumTot.map((t, i) => (
                  <td key={i} className="num td-total">
                    {fmt(t)}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </VCard>
  );

  return {
    kpis,
    vLoss,
    vLive,
    vCost,
    vAlerts,
    vH24,
    vConsumption,
    vPerf,
    vOdo,
    vBreak,
    vBands,
    vAlertSum,
    vIdle,
    vTheft,
    vDrain,
    vTopTheft,
    vTopDrain,
    vTopIdle,
    vTopCons,
    vFill,
    vTopFill,
    fullPanel,
    drill,
  };
}

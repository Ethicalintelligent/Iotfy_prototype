// IT-0089. Dashboard Fuel tab: everything on the tab, worked out for one period (the design's
// `view(range)`), as React with the design's markup. Calculations are the design's, unchanged.
import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { SAR, SAR0, dayStr, hhmm, hsh } from '../../shared/fuel';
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
  buildVehicles,
  ftCol,
  ftyCol,
  fmt,
  gr,
  grPair,
  idleShare,
  inStep,
  ktile,
  leakShare,
  lit,
  overlap,
  periodBefore,
  PERIODS,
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
  HBars,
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
import { Icon } from '../../smart-track/kit';
import { CarouselWidget, type CarouselItem, type WidgetHead } from '../widgets';

/** Periods of the Fuel Theft / Drain / Idle cards and their Top 10 cards: no Today (10 Dec 2026). */
const PERIODS6 = PERIODS.filter(([k]) => k !== 't');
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
  fullPanel: ReactNode;
  drill: ReactNode;
}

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
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

interface OdoStep {
  label: string;
  bold: boolean;
  fl: number;
  flC: number;
  km: number;
}
/** Fuel vs Odometer chart (design 9 Dec 16:01): fuel filled (green, litres, left axis) and odometer
 *  distance (teal, km, right axis) per step; one invisible column per step carries the hover box. */
function OdoChart({ steps }: { steps: OdoStep[] }) {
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
  const OW = 480;
  const OH = 220;
  const oPL = 34;
  const oPR = 40;
  const oPT = 10;
  const oPB = 22;
  const oN = steps.length;
  const oSW = (OW - oPL - oPR) / Math.max(1, oN);
  const oBW = Math.min(18, oSW * 0.32);
  const oGap = 2;
  const oYL = (v: number) => r1(OH - oPB - (v / (oLs * 4)) * (OH - oPT - oPB));
  const oYK = (v: number) => r1(OH - oPB - (v / (oKs * 4)) * (OH - oPT - oPB));
  const oXc = (i: number) => r1(oPL + oSW * (i + 0.5));
  const oFG = grPair('#0B9467');
  const oKG = grPair('#2B98A5');
  const OKC = '#0E7490';
  const flMax = Math.max(...steps.map((x) => x.fl), 1);
  const kmMax = Math.max(...steps.map((x) => x.km), 1);
  const oFill = sum(steps, (b) => b.fl);
  const html = (b: OdoStep) => (
    <div className="ct2">
      <div className="ctt">
        <span>Filled</span>
        <span className="ctb">
          <i
            style={{
              width: `${oFill ? Math.max(b.fl ? 3 : 0, (b.fl / flMax) * 100) : 0}%`,
              background: gr('#0B9467', 0),
            }}
          />
        </span>
        <b>{fmt(r1(b.fl))} L</b>
        <em>{SAR0(b.flC)}</em>
      </div>
      <div className="ctt">
        <span>Odometer</span>
        <span className="ctb">
          <i
            style={{
              width: `${Math.max(b.km ? 3 : 0, (b.km / kmMax) * 100)}%`,
              background: gr('#2B98A5', 0),
            }}
          />
        </span>
        <b>{fmt(Math.round(b.km))} km</b>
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
        aria-label="Fuel filled (green bars, litres, left axis) and odometer distance (teal bars, km, right axis) per step"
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
              className="odt"
              style={{ fill: '#0B7A55' }}
            >
              {fmt(oLs * i)}
            </text>
            <text x={OW - oPR + 5} y={oYL(oLs * i) + 3} className="odt" style={{ fill: OKC }}>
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
              y={OH - 6}
              textAnchor="middle"
              className="odt"
              style={b.bold ? { fontWeight: 700, fill: '#0B1B2B' } : undefined}
            >
              {b.label}
            </text>
          </Fragment>
        ))}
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
/** Fuel Consumption by hour (design 10 Dec): smooth green area line, one hover column per hour with
 *  a dashed line, a dot and the one-line tooltip; "Now" at the right end or on today's current hour. */
function H24Chart({
  slots,
  vals,
  costs,
  sel,
  now,
  dLab,
  title,
  total,
}: {
  slots: H24Slot[];
  vals: (number | null)[];
  costs: number[];
  sel: string;
  now: number;
  dLab: (n: number) => string;
  title: string;
  total: number;
}) {
  const [tip, setTip] = useState<TipAt>(null);
  useEffect(() => {
    if (!tip) return;
    const hide = () => setTip(null);
    document.addEventListener('scroll', hide, true);
    return () => document.removeEventListener('scroll', hide, true);
  }, [tip]);
  const W = 680;
  const H = 300;
  const L = 40;
  const R = 16;
  const T = 16;
  const B = 30;
  const iw = W - L - R;
  const ih = H - T - B;
  const shown = vals.flatMap((v, k) => (v == null ? [] : [[v, k] as const]));
  const mx = Math.max(1, ...shown.map((q) => q[0]));
  const step = nice(mx, 4);
  const top = step * Math.max(1, Math.ceil((mx * 1.08) / step));
  // Last 24 hours (10 Dec 2026, the developer's requests): the last point is labelled with its own hour
  // (e.g. "18:00" at 18:17 or 18:45) and marked "Now" by a dashed line with the word at its top, so the
  // line runs to the chart's right edge (no empty strip after it).
  const span = 23;
  const xk = (k: number) => L + (iw * k) / span;
  const y = (v: number) => T + ih - (ih * v) / top;
  const pts = shown.map(([v, k]) => [xk(k), y(v)] as const);
  const path = pts
    .map((p, i) => {
      if (!i) return 'M' + p[0].toFixed(1) + ' ' + p[1].toFixed(1);
      const q = pts[i - 1]!;
      const c = (p[0] - q[0]) / 2;
      return (
        'C' +
        (q[0] + c).toFixed(1) +
        ' ' +
        q[1].toFixed(1) +
        ' ' +
        (p[0] - c).toFixed(1) +
        ' ' +
        p[1].toFixed(1) +
        ' ' +
        p[0].toFixed(1) +
        ' ' +
        p[1].toFixed(1)
      );
    })
    .join(' ');
  const lastP = pts[pts.length - 1] ?? ([L, T + ih] as const);
  const area = pts.length
    ? path +
      ' L' +
      lastP[0].toFixed(1) +
      ' ' +
      (T + ih) +
      ' L' +
      pts[0]![0].toFixed(1) +
      ' ' +
      (T + ih) +
      ' Z'
    : '';
  const grid: number[] = [];
  for (let v = 0; v <= top + 1e-9; v += step) grid.push(v);
  return (
    <>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        role="img"
        aria-label={`Fuel consumed per hour, ${title}: ${fmt(r1(total))} litres`}
        style={{ display: 'block', overflow: 'visible' }}
      >
        <defs>
          <linearGradient id="h24g" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#009863" stopOpacity=".32" />
            <stop offset="1" stopColor="#009863" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="h24s" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#14A774" />
            <stop offset="1" stopColor="#00704A" />
          </linearGradient>
        </defs>
        {grid.map((v) => (
          <Fragment key={'g' + v}>
            <line
              x1={L}
              x2={W - R}
              y1={y(v).toFixed(1)}
              y2={y(v).toFixed(1)}
              stroke="#EEF0F2"
              strokeWidth="1"
            />
            <text x={L - 8} y={(y(v) + 4).toFixed(1)} textAnchor="end" fontSize="12" fill="#6B7685">
              {fmt(r1(v))}
            </text>
          </Fragment>
        ))}
        {[0, 3, 6, 9, 12, 15, 18, 21].map((k) => (
          <text
            key={'x' + k}
            x={xk(k).toFixed(1)}
            y={H - 8}
            textAnchor="middle"
            fontSize="12"
            fill="#6B7685"
          >
            {slots[k]![0]}
          </text>
        ))}
        {sel === '24' ? (
          <>
            <text x={xk(23).toFixed(1)} y={H - 8} textAnchor="end" fontSize="12" fill="#6B7685">
              {slots[23]![0]}
            </text>
            <line
              x1={xk(23).toFixed(1)}
              x2={xk(23).toFixed(1)}
              y1={T}
              y2={T + ih}
              stroke="#C3C9D2"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            <text
              x={(xk(23) - 6).toFixed(1)}
              y={T + 12}
              textAnchor="end"
              fontSize="11"
              fontWeight="700"
              fill="#4B5563"
            >
              Now
            </text>
          </>
        ) : (
          <text x={xk(23).toFixed(1)} y={H - 8} textAnchor="end" fontSize="12" fill="#6B7685">
            23:00
          </text>
        )}
        {sel === '0' && now < 23 && (
          <>
            <line
              x1={xk(now).toFixed(1)}
              x2={xk(now).toFixed(1)}
              y1={T}
              y2={T + ih}
              stroke="#C3C9D2"
              strokeWidth="1"
            />
            <text
              x={(xk(now) + 6).toFixed(1)}
              y={T + 12}
              fontSize="11"
              fontWeight="700"
              fill="#4B5563"
            >
              Now
            </text>
          </>
        )}
        {area && (
          <>
            <path d={area} fill="url(#h24g)" />
            <path
              d={path}
              fill="none"
              stroke="url(#h24s)"
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </>
        )}
        {pts.length > 0 && (
          <circle
            cx={lastP[0].toFixed(1)}
            cy={lastP[1].toFixed(1)}
            r="4.5"
            fill="#009863"
            stroke="#fff"
            strokeWidth="2"
          />
        )}
        {shown.map(([v, k]) => {
          const w = iw / span;
          const x0 = Math.max(L, xk(k) - w / 2);
          const x1 = Math.min(W - R, xk(k) + w / 2);
          const sl = slots[k]!;
          const html = (
            <div className="ct1r">
              <span>
                {dLab(sl[2])} · {sl[0]} – {sl[1]}
              </span>
              <b>{fmt(r1(v))} L</b>
              <em>{SAR0(costs[k]!)}</em>
            </div>
          );
          return (
            <g
              key={'h' + k}
              className="h24h"
              onMouseEnter={(e) => {
                const dot = (e.currentTarget as SVGGElement).querySelector('circle');
                setTip({ el: (dot ?? e.currentTarget) as unknown as HTMLElement, html });
              }}
              onMouseLeave={() => setTip(null)}
            >
              <rect
                x={x0.toFixed(1)}
                y={T}
                width={(x1 - x0).toFixed(1)}
                height={ih}
                fill="transparent"
              />
              <line
                x1={xk(k).toFixed(1)}
                x2={xk(k).toFixed(1)}
                y1={T}
                y2={T + ih}
                stroke="#9AA4B2"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <circle
                cx={xk(k).toFixed(1)}
                cy={y(v).toFixed(1)}
                r="5"
                fill="#009863"
                stroke="#fff"
                strokeWidth="2"
              />
            </g>
          );
        })}
      </svg>
      <CTip at={tip} />
    </>
  );
}

export function computeView(range: string, x: Ctx): View {
  const { s, set, saved, model } = x;
  const { dayRec, eventsOf } = model;
  const F = s.f;
  const ALL = buildVehicles(x.fleet, x.fuel, x.costOf, range === 't');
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
  const consL = r1(sum(LIVE, (V) => tot(V, 'consumed')));
  const distT = sum(LIVE, (V) => tot(V, 'distance'));
  const lossL = sum(byT.theft, lit);
  const leakL = sum(byT.leak, lit);
  const leakC = sum(byT.leak, (e) => lit(e) * e.V.rate);
  const consC = sum(LIVE, (V) => tot(V, 'consumed') * V.rate);
  const lossC = sum(byT.theft, (e) => lit(e) * e.V.rate);
  const vOpen = (p: string) => () => x.open(p);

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
  const yC = r1(sum(kLIVE, (V) => tot(V, 'consumed')));
  interface KD {
    consL: number;
    fillL: number;
    fillC: number;
    consC: number;
    theftL: number;
    lostC: number;
  }
  const kYest: KD = {
    consL: yC,
    fillL: sum(kFl, lit),
    fillC: sum(kFl, (e) => lit(e) * e.V.rate),
    consC: sum(kLIVE, (V) => tot(V, 'consumed') * V.rate),
    theftL: sum(kTh, lit),
    // Design 10 Dec: fuel lost is theft only (leakage is no longer counted).
    lostC: sum(kTh, (e) => lit(e) * e.V.rate),
  };
  // Today so far: the live records Grid View uses.
  const TL = kLIVE.map((V) => ({ V, t: V.ft }));
  const td = (fn: (q: (typeof TL)[number]) => number) => sum(TL, fn);
  const tdCons = r1(td((q) => q.t.consumed));
  const kToday: KD = {
    consL: tdCons,
    fillL: td((q) => q.t.refuel),
    fillC: td((q) => q.t.refuel * q.V.rate),
    consC: td((q) => q.t.consumed * q.V.rate),
    theftL: td((q) => q.t.theft),
    lostC: td((q) => q.t.theft * q.V.rate),
  };
  type Cell = [ReactNode, string, ReactNode, string?];
  const KC = ({ when, c }: { when: string; c: Cell }) => (
    <div className="kdc">
      <span className="kdw">{when}</span>
      <div className="kdv">
        <span className="kv">{c[0]}</span>
        <span className="ku">{c[1]}</span>
      </div>
      {c[2] ? (
        <div className="ks kd3" style={c[3] ? { color: c[3] } : undefined}>
          {c[2]}
        </div>
      ) : null}
    </div>
  );
  const K2 = (label: string, icon: string, hue: string, tip: string, cell: (d: KD) => Cell) => (
    <div className="k" key={label} title={tip}>
      <div className="kh">
        <span className="kic" style={{ background: ktile(hue) }}>
          <Ic k={icon} s={18} />
        </span>
        <span className="kl w2">{label}</span>
      </div>
      <div className="kd">
        <KC when="Today" c={cell(kToday)} />
        <KC when="Yesterday" c={cell(kYest)} />
      </div>
    </div>
  );
  const kN = (t: string) => VS.filter((V) => V.sensed && (!t || V.fuelType === t)).length;
  const ftDd = (id: string, key: 'kft' | 'lft' | 'cft' | 'vft' | 'xft', cur: string) => {
    // Design 10 Dec: one fuel type ("Fuel"), so the fuel type choice shows only with two or more.
    if (kTypes.length < 2) return null;
    const opts: Opt[] = [['', 'All fuel types', kN('')], ...kTypes.map((t): Opt => [t, t, kN(t)])];
    return (
      <Dd
        id={id}
        cur={cur}
        opts={opts}
        label="Fuel type"
        icon="fuel"
        onPick={(v) => set({ [key]: v || '' })}
      />
    );
  };
  const ddl = (id: string, key: 'cp' | 'pp' | 'lp' | 'op', cur: string) => (
    <Dd id={id} cur={cur} onPick={(v) => set({ [key]: v })} />
  );
  const kpis = (
    <section className="kps" aria-label="Today and yesterday">
      <div className="kph">
        <span className="kpd">
          <Ic k="cal" s={13} />
        </span>
        <b>Today</b>
        <span>{dayStr(0)} · so far</span>
        <span className="kvs">vs</span>
        <b>Yesterday</b>
        <span>{dayStr(1)} · full day</span>
        <span className="kftl">{ftDd('kpi-fuel', 'kft', kft)}</span>
      </div>
      <div className="kpis">
        {K2(
          'Vehicles with Fuel Sensors',
          'car',
          '#0B1B2B',
          'Vehicles fitted with a fuel level sensor',
          () => [String(kSV.length), `of ${kVS.length}`, ''],
        )}
        {K2(
          'Total Fuel Consumed',
          'fuel',
          '#0363FF',
          'Litres used today so far and yesterday by vehicles with a fuel sensor, and their cost (litres × each vehicle’s fuel price per litre)',
          (d) => [
            fmt(d.consL),
            'L',
            <>
              <b className="kcost">{SAR0(d.consC)}</b>
            </>,
          ],
        )}
        {K2(
          'Total Fuel Filled',
          'refuel',
          '#0B9467',
          'Litres added at fuel filling events, and their cost, today so far and yesterday',
          (d) => [
            fmt(d.fillL),
            'L',
            <>
              <b className="kcost">{SAR0(d.fillC)}</b>
            </>,
          ],
        )}
        {K2(
          'Total Fuel Lost',
          'theft',
          '#E1181B',
          'Litres lost to fuel theft (sudden drop while parked or stopped). Drain is not a loss: it is the level staying flat after reaching the low fuel threshold',
          // 10 Dec 2026: the value line already gives the litres; the line under it is the cost only,
          // as on the other cards (red while fuel was stolen)
          (d) => [
            fmt(r1(d.theftL)),
            'L',
            <>
              <b className="kcost" style={d.theftL ? { color: '#C21416' } : undefined}>
                {SAR0(d.lostC)}
              </b>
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
     not an alert: Fuel Consumption High stays out of the alert lists (the developer's request, 9 Dec). */
  const hcOf = (V: FV, n: number) => {
    const f = n === 0 ? V.ft : V.fy;
    const d = dayRec(V, n);
    if (f.noData || !d.kmpl || d.kmpl >= V.target * 0.82) return null;
    return { t: n === 0 ? 11.5 : 18.5, n, l: r1(d.consumed - d.distance / V.target) };
  };
  const lft = kTypes.includes(s.lft) ? s.lft : '';
  const lTypes = lft ? [lft] : kTypes;
  const lSV = SV.filter((V) => !lft || V.fuelType === lft);
  const lLIVE = lSV.filter((V) => !V.f.noData);
  const lsIdle = (V: FV) => {
    const f = V.f;
    return (
      (f.consumed ? Math.min(0.3, (f.idleL || 0) / f.consumed) : 0.06 + (V.h % 8) / 100) || 0.08
    );
  };
  const LS: ['th' | 'id' | 'hc', string, string][] = [
    ['th', 'theft', 'Fuel theft'],
    ['id', 'idle', 'Idle fuel'],
    ['hc', 'high', 'High consumption'],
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
      lsEv.hc.add(e.V.plate + '|' + e.n + '|' + e.t);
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
    thE.forEach((e) => lsEv.th.add(e.V.plate + '|' + e.n + '|' + e.t));

    return {
      ...b,
      by,
      th: r1(sum(thE, lit)),
      thC: sum(thE, (e) => lit(e) * e.V.rate),
      id: r1(sum(idV, (q) => q.l)),
      hc: r1(sum(hcE, (e) => e.l)),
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
        (V) => r1(tot(V, 'consumed') * lsIdle(V)),
      ),
    };
  });
  const lsT = {
    th: r1(sum(lsBk, (b) => b.th)),
    id: r1(sum(lLIVE, (V) => r1(tot(V, 'consumed') * lsIdle(V)))),
    hc: r1(sum(lsBk, (b) => b.hc)),
    drH: r1(sum(lsBk, (b) => b.drH)),
    cost: sum(lsBk, (b) => b.cost),
  };
  const lsDrN = new Set(lsBk.flatMap((b) => b.drP)).size;
  const vs = (n: number) => plural(n, 'vehicle');
  const lsTot = lsT.th + lsT.id + lsT.hc;
  const pct = (v: number) => (lsTot ? Math.round((v / lsTot) * 100) : 0);
  const lsSegs: DSeg[] = LS.flatMap(([k, m, l]) =>
    lTypes.map((t) => ({
      l: `${l} · ${t}`,
      v: lsBy[t]![k],
      c: ftCol(m, t),
      t: `${l} · ${t}: ${fmt(r1(lsBy[t]![k]))} L (${pct(lsBy[t]![k])}%)`,
    })),
  );
  const lsPie = lsTot ? (
    <Donut segs={lsSegs} big={fmt(Math.round(lsTot))} small="litres lost" px={172} lab />
  ) : (
    <div className="empty">No fuel lost or wasted in this range.</div>
  );
  const lsIdV = lLIVE.filter((V) => r1(tot(V, 'consumed') * lsIdle(V)) > 0);
  const lsVN = (set_: Set<string>) => new Set([...set_].map((q) => q.split('|')[0])).size;
  const lsMeta: Record<string, [string, string, string]> = {
    th: ['theft', 'red', vs(lsVN(lsEv.th)) + ' with theft'],
    id: ['pulse', 'violet', vs(lsIdV.length) + ' idling'],
    hc: ['high', 'amber', vs(lsVN(lsEv.hc)) + ' over target'],
  };
  const lsKey = LS.map(([k, m, l]) => {
    const [icn, g, how] = lsMeta[k]!;
    const tv = lsT[k] || 0;
    return (
      <div className="lzt" key={k}>
        <span className="lzi" style={{ background: GRAD[g] }}>
          <Ic k={icn} s={15} />
        </span>
        <span className="lzn">
          {l}
          <em>{how}</em>
        </span>
        <span className="lzv">
          <span>
            {fmt(r1(tv))}
            <small>L</small>
          </span>
          <span className="lzp">{pct(tv)}%</span>
        </span>
        {lTypes.length > 1 && (
          <div className="lzb">
            <div
              className="lzbt"
              title={`${l}: ${lTypes.map((t) => t + ' ' + fmt(r1(lsBy[t]![k])) + ' L').join(' · ')}`}
            >
              {lTypes.map((t) => (
                <i
                  key={t}
                  style={{ flex: `${lsBy[t]![k] || 0} 1 0`, background: gr(ftCol(m, t)) }}
                />
              ))}
            </div>
            <div className="lzbl">
              {lTypes.map((t) => (
                <span key={t}>
                  <span className="lsd" style={{ background: gr(ftCol(m, t)) }} />
                  {t} <b>{fmt(r1(lsBy[t]![k]))} L</b>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  });
  const lsFoot = (
    <div className="lzf">
      <div className="lzfc">
        <span className="lzi" style={{ background: GRAD.orange }}>
          <Ic k="drain" s={14} />
        </span>
        <div>
          <span>Fuel drain · no fuel lost, not in the pie</span>
          <b>
            {vs(lsDrN)} · {fmt(lsT.drH)} h flat
          </b>
        </div>
      </div>
      <div className="lzfc lzx">
        <span className="lzi" style={{ background: GRAD.red }}>
          <Ic k="fuel" s={14} />
        </span>
        <div>
          <span>Total lost or wasted</span>
          <b>{fmt(r1(lsTot))} L</b>
        </div>
      </div>
    </div>
  );
  const vLoss = (
    <VCard
      icon={<Ic k="theft" />}
      g="red"
      title="Fuel Theft, Idle & Drain"
      sub={
        'Share of fuel lost or wasted, litres · ' +
        rangeLabel +
        (lft ? ' · ' + lft + ' vehicles' : '')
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
        <div className="lzk">{lsKey}</div>
      </div>
      {lsFoot}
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
      if (o) o.cons += tot(V, 'consumed', b.days) * shareOfUse(b);
    });
    return {
      ...b,
      by,
      fill: sum(kTypes, (t) => by[t]!.fill),
      cons: sum(kTypes, (t) => by[t]!.cons),
    };
  });
  const ftBarC = (b: (typeof bkvT)[number], k: 'fill' | 'cons', m: string, label: string): Bar => ({
    v: b[k],
    tip:
      `${b.name || b.label} · ${label}: ${fmt(r1(b[k]))} L` +
      (kTypes.length > 1
        ? ` (${kTypes.map((t) => t + ' ' + fmt(r1(b.by[t]![k])) + ' L').join(' · ')})`
        : ''),
    segs: kTypes.map((t) => ({ v: b.by[t]![k], c: ftCol(m, t) })),
  });
  const actChart = (
    <BarChart
      groups={bkvT.map((b) => ({
        label: b.label,
        bold: b.bold,
        bars: [
          ftBarC(b, 'fill', 'fill', 'Fuel filled'),
          ftBarC(b, 'cons', 'cons', 'Fuel consumed'),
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
      cons: r1(tot(V, 'consumed')),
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
        { h: 'Vehicle' },
        {
          h:
            range === 't'
              ? 'Tank level today, 00:00 to 12:00'
              : yOnly
                ? 'Tank level yesterday, 00:00 to 24:00'
                : 'Filled vs consumed',
        },
        { h: 'Fuel filled', r: true },
        { h: 'Fuel consumed', r: true },
        { h: 'Fuel cost', r: true },
        { h: 'Fillings', r: true },
        { h: 'Last filling' },
        { h: 'Level now' },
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
            fmt(r.fill) + ' L',
            fmt(r.cons) + ' L',
            <Rate V={r.V}>{SAR(r.cons * r.V.rate)}</Rate>,
            r.fills,
            r.last ? `${r.last.date}, ${r.last.time}` : <Mu />,
            <LvBar V={r.V} />,
          ],
        };
      })}
      empty="No vehicles match this view."
    />
  );

  /* 5. Fuel consumption analysis (View all of Fuel Filled vs Consumed) */
  const prevCons = r1(sum(LIVE, (V) => tot(V, 'consumed', prevNs)));
  const chg = prevCons ? Math.round(((consL - prevCons) / prevCons) * 100) : 0;
  const vehDays = LIVE.length * len;
  const dims: Record<string, (V: FV) => string> = {
    veh: (V) => V.plate,
    drv: (V) => V.driver,
    grp: (V) => V.group,
    fuel: (V) => V.fuelType,
    rgn: (V) => V.region,
  };
  const agg: Record<string, { k: string; c: number; d: number; n: number; m: number }> = {};
  LIVE.forEach((V) => {
    const k = (dims[s.cby] ?? dims.veh!)(V);
    const a = (agg[k] = agg[k] || { k, c: 0, d: 0, n: 0, m: 0 });
    a.c += tot(V, 'consumed');
    a.d += tot(V, 'distance');
    a.m += tot(V, 'consumed') * V.rate;
    a.n++;
  });
  const aggL = Object.values(agg).sort((a, b) => b.c - a.c);
  const aggMax = aggL.length ? aggL[0]!.c : 1;
  const CBY: Record<string, string> = {
    veh: 'Vehicle',
    drv: 'Driver',
    grp: 'Vehicle group',
    fuel: 'Fuel type',
    rgn: 'Region',
  };
  const consumption = (
    <Card
      icon={<Ic k="trend" />}
      g="blue"
      title="Fuel Consumption & Refuelling"
      sub={'Fuel filled vs consumed, trend and breakdown · ' + rangeLabel}
    >
      <Stats
        list={[
          [
            range === 't' ? 'Average per vehicle so far' : 'Average per vehicle per day',
            fmt(r1(consL / (vehDays || 1))) + ' L',
          ],
          ['Fuel consumption per 100 km', fmt(r1((consL / (distT || 1)) * 100)) + ' L'],
          ['Fuel cost per 100 km', SAR((consC / (distT || 1)) * 100)],
          range === 't'
            ? [
                `of yesterday’s full-day use (${fmt(prevCons)} L)`,
                Math.round((consL / (prevCons || 1)) * 100) + '%',
                '',
              ]
            : [
                prevNs.length
                  ? `vs previous ${range === 'm' ? 'month' : plural(len, 'day')} (${fmt(prevCons)} L)`
                  : 'vs previous period',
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
              Fuel filled vs consumed
            </span>
            {ddl('pop-cons', 'pp', range)}
          </div>
          <div className="lsl">
            <FtLegend
              groups={[
                [
                  'fill',
                  'Fuel filled',
                  kTypes.map((t): [string, number] => [t, sum(bkvT, (b) => b.by[t]!.fill)]),
                ],
                [
                  'cons',
                  'Fuel consumed',
                  kTypes.map((t): [string, number] => [t, sum(bkvT, (b) => b.by[t]!.cons)]),
                ],
              ]}
            />
          </div>
          {actChart}
          <span className="ks">Litres {stepText(range)}</span>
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
              Fuel consumption comparison
            </span>
            <Seg
              items={[
                ['veh', 'Vehicle'],
                ['drv', 'Driver'],
                ['grp', 'Vehicle group'],
                ['rgn', 'Region'],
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
            <span>Litres consumed</span>
            <span style={{ textAlign: 'right' }}>L · L/100 km · cost</span>
          </div>
          {aggL.length ? (
            aggL.slice(0, 10).map((a) => (
              <div
                key={a.k}
                className="hb"
                {...(s.cby === 'veh'
                  ? {
                      onClick: vOpen(a.k),
                      title: `Open fuel details for ${a.k}`,
                      style: { cursor: 'pointer' },
                    }
                  : {})}
              >
                <span className="tr" style={{ fontSize: 11, fontWeight: 700 }}>
                  {a.k}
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
                    textAlign: 'right',
                    fontSize: 11,
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {fmt(r1(a.c))} L{' '}
                  <span className="mu" style={{ fontWeight: 500 }}>
                    · {fmt(r1((a.c / (a.d || 1)) * 100))} · {SAR0(a.m)}
                  </span>
                </span>
              </div>
            ))
          ) : (
            <div className="empty">No consumption in this range.</div>
          )}
        </div>
      </div>
      <div
        style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginTop: 4 }}
      >
        <span className="ct" style={{ fontSize: 12 }}>
          Vehicle-wise fuel activity
        </span>
        <Seg
          items={[
            ['all', 'All'],
            ['fill', 'Filled'],
            ['theft', 'Theft'],
            ['leak', 'Leakage'],
            ['drain', 'Drain'],
            ['low', 'Low level'],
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
    const c = r1(tot(V, 'consumed'));
    const d = tot(V, 'distance');
    return { V, c, d, per100: r1((c / (d || 1)) * 100), kmpl: r1(d / (c || 1)) };
  }).filter((p) => p.c > 0);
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
  const perfV = s.perf || 'best';
  const pList =
    perfV === 'best'
      ? effL
      : perfV === 'worst'
        ? effL.slice().reverse()
        : effL.slice().sort((a, b) => b.c - a.c);
  const efficient = (
    <Card
      icon={<Ic k="leaf" />}
      g="green"
      title="Vehicle Fuel Performance"
      sub={
        'Most and least efficient vehicles against their Mileage target, and the biggest consumers · ' +
        rangeLabel
      }
      right={
        <Seg
          items={[
            ['best', 'Most efficient'],
            ['worst', 'Least efficient'],
            ['cons', 'Highest consumption'],
          ]}
          cur={perfV}
          onPick={(v) => set({ perf: v })}
        />
      }
    >
      <Stats
        list={[
          ['Best performing vehicle', best ? `${best.V.plate} · ${best.ach}%` : '—', '#E6F5EF'],
          [
            'Lowest performing vehicle',
            worst ? `${worst.V.plate} · ${worst.ach}%` : '—',
            '#FFF0E8',
          ],
          ['Fleet average mileage', fmt(fleetMil) + ' km/L'],
          ['Vehicles meeting mileage target', meet],
          ['Vehicles below mileage target', effL.length - meet],
        ]}
      />
      <DTable
        cols={[
          { h: 'Rank' },
          { h: 'Vehicle number' },
          { h: 'Vehicle name' },
          { h: 'Driver' },
          { h: 'Distance', r: true },
          { h: 'Fuel consumed', r: true },
          { h: 'Fuel cost', r: true },
          { h: 'L/100 km', r: true },
          { h: 'Actual mileage', r: true },
          { h: 'Mileage target', r: true },
          { h: 'Difference', r: true },
          { h: 'Achievement' },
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
            p.V.name,
            p.V.driver,
            fmt(p.d) + ' km',
            perfV === 'cons' ? <b>{fmt(p.c)} L</b> : fmt(p.c) + ' L',
            <Rate V={p.V}>{SAR(p.c * p.V.rate)}</Rate>,
            fmt(p.per100),
            <b>{fmt(p.kmpl)} km/L</b>,
            fmt(p.V.target) + ' km/L',
            <span style={{ color: p.diff >= 0 ? '#0B7A55' : '#C2410C', fontWeight: 700 }}>
              {p.diff >= 0 ? '+' : ''}
              {fmt(p.diff)}
            </span>,
            <Pill t={p.ach + '%'} tone={p.ach >= 100 ? 'green' : p.ach >= 90 ? 'amber' : 'red'} />,
          ],
        }))}
        empty="No vehicles with fuel used in this range."
      />
    </Card>
  );

  /* Idle fuel: fuel burnt with the engine on and the vehicle not moving */
  const idleRows = LIVE.map((V) => {
    const f = V.f;
    const sh = f.consumed
      ? Math.min(0.3, (f.idleL || 0) / f.consumed)
      : 0.06 + (hsh(V.plate) % 8) / 100;
    const c = r1(tot(V, 'consumed'));
    const il = r1(c * (sh || 0.08));
    return { V, c, il, sh: Math.round((c ? il / c : 0) * 100) };
  })
    .filter((r) => r.c > 0)
    .sort((a, b) => b.il - a.il);
  const idleT = r1(sum(idleRows, (r) => r.il));
  const idleC = sum(idleRows, (r) => r.il * r.V.rate);
  const idleSh = Math.round((idleT / (sum(idleRows, (r) => r.c) || 1)) * 100);
  const idleX = idleRows.filter((r) => r.sh > 12).length;
  const idleMax = idleRows.length ? idleRows[0]!.il : 1;
  const idle = (
    <Card
      icon={<Ic k="pulse" />}
      g="violet"
      title="Idle Fuel"
      sub={
        'Fuel burnt while the engine was on and the vehicle was not moving · ' +
        rangeLabel +
        ' · more than 12% of fuel used is flagged'
      }
    >
      <Stats
        list={[
          ['Idle fuel', fmt(idleT) + ' L', '#F1ECFF'],
          ['Cost of idle fuel', SAR0(idleC)],
          ['Share of fuel used', idleSh + '%'],
          ['Vehicles idling too much', idleX, idleX ? '#FDECEC' : ''],
        ]}
      />
      <DTable
        cols={[
          { h: 'Vehicle' },
          { h: 'Driver' },
          { h: 'Fuel used', r: true },
          { h: 'Idle fuel', r: true },
          { h: 'Idle share' },
          { h: 'Idle cost', r: true },
          { h: 'Status' },
        ]}
        rows={idleRows.map((r) => ({
          plate: r.V.plate,
          cells: [
            <VbName V={r.V} />,
            r.V.driver,
            fmt(r.c) + ' L',
            <b>{fmt(r.il)} L</b>,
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
                    background: gr(ftCol('idle', r.V.fuelType)),
                  }}
                />
              </span>
              <span style={{ fontSize: 11, fontWeight: 600, width: 34, textAlign: 'right' }}>
                {r.sh}%
              </span>
            </div>,
            SAR(r.il * r.V.rate),
            <Pill t={r.sh > 12 ? 'Excessive' : 'Normal'} tone={r.sh > 12 ? 'amber' : 'green'} />,
          ],
        }))}
        empty="No fuel used in this range."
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
      'None'
    ) : l.length === 1 ? (
      `${l[0]!.k} (${l[0]![k]})`
    ) : (
      <span title={l.map((q) => `${q.k} (${q[k]})`).join(', ')}>{l.length} vehicles</span>
    );
  const repT = pvL.filter((q) => q.t >= 2);
  const repD = pvL.filter((q) => q.d >= 2);
  type ByL = Record<string, { th: number; lk: number; id: number; dr: number }>;
  const lossOf = (steps: Bucket[]) =>
    steps.map((b) => {
      const inB: FEv[] = [];
      SV.forEach((V) => b.days.forEach((n) => eventsOf(V, n, saved).forEach((e) => inB.push(e))));
      const by: ByL = {};
      kTypes.forEach((t) => {
        by[t] = { th: 0, lk: 0, id: 0, dr: 0 };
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
        if (o) o.id += sum(b.days, (n) => r1(dayRec(V, n).consumed * lsIdle(V))) * shareOfUse(b);
      });
      kTypes.forEach((t) => {
        by[t]!.id = r1(by[t]!.id);
        by[t]!.dr = r1(by[t]!.dr);
      });
      const drs = inB.filter((e) => e.type === 'drain' && inStep(e, b));
      return {
        ...b,
        by,
        id: r1(sum(kTypes, (t) => by[t]!.id)),
        dr: r1(sum(kTypes, (t) => by[t]!.dr)),
        drV: new Set(drs.map((e) => e.V.plate)).size,
        th: sum(
          inB.filter((e) => e.type === 'theft' && inStep(e, b)),
          lit,
        ),
        lk: r1(
          sum(
            inB.filter((e) => e.type === 'leak'),
            (e) => lit(e) * leakShare(e, b),
          ),
        ),
      };
    });
  // Pop-ups and the Fuel Theft / Drain / Idle cards follow their period (one bar per 2 hours for one day).
  const lbk = lossOf(buckets(range, ns));
  type LB = (typeof lbk)[number];
  const ftBar = (b: LB, k: 'th' | 'lk' | 'id', m: string, label: string): Bar => ({
    v: b[k],
    tip:
      `${b.name || b.label} · ${label}: ${fmt(r1(b[k]))} L` +
      (kTypes.length > 1
        ? ` (${kTypes.map((t) => t + ' ' + fmt(r1(b.by[t]![k])) + ' L').join(' · ')})`
        : ''),
    segs: kTypes.map((t) => ({ v: b.by[t]![k], c: ftCol(m, t) })),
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
    `${e.date}, ${e.time}`,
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
        <option key={o}>{o}</option>
      ))}
    </select>
  );
  const theft = (
    <Card
      icon={<Ic k="theft" />}
      g="red"
      title="Fuel Theft"
      sub={'A sudden drop in the tank level while the vehicle is parked or stopped · ' + rangeLabel}
      right={ddl('pop-theft', 'pp', range)}
    >
      <Stats
        list={[
          ['Fuel theft events', byT.theft.length, byT.theft.length ? '#FDECEC' : ''],
          ['Fuel lost to theft', fmt(lossL) + ' L'],
          ['Value of fuel lost', SAR0(lossC), lossC ? '#FDECEC' : ''],
          [
            'Vehicle with highest loss',
            hiLoss && hiLoss.l ? `${hiLoss.k} · ${fmt(hiLoss.l)} L` : '—',
          ],
          ['Repeated theft', repList(repT, 't')],
        ]}
      />
      {ftKey('theft', 'Fuel stolen', lbk, 'th')}
      <BarChart
        groups={lbk.map((b) => ({
          label: b.label,
          bold: b.bold,
          bars: [ftBar(b, 'th', 'theft', 'Fuel stolen')],
        }))}
        barW={lbk.length > 12 ? 12 : 24}
        h={180}
      />
      <DTable
        cols={[
          { h: 'Date and time' },
          { h: 'Vehicle' },
          { h: 'Location' },
          { h: 'Level before', r: true },
          { h: 'Level after', r: true },
          { h: 'Fuel lost', r: true },
          { h: 'Value lost', r: true },
          { h: 'Severity' },
          { h: 'Event status' },
        ]}
        rows={byT.theft.map((e) => ({
          cells: [
            ...evRow(e),
            e.before + ' L',
            e.after + ' L',
            <b style={{ color: '#C21416' }}>−{e.litres} L</b>,
            <Rate V={e.V}>{SAR(lit(e) * e.V.rate)}</Rate>,
            <Pill t={e.sev} tone={sevTone(e.sev)} />,
            stSel(e),
          ],
        }))}
        empty="No fuel theft in this range."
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
      title="Fuel Leakage"
      sub={
        'Fuel lost while the vehicle was moving: the tank level fell faster than the distance driven explains · ' +
        rangeLabel
      }
      right={ddl('pop-leak', 'pp', range)}
    >
      <Stats
        list={[
          ['Fuel leakage events', byT.leak.length, byT.leak.length ? '#E0F3F7' : ''],
          ['Fuel lost to leakage', fmt(leakL) + ' L'],
          ['Value of fuel lost', SAR0(leakC), leakC ? '#E0F3F7' : ''],
          ['Vehicles affected', lkV],
        ]}
      />
      {ftKey('leak', 'Fuel leaked', lbk, 'lk')}
      <BarChart
        groups={lbk.map((b) => ({
          label: b.label,
          bold: b.bold,
          bars: [ftBar(b, 'lk', 'leak', 'Fuel leaked')],
        }))}
        barW={lbk.length > 12 ? 12 : 24}
        h={180}
      />
      <DTable
        cols={[
          { h: 'Date' },
          { h: 'Vehicle' },
          { h: 'Location' },
          { h: 'From – to' },
          { h: 'Level before', r: true },
          { h: 'Level after', r: true },
          { h: 'Fuel lost', r: true },
          { h: 'Expected use', r: true },
          { h: 'Value lost', r: true },
          { h: 'Severity' },
          { h: 'Event status' },
        ]}
        rows={byT.leak.map((e) => ({
          cells: [
            e.date,
            vLink(e),
            <Trunc w={240}>{e.loc}</Trunc>,
            `${hhmm(e.t)} – ${hhmm(e.tEnd ?? e.t)}`,
            e.before + ' L',
            e.after + ' L',
            <b style={{ color: '#006F86' }}>−{e.litres} L</b>,
            e.expected + ' L',
            <Rate V={e.V}>{SAR(lit(e) * e.V.rate)}</Rate>,
            <Pill t={e.sev} tone={sevTone(e.sev)} />,
            stSel(e),
          ],
        }))}
        empty="No fuel leakage in this range."
      />
    </Card>
  );
  const drain = (
    <Card
      icon={<Ic k="drain" />}
      g="orange"
      title="Fuel Drain"
      sub={
        'The level staying flat after it fell below the low fuel threshold · no fuel is lost · ' +
        rangeLabel
      }
    >
      <Stats
        list={[
          ['Fuel drain events', byT.drain.length, byT.drain.length ? '#FFF0E8' : ''],
          ['Vehicles affected', drainV],
          ['Total time flat', fmt(drainH) + ' h'],
          ['Repeated drain', repList(repD, 'd')],
        ]}
      />
      <DTable
        cols={[
          { h: 'Flat since' },
          { h: 'Vehicle' },
          { h: 'Location' },
          { h: 'Level', r: true },
          { h: 'Low threshold', r: true },
          { h: 'Flat for', r: true },
          { h: 'Severity' },
          { h: 'Event status' },
        ]}
        rows={byT.drain.map((e) => ({
          cells: [
            ...evRow(e),
            e.after + ' L',
            Math.round((e.V.cap * MINP) / 100) + ' L / ' + MINP + '%',
            <b style={{ color: '#C2410C' }}>{e.hours} h</b>,
            <Pill t={e.sev} tone={sevTone(e.sev)} />,
            stSel(e),
          ],
        }))}
        empty="No fuel drain in this range."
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
      ['Vehicle number', D.plate],
      ['Vehicle name', D.name],
      ['Vehicle type', D.vtype],
      ['Vehicle group', D.group],
      ['Driver name', D.driver],
      ['Fuel type', D.fuelType],
    ];
    let inner: ReactNode;
    if (!D.sensed)
      inner = (
        <>
          <Sec title="Vehicle information">
            <Kv list={info} />
          </Sec>
          <div className="empty">
            No fuel sensor is fitted on this vehicle. Add one in Manage &gt; Vehicle &gt; Fuel.
          </div>
        </>
      );
    else {
      const dev: FEv[] = [];
      ns.forEach((n) => eventsOf(D, n, saved).forEach((e) => dev.push(e)));
      dev.sort((a, b) => a.n - b.n || b.t - a.t);
      const of = (...k: TKey[]) => dev.filter((e) => k.includes(e.type));
      const dF = sum(of('fill'), lit);
      const dC = r1(tot(D, 'consumed'));
      const dL = sum(of('theft', 'leak'), lit);
      const dD = tot(D, 'distance');
      const lastAt = (k: TKey) => {
        const e = of(k)[0];
        return e ? (
          <>
            {e.loc}{' '}
            <span className="mu" style={{ fontWeight: 500 }}>
              · {e.date}, {e.time}
            </span>
          </>
        ) : (
          <span className="mu">None in this range</span>
        );
      };
      const evTbl = (list: FEv[]) => (
        <DTable
          cols={[
            { h: 'Date' },
            { h: 'Time' },
            { h: 'Event' },
            { h: 'Before', r: true },
            { h: 'After', r: true },
            { h: 'Quantity', r: true },
            { h: 'Location' },
            { h: 'Status' },
          ]}
          rows={list.map((e) => ({
            cells: [
              e.date,
              e.time,
              <TPill k={e.type} />,
              e.before == null ? '—' : e.before + ' L',
              e.after == null ? '—' : e.after + ' L',
              e.litres == null ? '—' : (e.type === 'fill' ? '+' : '−') + e.litres + ' L',
              <Trunc w={170}>{e.loc}</Trunc>,
              <Pill t={e.status} tone={stTone(e.status)} />,
            ],
          }))}
          empty="None in this range."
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
              { h: 'Date' },
              { h: 'Distance', r: true },
              { h: 'Fuel consumed', r: true },
              { h: 'Filled', r: true },
              { h: 'Mileage', r: true },
              { h: 'vs target' },
            ]}
            rows={ns
              .map((n) => dayRec(D, n))
              .map((d) => ({
                cells: [
                  d.date,
                  fmt(d.distance) + ' km',
                  fmt(d.consumed) + ' L',
                  d.refuelled ? '+' + d.refuelled + ' L' : '—',
                  d.kmpl ? d.kmpl + ' km/L' : '—',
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
          <Sec title="Vehicle information">
            <Kv list={[...info, ['Tank capacity', D.cap + ' L'], ['Region', D.region]]} />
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
                Fuel cost / litre
              </span>
              <b style={{ fontSize: 12 }}>{D.rate ? SAR(D.rate) : 'Not set'}</b>
              <span className="mu" style={{ fontSize: 10.5, flex: 1 }}>
                {D.rateBasis}
              </span>
              <button
                type="button"
                className="btn"
                onClick={() => x.onRates(D.plate)}
                style={{ height: 26, padding: '0 10px' }}
              >
                Edit
              </button>
            </div>
          </Sec>
          <Sec
            title={
              <>
                Current fuel status{' '}
                <span className="mu" style={{ fontWeight: 500 }}>
                  · {range === 't' ? 'today, 12:00' : 'end of yesterday'}
                </span>
              </>
            }
          >
            <Kv
              list={[
                ['Fuel level (L)', D.disc ? '—' : D.f.levelL + ' L'],
                ['Fuel level (%)', D.disc ? '—' : D.f.levelPct + '%'],
                ['Fuel level status', <BandPill b={D.band} />],
                ['Minimum threshold', `${Math.round((D.cap * MINP) / 100)} L / ${MINP}%`],
                ['Maximum threshold', `${Math.round((D.cap * MAXP) / 100)} L / ${MAXP}%`],
                ['Last updated', D.lastUpd],
              ]}
            />
          </Sec>
          <Sec
            title={
              <>
                Fuel performance{' '}
                <span className="mu" style={{ fontWeight: 500 }}>
                  · {rangeLabel}
                </span>
              </>
            }
          >
            <Kv
              list={[
                ['Total fuel filled', fmt(dF) + ' L'],
                ['Total fuel consumed', fmt(dC) + ' L'],
                ['Total fuel lost', fmt(dL) + ' L'],
                ['Fuel cost', SAR(dC * D.rate)],
                ['Value of fuel lost', SAR(dL * D.rate)],
                ['Total distance travelled', fmt(dD) + ' km'],
                ['Actual mileage', fmt(r1(dD / (dC || 1))) + ' km/L'],
                ['Mileage target', D.target + ' km/L'],
              ]}
            />
          </Sec>
          <Sec title="Fuel history">
            <Seg
              items={[
                ['fill', 'Refuelling'],
                ['theft', 'Fuel theft'],
                ['leak', 'Fuel leakage'],
                ['drain', 'Fuel drain'],
                ['cons', 'Consumption'],
                ['thr', 'Threshold alerts'],
                ['disc', 'Sensor disconnection'],
              ]}
              cur={s.dtab}
              onPick={(v) => set({ dtab: v })}
            />
            {(hist[s.dtab] ?? hist.fill!)()}
          </Sec>
          <Sec title="Location information">
            <Kv
              list={[
                ['Current vehicle location', D.loc],
                ['Location during fuel filling', lastAt('fill')],
                ['Location during fuel theft', lastAt('theft')],
                ['Location during fuel leakage', lastAt('leak')],
                ['Location during fuel drain', lastAt('drain')],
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
        <div className="pn" role="dialog" aria-label={`Fuel details for ${D.plate}`}>
          <div className="pnh">
            <span className="ci" style={{ background: GRAD.green }}>
              <Ic k="car" />
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="ct">
                {D.plate} · {D.name}
              </div>
              <div className="cs">Vehicle-wise fuel details · {rangeLabel}</div>
            </div>
            <button type="button" className="btn" onClick={() => x.onDetailed(D.plate)}>
              Open in Grid View
            </button>
            <button
              type="button"
              className="btn"
              aria-label="Close"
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
  const top5 = <Q,>(l: Q[]) => l.slice(0, 5);
  // Fuel Filled vs Consumed: own fuel type (cft) and unit (cm: l = litres, c = cost in SAR).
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
      const l = tot(V, 'consumed', b.days) * shareOfUse(b);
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
    `${fmt(r1(b[k]))} L, ${SAR0(b[`${k}C`])}` +
    (cTypes.length > 1
      ? ' (' +
        cTypes
          .map((t) => `${t} ${fmt(r1(b.by[t]![k]))} L, ${SAR0(b.by[t]![`${k}C`])}`)
          .join(' · ') +
        ')'
      : '');
  // Tooltip (design 10 Dec): one line, litres and SAR of the hovered bar.
  const cHtml = (b: CB, k: 'fill' | 'cons') => (
    <div className="ct1r">
      <span>{k === 'fill' ? 'Fuel filled' : 'Fuel consumed'}</span>
      <b>{fmt(r1(b[k] || 0))} L</b>
      <em>{SAR0(b[`${k}C`])}</em>
    </div>
  );
  // Summary under the chart: totals, average cost per litre and average use per day.
  const cTy = (k: 'fill' | 'cons') =>
    cTypes.map((t) => ({
      t,
      l: sum(cbk, (b) => b.by[t]![k]),
      c: sum(cbk, (b) => b.by[t]![`${k}C`]),
    }));
  const cSplit = (k: 'fill' | 'cons') =>
    cTypes.length > 1
      ? cTy(k).map((q) => (
          <u key={q.t}>
            {q.t} {fmt(r1(q.l))} L
          </u>
        ))
      : null;
  const cDays = Math.max(1, len);
  const cAvg = cT('cons') ? cT('consC') / cT('cons') : 0;
  const cStats = (
    <div className="cfs">
      <div title="Litres added at fuel filling events and their value">
        <span>Total fuel filled</span>
        <b>
          {fmt(r1(cT('fill')))}
          <small>L</small>
        </b>
        <em>
          {SAR0(cT('fillC'))}
          {cSplit('fill')}
        </em>
      </div>
      <div title="Litres used by the vehicles and their value">
        <span>Total fuel consumed</span>
        <b>
          {fmt(r1(cT('cons')))}
          <small>L</small>
        </b>
        <em>
          {SAR0(cT('consC'))}
          {cSplit('cons')}
        </em>
      </div>
      <div title="Cost of fuel consumed ÷ litres consumed">
        <span>Average fuel cost</span>
        <b>
          {SAR(cAvg)}
          <small>/ L</small>
        </b>
        <em>
          {cTypes.length > 1
            ? cTy('cons').map((q) => (
                <u key={q.t}>
                  {q.t} {q.l ? SAR(q.c / q.l) : SAR(0)} / L
                </u>
              ))
            : 'Filled at ' + (cT('fill') ? SAR(cT('fillC') / cT('fill')) : SAR(0)) + ' / L'}
        </em>
      </div>
      <div title="Fuel consumed ÷ days in the period">
        <span>Avg consumed per day</span>
        <b>
          {fmt(r1(cT('cons') / cDays))}
          <small>L</small>
        </b>
        <em>
          {SAR0(cT('consC') / cDays)} per day
          <u>
            over {cDays} day{cDays === 1 ? '' : 's'}
          </u>
        </em>
      </div>
    </div>
  );
  const cLeg = (
    <div className="cflg">
      <span>
        <i style={{ background: gr('#8A94A6', 0) }} />
        Fuel filled · solid bar
      </span>
      <span>
        <i style={{ background: STRIPE + ',' + gr('#8A94A6', 0) }} />
        Fuel consumed · striped bar
      </span>
      <i className="cfsep" />
      {cTypes.map((t) => (
        <span key={t}>
          <i style={{ background: gr('#0B9467', 0) }} />
          {t}
        </span>
      ))}
    </div>
  );
  const vConsumption = (
    <VCard
      icon={<Ic k="trend" />}
      g="green"
      title="Fuel Filled vs Consumed"
      sub={
        (cm === 'c' ? 'Fuel cost (SAR) ' : 'Litres ') +
        stepText(range) +
        ' · ' +
        rangeLabel +
        (cft ? ' · ' + cft + ' vehicles' : '')
      }
      right={
        <>
          <Seg
            items={[
              ['l', 'Litres'],
              ['c', 'SAR'],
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
            tip: `${b.name || b.label}: filled ${cTip(b, 'fill')} · consumed ${cTip(b, 'cons')}`,
            bars: (['fill', 'cons'] as const).map((k): Bar => ({
              v: b[cK(k)],
              html: cHtml(b, k),
              tip:
                `${b.name || b.label} · ${k === 'fill' ? 'Fuel filled' : 'Fuel consumed'}: ` +
                (cm === 'c'
                  ? `${SAR0(b[`${k}C`])}, ${fmt(r1(b[k]))} L` +
                    (cTypes.length > 1
                      ? ' (' +
                        cTypes
                          .map((t) => `${t} ${SAR0(b.by[t]![`${k}C`])}, ${fmt(r1(b.by[t]![k]))} L`)
                          .join(' · ') +
                        ')'
                      : '')
                  : cTip(b, k)),
              segs: cTypes.map((t) => ({ v: b.by[t]![cK(k)], c: '#0B9467', pat: k === 'cons' })),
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

  const pTop = top5(pList);
  const pMax = Math.max(1, ...pTop.map((p) => (perfV === 'cons' ? p.c : p.ach)));
  const vPerf = (
    <VCard
      icon={<Ic k="leaf" />}
      g="green"
      title="Vehicle Fuel Performance"
      sub={
        perfV === 'cons'
          ? 'Litres consumed · top 5'
          : 'Mileage against target · line = 100% of target'
      }
      right={
        <Dd
          id="perf-view"
          cur={perfV}
          opts={[
            ['best', 'Best'],
            ['worst', 'Worst'],
            ['cons', 'Highest use'],
          ]}
          label="Show"
          icon="ddlist"
          onPick={(v) => set({ perf: v })}
        />
      }
    >
      <HBars
        rows={pTop.map((p) =>
          perfV === 'cons'
            ? {
                plate: p.V.plate,
                label: p.V.plate,
                sub: p.V.driver,
                val: fmt(p.c) + ' L',
                pct: (p.c / pMax) * 100,
                c: '#0363FF',
              }
            : {
                plate: p.V.plate,
                label: p.V.plate,
                sub: fmt(p.kmpl) + ' of ' + fmt(p.V.target) + ' km/L',
                val: p.ach + '%',
                vc: p.ach >= 100 ? '#0B7A55' : p.ach >= 90 ? '#B45309' : '#C21416',
                pct: (p.ach / Math.max(130, pMax)) * 100,
                mark: (100 / Math.max(130, pMax)) * 100,
                markTip: 'Mileage target',
                c: p.ach >= 100 ? '#0B9467' : p.ach >= 90 ? '#F59E0B' : '#E1181B',
              },
        )}
        empty="No vehicles with fuel used in this range."
      />
    </VCard>
  );

  // Fuel Theft, Fuel Drain and Idle Fuel show their figures and chart only: the vehicle lists
  // (most affected / longest flat / most idling) were removed (10 Dec 2026, the developer's request).
  // Each card has its own period (thp / drp / idp; Yesterday by default, no Today), and its figures,
  // legend and chart follow it (10 Dec 2026, the developer's request).
  const perName = PERIODS6.find((p) => p[0] === range)?.[1] ?? 'Yesterday';
  const perDd = (id: string, key: 'thp' | 'drp' | 'idp') => (
    <Dd id={id} cur={range} opts={PERIODS6} onPick={(v) => set({ [key]: v })} />
  );
  const vIdle = (
    <VCard
      icon={<Ic k="pulse" />}
      g="violet"
      title="Idle Fuel"
      sub="Litres used with the engine on and the vehicle not moving"
      full="idle"
      onFull={x.onFull}
      right={perDd('card-idle', 'idp')}
    >
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 18, flexWrap: 'wrap' }}>
        <div>
          <div className="big">
            {fmt(idleT)} <span style={{ fontSize: 12, color: '#6B7685' }}>L</span>
          </div>
          <span className="ks">
            {idleSh}% of fuel used · {SAR0(idleC)}
          </span>
        </div>
        <Mini list={[['Idling too much', plural(idleX, 'vehicle'), idleX ? '#C2410C' : '']]} />
      </div>
      {ftKey('idle', perName, lbk, 'id')}
      <BarChart
        groups={lbk.map((b) => ({
          label: b.label,
          bold: b.bold,
          bars: [ftBar(b, 'id', 'idle', 'Idle fuel')],
        }))}
        barW={lbk.length > 12 ? 10 : 18}
        h={210}
      />
    </VCard>
  );

  const vTheft = (
    <VCard
      icon={<Ic k="theft" />}
      g="red"
      title="Fuel Theft"
      sub={'Sudden drops in the tank level · litres stolen ' + stepText(range)}
      full="theft"
      onFull={x.onFull}
      right={perDd('card-theft', 'thp')}
    >
      <Mini
        list={[
          ['Theft events', byT.theft.length, byT.theft.length ? '#C21416' : ''],
          ['Fuel stolen', fmt(lossL) + ' L', lossL ? '#C21416' : ''],
          ['Value lost', SAR0(lossC)],
        ]}
      />
      {ftKey('theft', perName, lbk, 'th')}
      <BarChart
        groups={lbk.map((b) => ({
          label: b.label,
          bold: b.bold,
          bars: [ftBar(b, 'th', 'theft', 'Fuel stolen')],
        }))}
        barW={lbk.length > 12 ? 10 : 18}
        h={210}
      />
    </VCard>
  );
  const vDrain = (
    <VCard
      icon={<Ic k="drain" />}
      g="orange"
      title="Fuel Drain"
      sub="Level flat below the low threshold · no fuel lost"
      full="drain"
      onFull={x.onFull}
      right={perDd('card-drain', 'drp')}
    >
      <Mini
        list={[
          ['Drain events', byT.drain.length, byT.drain.length ? '#C2410C' : ''],
          ['Vehicles affected', drainV],
          ['Total time flat', fmt(drainH) + ' h'],
        ]}
      />
      <div className="lsl">
        <FtLegend
          groups={[
            [
              'drain',
              perName + ' · hours flat',
              kTypes.map((t): [string, number] => [t, sum(lbk, (b) => b.by[t]!.dr)]),
            ],
          ]}
          fv={(v) => fmt(r1(v)) + ' h'}
        />
      </div>
      <BarChart
        groups={lbk.map((b) => ({
          label: b.label,
          bold: b.bold,
          bars: [
            {
              v: b.dr,
              tip:
                `${b.name || b.label} · Fuel drain: ${fmt(b.dr)} h flat, ${plural(b.drV, 'vehicle')}` +
                (kTypes.length > 1
                  ? ` (${kTypes.map((t) => t + ' ' + fmt(b.by[t]!.dr) + ' h').join(' · ')})`
                  : ''),
              segs: kTypes.map((t) => ({ v: b.by[t]!.dr, c: ftCol('drain', t) })),
            },
          ],
        }))}
        barW={lbk.length > 12 ? 10 : 18}
        h={210}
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
    key: 'tthp' | 'tdrp' | 'tidp',
  ): WidgetHead => ({
    id,
    className: 'vs-top vs-top--over vs-ftop ' + mod,
    tone: mod.endsWith('drain') ? 'orange' : mod.endsWith('idle') ? 'purple' : 'red',
    icon,
    title,
    subtitle,
    period: {
      options: PERIODS6.map(([id, label]) => ({ id, label })),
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
  const thTop: CarouselItem[] = byVeh(byT.theft)
    .map((o) => ({ ...o, l: r1(sum(o.ev, lit)) }))
    .filter((o) => o.l > 0)
    .sort((a, b) => b.l - a.l || b.ev.length - a.ev.length)
    .slice(0, 10)
    .map((o) => ({
      name: o.V.plate,
      image: imgOf.get(o.V.id),
      highlight: {
        label: 'Fuel stolen',
        icon: 'FuelTheft',
        value: fmt(o.l),
        unit: 'L',
        caption: SAR0(o.l * o.V.rate) + ' lost',
      },
      footer: { label: 'Theft events', value: o.ev.length, icon: 'ChartColumn' },
    }));
  const drTop: CarouselItem[] = byVeh(byT.drain)
    .map((o) => ({ ...o, h: r1(sum(o.ev, (e) => e.hours || 0)) }))
    .sort((a, b) => b.h - a.h || b.ev.length - a.ev.length)
    .slice(0, 10)
    .map((o) => ({
      name: o.V.plate,
      image: imgOf.get(o.V.id),
      highlight: {
        label: 'Time flat',
        icon: 'Clock',
        value: fmt(o.h),
        unit: 'h',
        caption: 'Lowest level ' + Math.min(...o.ev.map((e) => e.pct ?? 100)) + '%',
      },
      footer: { label: 'Drain events', value: o.ev.length, icon: 'ChartColumn' },
    }));
  const idTop: CarouselItem[] = idleRows
    .filter((r) => r.il > 0)
    .slice(0, 10)
    .map((r) => ({
      name: r.V.plate,
      image: imgOf.get(r.V.id),
      highlight: {
        label: 'Idle fuel',
        icon: 'Timer',
        value: fmt(r.il),
        unit: 'L',
        caption: r.sh + '% of fuel used',
      },
      footer: { label: 'Idle cost', value: SAR0(r.il * r.V.rate), icon: 'ChartColumn' },
    }));
  // The three Top 10 cards share one row (11 Dec 2026): 3 vehicles per page.
  const vTopTheft = (
    <CarouselWidget
      w={topHead(
        'ftop-theft',
        'vs-ftop--theft',
        'FuelTheft',
        'Top 10 Fuel Theft Vehicles',
        'Vehicles with the most fuel stolen',
        'tthp',
      )}
      accent="red"
      highlightFirst
      perPage={3}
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
        'Top 10 Fuel Drain Vehicles',
        'Vehicles with the longest time flat below the low threshold',
        'tdrp',
      )}
      accent="orange"
      highlightFirst
      perPage={3}
      parts={['highlight', 'media', 'title', 'footer']}
      items={drTop}
    />
  );
  const vTopIdle = (
    <CarouselWidget
      w={topHead(
        'ftop-idle',
        'vs-ftop--idle',
        'Timer',
        'Top 10 Idle Fuel Vehicles',
        'Vehicles with the most fuel used while idling',
        'tidp',
      )}
      accent="purple"
      highlightFirst
      perPage={3}
      parts={['highlight', 'media', 'title', 'footer']}
      items={idTop}
    />
  );

  const cbyL: Record<string, string> = {
    veh: 'Vehicle',
    drv: 'Driver',
    grp: 'Group',
    rgn: 'Region',
  };
  const vBreak = (
    <VCard
      icon={<Ic k="list" />}
      g="blue"
      title="Top Fuel Consumption"
      sub={'Litres consumed by ' + (cbyL[s.cby] ?? 'Vehicle').toLowerCase() + ' · top 6'}
      right={
        <Dd
          id="cons-by"
          cur={s.cby}
          opts={Object.keys(cbyL).map((k): Opt => [k, 'By ' + cbyL[k]!.toLowerCase()])}
          label="Group by"
          icon="ddlist"
          onPick={(v) => set({ cby: v })}
        />
      }
    >
      <HBars
        rows={aggL.slice(0, 6).map((a) => ({
          plate: s.cby === 'veh' ? a.k : undefined,
          label: a.k,
          sub:
            s.cby !== 'veh'
              ? plural(a.n, 'vehicle')
              : fmt(r1((a.c / (a.d || 1)) * 100)) + ' L/100 km',
          val: `${fmt(r1(a.c))} L · ${SAR0(a.m)}`,
          pct: (a.c / aggMax) * 100,
          c: consCol(a.k),
        }))}
        empty="No consumption in this range."
      />
    </VCard>
  );

  /* Vehicles by Fuel Level (10 Dec 2026, the developer's request; replaces "Vehicles by Fuel
     Consumption"): how many vehicles have 0–20, 20–40, 40–60, 60–80, 80–100 and 100+ litres in the
     tank on the card's own day (rp = 'd<n>', 0 = today). Today: each vehicle's latest reading;
     Yesterday: its last reading of yesterday; an earlier day: its last reading of that day
     (`endPct` of the day in the shared fuel data). Read levels only, no consumption is worked out.
     Vehicles with a fuel sensor that have ever reported, after the tab's filters. A range includes its
     lower limit: 20 L counts in 20–40. Demo readings until devices report. */
  const BANDS: [string, number, number][] = [
    ['0–20 L', 0, 20],
    ['20–40 L', 20, 40],
    ['40–60 L', 40, 60],
    ['60–80 L', 60, 80],
    ['80–100 L', 80, 100],
    ['100+ L', 100, Infinity],
  ];
  const lvDay = Math.max(0, Math.min(29, Number(/^d(\d+)$/.exec(s.rp || '')?.[1] ?? 0)));
  const lvDate = (n: number) => dayStr(n).replace(/^0/, '');
  const LV_OPTS: Opt[] = Array.from({ length: 30 }, (_, n) => [
    'd' + n,
    n === 0 ? 'Today' : n === 1 ? 'Yesterday' : lvDate(n),
  ]);
  const levelOn = (V: FV, n: number): number | null => {
    if (V.ft.noData) return null;
    if (n === 0) return V.ft.levelL;
    if (n === 1) return V.fy.noData ? null : V.fy.levelL;
    const p = V.ft.history90[n - 1]?.endPct;
    return p == null ? null : Math.round((V.cap * p) / 100);
  };
  const lvList = SV.flatMap((V) => {
    const l = levelOn(V, lvDay);
    return l == null ? [] : [{ V, l, p: V.cap ? Math.round((l / V.cap) * 100) : 0 }];
  });
  const bands = BANDS.map(([label, lo, hi]) => {
    const vs = lvList.filter((u) => u.l >= lo && u.l < hi).sort((a, b) => b.l - a.l);
    return { label, n: vs.length, vs };
  });
  const bandMax = Math.max(1, ...bands.map((b) => b.n));
  const vBands = (
    <VCard
      icon={<Ic k="fuel" />}
      g="blue"
      title="Vehicles by Fuel Level"
      sub={
        lvDay === 0
          ? 'Latest fuel level of each vehicle'
          : 'Last fuel level recorded on ' + lvDate(lvDay)
      }
      right={
        <Dd
          id="card-bands"
          cur={'d' + lvDay}
          opts={LV_OPTS}
          label="Day"
          onPick={(v) => set({ rp: v })}
        />
      }
    >
      {/* Look of the Overview tab's speed card (HBarsWidget, `.vs-speed .td-hbars` in dash.css),
          the developer's request (10 Dec 2026, screenshot of "Vehicles by highest recorded speed"). */}
      <div className="vs-speed fcs">
        <h3 className="td-subhead td-subhead--lg">Vehicles by fuel in tank (L)</h3>
        {lvList.length ? (
          <div className="td-hbars">
            <div className="td-hbars__axis" aria-hidden="true">
              <span>Lower level</span>
              <i />
              <span>Higher level</span>
            </div>
            <ul aria-label="Vehicle count per fuel level range">
              {bands.map((b) => {
                const who = b.vs.map((u) => `${u.V.plate} · ${fmt(u.l)} L · ${u.p}%`).join('\n');
                return (
                  <li
                    key={b.label}
                    title={
                      b.n
                        ? `${b.label}: ${plural(b.n, 'vehicle')}\n${who}`
                        : `${b.label}: no vehicles`
                    }
                  >
                    <span className="td-hbars__label">{b.label.replace(' L', '')}</span>
                    <span className="td-badge td-badge--round td-badge--sm tone-orange">
                      <Ic k="fuel" s={14} />
                    </span>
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
          <div className="empty">No fuel level readings for this day.</div>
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
    const exp = r1(p.d / p.V.target);
    const st: OSt = p.ach >= 100 ? 'ok' : p.ach >= 90 ? 'mid' : 'bad';
    return { ...p, o1, o0: o1 - Math.round(p.d), exp, xs: r1(p.c - exp), st };
  });
  const OST: Record<OSt, [string, string, string]> = {
    ok: ['#0B9467', 'Meets target', 'green'],
    mid: ['#F59E0B', 'Up to 10% more fuel', 'amber'],
    bad: ['#E1181B', 'Over 10% more fuel', 'red'],
  };
  const oKm = sum(oRows, (p) => p.d);
  const oL = r1(sum(oRows, (p) => p.c));
  const oExpL = sum(oRows, (p) => p.exp);
  const oList = oRows.slice().sort((a, b) => b.xs - a.xs);
  /* Fuel vs Odometer (design 9 Dec 16:01): only the fuel filled and the odometer distance in the
     period, as one chart with two bars per step: fuel filled on the left axis (L) and odometer
     distance on the right axis (km), each axis coloured like its series. */
  const oBk = buckets(range, ns).map((b) => {
    const sh = shareOfUse(b);
    const inB = byT.fill.filter((e) => inStep(e, b));
    const fl = b.hours ? sum(inB, lit) : sum(LIVE, (V) => tot(V, 'refuelled', b.days));
    const flC = b.hours
      ? sum(inB, (e) => lit(e) * e.V.rate)
      : sum(LIVE, (V) => tot(V, 'refuelled', b.days) * V.rate);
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
  const vOdo = (
    <VCard
      icon={<Ic k="odo" />}
      g="teal"
      title="Fuel vs Odometer"
      sub={'Fuel filled and odometer distance · ' + rangeLabel}
      right={ddl('card-odo', 'op', range)}
    >
      <div className="odtt">
        <div>
          <span>Total fuel filled</span>
          <b>
            {fmt(r1(oFill))}
            <small>L</small>
          </b>
        </div>
        <div>
          <span>Odometer distance</span>
          <b>
            {fmt(Math.round(oKmT))}
            <small>km</small>
          </b>
        </div>
      </div>
      {!LIVE.length ? (
        <div className="mu" style={{ padding: '40px 0', textAlign: 'center' }}>
          No vehicles with a fuel sensor.
        </div>
      ) : (
        <>
          <OdoChart steps={oBk} />
          <div className="cflg">
            <span>
              <i style={{ background: gr('#0B9467', 0) }} />
              Fuel filled (L) · left axis
            </span>
            <span>
              <i style={{ background: gr('#2B98A5', 0) }} />
              Odometer distance (km) · right axis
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
      title="Fuel vs Odometer"
      sub={
        'Odometer readings and fuel used per vehicle, against the fuel expected at its Mileage target · ' +
        rangeLabel +
        ' · odometer readings are demo values'
      }
    >
      <Stats
        list={[
          ['Odometer distance', fmt(oKm) + ' km'],
          ['Fuel used', fmt(oL) + ' L'],
          ['Fuel expected at target', fmt(r1(oExpL)) + ' L'],
          ['Extra fuel used', fmt(r1(Math.max(0, oL - oExpL))) + ' L', oL > oExpL ? '#FDECEC' : ''],
          ['Vehicles over 10% more fuel', oRows.filter((p) => p.st === 'bad').length],
        ]}
      />
      <DTable
        cols={[
          { h: 'Vehicle number' },
          { h: 'Vehicle name' },
          { h: 'Driver' },
          { h: 'Odometer start', r: true },
          { h: 'Odometer end', r: true },
          { h: 'Distance', r: true },
          { h: 'Fuel used', r: true },
          { h: 'Expected fuel', r: true },
          { h: 'Difference', r: true },
          { h: 'Actual mileage', r: true },
          { h: 'Mileage target', r: true },
          { h: 'Status' },
        ]}
        rows={oList.map((p): Row => ({
          plate: p.V.plate,
          cells: [
            <Vb p={p.V.plate} />,
            p.V.name,
            p.V.driver,
            fmt(p.o0) + ' km',
            fmt(p.o1) + ' km',
            fmt(p.d) + ' km',
            <b>{fmt(p.c)} L</b>,
            fmt(p.exp) + ' L',
            <span style={{ color: p.xs > 0 ? '#C2410C' : '#0B7A55', fontWeight: 700 }}>
              {p.xs > 0 ? '+' : ''}
              {fmt(p.xs)} L
            </span>,
            fmt(p.kmpl) + ' km/L',
            fmt(p.V.target) + ' km/L',
            <Pill t={OST[p.st][1]} tone={OST[p.st][2]} />,
          ],
        }))}
        empty="No vehicles with fuel used in this range."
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
    cons: ['Fuel Consumption & Refuelling', 1140],
    perf: ['Vehicle Fuel Performance', 1140],
    odo: ['Fuel vs Odometer', 1180],
    idle: ['Idle Fuel', 980],
    theft: ['Fuel Theft', 940],
    leak: ['Fuel Leakage', 1000],
    drain: ['Fuel Drain', 940],
  };
  const fp = (s.full && FULL_POP[s.full]) || ['Details', 960];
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
          <div className="vpf">Click a vehicle to see its fuel details.</div>
          <button
            type="button"
            className="vpx"
            title="Close"
            aria-label="Close"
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
          {p}% · {fmt(r.t.levelL)} L
        </span>
      </>
    );
  };
  const lvUpd = (r: LvRow) =>
    !r.V.sensed || r.t.noData ? '—' : r.t.offline ? hhmm(9) : hhmm(12 - (r.V.h % 25) / 60);
  const lvN = lvRows.filter((r) => r.o <= 3).length;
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
    <div className="lvtg" role="group" aria-label="Map or list view">
      <button
        type="button"
        aria-pressed={lvMap}
        title="Map view"
        aria-label="Map view"
        onClick={() => set({ lvm: 'map' })}
      >
        <Ic k="map" s={14} style={{ display: 'block' }} />
      </button>
      <button
        type="button"
        aria-pressed={!lvMap}
        title="List view"
        aria-label="List view"
        onClick={() => set({ lvm: 'list' })}
      >
        <Ic k="rows" s={14} style={{ display: 'block' }} />
      </button>
    </div>
  );
  const lvCnt: Record<string, number> = {};
  lvRows.forEach((r) => {
    lvCnt[r.st] = (lvCnt[r.st] || 0) + 1;
  });
  const pins: LivePin[] = lvRows
    .slice()
    .reverse()
    .flatMap((r) => {
      const at = x.positions.get(r.V.id);
      if (!at) return [];
      const lvl = !r.V.sensed || r.t.noData ? '' : ` · ${r.t.levelPct}% · ${fmt(r.t.levelL)} L`;
      return [
        {
          plate: r.V.plate,
          at,
          alert: r.o <= 3,
          color: gr(LVGR[r.st]!, 135),
          label: `${r.V.plate} · ${r.st}${lvl}`,
          aria: `${r.V.plate}: ${r.st}${lvl}. Show live fuel`,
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
    const Lp = (p: number) => fmt(Math.round((cap * p) / 100)) + ' L · ' + p + '%';
    const has = V.sensed && !t.noData;
    const p = has ? t.levelPct : 0;
    const bar = p < MINP ? '#E1181B' : p >= MAXP ? '#0363FF' : '#0B9467';
    return (
      <div className="lvpc" data-lvpc={V.plate}>
        <div className="lvph">
          <span className="lvpt">
            <b>{V.plate}</b>
            <em>
              {V.name} · Updated {lvUpd(r)}
            </em>
          </span>
          <span className="lvs" style={{ background: bg, color: fg }}>
            <i style={{ background: fg }} />
            {r.st}
          </span>
          <button type="button" title="Close" aria-label="Close" onClick={close}>
            <Ic k="x" s={13} />
          </button>
        </div>
        <div className="lvpl">
          <span>Live fuel</span>
          {has ? (
            <b>
              {fmt(t.levelL)} L <small>{p}%</small>
            </b>
          ) : (
            <b className="mu" style={{ fontSize: 13 }}>
              {V.sensed ? 'No data' : 'No fuel sensor'}
            </b>
          )}
        </div>
        {has && (
          <div className="lvpb">
            <i style={{ width: `${Math.min(100, p)}%`, background: bar }} />
            <s style={{ left: `${MINP}%` }} title="Min threshold" />
            <s style={{ left: `${MAXP}%` }} title="Max threshold" />
          </div>
        )}
        <div className="lvpg">
          <span>Min threshold</span>
          <b>{cap ? Lp(MINP) : '—'}</b>
          <span>Max threshold</span>
          <b>{cap ? Lp(MAXP) : '—'}</b>
          <span>Tank capacity</span>
          <b>{cap ? fmt(cap) + ' L' : '—'}</b>
        </div>
      </div>
    );
  };
  const vLive = (
    <VCard
      icon={<Ic k="fuel" />}
      g="green"
      title="Real-Time Fuel Status"
      sub={`${lvMap ? 'Live position, tank level and fuel status' : 'Live tank level and fuel status'} · ${lvN} vehicle${lvN === 1 ? '' : 's'} need${lvN === 1 ? 's' : ''} attention`}
      right={
        <>
          {ftDd('live-fuel', 'vft', vft)}
          {lvToggle}
        </>
      }
    >
      {lvMap ? (
        <div className="lvmw">
          <LiveMap pins={pins} card={lvCard} />
          <div className="lvlg">
            {Object.keys(LVST)
              .filter((k) => lvCnt[k])
              .map((k) => (
                <span key={k}>
                  <i style={{ background: gr(LVGR[k]!, 135) }} />
                  {k} <b>{lvCnt[k]}</b>
                </span>
              ))}
          </div>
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
                  <th>Vehicle</th>
                  <th>Fuel level</th>
                  <th>Status</th>
                  <th className="r">Updated</th>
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
                        title={`Open fuel details for ${r.V.plate}`}
                      >
                        <td>
                          <div className="lvv">
                            <b>{r.V.plate}</b>
                            <span>
                              {r.V.name} · {r.V.fuelType}
                            </span>
                          </div>
                        </td>
                        <td>
                          <div className="lvl">{lvLevel(r)}</div>
                        </td>
                        <td>
                          <span className="lvs" style={{ background: bg, color: fg }}>
                            <i style={{ background: fg }} />
                            {r.st}
                          </span>
                        </td>
                        <td className="r mu">{lvUpd(r)}</td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={4} className="mu">
                      No vehicles of this fuel type.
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
        const il = r1(c * lsIdle(V));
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
    const dr = of('drain');
    const r: XZ = {
      ...z,
      thN: of('theft').length,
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
    n === 0
      ? 'Today'
      : n === 1
        ? 'Yesterday'
        : xDate(n).toLocaleDateString('en-GB', { weekday: 'long' });
  const xSD = (n: number) =>
    xDate(n).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
  const xn = (k: number, w: string) => `${k} ${w}${k === 1 ? '' : 's'}`;
  // Day tabs (5 at a time, arrows for earlier days) and the selected day's cost with one tile per
  // measure; changes are against the day before.
  const XVIEW = 5;
  const XMAXS = XDAYS - XVIEW;
  const xw = Math.min(xd, XMAXS);
  const xs = Math.max(xw, Math.min(xw + XVIEW - 1, s.xs ?? 0));
  const xShort = (n: number) => (n <= 1 ? xLbl(n) : xLbl(n).slice(0, 3));
  const xChg = (a: number, b: number, bad?: boolean) => {
    if (!b) return <span className="xtc">{a ? 'new' : 'no change'}</span>;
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
        title={`${xLbl(n)}, ${dayStr(n)}${n === 0 ? ' (so far)' : ''}: ${SAR0(z.cons)}`}
        onClick={() => set({ xs: n })}
      >
        <span>{xShort(n)}</span>
        <b>{xSD(n)}</b>
        <em>{SAR0(z.cons)}</em>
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
      title={lbl}
      aria-label={lbl}
      onClick={() => xNav(dir)}
    >
      {xSvg(d, 14)}
    </button>
  );
  const xTabs = (
    <div className="xtabs">
      {xArrow('newer', xw === 0, 'Later days', 'm15 18-6-6 6-6')}
      <div className="xtl">{Array.from({ length: XVIEW }, (_, i) => xw + i).map(xTab)}</div>
      {xArrow('older', xw >= XMAXS, 'Earlier days', 'm9 18 6-6-6-6')}
    </div>
  );
  const Z = xDay(xs, xTypes);
  const PZ = xDay(xs + 1, xTypes);
  const pLow = xs + 1 <= 1 ? xLbl(xs + 1).toLowerCase() : xLbl(xs + 1);
  const zPerL = (z: XZ) => (z.consL ? SAR(z.cons / z.consL) : '—');
  const xHero = (
    <div className="xhero">
      <div className="xhm">
        <span className="xhl">
          Fuel cost · {xLbl(xs)}, {dayStr(xs)}
          {xs === 0 ? ' · so far' : ''}
        </span>
        <b>{SAR0(Z.cons)}</b>
        <span className="xhu">
          {fmt(r1(Z.consL))} L used · {zPerL(Z)} / L
        </span>
        <span className="xhv">
          {xChg(Z.cons, PZ.cons)} vs {pLow} ({SAR0(PZ.cons)})
        </span>
      </div>
      {xTypes.length > 1 && (
        <div className="xhs">
          {xTypes.map((t) => {
            const z = xDay(xs, [t]);
            return (
              <div key={t}>
                <span>
                  <span className="lsd" style={{ background: gr(ftyCol(t)) }} />
                  {t}
                </span>
                <span className="xhb">
                  <i
                    style={{
                      width: `${Z.cons ? Math.max(z.cons ? 3 : 0, (z.cons / Z.cons) * 100) : 0}%`,
                      background: gr(ftyCol(t), 0),
                    }}
                  />
                </span>
                <b>{SAR0(z.cons)}</b>
                <em>{fmt(r1(z.consL))} L</em>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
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
  ];
  const XT: XTile[] = [
    [
      'Fuel filled',
      'refuel',
      'green',
      '#E6F5EF',
      '#CDEBDD',
      fmt(r1(Z.fillL)),
      'L',
      SAR0(Z.fill),
      `${xn(Z.fillN, 'vehicle')} fuelled`,
      xChg(Z.fill, PZ.fill),
      'fill',
    ],
    [
      'Fuel theft',
      'theft',
      'red',
      '#FDECEC',
      '#F9D2D2',
      fmt(r1(Z.thL)),
      'L',
      SAR0(Z.th),
      xn(Z.thN, 'event'),
      xChg(Z.th, PZ.th, true),
      'th',
    ],
    [
      'Idle fuel',
      'pulse',
      'violet',
      '#F1ECFF',
      '#E1D7FF',
      fmt(r1(Z.idL)),
      'L',
      SAR0(Z.id),
      'engine on, not moving',
      xChg(Z.id, PZ.id, true),
      'id',
    ],
    [
      'Fuel drain',
      'drain',
      'orange',
      '#FFF0E8',
      '#FFD9C4',
      String(Z.drV),
      Z.drV === 1 ? 'vehicle' : 'vehicles',
      `${fmt(Z.drH)} h flat`,
      'no fuel lost',
      xChg(Z.drH, PZ.drH, true),
      'drV',
      true,
    ],
    [
      'Total lost',
      'cost',
      'red',
      '#FBE3E3',
      '#F4C4C4',
      fmt(r1(Z.lostL)),
      'L',
      SAR0(Z.lost),
      'theft + idle',
      xChg(Z.lost, PZ.lost, true),
      'lost',
    ],
  ];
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
            {t}
            <b>{veh ? xn(z[k] || 0, 'vehicle') : SAR0(z[k])}</b>
          </span>
        ))}
      </div>
    );
  };
  const xTilesG = (
    <div className="xtg">
      {XT.map(([l, icn, g, tint, ring, v, u, sub, note, chg, sk, veh], i) => (
        <div
          key={l}
          className={i === 4 ? 'xtt xtx' : 'xtt'}
          style={{ ['--xt' as string]: tint, ['--xb' as string]: ring }}
          title={`${l} · ${xLbl(xs)}: ${v} ${u} · ${sub} · ${note}`}
        >
          <div className="xth">
            <span className="lzi" style={{ background: GRAD[g] }}>
              <Ic k={icn} s={14} />
            </span>
            <span>{l}</span>
          </div>
          <div className="xtv">
            <b>{v}</b>
            <small>{u}</small>
          </div>
          <span className="xts">{sub}</span>
          {xSp(sk, veh)}
          <div className="xtf">
            <em>{note}</em>
            {chg}
          </div>
        </div>
      ))}
    </div>
  );
  const vCost = (
    <VCard
      icon={<Ic k="cost" />}
      g="grey"
      title="Fuel Cost by Day"
      sub={
        'Pick a day · changes are against the day before' + (xft ? ' · ' + xft + ' vehicles' : '')
      }
      right={ftDd('cost-fuel', 'xft', xft)}
    >
      {xTabs}
      {xHero}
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
    return w ? ((dayRec(V, n).consumed || 0) * h24W(V.plate, hd)) / w : 0;
  };
  // Last 7 days (10 Dec 2026, the developer's request): the 7 full days before today (as the tab's
  // other "Last 7 days"), one point per hour of the day = that hour's litres added up over the 7 days.
  const h24Sel = s.h24d === '0' ? '0' : s.h24d === '7' ? '7' : '24';
  const H24_7 = [1, 2, 3, 4, 5, 6, 7];
  const dLab = (n: number) => (n < 0 ? 'Last 7 days' : n === 0 ? 'Today' : n === 1 ? 'Yesterday' : dayStr(n));
  const slots: H24Slot[] =
    h24Sel === '7'
      ? Array.from({ length: 24 }, (_, k): H24Slot => [hh2(k), hh2(k + 1), -7, k])
      : h24Sel === '24'
      ? Array.from({ length: 24 }, (_, k): H24Slot => {
          const abs = h24Now - 23 + k;
          return [hh2(abs), hh2(abs + 1), abs < 0 ? 1 : 0, (abs + 24) % 24];
        })
      : Array.from({ length: 24 }, (_, k): H24Slot => [hh2(k), hh2(k + 1), 0, k]);
  /** the days a slot covers: its own day, or the 7 days for "Last 7 days" */
  const slotDays = (sl: H24Slot) => (sl[2] < 0 ? H24_7 : [sl[2]]);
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
  const h24Pk = h24Shown.length ? h24Shown.reduce((m, q) => (q[0] > m[0] ? q : m))[1] : 0;
  // Off-peak hour (10 Dec 2026): the hour with the least fuel used (the first one on a tie)
  const h24Lo = h24Shown.length ? h24Shown.reduce((m, q) => (q[0] < m[0] ? q : m))[1] : 0;
  const h24Title = h24Sel === '7' ? 'Last 7 Days' : h24Sel === '24' ? 'Last 24 Hours' : 'Today';
  const h24Span =
    h24Sel === '7'
      ? dayStr(7) + ' – ' + dayStr(1)
      : h24Sel === '24'
        ? hh2(h24Now - 23) + ' yesterday – now'
        : '00:00 – now';
  // Two lines per figure (10 Dec 2026, the developer's request): label, then value; the peak /
  // off-peak hour goes in the label ("Peak hour (19:00 – 20:00)") and its litres are the value.
  const hourLabel = (l: string, k: number) =>
    h24Shown.length ? l + ' (' + slots[k]![0] + '–' + slots[k]![1] + ')' : l;
  const hourLitres = (k: number) => (h24Shown.length ? fmt(r1(h24L[k] ?? 0)) : '—');
  const h24St = (l: string, v: ReactNode, u: string, sub: ReactNode) => (
    <div className="h24st" title={l}>
      <span>{l}</span>
      <b>
        {v}
        {u ? (
          <>
            {' '}
            <small>{u}</small>
          </>
        ) : null}
      </b>
      {sub ? <em>{sub}</em> : null}
    </div>
  );
  const vH24 = (
    <VCard
      icon={<Ic k="trend" />}
      g="green"
      title={'Fuel Consumption · ' + h24Title}
      sub={
        (h24Sel === '7' ? 'Litres used per hour of the day, 7 days added up' : 'Litres used per hour') +
        ' · all ' +
        LIVE.length +
        ' vehicles · ' +
        h24Span
      }
      right={
        <Dd
          id="h24-day"
          cur={h24Sel}
          opts={[
            ['24', 'Last 24 hours'],
            ['0', 'Today'],
            ['7', 'Last 7 days'],
          ]}
          label="Day"
          icon="ddlist"
          onPick={(v) => set({ h24d: v })}
        />
      }
    >
      <div>
        <div className="h24sts">
          {/* 10 Dec 2026 (the developer's request): Average per hour replaced by Off-peak hour */}
          {h24St('Total consumed fuel', fmt(r1(h24Tot)), 'L', null)}
          {h24St('Total fuel cost', SAR0(h24Cost), '', null)}
          {h24St(hourLabel('Peak hour', h24Pk), hourLitres(h24Pk), h24Shown.length ? 'L' : '', null)}
          {h24St(hourLabel('Off-peak hour', h24Lo), hourLitres(h24Lo), h24Shown.length ? 'L' : '', null)}
        </div>
        <H24Chart
          slots={slots}
          vals={h24L}
          costs={h24C}
          sel={h24Sel}
          now={h24Now}
          dLab={dLab}
          title={h24Title}
          total={h24Tot}
        />
        <div style={{ marginTop: 6, fontSize: 11, color: '#6B7685' }}>
          Demo data · hourly split of each day&apos;s litres follows a typical driving pattern.
          {h24Sel === '7' ? ' Each hour adds up the 7 days.' : ''} Hover a point for that hour.
        </div>
      </div>
    </VCard>
  );

  /* Fuel Alerts (design 10 Dec): today's fuel alerts (Fuel Filling, Theft, Drain, Max / Min
     Threshold, Sensor Disconnected) whose time has passed, newest first, in the look of the Overview
     tab's "Alerts · Today" card. Not clickable. Leakage and Fuel Consumption High are not alerts. */
  const FA_GRAD: Partial<Record<TKey, string>> = {
    fill: 'green',
    theft: 'red',
    drain: 'orange',
    max: 'blue',
    min: 'amber',
    disc: 'grey',
  };
  const faTxt = (e: FEv) => {
    const p = (q: number | null) => (q == null ? '' : Math.round((q / (e.V.cap || 1)) * 100) + '%');
    return e.type === 'fill'
      ? '+' + fmt(e.litres) + ' L · ' + p(e.before) + ' → ' + p(e.after)
      : e.type === 'theft'
        ? '−' + fmt(e.litres) + ' L · ' + p(e.before) + ' → ' + p(e.after)
        : e.type === 'drain'
          ? 'Level flat at ' + e.pct + '%' + (e.hours ? ' · ' + e.hours + ' h' : '')
          : e.type === 'min'
            ? 'Level ' + e.pct + '% · below ' + MINP + '%'
            : e.type === 'max'
              ? 'Tank at ' + e.pct + '%'
              : 'No reading from the fuel sensor';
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
      title="Fuel Alerts"
      sub="Today"
      right={
        faList.length ? (
          <span className="falc" title={`${faList.length} fuel alerts today`}>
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
                  <b title={T[e.type].name}>{T[e.type].name}</b>
                  <span title={e.V.plate + ' · ' + faTxt(e) + (e.loc ? ' · ' + e.loc : '')}>
                    {e.V.plate} · {faTxt(e)}
                  </span>
                </span>
                <span className="fw">
                  <Ic k="clock" s={12} />
                  {e.time}
                </span>
              </div>
            ))
          ) : (
            <div className="empty">No fuel alerts today.</div>
          )}
        </div>
      </div>
    </VCard>
  );

  /* Fuel Alert Summary (10 Dec 2026, the developer's request; not in the design): the Overview tab's
     Alert Summary table (same markup and look, `.vs-alerts .td-heat` in dash.css) with only the fuel
     alerts of the Fuel Alerts card (FA_GRAD), counted over the vehicles with a fuel sensor for
     Yesterday, Last 7 days (today so far + the 6 days before) and Last 30 days (today so far + 29),
     the Overview's periods. Today's events count only once their time has passed. Demo events. */
  const ASUM_PERIODS: [string, number, number][] = [
    ['Yesterday', 1, 1],
    ['Last 7 days', 0, 6],
    ['Last 30 days', 0, 29],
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
      title="Fuel Alert Summary"
      sub="Fuel alerts over time by type"
    >
      <div className="vs-alerts fas">
        <div className="td-heat-scroll">
          <table className="td-table td-heat">
            <thead>
              <tr>
                <th>Category</th>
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
              {asumRows.map((r) => (
                <tr key={r.k}>
                  <td>
                    <span
                      className="td-heat__cat"
                      title={T[r.k].name}
                      style={{ ['--tone' as string]: T[r.k].hue }}
                    >
                      <Ic k={T[r.k].icon} s={15} />
                      <span>{T[r.k].name}</span>
                    </span>
                  </td>
                  {r.values.map((v, i) => (
                    <td key={i} className="num td-heat__td">
                      <span
                        className="td-heat__cell"
                        title={`${T[r.k].name} · ${ASUM_PERIODS[i]![0]}: ${v}`}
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
                <td>Total alerts</td>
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
    fullPanel,
    drill,
  };
}

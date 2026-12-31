// Fuel Details popup › Fuel Cost by Day (15 Dec 2026, dev/irfan, the developer's request: "Fuel Cost by Day,
// this widget add in grid view fuel popup"). The Dashboard Fuel tab's card (dash/fuel/view.tsx `vCost`) for this
// one vehicle: the same day tabs (last 30 days, five at a time, arrows for earlier days, Yesterday picked first)
// and the same tiles in the Overview's Distribution Summary look, with the same markup and class names, so the
// Dashboard's styles (dash.css `.st-dash .vs-dist`, dash/fuel.css `[data-dft] .xtab…`, `.xdist`) apply. The
// figures use the Dashboard's own day records and events (`buildVehicles`, `makeModel`), so the popup and the
// Dashboard agree. One vehicle has one fuel type, so there is no fuel type dropdown or split. Per vehicle the
// drain tile shows the hours the level stayed flat (the Dashboard counts vehicles) and the filled tile counts
// refuel events. The popup's own heading (IT-0055 "one heading style"). Demo data, as on the Dashboard.
// 16 Dec 2026 (dev/irfan, the developer's request: "change it like the fuel dashboard's Fuel Cost by Day"):
// the Dashboard card's current look: day tabs (three here) with the day's fuel price per litre after the date,
// "Fuel consumption (idle)", drain as hours flat with the "No fuel lost" pill, and a count line under the
// value (refuels, theft events, drain events, over target) as the Dashboard's vehicle count line (`.xdv`).
// 18 Dec 2026 (dev/irfan, the developer's request: "apply the Fuel Dashboard's UI changes to the Fuel popup"): the
// Dashboard's Day-wise Overall Fuel Status look (CP-28): five day tabs, each with only the date then only the price
// per litre; tiles in the order filled, consumed, idle consumption, high consumption, drain, theft; no pill on the
// drain tile; "Vs prev"; no hover texts (screen readers keep them).
// 30 Dec 2026 (dev/irfan, the developer's request, P-0181): no Fuel drain tile: the day's drain (hours flat, events)
// is a small chip in the card's top-right corner; a new tile **Actual consumed** (labelled "Fuel standard consumed" until P-0182) = fuel consumed without idle
// and high consumption (the fuel the vehicle needed for its driving); **Fuel consumed** is now the day's total =
// standard consumed + theft + idle consumption + high consumption (litres and money alike), so theft counts in it.
// Tiles: filled, consumed (total), standard consumed, idle consumption, high consumption, theft. Popup only: the
// Dashboard's card and the other popup cards keep their own figures.
import { useMemo, useState, type ReactNode } from 'react';
import { SAR, dayStr, litres2, r2, type FuelCost } from '../../shared/fuel';
import { cost0 } from '../../shared/fuelPriceText';
import { GRAD, buildVehicles, fmt, lit, makeModel, minKmplOf, r1, sum, type FEv } from '../../dash/fuel/model';
import { Ic } from '../../dash/fuel/parts';
import { dayMonth, ft, locDate, uL, weekdayLong } from '../../dash/fuel/locales';
import { stTheme } from '../../smart-track/kit';
import { I, SectionHead, type PV } from './kit';
import { pt } from './locales';
// The Dashboard Fuel tab's styles (every rule is under `[data-dft]` or `.xdist`, so only this card takes them).
import '../../dash/fuel.css';

const COST = '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>';
const XDAYS = 30;
// Five day tabs at a time, as the Dashboard (18 Dec 2026; three since 16 Dec): the tabs now show only the date
// and the price per litre, so five fit.
const XVIEW = 5;
const XMAXS = XDAYS - XVIEW;
/** The tiles' colours (Dashboard `XC`). */
const XC: Record<string, string> = {
  blue: '#0363FF',
  green: '#009863',
  red: '#F90507',
  violet: '#7C4DFF',
  orange: '#FF5A14',
  amber: '#D98E04',
  teal: '#2B98A5',
};

export interface XZ {
  consL: number;
  cons: number;
  fillL: number;
  fill: number;
  fillN: number;
  thL: number;
  th: number;
  thN: number;
  idL: number;
  id: number;
  drH: number;
  drN: number;
  hcL: number;
  hc: number;
  /** the day's fuel price per litre (the vehicle's own price; 0 on a day without data) */
  pr: number;
}
const ZERO: XZ = { consL: 0, cons: 0, fillL: 0, fill: 0, fillN: 0, thL: 0, th: 0, thN: 0, idL: 0, id: 0, drH: 0, drN: 0, hcL: 0, hc: 0, pr: 0 };

export const xDate = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
};

/** This vehicle's fuel figures per day, index = days back (0 = today so far … 30), from the Dashboard's own
 *  model, so every popup card that uses it agrees with the Dashboard. Empty without a fuel sensor. Also used
 *  by Fuel Expenses vs Idling Losses (FuelExpenses.tsx). */
/** Each day's figures, index = days ago (0 = today) up to `count` (default the card's 30 days; Fuel Expenses asks
 *  for more to cover Last month, 15 Dec 2026). */
export function useVehicleFuelDays(v: PV, cost: FuelCost, count: number = XDAYS): XZ[] {
  return useMemo(() => {
    if (!v.fuel?.hasSensor) return [] as XZ[];
    const V = buildVehicles(
      // P-0203: with the vehicle's Consumption threshold (%) for the high consumption rule
      [{ id: v.id, plate: v.plate, name: v.name, driver: '', group: '', vtype: '', vstatus: '', loc: v.location, consPct: v.fuelConsPct ?? undefined }],
      new Map([[v.id, { today: v.fuel, yesterday: v.fuelYesterday ?? v.fuel }]]),
      () => cost,
      false,
    )[0]!;
    const { dayRec, eventsOf } = makeModel();
    // The Dashboard's idle share and high-consumption rules (view.tsx `lsIdle`, `hcOf`).
    const f = V.f;
    const idleShare =
      (f.consumed ? Math.min(0.3, (f.idleL || 0) / f.consumed) : 0.06 + (V.h % 8) / 100) || 0.08;
    const dayOf = (n: number): XZ => {
      const live = !(n === 0 ? V.ft.noData : V.f.noData);
      if (!live) return ZERO;
      const ev = eventsOf(V, n, {});
      const of = (k: string) => ev.filter((e) => e.type === k);
      const L = (l: FEv[]) => sum(l, lit);
      const z = { consL: 0, fillL: 0, thL: 0, idL: 0 };
      if (n === 0) {
        z.consL = V.ft.consumed || 0;
        z.fillL = V.ft.refuel || 0;
        z.thL = V.ft.theft || 0;
        z.idL = V.ft.idleL || 0;
      } else {
        z.consL = dayRec(V, n).consumed || 0;
        z.idL = r2(z.consL * idleShare);
        z.fillL = L(of('fill'));
        z.thL = L(of('theft'));
      }
      const fd = n === 0 ? V.ft : V.fy;
      const d = dayRec(V, n);
      // P-0203: high consumption below the target less the vehicle's Consumption threshold (%) (was a fixed 82 %)
      const hcL = fd.noData || !d.kmpl || d.kmpl >= minKmplOf(V.target, V.consPct) ? 0 : Math.max(0, r2(d.consumed - d.distance / V.target));
      const dr = of('drain');
      return {
        consL: z.consL,
        cons: z.consL * V.rate,
        fillL: z.fillL,
        fill: z.fillL * V.rate,
        fillN: of('fill').length,
        thL: z.thL,
        th: z.thL * V.rate,
        thN: of('theft').length,
        idL: z.idL,
        id: z.idL * V.rate,
        drH: r1(sum(dr, (e) => e.hours || 0)),
        drN: dr.length,
        hcL,
        hc: hcL * V.rate,
        pr: V.rate > 0 ? V.rate : 0,
      };
    };
    return Array.from({ length: count + 1 }, (_, n) => dayOf(n));
  }, [v.id, v.plate, v.name, v.location, v.fuel, v.fuelYesterday, cost, count]);
}

export function FuelCostDay({ v, cost }: { v: PV; cost: FuelCost }) {
  // Dashboard start state: first tab today (xd 0), Yesterday picked (xs 1).
  const [xd, setXd] = useState(0);
  const [xs, setXs] = useState(1);
  const days = useVehicleFuelDays(v, cost);
  // No fuel price for this vehicle (bug sheet row 19): costs show "—", not "SAR 0"; litres unchanged.
  const priced = cost.rate > 0;
  const SAR0 = (n: number) => cost0(n, priced);

  if (!days.length) return null;

  const xw = Math.min(xd, XMAXS);
  const sel = Math.max(xw, Math.min(xw + XVIEW - 1, xs));
  const Z = days[sel] ?? ZERO;
  const PZ = days[sel + 1] ?? ZERO;
  const xLbl = (n: number) => (n === 0 ? ft('period.today') : n === 1 ? ft('period.yesterday') : weekdayLong(xDate(n)));
  const xn = (k: number) => ft(k === 1 ? 'x.eventOne' : 'x.eventMany', { n: k });
  // "Vs prev" compares litres (drain: hours flat), not the cost (bug sheet row 3, 25 Dec 2026).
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
  const nav = (dir: 'newer' | 'older') => {
    const d = Math.max(0, Math.min(XMAXS, xw + (dir === 'older' ? 1 : -1)));
    setXd(d);
    setXs(Math.max(d, Math.min(d + XVIEW - 1, sel)));
  };
  const arrow = (dir: 'newer' | 'older', dis: boolean, lbl: string, d: string) => (
    <button type="button" className="xtn" disabled={dis} aria-label={lbl} onClick={() => nav(dir)}>
      <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block' }} aria-hidden="true">
        <path d={d} />
      </svg>
    </button>
  );
  const tab = (n: number) => {
    const z = days[n] ?? ZERO;
    return (
      <button
        key={n}
        type="button"
        className={n === sel ? 'xtab on' : 'xtab'}
        aria-pressed={n === sel}
        aria-label={`${xLbl(n)}, ${locDate(dayStr(n))}${n === 0 ? ' ' + ft('x.soFar') : ''}: ${SAR0(z.cons)} · ${litres2(z.consL)} ${uL()}${z.pr ? ' · ' + ft('x.price', { p: SAR(z.pr), u: uL() }) : ''}`}
        onClick={() => setXs(n)}
      >
        {/* Two rows as the Dashboard (18 Dec 2026): only the date, then only the day's fuel price per litre. */}
        <span className="xtr">
          <b>{dayMonth(xDate(n))}</b>
        </span>
        <em className="xtp">{z.pr ? ft('x.price', { p: SAR(z.pr), u: uL() }) : '—'}</em>
      </button>
    );
  };
  /** share of the day's fuel consumed (drain: share of the day the level stayed flat) */
  const pct = (a: number, b: number) => (b ? Math.max(0, Math.min(100, Math.round((a / b) * 1000) / 10)) : 0);
  // [label, icon, colour, value, unit, pill, note, change, bar %, bar text, count line under the value]
  // The Dashboard's tiles; its vehicle counts become this vehicle's event counts.
  // P-0181: standard consumed = consumed − idle − high consumption (never below 0); consumed = the total.
  const split = (z: XZ) => {
    const stdL = Math.max(0, z.consL - z.idL - z.hcL);
    const std = Math.max(0, z.cons - z.id - z.hc);
    return { stdL, std, totL: stdL + z.thL + z.idL + z.hcL, tot: std + z.th + z.id + z.hc };
  };
  const S = split(Z);
  const PS = split(PZ);
  const tiles: [string, string, string, string, string, string, string, ReactNode, number, string, string][] = [
    [ft('col.fuelConsumed'), 'fuel', 'blue', litres2(S.totL), uL(), SAR0(S.tot), S.totL && priced ? SAR(S.tot / S.totL) + ' / ' + uL() : '—', xChg(S.totL, PS.totL), S.totL ? 100 : 0, ft('x.barAll'), ''],
    [pt('fuel.cbdStd'), 'gauge', 'teal', litres2(S.stdL), uL(), SAR0(S.std), '', xChg(S.stdL, PS.stdL), pct(S.stdL, S.totL), '', ''],
    [ft('col.fuelFilled'), 'refuel', 'green', litres2(Z.fillL), uL(), SAR0(Z.fill), xn(Z.fillN), xChg(Z.fillL, PZ.fillL), pct(Z.fillL, S.totL), '', xn(Z.fillN)],
    [ft('loss.theft'), 'theft', 'red', litres2(Z.thL), uL(), SAR0(Z.th), xn(Z.thN), xChg(Z.thL, PZ.thL, true), pct(Z.thL, S.totL), '', xn(Z.thN)],
    [ft('x.idleCons'), 'pulse', 'violet', litres2(Z.idL), uL(), SAR0(Z.id), ft('x.engineOn'), xChg(Z.idL, PZ.idL, true), pct(Z.idL, S.totL), '', ''],
    [ft('x.highCons'), 'high', 'amber', litres2(Z.hcL), uL(), SAR0(Z.hc), pt('fuel.cbdOverTarget'), xChg(Z.hcL, PZ.hcL, true), pct(Z.hcL, S.totL), '', Z.hcL ? pt('fuel.cbdOverTarget') : ''],
  ];
  // Tile order (P-0181): filled, consumed (total), standard consumed, idle consumption, high consumption, theft.
  const ORDER = ['refuel', 'fuel', 'gauge', 'pulse', 'high', 'theft'];
  // P-0181: the day's drain as a chip in the card's top-right corner (was a tile).
  const drain = (
    <span
      className="fd-cbd__drain"
      role="note"
      aria-label={`${ft('dv.drain')} · ${xLbl(sel)}: ${fmt(Z.drH)} ${ft('loss.hFlatUnit')} · ${xn(Z.drN)}`}
      style={{
        marginInlineStart: 'auto',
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
      <span style={{ opacity: 0.8 }}>· {xn(Z.drN)}</span>
    </span>
  );
  tiles.sort((a, b) => ORDER.indexOf(a[1]) - ORDER.indexOf(b[1]));

  return (
    <section aria-label={ft('x.title')} className="pp-card fd-card fd-cbd" data-dft="">
      <SectionHead icon={<I d={COST} size={16} />} tone="green" title={ft('x.title')} sub={pt('fuel.cbdSub')} extra={drain} />
      <div className="xtabs">
        {arrow('newer', xw === 0, ft('x.later'), 'm15 18-6-6 6-6')}
        <div className="xtl" style={{ ['--xview' as string]: XVIEW }}>{Array.from({ length: XVIEW }, (_, i) => xw + i).map(tab)}</div>
        {arrow('older', xw >= XMAXS, ft('x.earlier'), 'm9 18 6-6-6-6')}
      </div>
      <div className="st-dash fd-cbd__dash" data-st="" data-theme={stTheme()}>
        <div className="vs-dist xdist">
          <div className="td-dist">
            {tiles.map(([l, icn, g, val, u, pill, note, chg, p, barKey, vl]) => {
              const bar =
                barKey === 'day'
                  ? pt('fuel.cbdBarDay', { p: fmt(p) })
                  : barKey || ft('x.barCons', { p: fmt(p) });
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
                  aria-label={[`${l} · ${xLbl(sel)}: ${val} ${u}`, vl, pill, note, bar].filter(Boolean).join(' · ')}
                >
                  <span className="td-dist__icon">
                    <Ic k={icn} s={22} />
                  </span>
                  <span className="td-dist__label">{l}</span>
                  {/* an empty pill (Fuel drain) keeps its place, unseen, so the values stay level */}
                  <span className="td-dist__sub" style={pill ? undefined : { visibility: 'hidden' }}>
                    {pill || '—'}
                  </span>
                  <strong className="td-dist__pct">
                    {val}
                    <em>{u}</em>
                  </strong>
                  {/* count line (empty on the other tiles, so the bars stay level) */}
                  <span className="xdv">{vl}</span>
                  <span className="xdc">
                    <small>{ft('x.vsBefore')}</small>
                    {chg}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

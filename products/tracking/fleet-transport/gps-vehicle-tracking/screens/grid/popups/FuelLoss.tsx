// Fuel Details popup › Fuel Theft, Idle & Drain (18 Dec 2026, dev/irfan, the developer's request "add the recommended
// widgets": Dashboard widgets that suit one vehicle). The Dashboard Fuel tab's loss pie (dash/fuel/view.tsx `vLoss`)
// for this vehicle: a glass pie of the litres lost to theft, idling and over-consumption (litres over the mileage
// target), the rows beside it with the litres, the share and the change against the period before, and a Fuel drain
// row (hours the level stayed flat; not a slice, no fuel lost). Same markup and class names as the Dashboard
// (`.pz`, `.lzt`… under `[data-dft]` in dash/fuel.css). Single vehicle: each row's second line is the cost of that
// fuel (or the number of drain events) instead of "N vehicles". The figures are the popup's own day records
// (`useVehicleFuelDays`, the Dashboard's model), so they agree with Fuel Cost by Day. Colours: the Dashboard's own
// (theft red, idle violet, high consumption amber, drain orange; `msCol`) and its 172px pie (18 Dec 2026, the
// developer's request "UI like the fuel dashboard"; first built in the popup's green shades). Demo data, as the popup.
import { useState } from 'react';
import { litres2, type FuelCost } from '../../shared/fuel';
import { cost0 } from '../../shared/fuelPriceText';
import { fmt, gr, msCol, r1 } from '../../dash/fuel/model';
import { Donut, Ic, type DSeg } from '../../dash/fuel/parts';
import { ft, uL } from '../../dash/fuel/locales';
import { useVehicleFuelDays, type XZ } from './FuelCostDay';
import { periodDays } from './FuelExpenses';
import { PeriodPicker } from './FuelTrends';
import { I, SectionHead, type PV } from './kit';
import { pt } from './locales';
import '../fuel.css';
import '../../dash/fuel.css';

const ICON =
  '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/><path d="M4 4l16 16"/>';
/** The Dashboard's loss colours (`msCol`, one fuel type "Fuel"): theft red, idle violet, high consumption amber,
 *  drain orange, for the slices and the row tiles. */
const MEASURE: Record<string, string> = { th: 'theft', id: 'idle', hc: 'high', drH: 'drain' };
const col = (k: string) => msCol(MEASURE[k]!, 'Fuel');
const ROWS: ['th' | 'id' | 'hc', string, string][] = [
  ['th', 'theft', 'loss.theft'],
  // the full name "Idle fuel consumption" in the popup (30 Dec 2026, prompt P-0174); the Dashboard keeps "Idle fuel"
  ['id', 'pulse', 'loss.idleFull'],
  ['hc', 'high', 'loss.high'],
];

/** The period before the picked one, as "days ago": Today → yesterday, Last 7 / 30 days → the 7 / 30 days before,
 *  Last month → the calendar month before it. */
function prevDays(p: string): number[] {
  if (p === 'today') return [1];
  if (p === 'yesterday') return [2];
  if (p !== 'month') return Array.from({ length: +p }, (_, i) => 2 * +p - i);
  const now = new Date();
  const mid = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const ago = (d: Date) => Math.round((mid - d.getTime()) / 86_400_000);
  const first = ago(new Date(now.getFullYear(), now.getMonth() - 2, 1));
  const last = ago(new Date(now.getFullYear(), now.getMonth() - 1, 0));
  return Array.from({ length: first - last + 1 }, (_, i) => first - i);
}

interface Tot {
  th: number;
  thC: number;
  thN: number;
  id: number;
  idC: number;
  hc: number;
  hcC: number;
  drH: number;
  drN: number;
}
const totals = (days: XZ[], span: number[]): Tot => {
  const t: Tot = { th: 0, thC: 0, thN: 0, id: 0, idC: 0, hc: 0, hcC: 0, drH: 0, drN: 0 };
  for (const n of span) {
    const z = days[n];
    if (!z) continue;
    t.th += z.thL;
    t.thC += z.th;
    t.thN += z.thN;
    t.id += z.idL;
    t.idC += z.id;
    t.hc += z.hcL;
    t.hcC += z.hc;
    t.drH += z.drH;
    t.drN += z.drN;
  }
  return t;
};

export function FuelLoss({ v, cost }: { v: PV; cost: FuelCost }) {
  const [per, setPer] = useState('yesterday');
  const span = per === 'today' ? [0] : periodDays(per);
  const before = prevDays(per);
  const days = useVehicleFuelDays(v, cost, Math.max(60, ...before));
  if (!days.length) return null;

  const T = totals(days, span);
  const P = totals(days, before);
  const tot = T.th + T.id + T.hc;
  const pct = (x: number) => (tot ? Math.round((x / tot) * 100) : 0);
  const prevName = ft('loss.prev.' + (per === 'today' ? 't' : per === 'yesterday' ? 'y' : per === 'month' ? 'm' : per));
  // The Dashboard's change chip: more fuel lost is bad (▲ red), less is good (▼ green).
  const chg = (cur: number, b: number, unit: string, show: (n: number) => string = (n) => fmt(r1(n))) => {
    const tip = `${prevName}: ${show(b)} ${unit}`;
    if (!b)
      return (
        <span className="lzc" title={tip}>
          {cur ? ft('x.new') : ft('x.noChange')}
        </span>
      );
    const p = Math.round(((cur - b) / b) * 100);
    return (
      <span className={'lzc' + (!p ? '' : p > 0 ? ' bad' : ' good')} title={tip}>
        {p > 0 ? '▲' : p < 0 ? '▼' : ''}
        {Math.abs(p)}%
      </span>
    );
  };
  const segs: DSeg[] = ROWS.map(([k, , l]) => ({
    l: ft(l),
    v: T[k],
    c: col(k),
    t: `${ft(l)}: ${litres2(T[k])} ${uL()} (${pct(T[k])}%)`,
  }));
  const events = (n: number) => pt(n === 1 ? 'fuel.lossEvOne' : 'fuel.lossEvMany', { n: fmt(n) });
  const tile = (k: string) => ({ background: gr(col(k), 135) });

  return (
    <section aria-label={ft('loss.title')} className="pp-card fd-card fd-loss" data-dft="">
      <SectionHead
        icon={<I d={ICON} size={16} />}
        tone="red"
        title={ft('loss.title')}
        sub={pt('fuel.lossSub')}
        extra={
          <span style={{ marginInlineStart: 'auto' }}>
            <PeriodPicker value={per} onChange={setPer} />
          </span>
        }
      />
      <div className="pz">
        <div className="pzc">
          {tot ? (
            <Donut segs={segs} big={litres2(tot)} small={ft('loss.litresLost')} px={172} lab />
          ) : (
            <div className="empty">{pt('fuel.lossNone')}</div>
          )}
        </div>
        <div className="lzk">
          {ROWS.map(([k, ic, l]) => (
            <div className="lzt" key={k}>
              <span className="lzi" style={tile(k)}>
                <Ic k={ic} s={15} />
              </span>
              <span className="lzn">
                <span className="lznh">
                  <b>{ft(l)}</b>
                  {chg(r1(T[k]), P[k], uL(), litres2)}
                </span>
                {/* one vehicle: the cost of that fuel (theft also its events), not "N vehicles" */}
                <em>
                  {/* no fuel price for this vehicle: "—", not "SAR 0" (bug sheet row 19) */}
                  {cost0(k === 'th' ? T.thC : k === 'id' ? T.idC : T.hcC, cost.rate > 0)}
                  {k === 'th' ? ' · ' + events(T.thN) : ''}
                </em>
              </span>
              <span className="lzv">
                <span>
                  {litres2(T[k])}
                  <small>{uL()}</small>
                </span>
                <span className="lzp">{pct(T[k])}%</span>
              </span>
            </div>
          ))}
          {/* Fuel drain: hours flat, under the slices' rows (not a slice: no fuel lost) */}
          <div className="lzt">
            <span className="lzi" style={tile('drH')}>
              <Ic k="drain" s={15} />
            </span>
            <span className="lzn">
              <span className="lznh">
                <b>{ft('loss.drain')}</b>
                {chg(r1(T.drH), P.drH, ft('loss.hFlatUnit'))}
              </span>
              <em>{events(T.drN)}</em>
            </span>
            <span className="lzv">
              <span>
                {fmt(r1(T.drH))}
                <small>{ft('loss.hFlatUnit')}</small>
              </span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

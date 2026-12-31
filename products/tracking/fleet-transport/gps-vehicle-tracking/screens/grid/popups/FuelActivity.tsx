// Fuel Details popup: Fuel Activity Timeline and Fuel Consumption Overview (11 Dec 2026, dev/irfan, the
// developer's request: "the Activity Timeline and Odometer Overview widgets of Vehicle Details, with only
// fuel data"). Same cards, markup and styles as Vehicle Details' ActivityTimeline / OdoOverview (dash.tsx,
// `.pp-vt` in popups-details.css), filled with the shared fuel demo data (screens/shared/fuel.ts):
// - Timeline: day tabs (last 30 days, seven at a time, each with the day's fuel cost and litres; 14 Dec 2026,
//   the developer's request, replacing the six fuel cards and the Today · Yesterday · Last 7 / 30 days
//   dropdown) and the 24-hour bar of the picked day. The bar follows the vehicle's own day activity (`vtDay`,
//   the same one Vehicle Details' Activity Timeline shows): driving and idle parts carry their share of the
//   day's litres, stopped / towed parts use no fuel (empty track), a drain day is one flat part; refuels and
//   thefts are marks at their time (today: the fuel events' hours; earlier days: a demo time).
// - Overview: litres used today so far, then one fuel-drop card per day for the last six days.
// Demo data, labelled under the popup ("Fuel readings, events and history: demo data").
import { useId, useMemo, useState } from 'react';
import { SAR, SAR0, litres2, r2, type FuelRecord } from '../../shared/fuel';
import { unitText as U } from '../locales';
import { CLOCK, INFO, vtDay, vtDur, vtDur2, vtPct, type VtKey } from './dash';
import { I, IC, clock12, fmtDay, pad, rng, usedL, type PV } from './kit';
import type { XZ } from './FuelCostDay';
import { isArabic, pt } from './locales';

const FUEL_ICON = IC.fuel;

type Kind = 'drive' | 'idle' | 'high' | 'refuel' | 'theft' | 'drain' | 'noread';
/** Each fuel kind takes one of the Activity Timeline's colour classes; driving has its own violet (`is-drive`,
 *  30 Dec 2026, prompt P-0184: the developer wanted it apart from the teal / green of the other parts). */
// P-0204: driving = the Day-wise "Actual consumed" teal, idle = its "Idle consumption" violet (`is-drive`,
// `is-fidle` in popups-details.css); refuel green, theft red, drain orange as before
const TONE: Record<Kind, VtKey | 'drive' | 'fidle' | 'fhigh'> = {
  drive: 'drive',
  idle: 'fidle',
  // P-0216: high consumption in the Day-wise "High consumption" amber (litres only, no part of the bar)
  high: 'fhigh',
  refuel: 'running',
  theft: 'stopped',
  drain: 'overspeed',
  noread: 'notrans',
};
const ORDER: Kind[] = ['drive', 'idle', 'high', 'refuel', 'theft', 'drain', 'noread'];
/** A part of the bar: [start, end] in minutes from midnight; marks are refuels / thefts at one time. */
interface Seg {
  a: number;
  b: number;
  k: Kind;
  litres?: number;
  /** P-0216: a driving part's share of the day's high consumption (litres; shown in its tooltip). */
  high?: number;
  at?: number;
  /** Days ago of the part (periods of several days). */
  day?: number;
}
/** Day tabs: the last 30 days (0 = today), seven shown at a time (the Dashboard Fuel tab's Fuel Cost by Day
 *  look; 7 instead of its 5 so each tab is narrower on the full-width card, 14 Dec 2026). */
const DAYS = 30;
const VIEW = 7;
const MARK_W = 14; // a mark's width on the bar, in minutes
const r1 = (n: number) => Math.round(n * 10) / 10;
const pctOf = (a: number, b: number) => {
  if (!a || !b) return '0%';
  const p = Math.round((a / b) * 1000) / 10;
  return (p % 1 ? p.toFixed(1) : p.toFixed(0)) + '%';
};
const lit = (n: number) => U(litres2(n) + ' L');

/** One day's fuel activity (`back` days ago) for a vehicle with a fuel sensor. */
function fuelDay(v: PV, f: FuelRecord, back: number, markW = MARK_W, days: XZ[] = []) {
  if (f.noData) return null;
  const dd = vtDay(v, back);
  const hist = back ? f.history30[back - 1] : undefined;
  if (!dd || (back && !hist)) return null;
  const consumed = back ? hist!.consumed : f.consumed;
  const refuelL = back ? hist!.refuelled : f.refuel;
  const theftL = back ? hist!.theft : f.theft;
  const kmpl = back ? hist!.kmpl : f.kmpl;
  // Bar parts from the vehicle's activity (a drain day: the level stays flat, the vehicle is not used).
  const base: Seg[] = [];
  const noTx = dd.spans.find((s) => s[2] === 'notrans');
  if (!back && f.drainFlat) {
    const end = noTx ? noTx[0] : dd.L;
    base.push({ a: 0, b: end, k: 'drain' });
    if (end < dd.L) base.push({ a: end, b: dd.L, k: 'noread' });
  } else
    dd.spans.forEach(([a, b, s]) => {
      const k: Kind | null =
        s === 'running' || s === 'overspeed' ? 'drive' : s === 'idle' ? 'idle' : s === 'notrans' ? 'noread' : null;
      if (!k) return;
      const last = base[base.length - 1];
      if (last && last.k === k && last.b === a) last.b = b;
      else base.push({ a, b, k });
    });
  const mins = (k: Kind) => base.reduce((t, s) => t + (s.k === k ? s.b - s.a : 0), 0);
  const dMin = mins('drive');
  const iMin = mins('idle');
  // P-0216: idle and high consumption are the Dashboard's daily figures (Fuel Cost by Day, `useVehicleFuelDays`):
  // today the record's idle, earlier days the Dashboard's idle share; high consumption only below 82 % of the target.
  // Driving = Actual consumed (engine fuel − idle − high), so Driving + Idle + High + Theft = the day's Fuel consumed.
  const z = days[back];
  const idleL = back
    ? z
      ? r2(z.idL)
      : dMin + iMin
        ? r2((consumed * iMin * 0.25) / (dMin + iMin * 0.25))
        : 0
    : f.idleL;
  const highL = r2(z?.hcL ?? 0);
  const driveL = Math.max(0, r2(consumed - idleL - highL));
  base.forEach((s) => {
    if (s.k === 'drive' && dMin) {
      s.litres = (driveL * (s.b - s.a)) / dMin;
      if (highL) s.high = (highL * (s.b - s.a)) / dMin;
    }
    if (s.k === 'idle' && iMin) s.litres = (idleL * (s.b - s.a)) / iMin;
  });
  // Refuel and theft marks: today at the fuel events' hours (moved to just before now if still ahead),
  // earlier days at a demo time (refuel in the day, theft at night).
  const marks: Seg[] = [];
  const mark = (k: Kind, m: number, litres: number) => {
    const at = Math.max(markW / 2, Math.min(dd.L - markW / 2, m));
    marks.push({ a: at - markW / 2, b: at + markW / 2, k, litres, at });
  };
  if (!back)
    f.events.forEach((e) => {
      if ((e.kind === 'refuel' || e.kind === 'theft') && e.litres)
        mark(e.kind, Math.min(e.t * 60, dd.L - 15), e.litres);
    });
  else {
    const r = rng(v.plate + 'fat' + back);
    if (refuelL) mark('refuel', (7 + Math.floor(r() * 11)) * 60 + Math.floor(r() * 60), refuelL);
    if (theftL) mark('theft', (1 + Math.floor(r() * 3)) * 60 + Math.floor(r() * 60), theftL);
  }
  const count = (k: Kind) => marks.filter((m) => m.k === k).length;
  // P-0197: the day's Fuel consumed = driving (with high consumption) + idle + theft (mileage stays engine, P-0199).
  const total = r2(consumed + (theftL || 0));
  const dist = back ? hist!.distance : f.distToday;
  return {
    L: dd.L,
    segs: [...base, ...marks],
    consumed: total,
    driveL,
    idleL,
    highL,
    refuelL,
    theftL,
    refuels: count('refuel'),
    thefts: count('theft'),
    drainMin: mins('drain'),
    noreadMin: mins('noread'),
    kmpl, // P-0199: mileage from the engine's fuel (theft left out)
    distance: dist,
    threshold: f.threshold,
  };
}
type DayFuel = NonNullable<ReturnType<typeof fuelDay>>;

/** A period's fuel activity: one day as it is, several days added up and laid side by side (1440 min each). */
function fuelPeriod(v: PV, f: FuelRecord, backs: number[], zs: XZ[] = []) {
  if (backs.length === 1) {
    const d = fuelDay(v, f, backs[0]!, MARK_W, zs);
    return d && { ...d, span: 1440, elapsed: d.L, days: [{ back: backs[0]!, off: 0 }] };
  }
  const markW = MARK_W * backs.length; // marks stay visible on the longer bar
  const segs: Seg[] = [];
  const days: { back: number; off: number }[] = [];
  const sum = {
    consumed: 0,
    driveL: 0,
    idleL: 0,
    highL: 0,
    refuelL: 0,
    theftL: 0,
    refuels: 0,
    thefts: 0,
    drainMin: 0,
    noreadMin: 0,
    distance: 0,
  };
  let any = false;
  let elapsed = 0;
  backs.forEach((b, i) => {
    const off = i * 1440;
    days.push({ back: b, off });
    const d: DayFuel | null = fuelDay(v, f, b, markW, zs);
    elapsed += d ? d.L : b ? 1440 : 0;
    if (!d) return;
    any = true;
    d.segs.forEach((x) =>
      segs.push({ ...x, a: x.a + off, b: x.b + off, at: x.at != null ? x.at + off : undefined, day: b }),
    );
    (Object.keys(sum) as (keyof typeof sum)[]).forEach((k) => (sum[k] += d[k] ?? 0));
  });
  if (!any) return null;
  // Marks drawn last so they stay on top of the day parts.
  segs.sort((x, y) => Number(x.at != null) - Number(y.at != null));
  return {
    ...sum,
    consumed: r2(sum.consumed),
    driveL: r2(sum.driveL),
    idleL: r2(sum.idleL),
    highL: r2(sum.highL),
    refuelL: r2(sum.refuelL),
    theftL: r2(sum.theftL),
    // P-0199: engine fuel = consumed (with theft, P-0197) − theft
    kmpl: sum.consumed - sum.theftL > 0 ? r1(sum.distance / (sum.consumed - sum.theftL)) : null,
    threshold: f.threshold,
    segs,
    L: elapsed,
    span: backs.length * 1440,
    elapsed,
    days,
  };
}

const dateOf = (back: number) => {
  const d = new Date();
  d.setDate(d.getDate() - back);
  return d;
};

function FatBody({ v, f, back, days }: { v: PV; f: FuelRecord; back: number; days: XZ[] }) {
  const backs = useMemo(() => [back], [back]);
  const multi = backs.length > 1;
  const dayText = fmtDay(dateOf(back));
  const dd = useMemo(() => fuelPeriod(v, f, backs, days), [v, f, backs, days]);
  const [hover, setHover] = useState<number | null>(null);
  const [on, setOn] = useState<number | null>(null);
  if (!dd)
    return (
      <p className="vd-note">
        <I d={INFO} size={14} />
        {multi
          ? pt('fuel.fat.noDataPeriod')
          : back
            ? pt('fuel.fat.noData', { day: fmtDay(dateOf(back)) })
            : pt('fuel.fat.noDataToday')}
      </p>
    );
  const span = dd.span;
  const ofUsed = (l: number) => pt('fuel.fat.ofUsed', { p: '⁦' + pctOf(l, dd.consumed) + '⁩' });
  const card: Record<Kind, [string, string]> = {
    drive: [lit(dd.driveL), ofUsed(dd.driveL)],
    idle: [lit(dd.idleL), ofUsed(dd.idleL)],
    high: [lit(dd.highL), ofUsed(dd.highL)],
    refuel: [
      dd.refuelL ? U('+' + litres2(dd.refuelL) + ' L') : U(litres2(0) + ' L'),
      dd.refuels ? pt(dd.refuels === 1 ? 'fuel.fat.refuel1' : 'fuel.fat.refuelN', { n: dd.refuels }) : pt('fuel.fat.noRefuel'),
    ],
    theft: [
      dd.theftL ? U('−' + litres2(dd.theftL) + ' L') : U(litres2(0) + ' L'),
      dd.thefts ? pt(dd.thefts === 1 ? 'fuel.fat.event1' : 'fuel.fat.eventN', { n: dd.thefts }) : pt('fuel.fat.none'),
    ],
    drain: [vtDur(dd.drainMin), dd.drainMin ? pt('fuel.fat.below', { p: dd.threshold }) : pt('fuel.fat.none')],
    noread: [
      vtDur(dd.noreadMin),
      pt(multi ? 'fuel.fat.ofPeriod' : back ? 'dash.ofDay' : 'dash.ofToday', {
        p: '⁦' + vtPct(dd.noreadMin, dd.elapsed) + '⁩',
      }),
    ],
  };
  const label = (k: Kind) => pt('fuel.fat.k.' + k);
  const tipAt = on ?? hover;
  const tip = tipAt != null ? dd.segs[tipAt] : undefined;
  const tipValue = (s: Seg) =>
    s.k === 'refuel'
      ? U('+' + litres2(s.litres) + ' L')
      : s.k === 'theft'
        ? U('−' + litres2(s.litres) + ' L')
        : s.litres != null
          ? lit(s.litres) + (s.high ? ' · ' + label('high') + ' ' + lit(s.high) : '')
          : vtDur(s.b - s.a);
  // Several days: the part's date first, times within its own day.
  const tipTime = (s: Seg) => {
    const base = multi ? (backs.length - 1 - (s.day ?? 0)) * 1440 : 0;
    const t =
      s.at != null
        ? clock12(Math.round(s.at - base))
        : clock12(s.a - base) + ' – ' + clock12(s.b - base) + (s.litres != null ? ' · ' + vtDur(s.b - s.a) : '');
    return multi ? fmtDay(dateOf(s.day ?? 0)) + ' · ' + t : t;
  };
  // Day labels on a period bar: every day for 7 days, every 5th (ending today) for 30.
  const every = backs.length > 7 ? 5 : 1;
  const lines = multi ? backs.length + 1 : 13;
  const listed = ORDER.filter((k) =>
    k === 'drive' ? dd.driveL : k === 'idle' ? dd.idleL : k === 'high' ? dd.highL : k === 'refuel' ? dd.refuelL : k === 'theft' ? dd.theftL : k === 'drain' ? dd.drainMin : dd.noreadMin,
  );
  return (
    <>
      <div className="vd-act__axis">
        <div className="vd-act__hours" aria-hidden="true">
          {multi
            ? dd.days.map((d, i) =>
                (backs.length - 1 - i) % every ? null : (
                  <span
                    key={d.back}
                    style={
                      // a 30-day bar's last label (today, in the last thin slot) ends at the bar's end
                      every > 1 && i === backs.length - 1
                        ? { left: '100%', transform: 'translate(-100%)' }
                        : { left: ((d.off + 720) / span) * 100 + '%', transform: 'translate(-50%)' }
                    }
                  >
                    {fmtDay(dateOf(d.back))}
                  </span>
                ),
              )
            : Array.from({ length: 13 }, (_, i) => {
                const h = i * 2;
                return (
                  <span key={i} style={{ left: (i / 12) * 100 + '%' }}>
                    {pad(h % 12 || 12)} {h < 12 || h === 24 ? pt('dash.am') : pt('dash.pm')}
                  </span>
                );
              })}
        </div>
        <div className="vd-act__bar">
          {Array.from({ length: lines }, (_, i) => (
            <i key={i} className="vd-act__grid" style={{ left: (i / (lines - 1)) * 100 + '%' }} aria-hidden="true" />
          ))}
          <div
            className="vd-act__track"
            role="img"
            aria-label={pt(multi ? 'fuel.fat.ariaPeriod' : 'fuel.fat.aria', {
              period: dayText,
              list: listed.map((k) => label(k) + ' ' + card[k][0]).join(isArabic() ? '، ' : ', '),
            })}
          >
            {dd.segs.map((s, i) => (
              <span
                key={i}
                className={
                  'vd-act__seg is-' +
                  TONE[s.k] +
                  (s.a <= 0 ? ' is-first' : '') +
                  (s.b >= span ? ' is-last' : '') +
                  (i === tipAt ? ' is-on' : '')
                }
                style={{ left: (s.a / span) * 100 + '%', width: ((s.b - s.a) / span) * 100 + '%' }}
                title={label(s.k) + ' · ' + tipValue(s)}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                onClick={() => setOn((o) => (o === i ? null : i))}
              />
            ))}
          </div>
          {tip && (
            <div
              className="vd-act__tip"
              style={{ left: Math.min(multi ? 76 : 84, Math.max(multi ? 24 : 16, ((tip.a + tip.b) / 2 / span) * 100)) + '%' }}
            >
              <span>
                <i className={'is-' + TONE[tip.k]} />
                <b>{label(tip.k)}</b>
                <em className={'is-' + TONE[tip.k]}>
                  <bdi>{tipValue(tip)}</bdi>
                </em>
              </span>
              <small>
                <bdi>{tipTime(tip)}</bdi>
              </small>
            </div>
          )}
        </div>
        {/* 30 Dec 2026 (prompt P-0183, the developer's screenshot): the summary line with a colour legend at its
            right (each fuel kind in the bar's colour: idle blue, theft red …); "Hours so far" instead of "Day so far" */}
        <div className="fd-fat__bottom">
        <div className="vd-act__foot">
          <span>
            {pt(back || multi ? 'fuel.fat.used' : 'fuel.fat.usedSoFar', { l: lit(dd.consumed) })}
          </span>
          <i aria-hidden="true" />
          <span>{pt('fuel.fat.mileage', { m: dd.kmpl == null ? '—' : U(dd.kmpl + ' km/L') })}</span>
          <i aria-hidden="true" />
          <span>
            {multi
              ? pt('fuel.fat.period', { d: dayText })
              : pt(back ? 'fuel.fat.hours' : 'fuel.fat.hoursSoFar', { d: vtDur2(dd.L) })}
          </span>
        </div>
        <ul className="fd-fat__legend" aria-label={pt('fuel.fat.legend')}>
          {ORDER.map((k) => (
            <li key={k}>
              <i className={'is-' + TONE[k]} aria-hidden="true" />
              {pt('fuel.fat.lg.' + k)}
            </li>
          ))}
        </ul>
        </div>
      </div>
    </>
  );
}

/** Litres the vehicle used `back` days ago (today: so far), null without a reading. */
// P-0197: the tab's litres = Fuel consumed (driving + idle + high consumption + theft)
const usedOn = (f: FuelRecord, back: number) =>
  back ? (f.history30[back - 1] ? usedL(f.history30[back - 1]) : null) : f.noData ? null : usedL(f);
const ARROW = { newer: 'm15 18-6-6 6-6', older: 'm9 18 6-6-6-6' };

/** Day tabs as the Dashboard Fuel tab's Fuel Cost by Day: seven days at a time, arrows for the last 30 days;
 *  each tab shows the day's fuel cost and litres used by this vehicle (litres only without a fuel price). */
function DayTabs({
  f,
  rate,
  back,
  onPick,
}: {
  f: FuelRecord;
  rate: number;
  back: number;
  onPick: (b: number) => void;
}) {
  const [first, setFirst] = useState(0);
  const shift = (dir: 'newer' | 'older') => {
    const d = Math.max(0, Math.min(DAYS - VIEW, first + (dir === 'older' ? 1 : -1)));
    setFirst(d);
    onPick(Math.max(d, Math.min(d + VIEW - 1, back)));
  };
  const arrow = (dir: 'newer' | 'older', off: boolean) => (
    <button
      type="button"
      className="fat-dn"
      disabled={off}
      title={pt(dir === 'newer' ? 'fuel.fat.later' : 'fuel.fat.earlier')}
      aria-label={pt(dir === 'newer' ? 'fuel.fat.later' : 'fuel.fat.earlier')}
      onClick={() => shift(dir)}
    >
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={ARROW[dir]} />
      </svg>
    </button>
  );
  return (
    <div className="fat-days" role="group" aria-label={pt('fuel.fat.day')}>
      {arrow('newer', first === 0)}
      <div className="fat-dl">
        {Array.from({ length: VIEW }, (_, i) => first + i).map((b) => {
          const l = usedOn(f, b);
          const fig = l == null ? '—' : (rate ? SAR0(l * rate) + ' / ' : '') + lit(l);
          const day = fmtDay(dateOf(b)).replace(/ \S+$/, '');
          // The fuel price per litre on the date's row, as the Dashboard Fuel tab's Fuel Cost by Day tabs
          // (16 Dec 2026, the developer's request): the vehicle's own price, "—" without one.
          const price = rate ? SAR(rate) : '';
          return (
            <button
              key={b}
              type="button"
              className={'fat-dt' + (b === back ? ' on' : '')}
              aria-pressed={b === back}
              title={
                fmtDay(dateOf(b)) + ': ' + fig + (price ? ' · ' + pt('fuel.fat.priceTip', { p: price }) : '')
              }
              onClick={() => onPick(b)}
            >
              <span className="fat-dr">
                {/* Only the date, no weekday / Today / Yesterday (23 Dec 2026, the developer's request; P-0050). */}
                <b>{day}</b>
                <i className="fat-dp">
                  <bdi>{price ? pt('fuel.fat.price', { p: price }) : '—'}</bdi>
                </i>
              </span>
              <em>
                <bdi>{fig}</bdi>
              </em>
            </button>
          );
        })}
      </div>
      {arrow('older', first >= DAYS - VIEW)}
    </div>
  );
}

/** Fuel Activity Timeline: day tabs (last 30 days) and the fuel bar of the picked day (14 Dec 2026, dev/irfan,
 *  the developer's request: the six fuel cards and the period dropdown removed, days picked as on the
 *  Dashboard Fuel tab's Fuel Cost by Day). */
export function FuelActivityTimeline({ v, f, rate, days = [] }: { v: PV; f: FuelRecord; rate: number; days?: XZ[] }) {
  const [back, setBack] = useState(0);
  return (
    <section className="pp-vt vx-panel vd-act" aria-label={pt('fuel.fat.title')} data-plate={v.plate}>
      <header className="vx-panel__head">
        <span className="vt-badge tone-brand">
          <I d={CLOCK} size={16} />
        </span>
        <div className="vt-titles">
          <h3 className="vt-title">{pt('fuel.fat.title')}</h3>
          <p className="vt-sub">{pt('fuel.fat.sub')}</p>
        </div>
      </header>
      <div className="vd-act__body">
        <DayTabs f={f} rate={rate} back={back} onPick={setBack} />
        {/* keyed by day: a new day starts without a pinned part */}
        <FatBody key={back} v={v} f={f} back={back} days={days} />
      </div>
    </section>
  );
}

/** A fuel drop filled from the bottom by `f` (0–1): the day cards' fuel icon (14 Dec 2026, dev/irfan, the
 *  developer's request: a fuel icon instead of the odometer gauge). */
function FuelDrop({ id, f }: { id: string; f: number }) {
  const d = 'M12 2.5C12 2.5 5 10.2 5 15a7 7 0 0 0 14 0c0-4.8-7-12.5-7-12.5z';
  const top = 22 - Math.max(0.04, f) * 19.5;
  return (
    <svg viewBox="0 0 24 24" width="33" height="33" aria-hidden="true">
      <defs>
        <linearGradient id={id + 'g'} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#005965" />
          <stop offset="1" stopColor="#009863" />
        </linearGradient>
        <clipPath id={id + 'c'}>
          <rect x="0" y={top} width="24" height={24 - top} />
        </clipPath>
      </defs>
      <path d={d} style={{ fill: 'var(--stx-bg-e9f7f0, #E9F7F0)' }} />
      <path d={d} fill={`url(#${id}g)`} clipPath={`url(#${id}c)`} />
      <path d={d} fill="none" strokeWidth="1.4" strokeLinejoin="round" style={{ stroke: 'var(--stx-fg-0e7f5e, #0E7F5E)' }} />
    </svg>
  );
}

/** Fuel Consumption Overview: litres used today so far, then one fuel-drop card per day for the last six days. */
export function FuelUseOverview({ f }: { f: FuelRecord }) {
  const uid = 'fug' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const { today, days, mx } = useMemo(() => {
    const days = [1, 2, 3, 4, 5, 6].map((b) => {
      const d = new Date();
      d.setDate(d.getDate() - b);
      const h = f.history[b - 1];
      return { d, l: h ? h.consumed : null, k: h ? h.kmpl : null, km: h ? h.distance : null };
    });
    return { today: f.noData ? null : f.consumed, days, mx: Math.max(1, ...days.map((x) => x.l || 0)) };
  }, [f]);
  return (
    <section className="pp-vt vx-panel vd-odo" aria-label={pt('fuel.fuo.title')}>
      <header className="vx-panel__head">
        <span className="vt-badge tone-teal">
          <I d={FUEL_ICON} size={16} />
        </span>
        <div className="vt-titles">
          <h3 className="vt-title">{pt('fuel.fuo.title')}</h3>
          <p className="vt-sub">{pt('fuel.fuo.sub')}</p>
        </div>
        <div className="vt-right">
          <div className="vd-odo__today" title={pt('fuel.fuo.today')}>
            <b>{today == null ? '—' : <bdi>{lit(today)}</bdi>}</b>
            <small>{pt('dash.todayParen', { d: fmtDay(new Date()) })}</small>
          </div>
        </div>
      </header>
      <ul className="vd-odo__cards">
        {days.map((x, i) => (
          <li
            key={i}
            className={'vd-odo__card' + (x.l == null ? ' is-empty' : '')}
            title={
              fmtDay(x.d) +
              ' · ' +
              (x.l == null
                ? pt('dash.noSummary')
                : lit(x.l) + ' · ' + U(x.k + ' km/L') + ' · ' + U(x.km + ' km'))
            }
          >
            <span className="vd-odo__date">{fmtDay(x.d)}</span>
            <FuelDrop id={uid + i} f={x.l == null ? 0 : Math.min(1, x.l / mx)} />
            <b>{x.l == null ? '—' : <bdi>{lit(x.l)}</bdi>}</b>
            <small>{x.l == null ? pt('dash.noData') : pt('fuel.fuo.used')}</small>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Fuel Details popup: Fuel Activity Timeline and Fuel Consumption Overview (11 Dec 2026, dev/irfan, the
// developer's request: "the Activity Timeline and Odometer Overview widgets of Vehicle Details, with only
// fuel data"). Same cards, markup and styles as Vehicle Details' ActivityTimeline / OdoOverview (dash.tsx,
// `.pp-vt` in popups-details.css), filled with the shared fuel demo data (screens/shared/fuel.ts):
// - Timeline: six cards (fuel used driving, idle fuel, refuelled, fuel theft, fuel drain, no fuel reading)
//   and the 24-hour bar of the picked day. The bar follows the vehicle's own day activity (`vtDay`, the same
//   one Vehicle Details' Activity Timeline shows): driving and idle parts carry their share of the day's
//   litres, stopped / towed parts use no fuel (empty track), a drain day is one flat part; refuels and
//   thefts are marks at their time (today: the fuel events' hours; earlier days: a demo time).
//   Period filter as the Dashboard widgets (11 Dec 2026, the developer's request): Today · Yesterday ·
//   Last 7 days · Last 30 days instead of a list of dates; 7 / 30 days add the days up in the cards and
//   lay them side by side on the bar (one slot per day, today so far last).
// - Overview: litres used today so far, then one gauge card per day for the last six days.
// Demo data, labelled under the popup ("Fuel readings, events and history: demo data").
import { useId, useMemo, useState } from 'react';
import type { FuelRecord } from '../../shared/fuel';
import { unitText as U } from '../locales';
import { CLOCK, INFO, OptionPick, VT_ST, VtGauge, vtDay, vtDur, vtDur2, vtPct, type VtKey } from './dash';
import { I, IC, clock12, fmtDay, pad, rng, type PV } from './kit';
import { isArabic, pt } from './locales';

const FUEL_ICON = IC.fuel;

type Kind = 'drive' | 'idle' | 'refuel' | 'theft' | 'drain' | 'noread';
/** Each fuel kind takes one of the Activity Timeline's colour classes, so no new colours are needed. */
const TONE: Record<Kind, VtKey> = {
  drive: 'towed',
  idle: 'idle',
  refuel: 'running',
  theft: 'stopped',
  drain: 'overspeed',
  noread: 'notrans',
};
const ICON: Record<Kind, string> = {
  drive: FUEL_ICON,
  idle: CLOCK,
  refuel:
    '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>',
  theft: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  drain: '<path d="M22 17l-8.5-8.5-5 5L2 7"/><path d="M16 17h6v-6"/>',
  noread: VT_ST.notrans[1],
};
const ORDER: Kind[] = ['drive', 'idle', 'refuel', 'theft', 'drain', 'noread'];
/** A part of the bar: [start, end] in minutes from midnight; marks are refuels / thefts at one time. */
interface Seg {
  a: number;
  b: number;
  k: Kind;
  litres?: number;
  at?: number;
  /** Days ago of the part (periods of several days). */
  day?: number;
}
type Period = 'today' | 'yesterday' | 'last7' | 'last30';
const PERIODS: Period[] = ['today', 'yesterday', 'last7', 'last30'];
/** The days of a period, oldest first (Last 7 / 30 days: today so far and the days before, as the Dashboard). */
const BACKS: Record<Period, number[]> = {
  today: [0],
  yesterday: [1],
  last7: [6, 5, 4, 3, 2, 1, 0],
  last30: Array.from({ length: 30 }, (_, i) => 29 - i),
};
const MARK_W = 14; // a mark's width on the bar, in minutes
const r1 = (n: number) => Math.round(n * 10) / 10;
const pctOf = (a: number, b: number) => {
  if (!a || !b) return '0%';
  const p = Math.round((a / b) * 1000) / 10;
  return (p % 1 ? p.toFixed(1) : p.toFixed(0)) + '%';
};
const lit = (n: number) => U(r1(n) + ' L');

/** One day's fuel activity (`back` days ago) for a vehicle with a fuel sensor. */
function fuelDay(v: PV, f: FuelRecord, back: number, markW = MARK_W) {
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
  // Idle burns about a quarter of the driving rate per minute (earlier days have no idle figure stored).
  const idleL = back ? (dMin + iMin ? r1((consumed * iMin * 0.25) / (dMin + iMin * 0.25)) : 0) : f.idleL;
  const driveL = Math.max(0, r1(consumed - idleL));
  base.forEach((s) => {
    if (s.k === 'drive' && dMin) s.litres = (driveL * (s.b - s.a)) / dMin;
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
  return {
    L: dd.L,
    segs: [...base, ...marks],
    consumed,
    driveL,
    idleL,
    refuelL,
    theftL,
    refuels: count('refuel'),
    thefts: count('theft'),
    drainMin: mins('drain'),
    noreadMin: mins('noread'),
    kmpl,
    distance: back ? hist!.distance : f.distToday,
    threshold: f.threshold,
  };
}
type DayFuel = NonNullable<ReturnType<typeof fuelDay>>;

/** A period's fuel activity: one day as it is, several days added up and laid side by side (1440 min each). */
function fuelPeriod(v: PV, f: FuelRecord, backs: number[]) {
  if (backs.length === 1) {
    const d = fuelDay(v, f, backs[0]!);
    return d && { ...d, span: 1440, elapsed: d.L, days: [{ back: backs[0]!, off: 0 }] };
  }
  const markW = MARK_W * backs.length; // marks stay visible on the longer bar
  const segs: Seg[] = [];
  const days: { back: number; off: number }[] = [];
  const sum = {
    consumed: 0,
    driveL: 0,
    idleL: 0,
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
    const d: DayFuel | null = fuelDay(v, f, b, markW);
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
    consumed: r1(sum.consumed),
    driveL: r1(sum.driveL),
    idleL: r1(sum.idleL),
    refuelL: r1(sum.refuelL),
    theftL: r1(sum.theftL),
    kmpl: sum.consumed ? r1(sum.distance / sum.consumed) : null,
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

function FatBody({ v, f, period }: { v: PV; f: FuelRecord; period: Period }) {
  const backs = BACKS[period];
  const multi = backs.length > 1;
  const back = backs[0]!;
  const dd = useMemo(() => fuelPeriod(v, f, backs), [v, f, backs]);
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
    refuel: [
      dd.refuelL ? U('+' + dd.refuelL + ' L') : U('0 L'),
      dd.refuels ? pt(dd.refuels === 1 ? 'fuel.fat.refuel1' : 'fuel.fat.refuelN', { n: dd.refuels }) : pt('fuel.fat.noRefuel'),
    ],
    theft: [
      dd.theftL ? U('−' + dd.theftL + ' L') : U('0 L'),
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
      ? U('+' + s.litres + ' L')
      : s.k === 'theft'
        ? U('−' + s.litres + ' L')
        : s.litres != null
          ? lit(s.litres)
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
    k === 'drive' ? dd.driveL : k === 'idle' ? dd.idleL : k === 'refuel' ? dd.refuelL : k === 'theft' ? dd.theftL : k === 'drain' ? dd.drainMin : dd.noreadMin,
  );
  return (
    <>
      <ul className="vd-act__cards">
        {ORDER.map((k) => (
          <li key={k} className={'vd-act__card is-' + TONE[k]} title={label(k) + ': ' + card[k][0]}>
            <span className="vd-act__tile">
              <I d={ICON[k]} size={16} />
            </span>
            <span className="vd-act__text">
              <small>{label(k)}</small>
              <b>
                <bdi>{card[k][0]}</bdi>
              </b>
              <em>{card[k][1]}</em>
            </span>
          </li>
        ))}
      </ul>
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
              period: pt('dash.' + period),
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
        <div className="vd-act__foot">
          <span>
            {pt(back || multi ? 'fuel.fat.used' : 'fuel.fat.usedSoFar', { l: lit(dd.consumed) })}
          </span>
          <i aria-hidden="true" />
          <span>{pt('fuel.fat.mileage', { m: dd.kmpl == null ? '—' : U(dd.kmpl + ' km/L') })}</span>
          <i aria-hidden="true" />
          <span>
            {multi
              ? pt('fuel.fat.period', { d: pt('dash.' + period) })
              : pt(back ? 'dash.day' : 'dash.daySoFar', { d: vtDur2(dd.L) })}
          </span>
        </div>
      </div>
    </>
  );
}

/** Fuel Activity Timeline: six fuel cards and the fuel bar of the picked period. */
export function FuelActivityTimeline({ v, f }: { v: PV; f: FuelRecord }) {
  const [period, setPeriod] = useState<Period>('today');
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
        <div className="vt-right">
          <OptionPick
            value={period}
            options={PERIODS.map((p) => [p, pt('dash.' + p)] as [Period, string])}
            onPick={setPeriod}
            label={pt('fuel.fat.day')}
          />
        </div>
      </header>
      <div className="vd-act__body">
        {/* keyed by period: a new period starts without a pinned part */}
        <FatBody key={period} v={v} f={f} period={period} />
      </div>
    </section>
  );
}

/** Fuel Consumption Overview: litres used today so far, then one gauge card per day for the last six days. */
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
            <VtGauge id={uid + i} f={x.l == null ? 0 : Math.min(1, x.l / mx)} />
            <b>{x.l == null ? '—' : <bdi>{lit(x.l)}</bdi>}</b>
            <small>{x.l == null ? pt('dash.noData') : pt('fuel.fuo.used')}</small>
          </li>
        ))}
      </ul>
    </section>
  );
}

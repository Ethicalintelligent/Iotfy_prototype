// IT-0055. Vehicle Details / Vehicle Report charts: the Dashboard's own cards (markup, classes,
// sizes and stylesheet from screens/dash, wrapped in .st-dash), filled with the selected vehicle's
// seeded demo data, as in the approved prototype (dashActivity, dashAlerts, dashSpeed, dashDrivers).
// Each function draws from the shared random source in the prototype's order. Vehicle Details also
// has the prototype's Activity Timeline and Odometer overview (ActivityTimeline, OdoOverview; the
// earlier Vehicle Details build's own panels, `.pp-vt`) and the Operator Performance day dropdown.
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import rank1 from '../../dash/assets/rank/rank_1.png';
import rank2 from '../../dash/assets/rank/rank_2.png';
import rank3 from '../../dash/assets/rank/rank_3.png';
import { DASH } from './dashIcons';
import { statusText } from '../model';
import { isArabic, pt } from './locales';
import { intlLocale } from '@iotify/ui';
import { IC, I, clock12, fmtDay, hasDriver, iso, last7, opId, pad, rng, short, type PV, type Rnd } from './kit';

const MEDALS = [rank1, rank2, rank3];
const LEGEND = [
  ['green', 'Running'],
  ['red', 'Stopped'],
  ['blue', 'Idle'],
  ['orange', 'Overspeed'],
  ['teal', 'Towed'],
  ['dark', 'No transmit'],
  ['gray', 'Yet to transmit'],
] as const;
const HOURS = Array.from({ length: 12 }, (_, i) => pad(i * 2) + ':00');
export const html = (s: string) => ({ __html: s });
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function DashHead({
  k,
  tone,
  title,
  sub,
  period,
  right,
}: {
  k: keyof typeof DASH.head;
  tone: string;
  title: string;
  sub: string;
  period?: string;
  /** replaces the period chip (Operator Performance: the day dropdown) */
  right?: ReactNode;
}) {
  return (
    <header className="td-card__head">
      <span className={`td-badge td-badge--solid tone-${tone}`} dangerouslySetInnerHTML={html(DASH.head[k])} />
      <div className="td-card__titles">
        <h2 className="td-card__title ">{title}</h2>
        <p className="td-card__sub">{sub}</p>
      </div>
      {period && (
        <div className="td-card__right">
          <span
            className="td-ddl td-ddl--period"
            title={pt('dash.period')}
            dangerouslySetInnerHTML={html(DASH.ddlIcon + `<span class="td-ddl__label">${esc(period)}</span>`)}
          />
        </div>
      )}
      {right}
    </header>
  );
}
const dashDur = (m: number) => {
  m = Math.round(m);
  const u: [string, string] = isArabic() ? ['س', 'د'] : ['h', 'm'];
  return Math.floor(m / 60) + u[0] + ' ' + pad(m % 60) + u[1];
};
/** Alert category title (stored English) shown in the language in use, escaped for the markup. */
const catText = (t: string) => esc(pt('dash.cat.' + t.replace(/\./g, ''), { defaultValue: t }));
const dashClock = (m: number) => {
  m = Math.min(m, 1439);
  return pad(Math.floor(m / 60)) + ':' + pad(m % 60);
};

/* Alert Summary: same heat table, this vehicle's alerts */
export function dashAlerts(v: PV, r: Rnd) {
  const mul = [1, 7, 30];
  const vals = DASH.cats.map((_, i) => {
    const base = r() * (i % 3 === 0 ? 1.4 : 0.8);
    return mul.map((m, k) => Math.round(base * m * (0.6 + r() * 0.8)) + (k && i === 0 ? v.alerts : 0));
  });
  vals.forEach((x) => {
    x[1] = Math.max(x[1]!, x[0]!);
    x[2] = Math.max(x[2]!, x[1]!);
  });
  const max = [0, 1, 2].map((i) => Math.max(...vals.map((x) => x[i]!)));
  const tot = [0, 1, 2].map((i) => vals.reduce((s, x) => s + x[i]!, 0));
  const tt = ['green', 'blue', 'purple'];
  return (
    <section className="td-card td-card--fixed  vs-alerts" style={{ height: 460 }}>
      <DashHead k="alerts" tone="red" title={pt('dash.alertsTitle')} sub={pt('dash.alertsSub')} />
      <div className="td-card__body ">
        <div className="td-heat-scroll">
          <table className="td-table td-heat">
            <thead>
              <tr>
                <th>{pt('dash.category')}</th>
                {[pt('dash.yesterday'), pt('dash.last7'), pt('dash.last30')].map((p, i) => (
                  <th key={p} className="num">
                    <span className="th-icon" dangerouslySetInnerHTML={html(DASH.th[i]! + esc(p))} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {DASH.cats.map((c, ci) => (
                <tr key={c.title}>
                  <td>
                    <span
                      className={`td-heat__cat tone-${c.tone}`}
                      title={c.title}
                      dangerouslySetInnerHTML={html(c.svg + `<span>${catText(c.title)}</span>`)}
                    />
                  </td>
                  {vals[ci]!.map((x, i) => (
                    <td key={i} className="num td-heat__td">
                      <span
                        className={`td-heat__cell tone-${c.tone}`}
                        style={{ ['--heat' as string]: max[i] ? (0.25 + (0.75 * x) / max[i]!).toFixed(2) : 0 }}
                      >
                        {x}
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>{pt('dash.totalAlerts')}</td>
                {tot.map((t, i) => (
                  <td key={i} className={`num tone-${tt[i]} td-total`}>
                    {t}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </section>
  );
}

/* Vehicle Activity Overview: same timeline, one row per day for this vehicle */
/** UMAR sheet 09-12-26, #27: one day's 24-hour bar. Hovering a stretch shows its tooltip at once (the Dashboard
 *  Activity Overview's own `td-tl__tip`, dash/widgets.tsx), instead of the browser's delayed title tooltip. */
function TlTrack({ segs, tone }: { segs: [string, number, number][]; tone: Record<string, string> }) {
  const [tip, setTip] = useState<number | null>(null);
  const text = (x: [string, number, number]) =>
    `${statusText(x[0])} · ${dashDur(x[2] - x[1]).replace(/^0[hس] /, '')} (⁦${dashClock(x[1])} – ${dashClock(x[2])}⁩)`;
  const s = tip === null ? undefined : segs[tip];
  const mid = s ? (s[1] + s[2]) / 2 / 14.4 : 0;
  return (
    <div className="td-tl__track " onMouseLeave={() => setTip(null)}>
      {segs.map((x, j) => (
        <i
          key={j}
          className={`tone-${tone[x[0]]}`}
          aria-label={text(x)}
          onMouseEnter={() => setTip(j)}
          style={{ left: `${x[1] / 14.4}%`, width: `${(x[2] - x[1]) / 14.4}%` }}
        />
      ))}
      {s && (
        <span className={`td-tl__tip${mid > 80 ? ' is-end' : mid < 20 ? ' is-start' : ''}`} style={{ left: `${mid}%` }} role="tooltip">
          <b className={`tone-${tone[s[0]]}`} />
          {text(s)}
        </span>
      )}
    </div>
  );
}

export function dashActivity(
  v: PV,
  r: Rnd,
  o: { days?: Date[]; title?: string; sub?: string; period?: string } = {},
) {
  const todayIso = iso(new Date());
  const days = o.days ?? last7().reverse();
  const quiet = v.status === 'Yet to Transmit';
  const nowM = new Date().getHours() * 60 + new Date().getMinutes();
  const rows = days.map((d) => {
    let segs: [string, number, number][] = [];
    if (!quiet) {
      let t = 300 + Math.floor(r() * 120);
      while (t < 1260) {
        const k = r();
        let len = 15 + Math.floor(r() * 90);
        const s = k < 0.5 ? 'Running' : k < 0.62 ? 'Overspeed' : k < 0.78 ? 'Idle' : 'Stopped';
        if (s === 'Overspeed') len = 5 + Math.floor(r() * 15);
        len = Math.min(len, 1440 - t);
        segs.push([s, t, t + len]);
        t += len;
      }
      if (iso(d) === todayIso) {
        segs = segs.filter((x) => x[1] < nowM);
        const lastSeg = segs[segs.length - 1];
        if (lastSeg) lastSeg[2] = Math.min(lastSeg[2], nowM);
      }
    }
    return { d, segs };
  });
  const tone: Record<string, string> = { Running: 'green', Stopped: 'red', Idle: 'blue', Overspeed: 'orange' };
  const period = o.period ?? pt('dash.last7');
  return (
    <section className="td-card td-card--fixed td-tlcard vs-act" style={{ height: 460 }}>
      <DashHead
        k="act"
        tone="blue"
        title={o.title ?? pt('dash.actTitle')}
        sub={o.sub ?? pt('dash.actSub')}
        period={period}
      />
      <div className="td-card__body ">
        <div className="td-tl__legend">
          <span className="td-tl__axis-label">{pt('dash.timeHours')}</span>
          {LEGEND.map(([t, l]) => (
            <span key={t} className={'tone-' + t}>
              <i className="td-dot" />
              {statusText(l)}
            </span>
          ))}
        </div>
        <div className="td-tl-scroll is-paged">
          <div className="td-tl">
            <div className="td-tl__head">
              <span>{pt('dash.date')}</span>
              <div className="td-tl__hours">
                {HOURS.map((h) => (
                  <span key={h}>{h}</span>
                ))}
              </div>
            </div>
            <div className="td-tl__body  is-paged" style={{ ['--rows' as string]: Math.max(1, rows.length) }}>
              {rows.map((rw, i) => (
                <div key={i} className="td-tl__row">
                  <span className="td-tl__who">
                    <span className="td-badge td-badge--round td-badge--sm tone-blue pp-tlday">
                      <I d={IC.cal2} size={13} />
                    </span>
                    <span>
                      <strong>{iso(rw.d) === todayIso ? pt('dash.today') : short(rw.d)}</strong>
                      <small>{rw.d.toLocaleDateString(isArabic() ? intlLocale() : 'en-GB', { weekday: 'long' })}</small>
                    </span>
                  </span>
                  <TlTrack segs={rw.segs} tone={tone} />
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="td-tl__foot">
          <small>
            {period} · <bdi>{v.plate}</bdi>
          </small>
        </div>
      </div>
    </section>
  );
}

/* Speedometer Summary: same ranges bar list; counts are this vehicle's trips by top speed (no period chip) */
export function dashSpeed(v: PV, r: Rnd) {
  const ranges = ['0-20', '20-40', '40-60', '60-80', '80-100', '100-120', '120+'];
  const quiet = v.status === 'Yet to Transmit';
  const n = ranges.map((_, i) => (quiet ? 0 : Math.max(0, Math.round((i < 2 ? 1 : i < 5 ? 4 : 1.2) * r() * 3))));
  const mx = Math.max(...n, 1);
  return (
    <section className="td-card td-card--fixed  vs-speed" style={{ height: 400 }}>
      <DashHead k="speed" tone="orange" title={pt('dash.speedTitle')} sub={pt('dash.speedSub')} />
      <div className="td-card__body ">
        <h3 className="td-subhead td-subhead--lg">{pt('dash.speedHead')}</h3>
        <div className="td-hbars">
          <div className="td-hbars__axis" aria-hidden="true">
            <span>{pt('dash.lower')}</span>
            <i />
            <span>{pt('dash.higher')}</span>
          </div>
          <ul>
            {ranges.map((x, i) => (
              <li key={x} title={pt(n[i] === 1 ? 'dash.trips1' : 'dash.tripsN', { x, n: n[i] })}>
                <span className="td-hbars__label"><bdi>{x}</bdi></span>
                <span className="td-badge td-badge--round td-badge--sm tone-orange" dangerouslySetInnerHTML={html(DASH.hbadge)} />
                <span className="td-hbars__track">
                  <i style={{ width: `${(n[i]! / mx) * 100}%` }} />
                </span>
                <b>{n[i]}</b>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/* Top Drivers: same ranking table; the operators who drove this vehicle on the picked day
   (Today, Yesterday or the five days before; each day seeded with plate + 'drv' + days back) */
export function DriversCard({ v }: { v: PV }) {
  const [back, setBack] = useState(0);
  // a fresh seeded source on every render: the same rows for the same day
  return dashDrivers(
    v,
    rng(v.plate + 'drv' + back),
    back,
    <div className="td-card__right pp-vt vt-right vt-drv">
      <DayPick back={back} onPick={setBack} label={pt('dash.drvDay')} />
    </div>,
  );
}
/** A stable demo ID for a pool operator (the same operator always has the same ID). */
const poolId = (nm: string) => {
  let h = 0;
  for (const c of nm) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return 'TAG-10' + (10 + (h % 80));
};
function dashDrivers(v: PV, r: Rnd, back: number, right: ReactNode) {
  const pool = ['Shiju V', 'Yousef Saleh', 'Omar Haddad', 'Murugan S', 'Prakash P', 'Bilal Rahman', 'Mohammed Farook'];
  const names: string[] = [];
  if (hasDriver(v)) names.push(v.operator);
  while (names.length < 3) {
    const p = pool[Math.floor(r() * pool.length)]!;
    if (names.indexOf(p) < 0) names.push(p);
  }
  // UMAR sheet 09-12-26, #22: the Safety score is calculated for the day picked, with the Dashboard Top Drivers rule
  // (sheet #10): 100 − (2 × harsh braking + overspeed) per day driven. Driving hours share that day's driving time of
  // the vehicle (running + overspeed in the Activity Timeline, vtDay), so they never exceed the day; overspeed counts
  // stay 0 on a day without overspeed. Before, the score was a random number unrelated to the counts or the day.
  const day = vtDay(v, back);
  const driven = day ? day.tot.running + day.tot.overspeed : 0;
  const shares = names.map((_, i) => (i === 0 ? 2 + r() * 3 : 0.5 + r()));
  const total = shares.reduce((a, b) => a + b, 0);
  const rows = names
    .map((nm, i) => {
      const min = Math.round((driven * shares[i]!) / total);
      const hb = min >= 10 ? Math.floor(r() * 3) : 0;
      const os = min >= 10 && day && day.tot.overspeed > 0 ? Math.floor(r() * 3) : 0;
      return {
        nm,
        id: i === 0 && hasDriver(v) ? opId(v) : poolId(nm),
        min,
        hb,
        os,
        s: Math.max(0, 100 - (2 * hb + os)),
      };
    })
    .filter((x) => x.min > 0)
    .sort((a, b) => b.s - a.s || b.min - a.min);
  const tag = (s: number) => pt('dash.tag.' + (s >= 95 ? 'ex' : s >= 90 ? 'vg' : s >= 80 ? 'good' : 'review'));
  return (
    <section className="td-card td-card--fixed  vs-rank" style={{ height: 380 }}>
      <DashHead
        k="drivers"
        tone="blue"
        title={pt('dash.drvTitle')}
        sub={pt('dash.drvSub', { plate: '\u2068' + v.plate + '\u2069' })}
        right={right}
      />
      <div className="td-card__body ">
        <div className="td-table-wrap td-rank-scroll">
          <table className="td-table td-rank-table">
            <thead>
              <tr>
                <th className="center">{pt('dash.rank')}</th>
                <th className="">{pt('dash.driver')}</th>
                <th className="center">{pt('dash.hours')}</th>
                <th className="center">{pt('dash.harsh')}</th>
                <th className="center">{pt('dash.overspeed')}</th>
                <th className="center">{pt('dash.score')}</th>
              </tr>
            </thead>
            <tbody>
              {!rows.length && (
                <tr>
                  <td colSpan={6} className="center">
                    {pt('dash.drvNone')}
                  </td>
                </tr>
              )}
              {rows.map((x, i) => {
                const ini = x.nm
                  .split(' ')
                  .map((w) => w[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase();
                return (
                  <tr key={x.nm}>
                    <td className="center">
                      {MEDALS[i] ? <img src={MEDALS[i]} alt={pt('dash.rankN', { n: i + 1 })} width="30" height="30" /> : i + 1}
                    </td>
                    <td className="">
                      <span className="td-entity">
                        <span className="td-avatar tone-green" style={{ width: 38, height: 38, fontSize: 13.68 }}>
                          {ini}
                        </span>
                        <span>
                          <strong>{x.nm}</strong>
                          <small>{pt('dash.id', { id: '\u2068' + x.id + '\u2069' })}</small>
                        </span>
                      </span>
                    </td>
                    <td className="center">
                      <bdi>{dashDur(x.min)}</bdi>
                    </td>
                    <td className="center">
                      <span>{x.hb}</span>
                    </td>
                    <td className="center">
                      <span>{x.os}</span>
                    </td>
                    <td className="center">
                      <span className="td-score">
                        <b>{x.s}%</b>
                        <em className="td-tag tone-green">{tag(x.s)}</em>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

/* ================================================================ Vehicle Details: Activity Timeline and
   Odometer overview (Heeba's screenshot; demo activity), and the day dropdown they share */
const CAL =
  '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"/>';
const CHEV = '<path d="m6 9 6 6 6-6"/>';
export const INFO = '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>';
export const CLOCK = '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>';
export const GAUGE_ICON = '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>';
const dayLabel = (b: number) => {
  const d = new Date();
  d.setDate(d.getDate() - b);
  return b === 0 ? pt('dash.today') : b === 1 ? pt('dash.yesterday') : fmtDay(d);
};

/** The day dropdown: Today, Yesterday and the five days before; closes on a click outside. */
export function DayPick({ back, onPick, label }: { back: number; onPick: (b: number) => void; label: string }) {
  return (
    <OptionPick
      value={back}
      options={[0, 1, 2, 3, 4, 5, 6].map((b) => [b, dayLabel(b)] as [number, string])}
      onPick={onPick}
      label={label}
    />
  );
}

/** The same dropdown with any list of choices (e.g. the Dashboard widgets' periods). */
export function OptionPick<T extends string | number>({
  value,
  options,
  onPick,
  label,
}: {
  value: T;
  options: [T, string][];
  onPick: (v: T) => void;
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (!open) return;
    const doc = btn.current?.ownerDocument ?? document;
    const down = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!menu.current?.contains(t) && !btn.current?.contains(t)) setOpen(false);
    };
    doc.addEventListener('mousedown', down);
    return () => doc.removeEventListener('mousedown', down);
  }, [open]);
  return (
    <>
      <button
        ref={btn}
        type="button"
        className={'vd-pick' + (open ? ' is-open' : '')}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
      >
        <span className="td-ddl__icon">
          <I d={CAL} size={13} />
        </span>
        <span className="vt-lbl">{options.find((o) => o[0] === value)?.[1]}</span>
        <span className="td-ddl__chev">
          <I d={CHEV} size={12} />
        </span>
      </button>
      {open && (
        <ul ref={menu} className="vt-menu" role="listbox">
          {options.map(([b, text]) => (
            <li key={b}>
              <button
                type="button"
                role="option"
                aria-selected={b === value}
                className={b === value ? 'on' : ''}
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen(false);
                  onPick(b);
                }}
              >
                {text}
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export type VtKey = 'running' | 'stopped' | 'idle' | 'notrans' | 'overspeed' | 'towed';
export const VT_ST: Record<VtKey, [string, string]> = {
  running: ['Running', '<polygon points="6 3 20 12 6 21 6 3"/>'],
  stopped: ['Stopped', '<rect x="5" y="5" width="14" height="14" rx="2"/>'],
  idle: ['Idle', CLOCK],
  notrans: [
    'No transmit',
    '<path d="M12 20h.01"/><path d="M8.5 16.43a5 5 0 0 1 7 0"/><path d="M5 12.86a10 10 0 0 1 5.17-2.69"/><path d="M19 12.86a10 10 0 0 0-2-1.39"/><path d="M2 8.82a15 15 0 0 1 4.18-2.65"/><path d="M22 8.82a15 15 0 0 0-11.29-3.76"/><path d="m2 2 20 20"/>',
  ],
  overspeed: ['Overspeed', GAUGE_ICON],
  towed: [
    'Towed',
    '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62L18.3 8.38A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  ],
};
const VT_ORDER: VtKey[] = ['running', 'stopped', 'idle', 'notrans', 'overspeed', 'towed'];
export const vtDur = (m: number) => {
  m = Math.round(m);
  const h = Math.floor(m / 60);
  const mm = m % 60;
  const u: [string, string] = isArabic() ? ['س', 'د'] : ['h', 'm'];
  return h ? h + u[0] + ' ' + pad(mm) + u[1] : mm + u[1];
};
export const vtDur2 = (m: number) => {
  m = Math.round(m);
  const u: [string, string] = isArabic() ? ['س', 'د'] : ['h', 'm'];
  return Math.floor(m / 60) + u[0] + ' ' + pad(m % 60) + u[1];
};
export const vtPct = (m: number, L: number) => {
  if (!m) return '0%';
  const p = Math.round((m / L) * 1000) / 10;
  return (p % 1 ? p.toFixed(1) : p.toFixed(0)) + '%';
};
const vtNowMin = () => {
  const n = new Date();
  return n.getHours() * 60 + n.getMinutes();
};
type VtSpan = [number, number, VtKey];
/** One day's demo activity (`back` days ago): spans [start, end, status] in minutes from midnight. */
export function vtDay(v: PV, back: number) {
  if (v.status === 'Yet to Transmit') return null;
  const r = rng(v.plate + 'vt' + back);
  const L = back ? 1440 : Math.max(60, vtNowMin());
  let t = 0;
  const spans: VtSpan[] = [];
  const nt = !back && v.status === 'No Transmit' ? L - Math.round(L * (0.3 + r() * 0.1)) : L;
  while (t < nt - 5) {
    const x = r();
    let stt: VtKey = x < 0.42 ? 'stopped' : x < 0.72 ? 'running' : x < 0.9 ? 'idle' : x < 0.97 ? 'overspeed' : 'towed';
    if (t < 6 * 60 && r() < 0.8) stt = 'stopped';
    if ((stt === 'overspeed' || stt === 'idle') && (!spans.length || spans[spans.length - 1]![2] === 'stopped'))
      stt = 'running';
    const d =
      stt === 'stopped'
        ? 40 + r() * 140
        : stt === 'running'
          ? 25 + r() * 80
          : stt === 'idle'
            ? 5 + r() * 25
            : stt === 'overspeed'
              ? 3 + r() * 10
              : 10 + r() * 20;
    const e = Math.min(nt, t + Math.round(d));
    const lastSp = spans[spans.length - 1];
    if (lastSp && lastSp[2] === stt) lastSp[1] = e;
    else spans.push([t, e, stt]);
    t = e;
    if (r() < 0.12) t += Math.round(3 + r() * 12);
  }
  if (nt < L) spans.push([Math.min(t, nt), L, 'notrans']);
  const tot = Object.fromEntries(VT_ORDER.map((k) => [k, 0])) as Record<VtKey, number>;
  let rec = 0;
  spans.forEach((sp) => {
    tot[sp[2]] += sp[1] - sp[0];
    rec += sp[1] - sp[0];
  });
  return { L, spans, tot, rec };
}
/** Distance driven `back` days ago (demo, from that day's activity). */
export function vtKm(v: PV, back: number) {
  const dd = vtDay(v, back);
  if (!dd) return null;
  const k = dd.tot.running * 0.62 + dd.tot.overspeed * 1.3 + dd.tot.towed * 0.4;
  return Math.round(k * 10) / 10;
}

/** One day's cards and 24-hour bar; hovering a part shows its times, a click keeps them shown. */
function VtActBody({ v, back }: { v: PV; back: number }) {
  const dd = useMemo(() => vtDay(v, back), [v, back]);
  const [hover, setHover] = useState<number | null>(null);
  const [on, setOn] = useState<number | null>(null);
  const day = new Date();
  day.setDate(day.getDate() - back);
  if (!dd)
    return (
      <p className="vd-note">
        <I d={INFO} size={14} />
        {back ? pt('dash.noPos', { day: fmtDay(day) }) : pt('dash.noPosToday')}
      </p>
    );
  const tipAt = on ?? hover;
  const tipSp = tipAt != null ? dd.spans[tipAt] : undefined;
  return (
    <>
      <ul className="vd-act__cards">
        {VT_ORDER.map((k) => (
          <li key={k} className={'vd-act__card is-' + k} title={statusText(VT_ST[k][0]) + ': ' + vtDur(dd.tot[k])}>
            <span className="vd-act__tile">
              <I d={VT_ST[k][1]} size={16} />
            </span>
            <span className="vd-act__text">
              <small>{statusText(VT_ST[k][0])}</small>
              <b>{vtDur(dd.tot[k])}</b>
              <em>
                {pt(back ? 'dash.ofDay' : 'dash.ofToday', { p: '\u2066' + vtPct(dd.tot[k], dd.L) + '\u2069' })}
              </em>
            </span>
          </li>
        ))}
      </ul>
      <div className="vd-act__axis">
        <div className="vd-act__hours" aria-hidden="true">
          {Array.from({ length: 13 }, (_, i) => {
            const h = i * 2;
            return (
              <span key={i} style={{ left: (i / 12) * 100 + '%' }}>
                {pad(h % 12 || 12)} {h < 12 || h === 24 ? pt('dash.am') : pt('dash.pm')}
              </span>
            );
          })}
        </div>
        <div className="vd-act__bar">
          {Array.from({ length: 13 }, (_, i) => (
            <i key={i} className="vd-act__grid" style={{ left: (i / 12) * 100 + '%' }} aria-hidden="true" />
          ))}
          <div
            className="vd-act__track"
            role="img"
            aria-label={
              pt('dash.act24', {
                list: VT_ORDER.filter((k) => dd.tot[k])
                  .map((k) => statusText(VT_ST[k][0]) + ' ' + vtDur(dd.tot[k]))
                  .join(isArabic() ? '، ' : ', '),
              })
            }
          >
            {dd.spans.map((sp, i) => (
              <span
                key={i}
                className={
                  'vd-act__seg is-' +
                  sp[2] +
                  (sp[0] <= 0 ? ' is-first' : '') +
                  (sp[1] >= 1440 ? ' is-last' : '') +
                  (i === tipAt ? ' is-on' : '')
                }
                style={{ left: (sp[0] / 1440) * 100 + '%', width: ((sp[1] - sp[0]) / 1440) * 100 + '%' }}
                title={statusText(VT_ST[sp[2]][0]) + ' · ' + vtDur(sp[1] - sp[0])}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                onClick={() => setOn((o) => (o === i ? null : i))}
              />
            ))}
          </div>
          {tipSp && (
            <div
              className="vd-act__tip"
              style={{ left: Math.min(84, Math.max(16, ((tipSp[0] + tipSp[1]) / 2 / 1440) * 100)) + '%' }}
            >
              <span>
                <i className={'is-' + tipSp[2]} />
                <b>{statusText(VT_ST[tipSp[2]][0])}</b>
                <em className={'is-' + tipSp[2]}>{vtDur(tipSp[1] - tipSp[0])}</em>
              </span>
              <small>
                <bdi>
                  {clock12(tipSp[0])} – {clock12(tipSp[1])}
                </bdi>
              </small>
            </div>
          )}
        </div>
        <div className="vd-act__foot">
          <span>
            {pt(back ? 'dash.day' : 'dash.daySoFar', { d: vtDur2(dd.L) })}
          </span>
          <i aria-hidden="true" />
          <span>{pt('dash.recorded', { d: vtDur2(dd.rec) })}</span>
        </div>
      </div>
    </>
  );
}

/** Activity Timeline: six status cards and the 24-hour bar of the picked day. */
export function ActivityTimeline({ v }: { v: PV }) {
  const [back, setBack] = useState(0);
  return (
    <section className="pp-vt vx-panel vd-act" aria-label={pt('dash.tlTitle')} data-plate={v.plate}>
      <header className="vx-panel__head">
        <span className="vt-badge tone-brand">
          <I d={CLOCK} size={16} />
        </span>
        <div className="vt-titles">
          <h3 className="vt-title">{pt('dash.tlTitle')}</h3>
          <p className="vt-sub">{pt('dash.tlSub')}</p>
        </div>
        <div className="vt-right">
          <DayPick back={back} onPick={setBack} label={pt('dash.tlDay')} />
        </div>
      </header>
      <div className="vd-act__body">
        {/* keyed by day: a new day starts without a pinned part */}
        <VtActBody key={back} v={v} back={back} />
      </div>
    </section>
  );
}

export function VtGauge({ id, f }: { id: string; f: number }) {
  const d = 'M12.68 38 A20 20 0 1 1 47.32 38';
  return (
    <svg viewBox="7 5 46 36" width="42" height="33" className="vd-odo__gauge" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" className="vd-odo__s1" />
          <stop offset="0.25" className="vd-odo__s2" />
          <stop offset="0.5" className="vd-odo__s3" />
          <stop offset="0.75" className="vd-odo__s4" />
          <stop offset="1" className="vd-odo__s5" />
        </linearGradient>
      </defs>
      <path d={d} className="vd-odo__track" />
      <path
        d={d}
        className="vd-odo__arc"
        stroke={`url(#${id})`}
        pathLength={100}
        strokeDasharray={`${Math.max(0.5, f * 100)} 100`}
      />
      <g className="vd-odo__ticks">
        <path d="M18 28H15" />
        <path d="M21.5 19.5l-2.1-2.1" />
        <path d="M30 16v-3" />
        <path d="M38.5 19.5l2.1-2.1" />
        <path d="M42 28h3" />
      </g>
      <g transform={`rotate(${Math.round(240 * f - 210)} 30 28)`}>
        <path d="M30 26.2 L43 28 L30 29.8 Z" className="vd-odo__needle" />
      </g>
      <circle cx="30" cy="28" r="3.2" className="vd-odo__needle" />
    </svg>
  );
}

/** Odometer overview: today's distance so far, then one gauge card per day for the last six days. */
export function OdoOverview({ v }: { v: PV }) {
  const uid = 'vtg' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const { today, days, mx } = useMemo(() => {
    const days = [1, 2, 3, 4, 5, 6].map((b) => {
      const d = new Date();
      d.setDate(d.getDate() - b);
      return { d, km: vtKm(v, b) };
    });
    return { today: vtKm(v, 0), days, mx: Math.max(1, ...days.map((x) => x.km || 0)) };
  }, [v]);
  const km = (x: number) => (Math.round(x * 10) / 10).toLocaleString('en-IN') + (isArabic() ? ' كم' : ' km');
  return (
    <section className="pp-vt vx-panel vd-odo" aria-label={pt('dash.odoAria')}>
      <header className="vx-panel__head">
        <span className="vt-badge tone-teal">
          <I d={GAUGE_ICON} size={16} />
        </span>
        <div className="vt-titles">
          <h3 className="vt-title">{pt('dash.odoTitle')}</h3>
          <p className="vt-sub">{pt('dash.odoSub')}</p>
        </div>
        <div className="vt-right">
          <div className="vd-odo__today" title={pt('dash.odoToday')}>
            <b>{today == null ? '—' : <bdi>{km(today)}</bdi>}</b>
            <small>{pt('dash.todayParen', { d: fmtDay(new Date()) })}</small>
          </div>
        </div>
      </header>
      <ul className="vd-odo__cards">
        {days.map((x, i) => (
          <li
            key={i}
            className={'vd-odo__card' + (x.km == null ? ' is-empty' : '')}
            title={fmtDay(x.d) + ' · ' + (x.km == null ? pt('dash.noSummary') : km(x.km))}
          >
            <span className="vd-odo__date">{fmtDay(x.d)}</span>
            <VtGauge id={uid + i} f={x.km == null ? 0 : Math.min(1, x.km / mx)} />
            <b>{x.km == null ? '—' : <bdi>{km(x.km)}</bdi>}</b>
            <small>{x.km == null ? pt('dash.noData') : pt('dash.distance')}</small>
          </li>
        ))}
      </ul>
    </section>
  );
}

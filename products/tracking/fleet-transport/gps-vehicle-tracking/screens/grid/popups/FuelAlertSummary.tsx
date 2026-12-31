// Fuel Details › Fuel Alert Summary (10 Dec 2026, dev/irfan, the developer's request: "add alert summary
// also in fuel detail view"). The same card as Vehicle Details' Alert Summary (the Dashboard's heat table,
// `.st-dash` markup and stylesheet, `DashHead`), with the fuel alert types as rows and Today / Last 7 days /
// Last 30 days as columns. Counts follow the Alerts page's fuel alerts (alerts/fuel.ts) on the same shared
// demo data: today from today's fuel events (refuel → Fuel filling, and Fuel max threshold when it ends at
// 95 % or more; theft; drain; low → Fuel min threshold; an offline sensor → Fuel sensor offline), earlier
// days from the vehicle's fuel history (a refuel or a theft on that day).
// 17 Dec 2026 (the developer's request): a Fuel high consumption row, and the rows in the Dashboard Fuel tab's
// Fuel Alert Summary order (fill, theft, drain, max, min, high consumption, sensor offline). High consumption
// uses the Dashboard's / Alerts page's rule on each day (today and the history days): the day's km/L under the
// vehicle's Mileage less its Consumption threshold % (`minKmplOf`) with fuel used over what the target allows.
import type { FuelRecord } from '../../shared/fuel';
import { stTheme } from '../../smart-track/kit';
import { DASH } from './dashIcons';
import { DashHead, html } from './dash';
import { minKmplOf, T } from '../../dash/fuel/model';
import { pt } from './locales';

const svg = (d: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const PUMP =
  '<path d="M3 22h12M4 9h10M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18"/><path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 4 0V9.83a2 2 0 0 0-.59-1.42L18 5"/>';
const LOCK = '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>';
const DROP =
  '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>';
const UP = '<path d="m18 15-6-6-6 6"/><path d="M4 4h16"/>';
const DOWN = '<path d="m6 9 6 6 6-6"/><path d="M4 20h16"/>';
const HIGH = '<path d="M22 7 13.5 15.5 8.5 10.5 2 17"/><path d="M16 7h6v6"/>';
const OFF = '<path d="M12 20h.01"/><path d="M8.5 16.43a5 5 0 0 1 7 0"/><path d="M5 12.86a10 10 0 0 1 5.17-2.69"/><path d="M19 12.86a10 10 0 0 0-2-1.43"/><path d="M2 8.82a15 15 0 0 1 4.18-2.65"/><path d="M22 8.82a15 15 0 0 0-11.29-3.76"/><path d="m2 2 20 20"/>';

type Key = 'fill' | 'theft' | 'drain' | 'min' | 'max' | 'high' | 'offline';
// Each row takes its alert's own colour, the same as the Dashboard Fuel tab's Fuel Alert Summary (`T[k].hue`;
// 15 Dec 2026, the developer's request: "use the Dashboard's alert colours"). Before, the Dashboard's heat table
// coloured the rows by position (dash.css `.vs-alerts … tr:nth-child`).
/** The Dashboard's alert key for each row (Fuel sensor offline is its Fuel Sensor Disconnected). */
const HUE: Record<Key, string> = {
  fill: T.fill.hue,
  max: T.max.hue,
  drain: T.drain.hue,
  offline: T.disc.hue,
  theft: T.theft.hue,
  min: T.min.hue,
  high: T.high.hue,
};
/** The rows in the Dashboard Fuel tab's Fuel Alert Summary order (FA_GRAD in dash/fuel/view.tsx). */
const CATS: { k: Key; title: string; tone: string; icon: string }[] = [
  { k: 'fill', title: 'Fuel Filling', tone: 'green', icon: PUMP },
  { k: 'theft', title: 'Fuel Theft', tone: 'red', icon: LOCK },
  { k: 'drain', title: 'Fuel Drain', tone: 'amber', icon: DROP },
  { k: 'max', title: 'Fuel Max Threshold', tone: 'blue', icon: UP },
  { k: 'min', title: 'Fuel Min Threshold', tone: 'blue', icon: DOWN },
  { k: 'high', title: 'Fuel High Consumption', tone: 'amber', icon: HIGH },
  { k: 'offline', title: 'Fuel Sensor Disconnected', tone: 'teal', icon: OFF },
];
/** The column headings, in the language shown (render time). */
// P-0200 (31 Dec 2026, the developer's request): a Yesterday column after Today
const periods = () => [pt('fuel.asum.today'), pt('fuel.yesterday'), pt('fuel.p7'), pt('fuel.p30')];
/** A row's alert name in the language shown (`title` is the English). */
const catName = (c: { k: Key; title: string }) => pt('fuel.asum.' + c.k, { defaultValue: c.title });

/** Whether a day's mileage is a Fuel High Consumption alert (the Dashboard's and Alerts page's rule). */
const isHigh = (kmpl: number | null | undefined, dist: number, used: number, target: number, min: number | null) =>
  !!kmpl && target > 0 && kmpl < minKmplOf(target, min) && Math.round((used - dist / target) * 10) / 10 > 0;

function counts(f: FuelRecord, min: number | null): Record<Key, [number, number, number, number]> {
  const today: Record<Key, number> = { fill: 0, theft: 0, drain: 0, min: 0, max: 0, high: 0, offline: 0 };
  if (!f.noData) {
    for (const e of f.events) {
      if (e.kind === 'refuel') {
        today.fill++;
        // P-0202: the vehicle's Fuel Max Threshold (else 95 %), as the Alerts page and the Dashboard
        if (e.after >= f.maxThreshold) today.max++;
      } else if (e.kind === 'theft') today.theft++;
      else if (e.kind === 'drain') today.drain++;
      else if (e.kind === 'low') today.min++;
    }
    if (f.offline) today.offline++;
    if (isHigh(f.kmpl, f.distToday, f.consumed, f.mileageTarget, min)) today.high++;
  }
  const past = (days: number, k: 'refuelled' | 'theft') =>
    (f.history30 ?? []).slice(0, days).filter((h) => (h[k] || 0) > 0).length;
  const pastHigh = (days: number) =>
    f.noData
      ? 0
      : (f.history30 ?? [])
          .slice(0, days)
          .filter((h) => isHigh(h.kmpl, h.distance, h.consumed, f.mileageTarget, min)).length;
  const out = {} as Record<Key, [number, number, number, number]>;
  for (const c of CATS) {
    const t = today[c.k];
    const extra = (days: number) =>
      c.k === 'fill' ? past(days, 'refuelled') : c.k === 'theft' ? past(days, 'theft') : c.k === 'high' ? pastHigh(days) : 0;
    // Last 7 / Last 30 days = the 7 / 30 full days before today, today not included (bug sheet row 22,
    // 25 Dec 2026; as the Dashboard's Fuel Alert Summary). `history30[0]` is yesterday, so Yesterday = extra(1).
    out[c.k] = [t, extra(1), extra(7), extra(30)];
  }
  return out;
}

/** `consPct`: the vehicle's Consumption threshold (%) (Manage › Vehicle › Fuel data configuration; empty = the default). */
export function FuelAlertSummary({ f, consPct }: { f: FuelRecord; consPct?: number | null }) {
  const vals = counts(f, consPct ?? null);
  const max = [0, 1, 2, 3].map((i) => Math.max(...CATS.map((c) => vals[c.k][i]!)));
  const tot = [0, 1, 2, 3].map((i) => CATS.reduce((s, c) => s + vals[c.k][i]!, 0));
  const tt = ['green', 'blue', 'teal', 'purple'];
  return (
    <div className="st-dash pp-dash fd-dash" data-st="" data-theme={stTheme()}>
      <section className="td-card td-card--fixed vs-alerts fd-alerts">
        <DashHead k="alerts" tone="red" title={pt('fuel.asum.title')} sub={pt('fuel.asum.sub')} />
        <div className="td-card__body ">
          <div className="td-heat-scroll">
            <table className="td-table td-heat">
              <thead>
                <tr>
                  <th>{pt('fuel.asum.type')}</th>
                  {periods().map((p, i) => (
                    <th key={p} className="num">
                      <span className="th-icon" dangerouslySetInnerHTML={html(DASH.th[0]! + p)} />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {CATS.map((c) => (
                  <tr key={c.k} style={{ ['--vs-hc' as string]: HUE[c.k] }}>
                    <td>
                      <span
                        className={`td-heat__cat tone-${c.tone}`}
                        style={{ ['--tone' as string]: HUE[c.k] }}
                        title={catName(c)}
                        dangerouslySetInnerHTML={html(svg(c.icon) + `<span>${catName(c)}</span>`)}
                      />
                    </td>
                    {vals[c.k].map((x, i) => (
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
                  <td>{pt('fuel.asum.total')}</td>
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
    </div>
  );
}

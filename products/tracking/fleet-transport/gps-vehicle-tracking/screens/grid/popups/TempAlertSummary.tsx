// Temperature Details › Temperature Alert Summary (11 Dec 2026, the developer's request: "temp alert summary
// needs to show in the Grid View for temp details"). The same card as Fuel Details' Fuel Alert Summary
// (the Dashboard's heat table, `.st-dash` markup and stylesheet, `DashHead`), with the temperature alert
// types as rows and Today / Last 7 days / Last 30 days as columns. Counts are the vehicle's alerts on the
// shared demo temperature data (shared/temp.ts), counted the way the Dashboard's Temperature Alerts list
// raises them: one per excursion above / below range, cooling-off period, humidity excursion and (today)
// sensor-offline period.
import type { TempRec } from '../../shared/temp';
import { ALERT_META, type TempAlertType } from '../../shared/temp';
import { stTheme } from '../../smart-track/kit';
import { DASH } from './dashIcons';
import { DashHead, html } from './dash';
import { pt } from './locales';

const svg = (d: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

type Key = 'high' | 'low' | 'cool' | 'hhigh' | 'hlow' | 'offline';
const TYPE: Record<Key, TempAlertType> = {
  high: 'High Temperature',
  low: 'Low Temperature',
  cool: 'Cooling Off',
  hhigh: 'High Humidity',
  hlow: 'Low Humidity',
  offline: 'Temp Sensor Offline',
};
// The Dashboard's heat table colours its rows by position (green, blue, amber, teal, red, blue: dash.css
// `.vs-alerts … tr:nth-child`), so the rows are ordered for each alert to sit on a fitting colour.
const CATS: { k: Key; tone: string }[] = [
  { k: 'hhigh', tone: 'green' },
  { k: 'low', tone: 'blue' },
  { k: 'hlow', tone: 'amber' },
  { k: 'offline', tone: 'teal' },
  { k: 'high', tone: 'red' },
  { k: 'cool', tone: 'blue' },
];
const periods = () => [pt('temp.asum.today'), pt('fuel.p7'), pt('fuel.p30')];

function dayCounts(t: TempRec): Record<Key, number> {
  const c: Record<Key, number> = { high: 0, low: 0, cool: 0, hhigh: 0, hlow: 0, offline: 0 };
  if (!t.hasSensor) return c;
  for (const x of t.exc) c[x.type === 'high' ? 'high' : 'low']++;
  c.cool += t.reeferOff.length;
  for (const x of t.hExc) c[x.type === 'hhigh' ? 'hhigh' : 'hlow']++;
  c.offline += t.events.filter((e) => e.kind === 'offline').length;
  return c;
}

/** `day(n)` = the vehicle's record n days ago (0 = today). */
function counts(day: (n: number) => TempRec): Record<Key, [number, number, number]> {
  const out = {} as Record<Key, [number, number, number]>;
  for (const c of CATS) out[c.k] = [0, 0, 0];
  for (let n = 0; n < 30; n++) {
    const d = dayCounts(day(n));
    for (const c of CATS) {
      const v = d[c.k];
      const row = out[c.k];
      if (n === 0) row[0] += v;
      if (n < 7) row[1] += v;
      row[2] += v;
    }
  }
  return out;
}

export function TempAlertSummary({ day }: { day: (n: number) => TempRec }) {
  const vals = counts(day);
  const max = [0, 1, 2].map((i) => Math.max(...CATS.map((c) => vals[c.k][i]!)));
  const tot = [0, 1, 2].map((i) => CATS.reduce((s, c) => s + vals[c.k][i]!, 0));
  const tt = ['green', 'blue', 'purple'];
  const name = (k: Key) => pt('temp.asum.' + k);
  return (
    <div className="st-dash pp-dash fd-dash" data-st="" data-theme={stTheme()}>
      <section className="td-card td-card--fixed vs-alerts fd-alerts">
        <DashHead k="alerts" tone="red" title={pt('temp.asum.title')} sub={pt('temp.asum.sub')} />
        <div className="td-card__body ">
          <div className="td-heat-scroll">
            <table className="td-table td-heat">
              <thead>
                <tr>
                  <th>{pt('temp.asum.type')}</th>
                  {periods().map((p, i) => (
                    <th key={p} className="num">
                      <span className="th-icon" dangerouslySetInnerHTML={html(DASH.th[i]! + p)} />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {CATS.map((c) => (
                  <tr key={c.k}>
                    <td>
                      <span
                        className={`td-heat__cat tone-${c.tone}`}
                        title={name(c.k)}
                        dangerouslySetInnerHTML={html(svg(ALERT_META[TYPE[c.k]].icon) + `<span>${name(c.k)}</span>`)}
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
                  <td>{pt('temp.asum.total')}</td>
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

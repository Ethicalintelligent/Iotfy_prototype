// Temperature tab › Temperature Alert Summary. 17 Dec 2026 (the developer's request: "not matching the
// Vehicle Tracking and Fuel alert summaries; Today not needed"): the same card and table as the Fuel tab's
// Fuel Alert Summary (the fuel `VCard` and the Overview's `.vs-alerts .td-heat` heat table, each row in
// its alert's own colour) with the Overview's periods Yesterday · Last 7 days · Last 30 days (Last 7 / 30
// days include today so far, as on the Fuel tab). Rows: High, Low, Critical, Humidity risk, Dew risk,
// Reefer off, Temp sensor offline. Counts are the shared demo temperature data (labelled in the tab row).
import { useMemo } from 'react';
import { fmtNum } from '@iotify/ui';
import { Icon } from '../../../smart-track/kit';
import type { TempData } from '../data';
import { Ic, useLang } from '../kit';
import { register, tt } from '../locales';
import { alertSummary } from '../locales/alertSummary';
import { VCard, Ic as FIc } from '../../fuel/parts';
import { stTheme } from '../../../smart-track/kit';
import '../../fuel.css';
import './AlertSummary.css';

register('alertSummary', alertSummary);

const THERMO = '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/>';
type Cat = 'high' | 'low' | 'caution' | 'reefer' | 'hum' | 'dew' | 'offline';
const TEMP_CATS: { key: Cat; c: string; hue: string; d: string }[] = [
  { key: 'high', c: 'red', hue: '#C3161A', d: THERMO + '<path d="M19 10V4M16 7l3-3 3 3"/>' },
  { key: 'low', c: 'blue', hue: '#025EFE', d: THERMO + '<path d="M19 4v6M16 7l3 3 3-3"/>' },
  // 11 Dec 2026 (the developer's request): Caution required, the Status Summary tile's rule per day.
  { key: 'caution', c: 'crit', hue: '#9B1C1C', d: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>' },
  // 14 Dec 2026 (the developer's request): humidity excursions (too humid or too dry) per day.
  { key: 'hum', c: 'violet', hue: '#6D28D9', d: '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>' },
  // 15 Dec 2026: condensation-risk stretches (cargo within 2 °C of its dew point for 30 min or more).
  { key: 'dew', c: 'orange', hue: '#D97706', d: '<path d="M12 3S6 9.5 6 14a6 6 0 0 0 12 0c0-4.5-6-11-6-11Z"/><path d="M9.5 15.5a2.5 2.5 0 0 0 2.5 2"/>' },
  { key: 'reefer', c: 'red', hue: '#7C4DFF', d: '<path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.77.04"/>' },
  { key: 'offline', c: 'teal', hue: '#5B6572', d: '<path d="M12 20h.01"/><path d="M8.5 16.4a5 5 0 0 1 7 0"/><path d="M5 12.9a10 10 0 0 1 5.2-2.7"/><path d="M19 12.9a10 10 0 0 0-2-1.5"/><path d="M2 8.8a15 15 0 0 1 4.2-2.6"/><path d="M22 8.8a15 15 0 0 0-11.3-3.8"/><path d="m2 2 20 20"/>' },
];
type Counts = Record<Cat, number>;
const zero = (): Counts => ({ high: 0, low: 0, caution: 0, reefer: 0, hum: 0, dew: 0, offline: 0 });
/** [period key, first day back, last day back] (0 = today) */
const PERIODS: [string, number, number][] = [
  ['yesterday', 1, 1],
  ['last7', 0, 6],
  ['last30', 0, 29],
];

function periodCounts(data: TempData): Counts[] {
  const days = Array.from({ length: 30 }, (_, day) => {
    const n = zero();
    for (const v of data.temp.inputs) {
      const t = data.temp.get(v.id, day);
      if (!t.hasSensor) continue;
      for (const x of t.exc) n[x.type === 'high' ? 'high' : 'low']++;
      n.reefer += t.reeferOff.length;
      n.hum += t.hExc.length;
      n.dew += t.dewRisk.length;
      n.caution += t.caution.length;
      if (day === 0) n.offline += t.events.filter((x) => x.kind === 'offline').length;
    }
    return n;
  });
  return PERIODS.map(([, a, b]) => {
    const o = zero();
    for (const c of TEMP_CATS) for (let d = a; d <= b; d++) o[c.key] += days[d]?.[c.key] ?? 0;
    return o;
  });
}

export function AlertSummary({ data }: { data: TempData; onNavigate?: (key: string) => void }) {
  useLang();
  const per = useMemo(() => periodCounts(data), [data]);
  const max = per.map((p) => Math.max(1, ...TEMP_CATS.map((c) => p[c.key])));
  const tot = per.map((p) => TEMP_CATS.reduce((a, c) => a + p[c.key], 0));
  const card = (
    <div data-dft="1" data-tas-single={data.single ? '' : undefined} data-screen-label="Temp Alert Summary Card" style={{ display: 'grid', gridTemplateRows: 'minmax(0,1fr)', height: data.single ? '100%' : 440, minWidth: 0, width: '100%' }}>
      <VCard icon={<FIc k="bell" />} g="red" title={tt('alertSummary.title')} sub={tt('alertSummary.sub')}>
        <div className="vs-alerts fas">
          <div className="td-heat-scroll">
            <table className="td-table td-heat">
              <thead>
                <tr>
                  <th>{tt('alertSummary.category')}</th>
                  {PERIODS.map(([p]) => (
                    <th key={p} className="num">
                      <span className="th-icon">
                        <Icon name="CalendarDays" size={13} />
                        {tt('common.period.' + p)}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {TEMP_CATS.map((c) => {
                  const name = tt('alertSummary.cat.' + c.key);
                  return (
                    <tr key={c.key} style={{ ['--vs-hc' as string]: c.hue }}>
                      <td>
                        <span className="td-heat__cat" title={c.key === 'hum' || c.key === 'dew' ? tt('alertSummary.catTip.' + c.key) : name} style={{ ['--tone' as string]: c.hue }}>
                          <Ic d={c.d} s={15} sw={2.2} />
                          <span>{name}</span>
                        </span>
                      </td>
                      {per.map((p, i) => {
                        const n = p[c.key];
                        return (
                          <td key={i} className="num td-heat__td">
                            <span
                              className="td-heat__cell"
                              title={tt('alertSummary.tip', {
                                cat: name,
                                period: tt('common.period.' + PERIODS[i]![0]),
                                n: fmtNum(n),
                                p: fmtNum(tot[i] ? Math.round((n / tot[i]!) * 1000) / 10 : 0),
                              })}
                              style={{ ['--heat' as string]: (0.25 + 0.75 * (n / max[i]!)).toFixed(2) }}
                            >
                              {fmtNum(n)}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td>{tt('alertSummary.total')}</td>
                  {tot.map((t, i) => (
                    <td key={i} className="num td-total">
                      {fmtNum(t)}
                    </td>
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </VCard>
    </div>
  );
  // Grid View's popup is outside the Dashboard page: give the table the Dashboard's scope (dash.css is
  // loaded by the popups), as Grid's Fuel Alert Summary does.
  return data.single ? (
    <div className="st-dash pp-dash" data-tas-wrap="" data-st="" data-theme={stTheme()} style={{ display: 'grid', gridTemplateRows: 'minmax(0,1fr)', width: '100%', height: '100%', minWidth: 0, minHeight: 0 }}>
      {card}
    </div>
  ) : (
    card
  );
}

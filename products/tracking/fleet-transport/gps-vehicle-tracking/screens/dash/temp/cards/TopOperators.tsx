// Temperature tab › Top Drivers (15 Dec 2026, Azeem's request; first named "Top 10 Operator Performance",
// renamed "Top Drivers" with the columns Above max, Below min and Reefer off added the same day; built like the Overview
// tab's Top Drivers table at his request: the same `RankTableWidget`, medals, initials, ID line and score
// badge). Operators (each vehicle's assigned operator, Manage › Operator) are ranked by how long their cargo
// stayed at its allowed temperature in the period: share of readings in range, then the least time out of
// range. Top 10. Figures are the tab's demo temperature data (labelled in the tab row).
import { useMemo } from 'react';
import type { TempData } from '../data';
import { durText, useLang } from '../kit';
import { register, tt } from '../locales';
import { topOperators } from '../locales/topOperators';
import { SLOT } from '../../../shared/temp';
import { dt } from '../../locales';
import { RankTableWidget, Unavailable, type RankRow, type WidgetHead } from '../../widgets';
import { PERIOD_DAYS, type Period } from './ProfileDistribution';
import { PERIODS } from './PeriodDd';
import './TopOperators.css';

register('topOperators', topOperators);

interface Op {
  name: string;
  ids: string[];
  plates: string[];
  readings: number;
  inRange: number;
  outMin: number;
  exc: number;
  high: number;
  low: number;
  reeferOff: number;
  reeferMin: number;
  hum: number;
  dew: number;
}

const isNone = (d: string | null | undefined) => !d || d.toLowerCase() === 'not assigned' || d.toLowerCase() === tt('common.notAssigned').toLowerCase();
/** The operator a vehicle's readings count for (lower-case name), or null without one (also Overall Operator Performance). */
export const operatorKey = (d: string | null | undefined) => (isNone(d) ? null : (d as string).trim().toLowerCase());

function operators(data: TempData, period: Period): (Op & { pct: number })[] {
  const by = new Map<string, Op>();
  for (const v of data.temp.inputs) {
    const drv = data.byId.get(v.id)?.driver;
    if (isNone(drv)) continue;
    const name = (drv as string).trim();
    const key = name.toLowerCase();
    for (const d of PERIOD_DAYS[period]) {
      const rec = data.temp.get(v.id, d);
      if (!rec.hasSensor || !rec.stats.readings || rec.stats.inRangePct == null) continue;
      const o = by.get(key) ?? { name, ids: [], plates: [], readings: 0, inRange: 0, outMin: 0, exc: 0, high: 0, low: 0, reeferOff: 0, reeferMin: 0, hum: 0, dew: 0 };
      if (!o.plates.includes(v.plate)) {
        o.plates.push(v.plate);
        o.ids.push(v.id);
      }
      o.readings += rec.stats.readings;
      o.inRange += (rec.stats.inRangePct / 100) * rec.stats.readings;
      o.outMin += rec.stats.outMin;
      o.exc += rec.exc.length;
      for (const x of rec.exc) {
        if (x.type === 'high') o.high++;
        else if (x.type === 'low') o.low++;
      }
      o.reeferOff += rec.reeferOff.length;
      o.reeferMin += rec.reeferOff.reduce((a, x) => a + x.min, 0);
      o.hum += rec.hExc.length;
      o.dew += rec.dewRisk.length;
      by.set(key, o);
    }
  }
  return [...by.values()].map((o) => ({ ...o, pct: (o.inRange / o.readings) * 100 }));
}

// The Overview's safety-score words, for time in range.
const rating = (s: number) => dt(s >= 95 ? 'rating.excellent' : s >= 90 ? 'rating.veryGood' : s >= 80 ? 'rating.good' : 'rating.needsReview');

// 28 Dec 2026: the date is shared with Overall Operator Performance beside it (TempTab).
export function TopOperators({ data, period, onPeriod }: { data: TempData; period: Period; onPeriod: (p: Period) => void }) {
  useLang();
  const setPeriod = onPeriod;
  const K = (k: string, o?: Record<string, unknown>) => tt('topOperators.' + k, o);
  const rows: RankRow[] = useMemo(
    () =>
      operators(data, period)
        .sort((a, b) => b.pct - a.pct || a.outMin - b.outMin || a.name.localeCompare(b.name))
        .slice(0, 10)
        .map((o, i) => {
          const tag = o.ids.map((id) => data.tagOf(id)).find(Boolean);
          const plates = o.plates.length > 1 ? `${o.plates[0]} +${o.plates.length - 1}` : o.plates[0];
          const s = Math.round(o.pct * 10) / 10;
          return {
            rank: i + 1,
            name: o.name,
            sub: [tag ? K('id', { id: tag }) : null, plates].filter(Boolean).join(' · '),
            person: true,
            cells: {
              hours: durText(o.readings * SLOT),
              high: { v: o.high, tone: o.high ? 'red' : undefined },
              low: { v: o.low, tone: o.low ? 'blue' : undefined },
              hum: { v: o.hum, tone: o.hum ? 'purple' : undefined },
              dew: { v: o.dew, tone: o.dew ? 'amber' : undefined },
              reefer: o.reeferOff ? { v: `${o.reeferOff} · ${durText(o.reeferMin)}`, tone: 'red' } : 0,
              out: { v: durText(o.outMin), tone: o.outMin ? 'red' : undefined },
              score: { v: s, badge: rating(s) },
            },
          };
        }),
    [data, period],
  );
  const w: WidgetHead = {
    id: 'temp-top-operators',
    className: 'vs-rank dtt-ops',
    tone: 'green',
    icon: 'Trophy',
    title: K('title'),
    subtitle: K('sub'),
    period: { options: PERIODS.map((p) => ({ id: p, label: tt('common.period.' + p) })), value: period, onChange: (id) => setPeriod(id as Period) },
  };
  if (!rows.length) return <Unavailable w={w} message={K('empty')} />;
  return (
    <RankTableWidget
      w={w}
      topRanks={10}
      columns={[
        { key: 'rank', label: K('col.rank'), type: 'rank' },
        { key: 'op', label: K('col.op'), type: 'entity' },
        // 28 Dec 2026 (half width): Hours monitored and Out of range left out (the same 24 h for every
        // operator / the reverse of Temperature in control) so every column fits.
        // 16 Dec 2026 (the developer's request): the tab's own words High range / Low range, plus Humidity and Dew risk.
        { key: 'high', label: tt('common.state.high') },
        { key: 'low', label: tt('common.state.low') },
        { key: 'hum', label: K('col.hum') },
        { key: 'dew', label: K('col.dew') },
        { key: 'reefer', label: K('col.reefer') },
        { key: 'score', label: K('col.score'), type: 'score' },
      ]}
      rows={rows}
    />
  );
}

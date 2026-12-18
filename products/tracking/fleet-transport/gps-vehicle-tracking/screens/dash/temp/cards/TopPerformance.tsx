// Temperature tab › Top 10 Vehicle Performance (16 Dec 2026, the developer's request, in place of the
// fleet temperature and humidity graphs). The 10 vehicles that kept their cargo inside its allowed range
// for the largest share of the period (mean time in range of the days with readings), fewest excursions
// first on a tie. Same carousel as Top 10 Temperature Excursion Vehicles (`TopCarousel`, green look).
// Figures are the tab's demo temperature data (labelled in the tab row).
import { useMemo, useState } from 'react';
import type { TempData } from '../data';
import { useLang } from '../kit';
import { register, tt } from '../locales';
import { topPerformance } from '../locales/topPerformance';
import { fmtT, SLOT, type Profile } from '../../../shared/temp';
import vanPicture from '../../../grid/pictures/van.png';
import truckPicture from '../../../grid/pictures/truck.png';
import { PERIOD_DAYS, PeriodDd, type Period } from './ProfileDistribution';
import { LOOK_GOOD, TopCarousel, type TopItem } from './TopCarousel';

register('topPerformance', topPerformance);

interface Row {
  id: string;
  plate: string;
  model: string;
  img: string;
  /** performance score 0–100: 70% time in range + 30% closeness to the set point */
  score: number;
  /** mean % of time in the allowed range */
  pct: number;
  /** mean closeness to the set point, % */
  near: number;
  exc: number;
  /** hours with readings in the period */
  hrs: number;
  profile: Profile;
}

function rows(data: TempData, period: Period): Row[] {
  const T = data.temp;
  const out: Row[] = [];
  for (const v of T.inputs) {
    const pcts: number[] = [];
    let nearSum = 0;
    let nearN = 0;
    let exc = 0;
    let readings = 0;
    let prof: Profile | null = null;
    for (const d of PERIOD_DAYS[period]) {
      const rec = T.get(v.id, d);
      if (!rec.hasSensor) continue;
      prof = rec.profile;
      if (rec.stats.inRangePct != null) pcts.push(rec.stats.inRangePct);
      // closeness to the set point: 100 at the set point, 0 at the range limit (or beyond)
      const p = rec.profile;
      const half = Math.max(p.set - p.min, p.max - p.set);
      if (half > 0)
        for (const t of rec.series) {
          if (t == null) continue;
          nearSum += Math.max(0, 1 - Math.abs(t - p.set) / half);
          nearN++;
        }
      readings += rec.stats.readings || 0;
      exc += rec.exc.filter((x) => x.type === 'high' || x.type === 'low').length;
    }
    if (!prof || !pcts.length) continue;
    const f = data.byId.get(v.id);
    const pct = pcts.reduce((a, b) => a + b, 0) / pcts.length;
    const near = nearN ? (nearSum / nearN) * 100 : 0;
    out.push({
      id: v.id,
      plate: v.plate,
      model: f?.name || '',
      img: f?.image || (v.heavy ? truckPicture : vanPicture),
      score: Math.round((pct * 0.7 + near * 0.3) * 10) / 10,
      pct: Math.round(pct * 10) / 10,
      near: Math.round(near),
      exc,
      hrs: Math.round((readings * SLOT) / 60),
      profile: prof,
    });
  }
  // 17 Dec 2026 (the developer's request: not three vehicles on the same 100%): ranked by a performance
  // score = 70% time in range + 30% closeness to the set point, so vehicles that all stayed in range are
  // told apart by how steadily they held the set point. Ties: fewer alerts, more hours, then plate.
  return out.sort((a, b) => b.score - a.score || a.exc - b.exc || b.hrs - a.hrs || a.plate.localeCompare(b.plate)).slice(0, 10);
}

const THERMO = (
  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block' }}>
    <path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z" />
  </svg>
);
const TROPHY =
  '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>';

export function TopPerformance({ data }: { data: TempData }) {
  useLang();
  const [period, setPeriod] = useState<Period>('yesterday');
  const K = (k: string, o?: Record<string, unknown>) => tt('topPerformance.' + k, o);
  const list = useMemo(() => rows(data, period), [data, period]);
  const items: TopItem[] = list.map((v, i) => ({
    id: v.id,
    rank: i + 1,
    tip: K('tip', {
      rank: i + 1,
      plate: v.plate,
      model: v.model,
      profile: tt('common.profile.' + v.profile.name, { defaultValue: v.profile.name }),
      min: fmtT(v.profile.min),
      max: fmtT(v.profile.max),
      score: v.score,
      pct: v.pct,
      near: v.near,
      n: v.exc,
      h: v.hrs,
    }),
    icon: THERMO,
    label: [K('label1'), K('label2')],
    value: (
      <>
        <span style={{ fontSize: 19, fontWeight: 700 }}>{v.score}</span>
        <span style={{ fontSize: 10, fontWeight: 600, marginLeft: 2 }}>/100</span>
      </>
    ),
    media: <img src={v.img} alt={v.model} style={{ width: 72, height: 54, objectFit: 'contain', display: 'block' }} />,
    name: v.plate,
    boxLabel: K('excursions'),
    boxValue: v.exc,
  }));

  return (
    <TopCarousel
      label="Temp Top Vehicle Performance Card"
      look={LOOK_GOOD}
      icon={TROPHY}
      title={K('title')}
      sub={K('sub')}
      resetKey={period}
      items={items}
      empty={K('empty')}
      right={<PeriodDd value={period} onChange={setPeriod} aria={K('selectDate')} />}
      texts={{ prev: K('prevVehicle'), next: K('nextVehicle') }}
    />
  );
}

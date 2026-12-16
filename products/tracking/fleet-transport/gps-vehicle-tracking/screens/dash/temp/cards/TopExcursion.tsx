// Temperature tab › Top 10 Temperature Excursion Vehicles: the approved "Temp Top Excursion Card"
// design in React. Top 10 vehicles by the highest temperature recorded above their profile's range,
// for the period in the dropdown. 15 Dec 2026 (Azeem): a High / Low switch in the header also ranks
// the vehicles whose cargo went coldest below their range's min ("Min temp", blue look). The carousel
// itself is `TopCarousel` (shared with Top 10 Operator Performance). All figures are demo temperature data.
import { useMemo, useState } from 'react';
import type { TempData } from '../data';
import { useLang } from '../kit';
import { register, tt } from '../locales';
import { topExcursion } from '../locales/topExcursion';
import { fmtT, type Profile } from '../../../shared/temp';
import vanPicture from '../../../grid/pictures/van.png';
import truckPicture from '../../../grid/pictures/truck.png';
import { PERIOD_DAYS, PeriodDd, type Period } from './ProfileDistribution';
import { LOOK_HIGH, LOOK_LOW, Switch, TopCarousel, type TopItem } from './TopCarousel';

register('topExcursion', topExcursion);

const tteNum = (t: number) => fmtT(t).replace('°C', '');

export type Side = 'high' | 'low';

interface Row {
  id: string;
  plate: string;
  model: string;
  img: string;
  peak: number;
  /** How far past the limit (°C, always positive). */
  over: number;
  occ: number;
  profile: string;
  /** The range's max (high) or min (low). */
  limit: number;
}

function rows(data: TempData, period: Period, side: Side): Row[] {
  const T = data.temp;
  const imgOf = (id: string | null, heavy: boolean) => (id ? data.byId.get(id)?.image : undefined) || (heavy ? truckPicture : vanPicture);
  const modelOf = (id: string) => data.byId.get(id)?.name || '';
  const out: Row[] = [];
  for (const v of T.inputs) {
    let peak: number | null = null;
    let occ = 0;
    let prof: Profile | null = null;
    for (const d of PERIOD_DAYS[period]) {
      const rec = T.get(v.id, d);
      if (!rec.hasSensor) continue;
      prof = rec.profile;
      for (const x of rec.exc) {
        if (x.type !== side) continue;
        occ++;
        if (x.peak != null && (peak == null || (side === 'high' ? x.peak > peak : x.peak < peak))) peak = x.peak;
      }
    }
    if (occ && prof && peak != null)
      out.push({
        id: v.id,
        plate: v.plate,
        model: modelOf(v.id),
        img: imgOf(v.id, v.heavy),
        peak,
        over: side === 'high' ? peak - prof.max : prof.min - peak,
        occ,
        profile: prof.name,
        limit: side === 'high' ? prof.max : prof.min,
      });
  }
  // Furthest outside the range first (the design fills up to 10 with sample vehicles; the app lists
  // only the company's vehicles whose demo records have an excursion, so every card agrees).
  return out.sort((x, y) => y.over - x.over || y.occ - x.occ).slice(0, 10);
}

const THERMO = (
  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block' }}>
    <path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z" />
  </svg>
);
const TROPHY =
  '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>';

export function TopExcursion({ data }: { data: TempData; onNavigate?: (key: string) => void }) {
  useLang();
  const [period, setPeriod] = useState<Period>('yesterday');
  const [side, setSide] = useState<Side>('high');
  const K = (k: string, o?: Record<string, unknown>) => tt('topExcursion.' + k, o);
  const list = useMemo(() => rows(data, period, side), [data, period, side]);
  const look = side === 'high' ? LOOK_HIGH : LOOK_LOW;
  const items: TopItem[] = list.map((v, i) => ({
    id: v.id,
    rank: i + 1,
    tip: K(side === 'high' ? 'tip' : 'tipLow', {
      rank: i + 1,
      plate: v.plate,
      model: v.model,
      profile: tt('common.profile.' + v.profile, { defaultValue: v.profile }),
      max: fmtT(v.limit),
      min: fmtT(v.limit),
      peak: fmtT(v.peak),
      exc: K(side === 'high' ? (v.occ === 1 ? 'excOne' : 'excMany') : v.occ === 1 ? 'excOneLow' : 'excManyLow', { n: v.occ }),
      demo: K('demo'),
    }),
    icon: THERMO,
    label: [K(side === 'high' ? 'max' : 'min'), K('temp')],
    value: (
      <>
        <span style={{ fontSize: 19, fontWeight: 700 }}>{tteNum(v.peak)}</span>
        <span style={{ fontSize: 10, fontWeight: 600, marginLeft: 3 }}>°C</span>
      </>
    ),
    media: <img src={v.img} alt={v.model} style={{ width: 72, height: 54, objectFit: 'contain', display: 'block' }} />,
    name: v.plate,
    boxLabel: K('occurrences'),
    boxValue: v.occ,
  }));

  return (
    <TopCarousel
      label="Temp Top Excursion Card"
      look={look}
      icon={TROPHY}
      title={K('title')}
      sub={K(side === 'high' ? 'sub' : 'subLow')}
      resetKey={period + side}
      items={items}
      empty={K(side === 'high' ? 'empty' : 'emptyLow')}
      right={
        <>
          <Switch
            value={side}
            onChange={setSide}
            look={look}
            aria={K('side')}
            options={[
              { k: 'high', label: K('high'), tip: K('highTip') },
              { k: 'low', label: K('low'), tip: K('lowTip') },
            ]}
          />
          <PeriodDd value={period} onChange={setPeriod} aria={K('selectDate')} />
        </>
      }
      texts={{
        prev: K('prevVehicle'),
        next: K('nextVehicle'),
      }}
    />
  );
}

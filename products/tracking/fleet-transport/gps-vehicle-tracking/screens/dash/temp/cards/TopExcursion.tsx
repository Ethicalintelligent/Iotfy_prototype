// Temperature tab › Top 10 Temperature Excursion Vehicles: the approved "Temp Top Excursion Card"
// design in React (carousel `TopCarousel`). 16 Dec 2026 (the developer's request): one card for every
// excursion kind, with a filter row above the cards: **All** (default) · **High** · **Low** · **Reefer off**.
// - All: vehicles by their time out of range or with the reefer off (overlaps counted once), then by
//   the number of occurrences; the card shows the hours, the occurrences and the split by kind (orange).
// - High: highest temperature recorded above the range's max (red); Low: coldest below the min (blue).
// - Reefer off: longest time with the reefer switched off (violet).
// For the period in the dropdown. All figures are demo temperature data (labelled in the tab row).
import { useMemo, useState } from 'react';
import type { TempData } from '../data';
import { useLang } from '../kit';
import { register, tt } from '../locales';
import { topExcursion } from '../locales/topExcursion';
import { fmtT, SLOT, type Profile } from '../../../shared/temp';
import vanPicture from '../../../grid/pictures/van.png';
import truckPicture from '../../../grid/pictures/truck.png';
import { PERIOD_DAYS, PeriodDd, type Period } from './ProfileDistribution';
import { LOOK_ALL, LOOK_HIGH, LOOK_LOW, LOOK_REEFER, Switch, TopCarousel, type Look, type TopItem } from './TopCarousel';

register('topExcursion', topExcursion);

const tteNum = (t: number) => fmtT(t).replace('°C', '');
const hrs = (min: number) => String(Math.round((min / 60) * 10) / 10);

export type Mode = 'all' | 'high' | 'low' | 'reefer';

export interface Row {
  id: string;
  /** Rank in the All list (kept when a filter is on). */
  rank: number;
  plate: string;
  model: string;
  img: string;
  profile: string;
  prof: Profile;
  /** highest reading above the max / coldest below the min (null if none) */
  peakHigh: number | null;
  peakLow: number | null;
  /** minutes out of range or reefer off (overlaps once) and minutes reefer off */
  min: number;
  reeferMin: number;
  nHigh: number;
  nLow: number;
  nReefer: number;
}

/** The All list: top 10 by time out of range or reefer off, then occurrences. High / Low / Reefer off
 *  (16 Dec 2026, the developer's request) filter this list: same order, same rank numbers. */
export function topAll(data: TempData, period: Period): Row[] {
  const T = data.temp;
  const out: Omit<Row, 'rank'>[] = [];
  for (const v of T.inputs) {
    let peakHigh: number | null = null;
    let peakLow: number | null = null;
    let prof: Profile | null = null;
    let nHigh = 0;
    let nLow = 0;
    let nReefer = 0;
    let min = 0;
    let reeferMin = 0;
    for (const d of PERIOD_DAYS[period]) {
      const rec = T.get(v.id, d);
      if (!rec.hasSensor) continue;
      prof = rec.profile;
      const slots = new Set<number>();
      for (const x of rec.exc) {
        if (x.type === 'high') {
          nHigh++;
          if (x.peak != null && (peakHigh == null || x.peak > peakHigh)) peakHigh = x.peak;
        } else if (x.type === 'low') {
          nLow++;
          if (x.peak != null && (peakLow == null || x.peak < peakLow)) peakLow = x.peak;
        } else continue;
        for (let i = x.s; i <= x.e; i++) slots.add(i);
      }
      for (const x of rec.reeferOff) {
        nReefer++;
        reeferMin += x.min;
        for (let i = x.s; i <= x.e; i++) slots.add(i);
      }
      min += slots.size * SLOT;
    }
    if (!prof || !(nHigh + nLow + nReefer)) continue;
    const f = data.byId.get(v.id);
    out.push({ id: v.id, plate: v.plate, model: f?.name || '', img: f?.image || (v.heavy ? truckPicture : vanPicture), profile: prof.name, prof, peakHigh, peakLow, min, reeferMin, nHigh, nLow, nReefer });
  }
  return out
    .sort((x, y) => y.min - x.min || y.nHigh + y.nLow + y.nReefer - (x.nHigh + x.nLow + x.nReefer))
    .slice(0, 10)
    .map((r, i) => ({ ...r, rank: i + 1 }));
}

const occOf = (r: Row, mode: Mode) => (mode === 'high' ? r.nHigh : mode === 'low' ? r.nLow : mode === 'reefer' ? r.nReefer : r.nHigh + r.nLow + r.nReefer);
export const keep = (r: Row, mode: Mode) => (mode === 'high' ? r.peakHigh != null : mode === 'low' ? r.peakLow != null : mode === 'reefer' ? r.nReefer > 0 : true);

const THERMO = (
  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block' }}>
    <path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z" />
  </svg>
);
const POWER = (
  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block' }}>
    <path d="M12 2v10" />
    <path d="M18.4 6.6a9 9 0 1 1-12.77.04" />
  </svg>
);
const CLOCK = (
  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block' }}>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 6v6l4 2" />
  </svg>
);
const TROPHY =
  '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>';

export const LOOKS: Record<Mode, Look> = { all: LOOK_ALL, high: LOOK_HIGH, low: LOOK_LOW, reefer: LOOK_REEFER };

/** The period, filter and picked vehicle, shared with the Temperature Wave card beside it (18 Dec 2026). */
export interface ExcView {
  period: Period;
  mode: Mode;
  sel: string | null;
}

export function TopExcursion({
  data,
  view,
  onView,
}: {
  data: TempData;
  onNavigate?: (key: string) => void;
  /** controlled by the tab when the Temperature Wave card is shown beside it */
  view?: ExcView;
  onView?: (v: ExcView) => void;
}) {
  useLang();
  const [own, setOwn] = useState<ExcView>({ period: 'yesterday', mode: 'all', sel: null });
  const cur = view ?? own;
  const set = (p: Partial<ExcView>) => (onView ?? setOwn)({ ...cur, ...p });
  const { period, mode } = cur;
  // a new period or filter starts again from the first vehicle of the list
  const setPeriod = (p: Period) => set({ period: p, sel: null });
  const setMode = (m: Mode) => set({ mode: m, sel: null });
  const K = (k: string, o?: Record<string, unknown>) => tt('topExcursion.' + k, o);
  const all = useMemo(() => topAll(data, period), [data, period]);
  const list = all.filter((r) => keep(r, mode));
  const look = LOOKS[mode];
  const hoursValue = (min: number) => (
    <>
      <span style={{ fontSize: 19, fontWeight: 700 }}>{hrs(min)}</span>
      <span style={{ fontSize: 10, fontWeight: 600, marginLeft: 3 }}>{K('unitH')}</span>
    </>
  );
  const items: TopItem[] = list.map((v) => {
    const profile = tt('common.profile.' + v.profile, { defaultValue: v.profile });
    const i = v.rank - 1;
    const occ = occOf(v, mode);
    const peak = (mode === 'high' ? v.peakHigh : v.peakLow) as number;
    const base = { id: v.id, rank: v.rank, media: <img src={v.img} alt={v.model} style={{ width: 72, height: 54, objectFit: 'contain', display: 'block' }} />, name: v.plate, boxLabel: K('occurrences'), boxValue: occ };
    if (mode === 'high' || mode === 'low') {
      const hi = mode === 'high';
      return {
        ...base,
        tip: K(hi ? 'tip' : 'tipLow', {
          rank: i + 1,
          plate: v.plate,
          model: v.model,
          profile,
          max: fmtT(v.prof.max),
          min: fmtT(v.prof.min),
          peak: fmtT(peak),
          exc: K(hi ? (occ === 1 ? 'excOne' : 'excMany') : occ === 1 ? 'excOneLow' : 'excManyLow', { n: occ }),
          demo: K('demo'),
        }),
        icon: THERMO,
        // 28 Dec 2026: an information line (the allowed limit) instead of the repeated caption
        label: K(hi ? 'limitMax' : 'limitMin', { v: fmtT(hi ? v.prof.max : v.prof.min) }),
        value: (
          <>
            <span style={{ fontSize: 19, fontWeight: 700 }}>{tteNum(peak)}</span>
            <span style={{ fontSize: 10, fontWeight: 600, marginLeft: 3 }}>°C</span>
          </>
        ),
      };
    }
    if (mode === 'reefer')
      return {
        ...base,
        tip: K('tipReefer', { rank: i + 1, plate: v.plate, model: v.model, profile, h: hrs(v.reeferMin), n: occ, demo: K('demo') }),
        icon: POWER,
        label: profile,
        value: hoursValue(v.reeferMin),
      };
    return {
      ...base,
      tip: K('tipAll', { rank: i + 1, plate: v.plate, model: v.model, profile, h: hrs(v.min), hi: v.nHigh, lo: v.nLow, off: v.nReefer, demo: K('demo') }),
      icon: CLOCK,
      value: hoursValue(v.min),
      // only the kinds that happened ("High 2 · Low 1"), as the information line (28 Dec 2026)
      label: [v.nHigh && K('splitHi', { n: v.nHigh }), v.nLow && K('splitLo', { n: v.nLow }), v.nReefer && K('splitOff', { n: v.nReefer })].filter(Boolean).join(' · '),
    };
  });

  return (
    <TopCarousel
      label="Temp Top Excursion Card"
      look={look}
      icon={TROPHY}
      title={K('title')}
      sub={K('sub' + (mode === 'all' ? 'All' : mode === 'high' ? '' : mode === 'low' ? 'Low' : 'Reefer'))}
      resetKey={period + mode}
      items={items}
      empty={K('empty' + (mode === 'all' ? 'All' : mode === 'high' ? '' : mode === 'low' ? 'Low' : 'Reefer'))}
      right={
        <>
        <Switch
          value={mode}
          onChange={setMode}
          look={look}
          aria={K('side')}
          options={[
            { k: 'all', label: K('all'), tip: K('allTip') },
            { k: 'high', label: K('high'), tip: K('highTip') },
            { k: 'low', label: K('low'), tip: K('lowTip') },
            { k: 'reefer', label: K('reefer'), tip: K('reeferTip') },
          ]}
        />
        <PeriodDd value={period} onChange={setPeriod} aria={K('selectDate')} />
        </>
      }
      texts={{ prev: K('prevVehicle'), next: K('nextVehicle') }}
    />
  );
}

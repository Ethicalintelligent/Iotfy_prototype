// Temperature tab › Top 10 Temperature Excursion Vehicles: the approved "Temp Top Excursion Card"
// design in React. Top 10 vehicles by the highest temperature recorded above their profile's range,
// for the period in the dropdown. All figures are demo temperature data.
import { useMemo, useState, type CSSProperties } from 'react';
import type { TempData } from '../data';
import { useLang } from '../kit';
import { isAr, register, tt } from '../locales';
import { topExcursion } from '../locales/topExcursion';
import { fmtT, type Profile } from '../../../shared/temp';
import vanPicture from '../../../grid/pictures/van.png';
import truckPicture from '../../../grid/pictures/truck.png';
import { Head, PERIOD_DAYS, PeriodDd, cardFrame, type Period } from './ProfileDistribution';
import './ProfileDistribution.css';

register('topExcursion', topExcursion);

const VIEW = 5;
const tteNum = (t: number) => fmtT(t).replace('°C', '');

interface Row {
  id: string;
  plate: string;
  model: string;
  img: string;
  peak: number;
  over: number;
  occ: number;
  profile: string;
  max: number;
  sample?: boolean;
}


function rows(data: TempData, period: Period): Row[] {
  const T = data.temp;
  const imgOf = (id: string | null, heavy: boolean) =>
    (id ? data.byId.get(id)?.image : undefined) || (heavy ? truckPicture : vanPicture);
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
        if (x.type !== 'high') continue;
        occ++;
        if (x.peak != null && (peak == null || x.peak > peak)) peak = x.peak;
      }
    }
    if (occ && prof && peak != null)
      out.push({ id: v.id, plate: v.plate, model: modelOf(v.id), img: imgOf(v.id, v.heavy), peak, over: peak - prof.max, occ, profile: prof.name, max: prof.max });
  }
  // Highest first (the design fills up to 10 with sample vehicles; the app lists only the
  // company's vehicles whose demo records have an excursion, so every card agrees).
  return out.sort((x, y) => y.over - x.over || y.peak - x.peak).slice(0, 10);
}

const ARROW: CSSProperties = {
  position: 'absolute',
  top: '50%',
  marginTop: -12,
  width: 24,
  height: 24,
  border: 'none',
  borderRadius: '50%',
  background: '#fff',
  boxShadow: '0 2px 8px rgba(1,29,50,.16),inset 0 0 0 1px #EEF0F2',
  color: '#E0161A',
  display: 'grid',
  placeItems: 'center',
  padding: 0,
  cursor: 'pointer',
};
const PG: CSSProperties = {
  width: 20,
  height: 20,
  border: 'none',
  borderRadius: 6,
  background: '#fff',
  boxShadow: 'inset 0 0 0 1px #E3E6EA',
  color: '#0B1B2B',
  display: 'grid',
  placeItems: 'center',
  padding: 0,
  cursor: 'pointer',
};
const chev = (d: string, s: number, sw: number, flip: boolean) => (
  <svg
    viewBox="0 0 24 24"
    width={s}
    height={s}
    fill="none"
    stroke="currentColor"
    strokeWidth={sw}
    strokeLinecap="round"
    strokeLinejoin="round"
    style={{ display: 'block', transform: flip ? 'scaleX(-1)' : undefined }}
  >
    <path d={d} />
  </svg>
);

export function TopExcursion({ data }: { data: TempData; onNavigate?: (key: string) => void }) {
  useLang();
  const ar = isAr();
  const [period, setPeriod] = useState<Period>('yesterday');
  const [startRaw, setStart] = useState(0);
  const list = useMemo(
    () =>
      rows(data, period)
        .sort((a, b) => b.over - a.over || b.occ - a.occ)
        .slice(0, 10)
        .map((v, i) => ({ ...v, rank: i + 1 })),
    [data, period],
  );
  const n = list.length;
  const maxStart = Math.max(0, n - VIEW);
  const start = Math.min(startRaw, maxStart);
  const pageCount = Math.max(1, Math.ceil(n / VIEW));
  const page = Math.max(0, Math.min(pageCount - 1, Math.floor((start + VIEW - 1) / VIEW)));
  const go = (st: number) => setStart(Math.max(0, Math.min(maxStart, st)));
  const prevOff = start === 0;
  const nextOff = start >= maxStart;

  return (
    <div data-screen-label="Temp Top Excursion Card" style={{ ...cardFrame, width: '100%' }}>
      <Head
        tile="linear-gradient(135deg,#F90507 0%,#FF8887 100%)"
        ring="#FF8A8A"
        icon='<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>'
        title={tt('topExcursion.title')}
        sub={tt('topExcursion.sub')}
        right={
          <PeriodDd
            value={period}
            onChange={(p) => {
              setPeriod(p);
              setStart(0);
            }}
            aria={tt('topExcursion.selectDate')}
          />
        }
      />

      <div style={{ flex: 1, minHeight: 0, boxSizing: 'border-box', padding: '29px 0 6px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
        <div
          style={{
            position: 'relative',
            alignSelf: 'stretch',
            height: 239,
            flexShrink: 0,
            boxSizing: 'border-box',
            padding: '0 36px',
            display: 'flex',
            justifyContent: 'center',
            gap: 10,
          }}
        >
          <button
            type="button"
            className="tpd-hov"
            onClick={() => go(start - 1)}
            disabled={prevOff}
            aria-label={tt('topExcursion.prevVehicle')}
            style={{ ...ARROW, insetInlineStart: 6, opacity: prevOff ? 0.45 : 1 }}
          >
            {chev('m15 18-6-6 6-6', 11, 2.6, ar)}
          </button>
          {list.slice(start, start + VIEW).map((v) => {
            const first = v.rank === 1;
            const title = tt('topExcursion.tip', {
              rank: v.rank,
              plate: v.plate,
              model: v.model,
              profile: tt('common.profile.' + v.profile),
              max: fmtT(v.max),
              peak: fmtT(v.peak),
              exc: tt(v.occ === 1 ? 'topExcursion.excOne' : 'topExcursion.excMany', { n: v.occ }),
              demo: tt(v.sample ? 'topExcursion.sampleDemo' : 'topExcursion.demo'),
            });
            return (
              <div
                key={v.id}
                title={title}
                style={{
                  position: 'relative',
                  flex: '1 1 0',
                  minWidth: 0,
                  maxWidth: 117,
                  height: 239,
                  boxSizing: 'border-box',
                  borderRadius: 8,
                  background: first ? '#FFF1F2' : '#FFF7F7',
                  boxShadow: first ? 'inset 0 0 0 1px #E0161A' : 'inset 0 0 0 1px #F28B8F',
                  padding: '19px 8px 8px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                }}
              >
                <span
                  style={{
                    position: 'absolute',
                    top: -12,
                    left: '50%',
                    transform: 'translateX(-50%)',
                    width: 24,
                    height: 24,
                    borderRadius: '50%',
                    background: first ? 'linear-gradient(135deg,#F90507 0%,#FF8887 100%)' : '#fff',
                    boxShadow: first ? '0 2px 6px rgba(224,22,26,.3)' : 'inset 0 0 0 1.5px #E0161A',
                    fontSize: 11,
                    fontWeight: 600,
                    color: first ? '#fff' : '#E0161A',
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  {v.rank}
                </span>
                <div style={{ height: 30, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: '50%',
                      background: '#FFE3E3',
                      color: '#E0161A',
                      display: 'grid',
                      placeItems: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block' }}>
                      <path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z" />
                    </svg>
                  </span>
                  <span style={{ fontSize: 9.5, lineHeight: '12px', fontWeight: 600, color: '#E0161A', textAlign: 'center' }}>
                    {tt('topExcursion.max')}
                    <br />
                    {tt('topExcursion.temp')}
                  </span>
                </div>
                <span style={{ marginTop: 6, whiteSpace: 'nowrap', color: '#E0161A', lineHeight: '24px' }} dir="ltr">
                  <span style={{ fontSize: 19, fontWeight: 700 }}>{tteNum(v.peak)}</span>
                  <span style={{ fontSize: 10, fontWeight: 600, marginLeft: 3 }}>°C</span>
                </span>
                <img src={v.img} alt={v.model} style={{ width: 72, height: 54, objectFit: 'contain', display: 'block', marginTop: 7 }} />
                <span style={{ width: '80%', marginTop: 14, borderTop: '1.5px dashed #E0161A' }} />
                <span
                  style={{
                    marginTop: 11,
                    fontSize: 11,
                    lineHeight: '15px',
                    fontWeight: 600,
                    letterSpacing: '.06em',
                    color: '#E0161A',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {v.plate}
                </span>
                <div
                  style={{
                    alignSelf: 'stretch',
                    marginTop: 'auto',
                    height: 39,
                    borderRadius: 6,
                    background: first ? '#FFFFFF' : '#FDECEC',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 1,
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10, lineHeight: '13px', fontWeight: 400, color: '#0B1B2B' }}>
                    <svg viewBox="0 0 24 24" width="11" height="11" fill="#E0161A" style={{ display: 'block' }}>
                      <rect x="3" y="14" width="4" height="7" rx="1" />
                      <rect x="10" y="9" width="4" height="12" rx="1" />
                      <rect x="17" y="3" width="4" height="18" rx="1" />
                    </svg>
                    {tt('topExcursion.occurrences')}
                  </span>
                  <span style={{ fontSize: 12, lineHeight: '16px', fontWeight: 700, color: '#E0161A' }}>{v.occ}</span>
                </div>
              </div>
            );
          })}
          <button
            type="button"
            className="tpd-hov"
            onClick={() => go(start + 1)}
            disabled={nextOff}
            aria-label={tt('topExcursion.nextVehicle')}
            style={{ ...ARROW, insetInlineEnd: 6, opacity: nextOff ? 0.45 : 1 }}
          >
            {chev('m9 18 6-6-6-6', 11, 2.6, ar)}
          </button>
        </div>

        <div
          style={{
            width: 363,
            maxWidth: 'calc(100% - 24px)',
            height: 31,
            flexShrink: 0,
            boxSizing: 'border-box',
            borderRadius: 6,
            background: '#fff',
            boxShadow: 'inset 0 0 0 1px #EEF0F2',
            display: 'flex',
            alignItems: 'center',
            gap: 0,
            padding: '0 8px',
          }}
        >
          <span style={{ width: 91, flexShrink: 0, fontSize: 9, fontWeight: 400, color: '#5C6878', whiteSpace: 'nowrap' }}>
            {tt('topExcursion.showing', { from: n ? start + 1 : 0, to: Math.min(n, start + VIEW), n })}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <button
              type="button"
              className="tpd-hov"
              onClick={() => go((page - 1) * VIEW)}
              aria-label={tt('topExcursion.prevPage')}
              style={{ ...PG, opacity: page === 0 ? 0.45 : 1 }}
            >
              {chev('m15 18-6-6 6-6', 10, 2.8, ar)}
            </button>
            {Array.from({ length: pageCount }, (_, i) => {
              const on = i === page;
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => go(i * VIEW)}
                  aria-label={tt('topExcursion.page', { n: i + 1 })}
                  style={{
                    width: 20,
                    height: 20,
                    border: 'none',
                    borderRadius: 6,
                    background: on ? '#E0161A' : '#fff',
                    boxShadow: on ? 'none' : 'inset 0 0 0 1px #E3E6EA',
                    color: on ? '#fff' : '#0B1B2B',
                    fontFamily: 'inherit',
                    fontSize: 9,
                    fontWeight: 600,
                    padding: 0,
                    cursor: 'pointer',
                  }}
                >
                  {i + 1}
                </button>
              );
            })}
            <button
              type="button"
              className="tpd-hov"
              onClick={() => go((page + 1) * VIEW)}
              aria-label={tt('topExcursion.nextPage')}
              style={{ ...PG, opacity: page >= pageCount - 1 ? 0.45 : 1 }}
            >
              {chev('m9 18 6-6-6-6', 10, 2.8, ar)}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

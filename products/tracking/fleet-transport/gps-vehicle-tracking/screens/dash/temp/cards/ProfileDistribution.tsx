// Temperature tab › Cargo Profile Distribution: the approved "Temp Profile Distribution Card" design
// in React. Per cargo profile: vehicles, monitored hours (5-minute readings) and the share of
// readings inside the profile's range, for the period in the dropdown (demo temperature data).
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { TempData } from '../data';
import { CARD, Ic, useLang } from '../kit';
import { isAr, register, tt } from '../locales';
import { profileDistribution } from '../locales/profileDistribution';
import { SLOT, fmtT } from '../../../shared/temp';
import './ProfileDistribution.css';

register('profileDistribution', profileDistribution);

const FONT = "'Instrument Sans','Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif";

/* ------------------------------------------------------------------ period dropdown (shared with TopExcursion) */

export type Period = 'today' | 'yesterday' | 'last7' | 'last30';
export const PERIODS: Period[] = ['today', 'yesterday', 'last7', 'last30'];
export const PERIOD_DAYS: Record<Period, number[]> = {
  today: [0],
  yesterday: [1],
  last7: [0, 1, 2, 3, 4, 5, 6],
  last30: Array.from({ length: 30 }, (_, i) => i),
};
const periodText = (p: Period) => tt('common.period.' + p);

/** The design's 124px date dropdown in the card header (Today · Yesterday · Last 7 days · Last 30 days). */
export function PeriodDd({ value, onChange, aria }: { value: Period; onChange: (p: Period) => void; aria: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return (
    <div ref={ref} style={{ position: 'relative', flexShrink: 0 }}>
      <button
        type="button"
        className="tpd-ddbtn"
        onClick={() => setOpen((o) => !o)}
        aria-label={aria}
        aria-expanded={open}
        style={{
          height: 31,
          width: 124,
          boxSizing: 'border-box',
          padding: '0 10px',
          border: 'none',
          borderRadius: 8,
          background: '#fff',
          boxShadow: 'inset 0 0 0 1px #E3E6EA',
          display: 'flex',
          alignItems: 'center',
          gap: 7,
          cursor: 'pointer',
          fontFamily: 'inherit',
          color: '#0B1B2B',
        }}
      >
        <Ic d='<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>' s={13} />
        <span style={{ flex: 1, minWidth: 0, textAlign: 'start', fontSize: 10.5, fontWeight: 600, whiteSpace: 'nowrap' }}>
          {periodText(value)}
        </span>
        <svg
          viewBox="0 0 24 24"
          width="12"
          height="12"
          fill="none"
          stroke="#0E7F5E"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ display: 'block', flexShrink: 0, transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open && (
        <div
          style={{
            position: 'absolute',
            insetInlineEnd: 0,
            top: 36,
            width: 150,
            zIndex: 20,
            background: '#fff',
            borderRadius: 10,
            boxShadow: '0 8px 24px rgba(1,29,50,.14),inset 0 0 0 1px #E9ECEF',
            padding: 5,
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
          }}
        >
          {PERIODS.map((p) => {
            const on = p === value;
            return (
              <button
                key={p}
                type="button"
                className="tpd-ddopt"
                onClick={() => {
                  onChange(p);
                  setOpen(false);
                }}
                style={{
                  height: 28,
                  border: 'none',
                  borderRadius: 8,
                  background: on ? '#E7F8EF' : 'transparent',
                  padding: '0 9px',
                  display: 'flex',
                  alignItems: 'center',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  textAlign: 'start',
                  fontSize: 10.5,
                  fontWeight: 600,
                  color: on ? '#0E7F5E' : '#0B1B2B',
                }}
              >
                {periodText(p)}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** The design's 62px card header (gradient tile with text shadow, title, sub line, right part). */
export function Head({ tile, ring, icon, title, sub, right }: { tile: string; ring: string; icon: string; title: string; sub: string; right: ReactNode }) {
  return (
    <div
      style={{
        height: 62,
        flexShrink: 0,
        boxSizing: 'border-box',
        paddingBlock: 0,
        paddingInlineStart: 16,
        paddingInlineEnd: 12,
        display: 'flex',
        alignItems: 'center',
        gap: 11,
        boxShadow: 'inset 0 -1px 0 #EEF0F2',
        position: 'relative',
        zIndex: 5,
      }}
    >
      <span
        style={{
          width: 30,
          height: 30,
          borderRadius: 8,
          background: tile,
          boxShadow: `inset 0 0 0 1.5px ${ring}`,
          color: '#fff',
          display: 'grid',
          placeItems: 'center',
          flexShrink: 0,
          textShadow: '0 1px 2px rgba(1,29,50,.35)',
        }}
      >
        <Ic d={icon} s={15} />
      </span>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0 }}>
        <span title={title} style={{ fontSize: 13, lineHeight: '17px', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</span>
        <span style={{ fontSize: 11, lineHeight: '15px', fontWeight: 400, color: '#94A0AF', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sub}</span>
      </div>
      {right}
    </div>
  );
}

export const cardFrame: CSSProperties = { ...CARD, height: 380, flexShrink: 0, fontFamily: FONT };
/** The design's whole-number format (en-US grouping, Western digits). */
export const fmtInt = (n: number) => Math.round(n).toLocaleString('en-US');

/* ------------------------------------------------------------------ the card */

// Tile colours come from the Overview dashboard palettes (Distribution Summary + Unused Vehicle cards).
const TPD_PROFILES = [
  { name: 'Frozen', tile: 'linear-gradient(135deg,#0363FF 0%,#74AAFF 100%)', text: '#0363FF', tint: '#EBF2FF', ring: '#CFE0FF', bar: 'linear-gradient(90deg,#0363FF 0%,#74AAFF 100%)', glow: 'rgba(3,99,255,.14)', d: '<line x1="12" y1="2" x2="12" y2="22"/><line x1="3.4" y1="7" x2="20.6" y2="17"/><line x1="3.4" y1="17" x2="20.6" y2="7"/><path d="m9 3.5 3 2.5 3-2.5M9 20.5l3-2.5 3 2.5"/>' },
  { name: 'Chilled', tile: 'linear-gradient(135deg,#2B98A5 0%,#86D0D6 100%)', text: '#2B98A5', tint: '#E9F6F7', ring: '#CBE9EC', bar: 'linear-gradient(90deg,#2B98A5 0%,#86D0D6 100%)', glow: 'rgba(43,152,165,.14)', d: '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/>' },
  { name: 'Pharma', tile: 'linear-gradient(135deg,#7C4DFF 0%,#B9A0FF 100%)', text: '#7C4DFF', tint: '#F2ECFF', ring: '#E4DAFB', bar: 'linear-gradient(90deg,#7C4DFF 0%,#B9A0FF 100%)', glow: 'rgba(124,77,255,.14)', d: '<path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="m8.5 8.5 7 7"/>' },
  { name: 'Dairy', tile: 'linear-gradient(135deg,#005965 0%,#009863 100%)', text: '#009863', tint: '#E7F8EF', ring: '#C6EBD8', bar: 'linear-gradient(90deg,#005965 0%,#009863 100%)', glow: 'rgba(0,152,99,.14)', d: '<path d="M8 2h8"/><path d="M9 2v2.789a4 4 0 0 1-.672 2.219l-.656.984A4 4 0 0 0 7 10.212V20a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-9.789a4 4 0 0 0-.672-2.219l-.656-.984A4 4 0 0 1 15 4.788V2"/><path d="M7 15a6.472 6.472 0 0 1 5 0 6.47 6.47 0 0 0 5 0"/>' },
  { name: 'Ambient', tile: 'linear-gradient(135deg,#F5A70A 0%,#FFD15C 100%)', text: '#C98A00', tint: '#FFF3E0', ring: '#FFE2A8', bar: 'linear-gradient(90deg,#F5A70A 0%,#FFD15C 100%)', glow: 'rgba(245,167,10,.16)', d: '<path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>' },
];
const r1 = (n: number) => Math.round(n * 10) / 10;
/** The card look of a company profile, from its colour (#RRGGBB). */
const lookOf = (name: string, c: string): (typeof TPD_PROFILES)[number] => ({
  name,
  tile: `linear-gradient(135deg,${c} 0%,${c}99 100%)`,
  text: c,
  tint: c + '14',
  ring: c + '40',
  bar: `linear-gradient(90deg,${c} 0%,${c}99 100%)`,
  glow: c + '24',
  d: TPD_PROFILES[1]!.d,
});

interface Row {
  p: (typeof TPD_PROFILES)[number];
  vehicles: number;
  hrs: number;
  pct: number;
  min: number;
  max: number;
}

function compute(data: TempData, period: Period) {
  const T = data.temp;
  const by = new Map<string, { vehicles: number; readings: number; inR: number; min: number; max: number; color: string }>();
  let vehicles = 0;
  for (const v of T.inputs) {
    const base = T.get(v.id, 0);
    if (!base.hasSensor) continue;
    vehicles++;
    let g = by.get(base.profile.name);
    if (!g) {
      g = { vehicles: 0, readings: 0, inR: 0, min: base.profile.min, max: base.profile.max, color: base.profile.color };
      by.set(base.profile.name, g);
    }
    g.vehicles++;
    for (const d of PERIOD_DAYS[period]) {
      const rec = T.get(v.id, d);
      if (!rec.hasSensor || !rec.stats.readings) continue;
      g.readings += rec.stats.readings;
      g.inR += (rec.stats.readings * (rec.stats.inRangePct || 0)) / 100;
    }
  }
  let totalMin = 0;
  const rows: Row[] = [];
  // the standard profiles' looks; a company profile (Manage › Cargo Profile, 16 Dec 2026) gets one from its colour
  const names = [...TPD_PROFILES.map((p) => p.name).filter((n) => by.has(n)), ...[...by.keys()].filter((n) => !TPD_PROFILES.some((p) => p.name === n))];
  for (const name of names) {
    const g = by.get(name)!;
    const p = TPD_PROFILES.find((x) => x.name === name) ?? lookOf(name, g.color);
    totalMin += g.readings * SLOT;
    rows.push({
      p,
      vehicles: g.vehicles,
      hrs: (g.readings * SLOT) / 60,
      pct: g.readings ? r1((g.inR / g.readings) * 100) : 0,
      min: g.min,
      max: g.max,
    });
  }
  // up to 5 cards: the profiles with the most vehicles
  const top = rows.length > 5 ? rows.slice().sort((a, b) => b.vehicles - a.vehicles).slice(0, 5) : rows;
  return { totalHours: totalMin / 60, totalVehicles: vehicles, rows: rows.filter((r) => top.includes(r)) };
}

const KPI_ICON: CSSProperties = {
  width: 30,
  height: 30,
  borderRadius: '50%',
  background: '#E7F8EF',
  color: '#0E7F5E',
  display: 'grid',
  placeItems: 'center',
};

export function ProfileDistribution({ data }: { data: TempData; onNavigate?: (key: string) => void }) {
  useLang();
  const [period, setPeriod] = useState<Period>('yesterday');
  const d = useMemo(() => compute(data, period), [data, period]);
  const n = Math.max(1, d.rows.length);
  const sep = isAr() ? 'inset 1px 0 0 #E3E6EA' : 'inset -1px 0 0 #E3E6EA';
  const kpiBox: CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0, paddingInlineEnd: 12, boxShadow: sep };

  return (
    <div data-screen-label="Temp Profile Distribution Card" style={{ ...cardFrame, width: '100%' }}>
      <Head
        tile="linear-gradient(135deg,#F5A70A 0%,#FFD15C 100%)"
        ring="#FFD978"
        icon='<path d="M21 12c.552 0 1.005-.449.95-.998a10 10 0 0 0-8.953-8.951c-.55-.055-.998.398-.998.95v8a1 1 0 0 0 1 1z"/><path d="M21.21 15.89A10 10 0 1 1 8 2.83"/>'
        title={tt('profileDistribution.title')}
        sub={tt('profileDistribution.sub')}
        right={<PeriodDd value={period} onChange={setPeriod} aria={tt('profileDistribution.selectDate')} />}
      />

      <div style={{ flex: 1, minHeight: 0, boxSizing: 'border-box', padding: '10px 12px 12px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div
          style={{
            height: 52,
            flexShrink: 0,
            borderRadius: 10,
            background: '#F9F9FB',
            boxShadow: 'inset 0 0 0 1px #EEF0F2',
            display: 'flex',
            alignItems: 'center',
            padding: '0 12px',
            gap: 12,
            minWidth: 0,
          }}
        >
          <div style={kpiBox}>
            <span style={KPI_ICON}>
              <Ic d='<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>' s={15} />
            </span>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: 9.5, lineHeight: '12px', fontWeight: 500, color: '#748093' }}>{tt('profileDistribution.totalHours')}</span>
              <span style={{ whiteSpace: 'nowrap' }}>
                <span style={{ fontSize: 15, lineHeight: '19px', fontWeight: 700 }}>{fmtInt(d.totalHours)}</span>
                <span style={{ fontSize: 10, fontWeight: 600, marginInlineStart: 3 }}>{tt('profileDistribution.hrs')}</span>
              </span>
            </div>
          </div>
          <div style={kpiBox}>
            <span style={KPI_ICON}>
              <Ic d='<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>' s={15} />
            </span>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: 9.5, lineHeight: '12px', fontWeight: 500, color: '#748093' }}>{tt('profileDistribution.totalVehicles')}</span>
              <span style={{ fontSize: 15, lineHeight: '19px', fontWeight: 700 }}>{d.totalVehicles}</span>
            </div>
          </div>
          <span title={tt('profileDistribution.note')} style={{ flex: 1, minWidth: 0, fontSize: 10.5, lineHeight: '13px', fontWeight: 400, color: '#748093', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical' }}>
            {tt('profileDistribution.note')}
          </span>
        </div>

        <div
          style={{
            flex: 1,
            minHeight: 0,
            display: 'grid',
            // Profile cards sized as the Overview tab's Distribution Summary status cards (88–100px wide,
            // centred, 24px apart; 14 Dec 2026, the developer's request).
            gridTemplateColumns: `repeat(${n},minmax(88px,100px))`,
            gridTemplateRows: 'minmax(0,1fr)',
            justifyContent: 'center',
            gap: '24px',
          }}
        >
          {d.rows.map((c) => {
            const name = tt('common.profile.' + c.p.name, { defaultValue: c.p.name });
            const hrs = fmtInt(c.hrs);
            const title = tt('profileDistribution.tip', {
              name,
              min: fmtT(c.min),
              max: fmtT(c.max),
              vehicles: tt(c.vehicles === 1 ? 'profileDistribution.vehicleOne' : 'profileDistribution.vehicleMany', { n: c.vehicles }),
              hrs,
              pct: c.pct,
            });
            return (
              <div
                key={c.p.name}
                title={title}
                className="tpd-card"
                style={{
                  borderRadius: 12,
                  background: `linear-gradient(180deg, ${c.p.tint} 0%, #FFFFFF 100%)`,
                  boxShadow: `inset 0 0 0 1px ${c.p.ring}, 0 6px 16px ${c.p.glow}`,
                  padding: '12px 10px 14px',
                  boxSizing: 'border-box',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  minWidth: 0,
                  minHeight: 0,
                  transition: 'transform .15s',
                }}
              >
                <span
                  style={{
                    width: 46,
                    height: 50,
                    clipPath: 'polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%)',
                    background: c.p.tile,
                    color: '#fff',
                    display: 'grid',
                    placeItems: 'center',
                    flexShrink: 0,
                    textShadow: '0 1px 2px rgba(1,29,50,.35)',
                  }}
                >
                  <Ic d={c.p.d} s={22} />
                </span>
                <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <span style={{ fontSize: 11, lineHeight: '15px', fontWeight: 700, color: c.p.text, whiteSpace: 'nowrap' }}>{name}</span>
                  {/* 15 Dec 2026: the allowed range, so the % below has a meaning */}
                  <span dir="ltr" style={{ fontSize: 9.5, lineHeight: '12px', fontWeight: 600, color: '#5C6878', whiteSpace: 'nowrap' }}>
                    {fmtT(c.min)} … {fmtT(c.max)}
                  </span>
                </span>
                <span style={{ alignSelf: 'stretch', margin: 0, borderTop: `1.5px dashed ${c.p.ring}` }} />
                <span
                  style={{
                    height: 14,
                    padding: '0 10px',
                    borderRadius: 999,
                    background: c.p.ring,
                    color: '#0B1B2B',
                    fontSize: 9,
                    fontWeight: 500,
                    display: 'inline-flex',
                    alignItems: 'center',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {tt('profileDistribution.cardHrs', { n: hrs })}
                </span>
                <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <span style={{ fontSize: 17, lineHeight: '22px', fontWeight: 700, color: c.p.text }}>{c.pct}%</span>
                  <span style={{ fontSize: 9, lineHeight: '11px', fontWeight: 500, color: '#748093', whiteSpace: 'nowrap' }}>{tt('profileDistribution.inRange')}</span>
                </span>
                <div style={{ alignSelf: 'stretch', height: 4, borderRadius: 99, background: c.p.ring, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${Math.min(100, c.pct)}%`, borderRadius: 99, background: c.p.bar }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// Temperature tab › Temperature Activity Overview (design: "Temp Activity Card.dc.html", 428px).
// One timeline row per vehicle with a sensor: the cargo temperature state through the chosen day,
// one segment per run of the same state (5-minute demo readings, shared/temp.ts).
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { fmtNum } from '@iotify/ui';
import type { TempData } from '../data';
import { useLang } from '../kit';
import { register, tt } from '../locales';
import { activity } from '../locales/activity';
import { fmtT, SLOT, type TempRecord } from '../../../shared/temp';
import { fmtDate } from '../../../shared/time';
import { vehicleType } from '../../vehicle-types';
import './Activity.css';

register('activity', activity);

type K = 'ok' | 'high' | 'low' | 'reefer' | 'off';
const ST: Record<K, { hue: string; bg: string }> = {
  ok: { hue: '#009863', bg: 'linear-gradient(90deg,#005965 0%,#009863 100%)' },
  high: { hue: '#F90507', bg: 'linear-gradient(90deg,#F90507 0%,#FF8887 100%)' },
  low: { hue: '#0363FF', bg: 'linear-gradient(90deg,#0363FF 0%,#74AAFF 100%)' },
  reefer: { hue: '#7C4DFF', bg: 'linear-gradient(90deg,#7C4DFF 0%,#9470FF 55%,#B39BFF 100%)' },
  off: { hue: '#1F2328', bg: 'linear-gradient(90deg,#1F2328 0%,#3A4048 55%,#6B7280 100%)' },
};
const LEGEND: K[] = ['ok', 'high', 'low', 'reefer', 'off'];
const N_DATES = 9;
/** Date ranges of Grid View's one-vehicle card (one row per day, newest first). */
const SPANS = [7, 15, 30] as const;
type SpanDays = (typeof SPANS)[number];
/** "Last 7 days" / "Last 30 days" are the tab's own period words (right Arabic plural); 15 has its own text. */
const spanText = (n: SpanDays) => (n === 7 ? tt('common.period.last7') : n === 30 ? tt('common.period.last30') : tt('activity.lastDays', { n }));
/** Fewest day tabs shown; more are shown when the row has room (17 Dec 2026). */
const MIN_WIN = 3;
const DAY_MS = 86_400_000;

const stName = (k: K) => tt('activity.st.' + k);
const dur = (m: number) => {
  const h = Math.floor(m / 60);
  const r = m % 60;
  return h ? tt('activity.dh', { h, m: r }) : tt('activity.dm', { m: r });
};
const pad = (n: number) => String(n).padStart(2, '0');
const clock = (m: number) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
/** 0 → Today, 1 → Yesterday, else the company date ("3 Dec 2026"). */
const dayLabel = (n: number) =>
  n === 0 ? tt('activity.today') : n === 1 ? tt('activity.yesterday') : fmtDate(Date.now() - n * DAY_MS);

interface Seg {
  k: K;
  start: number;
  d: number;
  hi: number;
  lo: number;
}
/** One segment per run of the same temperature state (5-minute slots), as the design's dayFor. */
function segsOf(t: TempRecord): Seg[] {
  const p = t.profile;
  const segs: Seg[] = [];
  for (let i = 0; i <= t.last; i++) {
    const v = t.series[i] ?? null;
    const k: K = v == null ? 'off' : t.reefer[i] === 0 ? 'reefer' : v > p.max ? 'high' : v < p.min ? 'low' : 'ok';
    const g = segs[segs.length - 1];
    if (g && g.k === k) {
      g.d += SLOT;
      if (v != null) {
        g.hi = Math.max(g.hi, v);
        g.lo = Math.min(g.lo, v);
      }
    } else segs.push({ k, start: i * SLOT, d: SLOT, hi: v == null ? -Infinity : v, lo: v == null ? Infinity : v });
  }
  return segs;
}
const segNote = (g: Seg) =>
  g.k === 'off'
    ? tt('activity.noReadings')
    : g.k === 'low'
      ? tt('activity.lowest', { t: fmtT(g.lo) })
      : g.k === 'ok'
        ? tt('activity.range', { a: fmtT(g.lo), b: fmtT(g.hi) })
        : tt('activity.peak', { t: fmtT(g.hi) });

const PICK_BTN: CSSProperties = {
  height: 31,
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
};
const MENU: CSSProperties = {
  position: 'absolute',
  right: 0,
  top: 36,
  zIndex: 20,
  background: '#fff',
  borderRadius: 10,
  boxShadow: '0 8px 24px rgba(1,29,50,.14),inset 0 0 0 1px #E9ECEF',
  padding: 5,
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
};
const ROUND_BTN: CSSProperties = {
  width: 26,
  height: 26,
  border: 'none',
  borderRadius: '50%',
  background: '#fff',
  boxShadow: '0 1px 4px rgba(1,29,50,.12),inset 0 0 0 1px #EEF0F2',
  color: '#0B1B2B',
  display: 'grid',
  placeItems: 'center',
  padding: 0,
  cursor: 'pointer',
};
const Chev = ({ open }: { open: boolean }) => (
  <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="#0E7F5E" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', flexShrink: 0, transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }}>
    <path d="m6 9 6 6 6-6" />
  </svg>
);

export function Activity({ data }: { data: TempData; onNavigate?: (key: string) => void }) {
  useLang();
  const [date, setDate] = useState(1); // the design starts on Yesterday
  const [win, setWin] = useState(0);
  const [veh, setVeh] = useState<string>('all');
  const [open, setOpen] = useState<'veh' | 'date' | null>(null);
  const [hover, setHover] = useState<{ v: string; i: number } | null>(null);
  // 16 Dec 2026 (the developer's request): Grid View's one-vehicle card picks its date range (rows = days)
  const [span, setSpan] = useState<SpanDays>(7);
  const vehRef = useRef<HTMLDivElement>(null);
  // 17 Dec 2026 (the developer's request): as many day tabs as fit between the arrows, each at its own width
  const tabsRoom = useRef<HTMLDivElement>(null);
  const tabsMeasure = useRef<HTMLDivElement>(null);
  const [WIN, setFit] = useState(5);
  const dateRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      const ref = open === 'veh' ? vehRef : dateRef;
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(null);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // Vehicles with a temperature sensor (plate, type and picture).
  const vehicles = useMemo(
    () =>
      data.temp.inputs
        .filter((v) => data.temp.get(v.id, 0).hasSensor)
        .map((v) => {
          const f = data.byId.get(v.id);
          const type = f?.vtype || '—';
          const img = f?.image || vehicleType({ category: f?.vtype, name: f?.name }).image;
          return { id: v.id, plate: v.plate, type, img };
        }),
    [data.temp, data.byId],
  );
  const segCache = useMemo(() => new Map<string, Seg[]>(), [data.temp]);
  const dayFor = (id: string, day: number): Seg[] => {
    const key = id + '|' + day;
    const hit = segCache.get(key);
    if (hit) return hit;
    const t = data.temp.get(id, day);
    const segs = t.hasSensor ? segsOf(t) : [];
    segCache.set(key, segs);
    return segs;
  };

  const pickDate = (i: number) => {
    setDate(i);
    setOpen(null);
    setHover(null);
    setWin((w) => (i < w ? i : i >= w + WIN ? i - WIN + 1 : w));
  };
  const maxWin = N_DATES - WIN;
  const dates = Array.from({ length: N_DATES }, (_, i) => dayLabel(i));
  // Count the tabs that fit from the current first one (hidden copy of every tab gives their widths).
  const datesKey = dates.join('|');
  useLayoutEffect(() => {
    const room = tabsRoom.current;
    const meas = tabsMeasure.current;
    if (!room || !meas) return;
    const fit = () => {
      const avail = room.clientWidth - 4 - 34; // group padding, then the › arrow (26) and its gap (8)
      const ws = Array.from(meas.children, (c) => (c as HTMLElement).offsetWidth);
      let n = 0;
      let used = 0;
      // widest stretch of tabs so the count does not change while paging
      const tab = Math.max(...ws.slice(2), 0);
      for (let i = 0; i < ws.length; i++) {
        const w = (i < 2 ? ws[i] ?? 0 : tab) + (n ? 4 : 0);
        if (used + w > avail) break;
        used += w;
        n++;
      }
      // 21 Dec 2026 (the developer's request): at most 5 days, like the Overview tab's Vehicle Activity Overview
      const f = Math.max(MIN_WIN, Math.min(5, n));
      setFit(f);
      setWin((w) => Math.min(w, N_DATES - f));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(room);
    return () => ro.disconnect();
  }, [datesKey]);
  const list = veh === 'all' ? vehicles : vehicles.filter((v) => v.id === veh);
  // Grid View's Temperature Details (one vehicle): one row per day of the picked range (Last 7 / 15 / 30 days)
  // instead of one per vehicle.
  const single = !!data.single;
  const one = vehicles[0];
  const rows = single
    ? one
      ? Array.from({ length: span }, (_, i) => {
          const segs = dayFor(one.id, i);
          const on = segs.filter((g) => g.k !== 'off').reduce((a, g) => a + g.d, 0);
          const ok = segs.filter((g) => g.k === 'ok').reduce((a, g) => a + g.d, 0);
          return { key: 'd' + i, segs, img: null as string | null, alt: '', title: dayLabel(i), sub: on ? tt('activity.inRangePct', { p: Math.round((ok / on) * 100) }) : tt('activity.noReadings') };
        })
      : []
    : list.map((v) => {
        // 21 Dec 2026 (the developer's request): the operator's tag ID under the plate instead of the vehicle type
        const tag = data.tagOf(v.id);
        return { key: v.id, segs: dayFor(v.id, date), img: v.img as string | null, alt: v.type, title: v.plate, sub: tag ? tt('activity.tag', { id: tag }) : tt('activity.noTag') };
      });
  const vehLabel = veh === 'all' ? tt('activity.allVehicles') : (vehicles.find((v) => v.id === veh)?.plate ?? veh);
  const marks = Array.from({ length: 13 }, (_, i) => ({
    label: `${pad(i * 2)}:00`,
    left: `${(i / 12) * 100}%`,
    tx: i === 0 ? 'none' : i === 12 ? 'translateX(-100%)' : 'translateX(-50%)',
  }));
  const on = { bg: 'linear-gradient(90deg, #009863 0%, #005965 100%)', ring: 'inset 0 0 0 1.5px #03AD86', color: '#fff' };
  const off = { bg: 'transparent', ring: 'none', color: '#0B1B2B' };
  const vehOptions = [{ id: 'all', label: tt('activity.allVehicles'), sub: fmtNum(vehicles.length) }].concat(
    vehicles.map((v) => ({ id: v.id, label: v.plate, sub: v.type })),
  );

  return (
    <div
      data-screen-label="Temp Activity Card"
      style={{
        width: '100%',
        // one vehicle: 7 day rows fit; longer ranges scroll inside the card
        height: single ? 376 : 428,
        boxSizing: 'border-box',
        flexShrink: 0,
        background: '#fff',
        borderRadius: 14,
        boxShadow: '0 2px 10px rgba(1,29,50,.06),inset 0 0 0 1px #E9ECEF',
        display: 'flex',
        flexDirection: 'column',
        fontFamily: "'Instrument Sans','Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif",
        color: '#0B1B2B',
        minWidth: 0,
      }}
    >
      <div style={{ height: 62, flexShrink: 0, boxSizing: 'border-box', padding: '0 12px 0 16px', display: 'flex', alignItems: 'center', gap: 11, boxShadow: 'inset 0 -1px 0 #EEF0F2', position: 'relative', zIndex: 5 }}>
        <span
          style={{
            width: 30,
            height: 30,
            borderRadius: 8,
            background: 'linear-gradient(135deg,#0363FF 0%,#74AAFF 100%)',
            boxShadow: 'inset 0 0 0 1.5px #8BB8FF',
            color: '#fff',
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
            textShadow: '0 1px 2px rgba(1,29,50,.35)',
          }}
        >
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block' }}>
            <path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z" />
          </svg>
        </span>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0 }}>
          <span style={{ fontSize: 13, lineHeight: '17px', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{tt('activity.title')}</span>
          <span style={{ fontSize: 11, lineHeight: '15px', fontWeight: 400, color: '#94A0AF', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{tt(single ? 'activity.subOne' : 'activity.sub')}</span>
        </div>
        {single && (
          <div ref={dateRef} style={{ position: 'relative', flexShrink: 0 }}>
            <button type="button" className="tac-btn" onClick={() => setOpen((o) => (o === 'date' ? null : 'date'))} aria-label={tt('activity.selectRange')} aria-expanded={open === 'date'} style={{ ...PICK_BTN, width: 128 }}>
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', flexShrink: 0 }}>
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <path d="M16 2v4M8 2v4M3 10h18" />
              </svg>
              <span style={{ flex: 1, minWidth: 0, textAlign: 'start', fontSize: 10.5, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{spanText(span)}</span>
              <Chev open={open === 'date'} />
            </button>
            {open === 'date' && (
              <div style={{ ...MENU, width: 150 }}>
                {SPANS.map((n) => {
                  const sel = n === span;
                  return (
                    <button
                      type="button"
                      key={n}
                      className="tac-opt"
                      onClick={() => {
                        setSpan(n);
                        setOpen(null);
                        setHover(null);
                      }}
                      style={{ height: 28, border: 'none', borderRadius: 8, background: sel ? '#E7F8EF' : 'transparent', padding: '0 9px', display: 'flex', alignItems: 'center', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'start', fontSize: 10.5, fontWeight: 600, color: sel ? '#0E7F5E' : '#0B1B2B' }}
                    >
                      {spanText(n)}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
        {!single && (<>
        <div ref={vehRef} style={{ position: 'relative', flexShrink: 0 }}>
          <button type="button" className="tac-btn" onClick={() => setOpen((o) => (o === 'veh' ? null : 'veh'))} aria-label={tt('activity.selectVehicle')} style={{ ...PICK_BTN, width: 132 }}>
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', flexShrink: 0 }}>
              <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
              <path d="M15 18H9" />
              <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
              <circle cx="17" cy="18" r="2" />
              <circle cx="7" cy="18" r="2" />
            </svg>
            <span style={{ flex: 1, minWidth: 0, textAlign: 'start', fontSize: 10.5, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{vehLabel}</span>
            <Chev open={open === 'veh'} />
          </button>
          {open === 'veh' && (
            <div style={{ ...MENU, width: 180, maxHeight: 320, overflowY: 'auto' }} className="tac-rows">
              {vehOptions.map((o) => {
                const sel = o.id === veh;
                return (
                  <button
                    type="button"
                    key={o.id}
                    className="tac-opt"
                    onClick={() => {
                      setVeh(o.id);
                      setOpen(null);
                      setHover(null);
                    }}
                    style={{ height: 28, flexShrink: 0, border: 'none', borderRadius: 8, background: sel ? '#E7F8EF' : 'transparent', padding: '0 9px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, cursor: 'pointer', fontFamily: 'inherit', textAlign: 'start' }}
                  >
                    <span style={{ fontSize: 10.5, fontWeight: 600, color: sel ? '#0E7F5E' : '#0B1B2B', whiteSpace: 'nowrap' }}>{o.label}</span>
                    <span style={{ fontSize: 9.5, fontWeight: 400, color: '#94A0AF', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{o.sub}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
        <div ref={dateRef} style={{ position: 'relative', flexShrink: 0 }}>
          <button type="button" className="tac-btn" onClick={() => setOpen((o) => (o === 'date' ? null : 'date'))} aria-label={tt('activity.selectDate')} style={{ ...PICK_BTN, width: 116 }}>
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', flexShrink: 0 }}>
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <path d="M16 2v4M8 2v4M3 10h18" />
            </svg>
            <span style={{ flex: 1, minWidth: 0, textAlign: 'start', fontSize: 10.5, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{dates[date]}</span>
            <Chev open={open === 'date'} />
          </button>
          {open === 'date' && (
            <div style={{ ...MENU, width: 150 }}>
              {dates.map((d, i) => {
                const sel = i === date;
                return (
                  <button
                    type="button"
                    key={i}
                    className="tac-opt"
                    onClick={() => pickDate(i)}
                    style={{ height: 28, border: 'none', borderRadius: 8, background: sel ? '#E7F8EF' : 'transparent', padding: '0 9px', display: 'flex', alignItems: 'center', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'start', fontSize: 10.5, fontWeight: 600, color: sel ? '#0E7F5E' : '#0B1B2B' }}
                  >
                    {d}
                  </button>
                );
              })}
            </div>
          )}
        </div>
        </>)}
      </div>

      <div style={{ flex: 1, minHeight: 0, boxSizing: 'border-box', padding: '10px 12px 10px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        {!single && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          <button type="button" className="tac-btn" onClick={() => setWin((w) => Math.max(0, w - 1))} disabled={win === 0} aria-label={tt('activity.newer')} style={{ ...ROUND_BTN, opacity: win === 0 ? 0.45 : 1 }}>
            <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block' }}>
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          {/* 17 Dec 2026 (the developer's request): tabs keep their own width; as many as fit are shown. */}
          <div ref={tabsRoom} style={{ flex: 1, minWidth: 0, position: 'relative', display: 'flex', alignItems: 'center', gap: 8 }}>
          <div ref={tabsMeasure} aria-hidden="true" style={{ position: 'absolute', visibility: 'hidden', pointerEvents: 'none', display: 'flex', gap: 4 }}>
            {dates.map((d, i) => (
              <span key={i} style={{ minWidth: 62, padding: '0 14px', boxSizing: 'border-box', fontSize: 10.5, fontWeight: 600, whiteSpace: 'nowrap' }}>
                {d}
              </span>
            ))}
          </div>
          <div style={{ display: 'flex', borderRadius: 8, boxShadow: 'inset 0 0 0 1px #E3E6EA', background: '#fff', padding: 2, gap: 4 }}>
            {dates.slice(win, win + WIN).map((d, j) => {
              const i = win + j;
              const st = i === date ? on : off;
              return (
                <button
                  type="button"
                  key={i}
                  onClick={() => pickDate(i)}
                  style={{ height: 28, minWidth: 62, padding: '0 14px', border: 'none', borderRadius: 6, background: st.bg, boxShadow: st.ring, color: st.color, fontFamily: 'inherit', fontSize: 10.5, fontWeight: 600, whiteSpace: 'nowrap', cursor: 'pointer', transition: 'background .15s' }}
                >
                  {d}
                </button>
              );
            })}
          </div>
          <button type="button" className="tac-btn" onClick={() => setWin((w) => Math.min(maxWin, w + 1))} disabled={win >= maxWin} aria-label={tt('activity.older')} style={{ ...ROUND_BTN, opacity: win >= maxWin ? 0.45 : 1 }}>
            <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block' }}>
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
          </div>
        </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
          <span style={{ width: 120, flexShrink: 0, fontSize: 10, fontWeight: 500, color: '#748093', whiteSpace: 'nowrap' }}>{tt('activity.timeHours')}</span>
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '4px 12px' }}>
            {LEGEND.map((k) => (
              <span key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 500, color: '#0B1B2B', whiteSpace: 'nowrap' }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: ST[k].bg }} />
                {stName(k)}
              </span>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, flexShrink: 0, height: 14, boxShadow: 'inset 0 -1px 0 #EEF0F2', paddingBottom: 4 }}>
          <span style={{ width: 120, flexShrink: 0, fontSize: 9.5, fontWeight: 500, color: '#748093', textAlign: 'center' }}>{tt(single ? 'activity.day' : 'activity.vehicle')}</span>
          <div style={{ flex: 1, minWidth: 0, position: 'relative', height: 12, direction: 'ltr' }}>
            {marks.filter((_, i) => !single || i % 2 === 0).map((m) => (
              <span key={m.label} style={{ position: 'absolute', top: 0, left: m.left, transform: m.tx, fontSize: 9.5, lineHeight: '12px', fontWeight: 500, color: '#748093', whiteSpace: 'nowrap' }}>
                {m.label}
              </span>
            ))}
          </div>
        </div>

        <div className="tac-rows" style={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', display: 'flex', flexDirection: 'column' }}>
          {rows.map((v, row) => {
            const segs = v.segs;
            const hv = hover && hover.v === v.key ? segs[hover.i] : undefined;
            return (
              <div key={v.key} style={{ flex: '1 0 36px', display: 'flex', alignItems: 'center', gap: 10, boxShadow: 'inset 0 -1px 0 #F2F4F6' }}>
                <div style={{ width: 120, flexShrink: 0, display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                  {v.img && <img src={v.img} alt={v.alt} style={{ width: 34, height: 22, objectFit: 'contain', display: 'block', flexShrink: 0 }} />}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}>
                    <span style={{ fontSize: 10, fontWeight: 600, color: '#0B1B2B', whiteSpace: 'nowrap' }}>{v.title}</span>
                    <span style={{ fontSize: 9, fontWeight: 400, color: '#748093', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{v.sub}</span>
                  </div>
                </div>
                <div data-no-dark-tip="" style={{ flex: 1, minWidth: 0, position: 'relative', height: '100%', direction: 'ltr' }}>
                  {marks.map((m) => (
                    <span key={m.label} style={{ position: 'absolute', top: 0, bottom: 0, left: m.left, width: 1, background: '#F2F4F6' }} />
                  ))}
                  <div style={{ position: 'absolute', left: 0, right: 0, top: '50%', height: 4.5, marginTop: -2.25, borderRadius: 99, background: '#E3E6EA' }}>
                    {segs.map((g, i) => {
                      const active = hover != null && hover.v === v.key && hover.i === i;
                      return (
                        <span
                          key={i}
                          onMouseEnter={() => setHover({ v: v.key, i })}
                          onMouseLeave={() => setHover(null)}
                          style={{
                            position: 'absolute',
                            top: 0,
                            bottom: 0,
                            left: `${(g.start / 1440) * 100}%`,
                            width: `${(g.d / 1440) * 100}%`,
                            background: ST[g.k].bg,
                            borderRadius: segs.length === 1 ? '99px' : i === 0 ? '99px 0 0 99px' : i === segs.length - 1 ? '0 99px 99px 0' : '0',
                            transform: active ? 'scaleY(1.6)' : 'none',
                            transition: 'transform .12s ease',
                            cursor: 'pointer',
                          }}
                        />
                      );
                    })}
                  </div>
                  {hv && (
                    <div
                      style={{
                        position: 'absolute',
                        // 17 Dec 2026: the first row opens its card below the bar (above, the list cut it off)
                        ...(row === 0 ? { top: 'calc(50% + 8px)' } : { bottom: 'calc(50% + 8px)' }),
                        left: `${Math.min(85, Math.max(15, ((hv.start + hv.d / 2) / 1440) * 100))}%`,
                        transform: 'translateX(-50%)',
                        zIndex: 4,
                        pointerEvents: 'none',
                        background: '#fff',
                        borderRadius: 8,
                        boxShadow: '0 6px 20px rgba(1,29,50,.14),inset 0 0 0 1px #E9ECEF',
                        padding: '6px 9px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 1,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      <span style={{ fontSize: 10, fontWeight: 700, color: '#0B1B2B' }}>
                        {stName(hv.k)} · {dur(hv.d)}
                      </span>
                      <span style={{ fontSize: 9.5, fontWeight: 400, color: '#748093' }}>
                        {clock(hv.start)} – {clock(hv.start + hv.d)} · {segNote(hv)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

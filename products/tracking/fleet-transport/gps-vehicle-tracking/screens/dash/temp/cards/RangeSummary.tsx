// Temperature tab › Time in Range Summary (design: "Temp Range Summary Card"): how many vehicles
// with a temperature sensor spent which share of the period inside their range, as six bars, with
// total / average / lowest / highest and a period picker. Demo data.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { TempData } from '../data';
import { CARD, Ic, useLang } from '../kit';
import { register, tt } from '../locales';
import { rangeSummary } from '../locales/rangeSummary';
import './RangeSummary.css';

register('rangeSummary', rangeSummary);

const TRUCK =
  '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>';
const THERMO = '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/>';
const DOWN = '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>';
const UP = '<path d="M12 19V5"/><path d="m5 12 7-7 7 7"/>';
const RANGES = ['< 80', '80 - 85', '85 - 90', '90 - 95', '95 - 98', '98 - 100'];
const LOWS = [-Infinity, 80, 85, 90, 95, 98];
const FILLS = [
  'linear-gradient(180deg,#0E7F5E 0%,#0A5C4A 100%)',
  'linear-gradient(180deg,#14A564 0%,#0E7F5E 100%)',
  'linear-gradient(180deg,#5FC28D 0%,#14A564 100%)',
  'linear-gradient(180deg,#9EDDBB 0%,#5FC28D 100%)',
  'linear-gradient(180deg,#C6EBD8 0%,#9EDDBB 100%)',
  'linear-gradient(180deg,#E7F8EF 0%,#C6EBD8 100%)',
].reverse();
type Period = 'today' | 'yesterday' | 'last7' | 'last30';
const PERIODS: Period[] = ['today', 'yesterday', 'last7', 'last30'];
const DAYS: Record<Period, number[]> = {
  today: [0],
  yesterday: [1],
  last7: [1, 2, 3, 4, 5, 6, 7],
  last30: Array.from({ length: 30 }, (_, i) => i + 1),
};
const r1 = (n: number) => Math.round(n * 10) / 10;
const inBand = (p: number, i: number) => p >= (LOWS[i] ?? -Infinity) && (i === RANGES.length - 1 || p < (LOWS[i + 1] ?? Infinity));

export function RangeSummary({ data }: { data: TempData; onNavigate?: (key: string) => void }) {
  useLang();
  const [period, setPeriod] = useState<Period>('yesterday');
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const ddRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => {
      if (ddRef.current && !ddRef.current.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', down);
    window.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('mousedown', down);
      window.removeEventListener('keydown', key);
    };
  }, [open]);

  // Per vehicle with a sensor: time in range % for the period (average of the days with readings).
  const pd = useMemo(() => {
    const temp = data.temp;
    const fleet = temp.inputs.filter((v) => temp.get(v.id, 0).hasSensor);
    const vehicles = fleet.map((v) => {
      const pcts: number[] = [];
      for (const d of DAYS[period]) {
        const r = temp.get(v.id, d);
        const p = r.hasSensor ? r.stats.inRangePct : null;
        if (p != null) pcts.push(p);
      }
      return { plate: v.plate, pct: pcts.length ? r1(pcts.reduce((a, b) => a + b, 0) / pcts.length) : null };
    });
    return { total: fleet.length, vehicles };
  }, [data.temp, period]);

  const withData = pd.vehicles.filter((v): v is { plate: string; pct: number } => v.pct != null);
  const counts = RANGES.map((_, i) => withData.filter((v) => inBand(v.pct, i)).length);
  const avg = withData.length ? r1(withData.reduce((a, v) => a + v.pct, 0) / withData.length) : 0;
  const lo = withData.length ? Math.min(...withData.map((v) => v.pct)) : 0;
  const hi = withData.length ? Math.max(...withData.map((v) => v.pct)) : 0;
  const max = Math.max(1, ...counts);
  const stats = [
    { icon: TRUCK, value: pd.total, unit: '', label: tt('rangeSummary.total') },
    { icon: THERMO, value: avg, unit: '%', label: tt('rangeSummary.avg') },
    { icon: DOWN, value: lo, unit: '%', label: tt('rangeSummary.lowest') },
    { icon: UP, value: hi, unit: '%', label: tt('rangeSummary.highest') },
  ];
  const pLabel = (p: Period) => tt('common.period.' + p);

  return (
    <div data-screen-label="Temp Range Summary Card" style={{ ...CARD, height: 428, flexShrink: 0 }}>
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
            background: 'linear-gradient(90deg, #009863 0%, #005965 100%)',
            boxShadow: 'inset 0 0 0 1.5px #03AD86',
            color: '#fff',
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
          }}
        >
          <Ic d={THERMO} s={15} />
        </span>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0 }}>
          <span style={{ fontSize: 13, lineHeight: '17px', fontWeight: 700, whiteSpace: 'nowrap' }}>{tt('rangeSummary.title')}</span>
          <span style={{ fontSize: 11, lineHeight: '15px', fontWeight: 400, color: '#94A0AF', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {tt('rangeSummary.sub')}
          </span>
        </div>
        <div ref={ddRef} style={{ position: 'relative', flexShrink: 0 }}>
          <button
            type="button"
            className="rsum-dd"
            onClick={() => setOpen((o) => !o)}
            aria-label={tt('rangeSummary.selectDate')}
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
            <Ic d='<rect x="3" y="4" width="18" height="18" rx="2"></rect><path d="M16 2v4M8 2v4M3 10h18"></path>' s={13} />
            <span style={{ flex: 1, minWidth: 0, textAlign: 'start', fontSize: 10.5, fontWeight: 600, whiteSpace: 'nowrap' }}>{pLabel(period)}</span>
            <Ic
              d='<path d="m6 9 6 6 6-6"></path>'
              s={12}
              sw={2.5}
              style={{ color: '#0E7F5E', transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }}
            />
          </button>
          {open && (
            <div
              role="listbox"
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
              {PERIODS.map((p) => (
                <button
                  key={p}
                  type="button"
                  role="option"
                  aria-selected={p === period}
                  className="rsum-opt"
                  onClick={() => {
                    setPeriod(p);
                    setOpen(false);
                  }}
                  style={{
                    height: 28,
                    border: 'none',
                    borderRadius: 8,
                    background: p === period ? '#E7F8EF' : 'transparent',
                    padding: '0 9px',
                    display: 'flex',
                    alignItems: 'center',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    textAlign: 'start',
                    fontSize: 10.5,
                    fontWeight: 600,
                    color: p === period ? '#0E7F5E' : '#0B1B2B',
                  }}
                >
                  {pLabel(p)}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div style={{ flex: 1, minHeight: 0, boxSizing: 'border-box', padding: '12px 16px 12px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: 8, flexShrink: 0 }}>
          {stats.map((s) => (
            <div key={s.label} style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              <span
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  background: '#E7F8EF',
                  color: '#0E7F5E',
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0,
                }}
              >
                <Ic d={s.icon} s={16} />
              </span>
              <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                <span style={{ whiteSpace: 'nowrap' }} dir="ltr">
                  <span style={{ fontSize: 15, lineHeight: '19px', fontWeight: 700, color: '#0B1B2B' }}>{s.value}</span>
                  {s.unit && <span style={{ fontSize: 10, fontWeight: 600, color: '#0B1B2B', marginLeft: 3 }}>{s.unit}</span>}
                </span>
                <span
                  title={s.label}
                  style={{ fontSize: 10, lineHeight: '13px', fontWeight: 400, color: '#748093', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
                >
                  {s.label}
                </span>
              </div>
            </div>
          ))}
        </div>

        <div dir="ltr" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
          <span style={{ fontSize: 11, fontWeight: 600, color: '#0E7F5E' }}>{tt('rangeSummary.lowest')}</span>
          <span style={{ fontSize: 11, fontWeight: 600, color: '#0E7F5E' }}>{tt('rangeSummary.highest')}</span>
        </div>

        <div
          dir="ltr"
          style={{
            flex: 1,
            minHeight: 0,
            display: 'grid',
            gridTemplateColumns: 'repeat(6,minmax(0,1fr))',
            gap: 6,
            alignItems: 'end',
            boxShadow: 'inset 0 -2px 0 #E7F8EF',
          }}
        >
          {counts.map((n, i) => {
            const range = RANGES[i] ?? '';
            const plates = withData.filter((v) => inBand(v.pct, i)).map((v) => v.plate);
            const title =
              tt(n === 1 ? 'rangeSummary.tipOne' : 'rangeSummary.tipMany', { range, n }) +
              (n ? ' (' + plates.join(', ') + ')' : '');
            return (
              <div
                key={range}
                title={title}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                style={{
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'flex-end',
                  alignItems: 'center',
                  gap: 3,
                  cursor: 'default',
                }}
              >
                <span style={{ fontSize: 12, lineHeight: '16px', fontWeight: 700, color: '#0B1B2B' }}>{n}</span>
                <span style={{ color: '#0E7F5E', display: 'grid', placeItems: 'center' }}>
                  <Ic d={TRUCK} s={15} />
                </span>
                <div
                  style={{
                    position: 'relative',
                    width: '100%',
                    height: `calc(${Math.round(Math.sqrt(n / max) * 100)}% * 0.78 + 14px)`,
                    borderRadius: '6px 6px 0 0',
                    background: FILLS[i],
                    boxShadow: hover === i ? '0 0 0 2px #fff, 0 0 0 3.5px #14A564' : 'none',
                    transition: 'height .35s ease, box-shadow .15s',
                  }}
                >
                  <span
                    style={{
                      position: 'absolute',
                      left: '50%',
                      bottom: -6,
                      width: 10,
                      height: 10,
                      marginLeft: -5,
                      borderRadius: '50%',
                      background: '#fff',
                      boxShadow: 'inset 0 0 0 1.5px #0E7F5E',
                      display: 'grid',
                      placeItems: 'center',
                    }}
                  >
                    <span style={{ width: 3, height: 3, borderRadius: '50%', background: '#0E7F5E' }} />
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div dir="ltr" style={{ display: 'grid', gridTemplateColumns: 'repeat(6,minmax(0,1fr))', gap: 6, flexShrink: 0, marginTop: 2 }}>
          {RANGES.map((r) => (
            <span key={r} style={{ textAlign: 'center', fontSize: 10, fontWeight: 400, color: '#0B1B2B', whiteSpace: 'nowrap' }}>
              {r}
            </span>
          ))}
        </div>
        <span style={{ textAlign: 'center', fontSize: 11, fontWeight: 500, color: '#0B1B2B', flexShrink: 0 }}>{tt('rangeSummary.axis')}</span>
      </div>
    </div>
  );
}

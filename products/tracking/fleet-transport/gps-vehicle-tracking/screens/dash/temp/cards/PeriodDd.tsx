// Temperature tab › the design's period dropdown (Today · Yesterday · Last 7 days · Last 30 days), used by
// Cooling Expense Monitor. Moved out of the Temperature Deviation Summary card when that card was removed
// (11 Dec 2026, the developer's request).
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Ic } from '../kit';
import { register, tt } from '../locales';
import { fmtLocalDate } from '../../../shared/time';
import './PeriodDd.css';
import './Activity.css'; // the round arrow buttons' hover (.tac-btn)

register('dayTabs', {
  en: { newer: 'Newer days', older: 'Older days' },
  ar: { newer: 'أيام أحدث', older: 'أيام أقدم' },
});
register('periodDd', {
  en: { selectDate: 'Select date' },
  ar: { selectDate: 'اختر التاريخ' },
});

export type Period = 'today' | 'yesterday' | 'last7' | 'last30';
export const PERIODS: Period[] = ['today', 'yesterday', 'last7', 'last30'];

const CAL = '<rect x="3" y="4" width="18" height="18" rx="2"></rect><path d="M16 2v4M8 2v4M3 10h18"></path>';

/** One day of the last 7 (15 Dec 2026: Grid View's one-vehicle Temperature / Humidity Graphs): 0 = Today,
 *  1 = Yesterday, then the date ("12 Dec 2026"). */
export function DayDd({ value, onChange, days = 7 }: { value: number; onChange: (d: number) => void; days?: number }) {
  const label = (d: number) =>
    d === 0 ? tt('common.period.today') : d === 1 ? tt('common.period.yesterday') : fmtLocalDate(new Date(Date.now() - d * 864e5));
  return <PeriodDd<number> value={value} onChange={onChange} options={Array.from({ length: days }, (_, i) => i)} label={label} />;
}

/** The design's 124px date button with its 150px menu (closes on a click outside). */
export function PeriodDd<T extends string | number = Period>({
  value,
  onChange,
  options = PERIODS as unknown as T[],
  label = (o: T) => tt('common.period.' + o),
}: {
  value: T;
  onChange: (p: T) => void;
  /** The periods offered (default all four; the fleet graphs offer Last 7 / Last 30 days only). */
  options?: T[];
  label?: (o: T) => string;
}) {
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
        className="ths-ddb"
        onClick={() => setOpen((o) => !o)}
        aria-label={tt('periodDd.selectDate')}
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
        <Ic d={CAL} s={13} />
        <span style={{ flex: 1, minWidth: 0, textAlign: 'start', fontSize: 10.5, fontWeight: 600, whiteSpace: 'nowrap' }}>
          {label(value)}
        </span>
        <svg
          viewBox="0 0 24 24"
          width={12}
          height={12}
          fill="none"
          stroke="#0E7F5E"
          strokeWidth={2.5}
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
          {options.map((o) => (
            <button
              key={o}
              type="button"
              className="ths-ddo"
              onClick={() => {
                onChange(o);
                setOpen(false);
              }}
              style={{
                height: 28,
                border: 'none',
                borderRadius: 8,
                background: o === value ? '#E7F8EF' : 'transparent',
                padding: '0 9px',
                display: 'flex',
                alignItems: 'center',
                cursor: 'pointer',
                fontFamily: 'inherit',
                textAlign: 'start',
                fontSize: 10.5,
                fontWeight: 600,
                color: o === value ? '#0E7F5E' : '#0B1B2B',
              }}
            >
              {label(o)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Day tabs with arrows, the Temperature Activity Overview's look (15 Dec 2026, Azeem: Grid View's
 *  one-vehicle Temperature / Humidity Graphs): ‹ Today | Yesterday | 13 Dec 2026 › — `win` days at a time,
 *  the arrows step to newer / older days within the last `days`. */
export function DayTabs({ value, onChange, days = 7, win = 3 }: { value: number; onChange: (d: number) => void; days?: number; win?: number }) {
  const maxStart = Math.max(0, days - win);
  const [start, setStart] = useState(() => Math.min(maxStart, Math.max(0, value - win + 1)));
  const label = (d: number) =>
    d === 0 ? tt('common.period.today') : d === 1 ? tt('common.period.yesterday') : fmtLocalDate(new Date(Date.now() - d * 864e5));
  const round = (off: boolean): CSSProperties => ({
    width: 26,
    height: 26,
    flexShrink: 0,
    border: 'none',
    borderRadius: '50%',
    background: '#fff',
    boxShadow: '0 1px 4px rgba(1,29,50,.12),inset 0 0 0 1px #EEF0F2',
    color: '#0B1B2B',
    display: 'grid',
    placeItems: 'center',
    padding: 0,
    cursor: off ? 'default' : 'pointer',
    opacity: off ? 0.45 : 1,
  });
  const chev = (d: string) => (
    <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block' }}>
      <path d={d} />
    </svg>
  );
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
      <button type="button" className="tac-btn" onClick={() => setStart((s) => Math.max(0, s - 1))} disabled={start === 0} aria-label={tt('dayTabs.newer')} style={round(start === 0)}>
        {chev('m15 18-6-6 6-6')}
      </button>
      <div style={{ display: 'flex', borderRadius: 8, boxShadow: 'inset 0 0 0 1px #E3E6EA', background: '#fff', padding: 2, gap: 2 }}>
        {Array.from({ length: Math.min(win, days) }, (_, j) => start + j).map((d) => {
          const on = d === value;
          return (
            <button
              type="button"
              key={d}
              onClick={() => onChange(d)}
              aria-pressed={on}
              style={{
                height: 27,
                minWidth: 54,
                padding: '0 9px',
                border: 'none',
                borderRadius: 6,
                background: on ? 'linear-gradient(90deg, #009863 0%, #005965 100%)' : 'transparent',
                boxShadow: on ? 'inset 0 0 0 1.5px #03AD86' : 'none',
                color: on ? '#fff' : '#0B1B2B',
                fontFamily: 'inherit',
                fontSize: 10.5,
                fontWeight: 600,
                whiteSpace: 'nowrap',
                cursor: 'pointer',
              }}
            >
              {label(d)}
            </button>
          );
        })}
      </div>
      <button type="button" className="tac-btn" onClick={() => setStart((s) => Math.min(maxStart, s + 1))} disabled={start >= maxStart} aria-label={tt('dayTabs.older')} style={round(start >= maxStart)}>
        {chev('m9 18 6-6-6-6')}
      </button>
    </div>
  );
}

// Temperature tab › the design's period dropdown (Today · Yesterday · Last 7 days · Last 30 days), used by
// Cooling Expense Monitor. Moved out of the Temperature Deviation Summary card when that card was removed
// (11 Dec 2026, the developer's request).
import { useEffect, useRef, useState } from 'react';
import { Ic } from '../kit';
import { register, tt } from '../locales';
import './PeriodDd.css';

register('periodDd', {
  en: { selectDate: 'Select date' },
  ar: { selectDate: 'اختر التاريخ' },
});

export type Period = 'today' | 'yesterday' | 'last7' | 'last30';
export const PERIODS: Period[] = ['today', 'yesterday', 'last7', 'last30'];

const CAL = '<rect x="3" y="4" width="18" height="18" rx="2"></rect><path d="M16 2v4M8 2v4M3 10h18"></path>';

/** The design's 124px date button with its 150px menu (closes on a click outside). */
export function PeriodDd({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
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
          {tt('common.period.' + value)}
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
          {PERIODS.map((o) => (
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
              {tt('common.period.' + o)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

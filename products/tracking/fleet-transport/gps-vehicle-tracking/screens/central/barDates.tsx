// 11 Dec 2026 (Heeba): the History date in the vehicle bar as a dropdown, in the Distance & duration panel's
// look (Tracking's `RangeDates`): one day = a disabled dropdown showing it; several days = a white list of the
// days (the shown day ticked); picking one switches every map that follows the page, as the day buttons did.
// `own`: how many shown maps have their own date (own History Filter or day pill), noted after the dropdown.
import { useEffect, useRef, useState } from 'react';
import { Icon } from '../smart-track/kit';
import { fmtIsoDate } from '../shared/time';
import { ct } from './locales';

export function BarDates({
  date,
  days,
  own,
  onPick,
}: {
  date: string;
  days: string[];
  own: number;
  onPick: (d: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  const one = days.length < 2;
  useEffect(() => {
    if (!open) return;
    const out = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      setOpen(false);
    };
    document.addEventListener('mousedown', out);
    window.addEventListener('keydown', esc, true);
    return () => {
      document.removeEventListener('mousedown', out);
      window.removeEventListener('keydown', esc, true);
    };
  }, [open]);
  return (
    <span className="mt-bdate" ref={box}>
      <button
        type="button"
        className="mt-bdate__btn"
        disabled={one}
        aria-label={ct('screen.selectedDate')}
        aria-haspopup={one ? undefined : 'listbox'}
        aria-expanded={one ? undefined : open}
        onClick={() => setOpen(!open)}
      >
        <Icon name="CalendarDays" size={13} />
        <span>{fmtIsoDate(date)}</span>
        <Icon name="ChevronDown" size={13} />
      </button>
      {open && !one && (
        <ul className="mt-bdate__menu" role="listbox" aria-label={ct('screen.selectedDate')}>
          {days.map((d) => (
            <li key={d}>
              <button
                type="button"
                role="option"
                aria-selected={d === date}
                className={d === date ? 'is-on' : undefined}
                onClick={() => {
                  setOpen(false);
                  if (d !== date) onPick(d);
                }}
              >
                <span>{fmtIsoDate(d)}</span>
                {d === date && <Icon name="Check" size={13} />}
              </button>
            </li>
          ))}
        </ul>
      )}
      {own > 0 && (
        <span className="mt-bdate__own">{own === 1 ? ct('screen.ownDate1') : ct('screen.ownDates', { n: own })}</span>
      )}
    </span>
  );
}

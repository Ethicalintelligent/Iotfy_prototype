// IT-0077 (Heeba's approved prototype iterations/IT-0077/prototype/in-shell.html, rounds 6–8): the
// History date choice as in Tracking > Track History (toggle Today | Yesterday | Last 7 days | Custom
// and, 6px under it, the mint date line; Custom opens Tracking's own compact picker), used by the
// multi-track History Filter (filters.tsx) and by every History mini map's own History Filter
// (MapHistoryFilter below: one vehicle's date range, stop limit and Vehicle Status).
import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { Dropdown, Icon, usePortalRoot } from '../smart-track/kit';
import { HistoryDateField } from '../tracking/ported/date-field';
import { addDays, dayStart, isoDay, MAX_DAYS, shortDay } from './analysis';
import { ct, minText, statusText } from './locales';

export type DateMode = 'today' | 'yesterday' | 'last7' | 'custom';
/** A date choice: days (yyyy-mm-dd) and optional times ("HH:MM"; null = start / end of the day). */
export interface DateChoice {
  mode: DateMode;
  from: string;
  to: string;
  ft: string | null;
  tt: string | null;
}
/** A History mini map's own filter (IT-0077 round 6). */
export interface MapFilter extends DateChoice {
  stop: number;
  st: string[];
}

/** The modes and their text keys (filters.*), read at render. */
export const DATE_MODES: [DateMode, string][] = [
  ['today', 'today'],
  ['yesterday', 'yesterday'],
  ['last7', 'last7'],
  ['custom', 'custom'],
];
/** The History Filter's Vehicle Status chips (Running and Towed added in IT-0077). */
export const VEHICLE_STATUSES: [string, string][] = [
  ['stopped', 'Stopped'],
  ['idle', 'Idle'],
  ['running', 'Running'],
  ['overspeed', 'Overspeed'],
  ['towed', 'Towed'],
];
export const MAP_STOP_LIMITS = [0, 3, 5, 10, 15, 20, 30, 60];

const pad = (n: number) => String(n).padStart(2, '0');
const hm12 = (hm: string) => {
  const h = +hm.slice(0, 2);
  return `${pad(h % 12 || 12)}:${hm.slice(3, 5)} ${h >= 12 ? ct('unit.pm') : ct('unit.am')}`;
};
const nowHm = () => {
  const n = new Date();
  return `${pad(n.getHours())}:${pad(n.getMinutes())}`;
};
/** Now, rounded down to the 15-minute step (the latest To Time for today in the picker). */
const nowFloor = () => {
  const n = new Date();
  return `${pad(n.getHours())}:${pad(Math.floor(n.getMinutes() / 15) * 15)}`;
};

/** The days of a preset (Custom keeps its own). */
export function presetChoice(mode: DateMode, today: string, c?: DateChoice): DateChoice {
  if (mode === 'today') return { mode, from: today, to: today, ft: null, tt: null };
  if (mode === 'yesterday') {
    const y = addDays(today, -1);
    return { mode, from: y, to: y, ft: null, tt: null };
  }
  if (mode === 'last7') return { mode, from: addDays(today, -6), to: today, ft: null, tt: null };
  return c ? { ...c, mode } : { mode, from: today, to: today, ft: '00:00', tt: null };
}
/** The mode that matches these days (a single day / the last 7 days), else Custom. */
export function modeOf(from: string, to: string, today: string, timed = false): DateMode {
  if (timed) return 'custom';
  if (from === today && to === today) return 'today';
  const y = addDays(today, -1);
  if (from === y && to === y) return 'yesterday';
  if (to === today && from === addDays(today, -6)) return 'last7';
  return 'custom';
}

/** The date line: one day with its time span (today: up to now), several days as a range. */
export function dateLine(c: DateChoice, today: string) {
  const ft = hm12(c.ft ?? '00:00');
  const tt = c.tt ? hm12(c.tt) : c.to === today ? hm12(nowHm()) : hm12('23:59');
  if (c.from === c.to) return `${shortDay(c.from)} · ${ft} – ${tt}`;
  return `${shortDay(c.from)}, ${ft} – ${shortDay(c.to)}, ${tt}`;
}
/** "4 Dec 2026", or "28 Nov 2026 – 4 Dec 2026" for a range (the date under a mini map's plate). */
export const rangeText = (from: string, to: string) =>
  from === to ? shortDay(from) : `${shortDay(from)} – ${shortDay(to)}`;

/** The replay window of a date choice: From day + time to To day + time, never after now. */
export function choiceWindow(c: Pick<DateChoice, 'from' | 'to' | 'ft' | 'tt'>) {
  const at = (day: string, hm: string | null, end: boolean) => {
    const d = dayStart(day);
    if (!hm) return end ? dayStart(addDays(day, 1)).getTime() : d.getTime();
    const ms = d.getTime() + (+hm.slice(0, 2) * 60 + +hm.slice(3, 5)) * 6e4;
    return end ? ms + 6e4 : ms;
  };
  const from = at(c.from, c.ft, false);
  const to = Math.min(at(c.to, c.tt, true), Date.now());
  return { from: new Date(from), to: new Date(Math.max(from, to)) };
}
export const choiceOk = (c: DateChoice, today: string) =>
  !!c.from &&
  !!c.to &&
  c.from <= c.to &&
  c.to <= today &&
  (Date.parse(c.to) - Date.parse(c.from)) / 864e5 < MAX_DAYS;

/** Toggle + date line (+ Tracking's compact picker for Custom). */
export function DateBlock({
  value,
  today,
  onChange,
}: {
  value: DateChoice;
  today: string;
  onChange: (c: DateChoice) => void;
}) {
  const [openKey, setOpenKey] = useState(0);
  const custom = value.mode === 'custom';
  return (
    <>
      <div className="mt-dseg" role="radiogroup" aria-label={ct('filters.date')}>
        {DATE_MODES.map(([m, label]) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={value.mode === m}
            className={value.mode === m ? 'is-on' : ''}
            onClick={() => {
              if (m === 'custom') {
                onChange({
                  ...value,
                  mode: 'custom',
                  ft: '00:00',
                  tt: value.to === today ? null : '23:59',
                });
                setOpenKey((k) => k + 1);
              } else onChange(presetChoice(m, today));
            }}
          >
            {ct(`filters.${label}`)}
          </button>
        ))}
      </div>
      <HistoryDateField
        custom={custom}
        fromDay={value.from}
        toDay={value.to}
        fromTime={value.ft ?? '00:00'}
        toTime={value.tt ?? (value.to === today ? nowFloor() : '23:59')}
        today={today}
        maxDays={MAX_DAYS}
        text={dateLine(value, today)}
        openKey={openKey}
        onDone={(fd, ft, td, tt) =>
          onChange({
            mode: 'custom',
            from: fd,
            to: td,
            ft,
            tt: td === today && tt >= nowFloor() ? null : tt,
          })
        }
      />
    </>
  );
}

export function StatusChips({
  value,
  onChange,
  className,
}: {
  value: string[];
  onChange: (v: string[]) => void;
  className: string;
}) {
  return (
    <div className={className} role="group" aria-label={ct('filters.vehicleStatus')}>
      {VEHICLE_STATUSES.map(([id, label]) => {
        const on = value.includes(id);
        return (
          <button
            key={id}
            type="button"
            className={on ? 'is-on' : ''}
            aria-pressed={on}
            onClick={() =>
              onChange(
                on
                  ? value.filter((x) => x !== id)
                  : VEHICLE_STATUSES.map(([k]) => k).filter((k) => k === id || value.includes(k)),
              )
            }
          >
            {statusText(id, label)}
          </button>
        );
      })}
    </div>
  );
}

/**
 * 9 Dec 2026 (Heeba): the History Filters' Stop limit icon: a filled stop sign with a white clock (an
 * action / filter icon; the former outlined square looked like a tick box). Same function.
 */
export function StopLimitIcon({ size = 15 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      style={{ display: 'block' }}
    >
      <path
        d="M8.1 2h7.8L22 8.1v7.8L15.9 22H8.1L2 15.9V8.1Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="5.6" fill="none" stroke="#fff" strokeWidth="1.9" />
      <path
        d="M12 9v3.2l2 1.3"
        fill="none"
        stroke="#fff"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function HRow({
  icon,
  label,
  children,
}: {
  /** an icon name, or an icon element (Stop limit) */
  icon: string | ReactNode;
  label: string;
  children?: ReactNode;
}) {
  return (
    <div className="mt-hrow">
      <span className="mt-vf__icon" aria-hidden="true">
        {typeof icon === 'string' ? <Icon name={icon} size={15} /> : icon}
      </span>
      <span className="mt-hrow__lbl">{label}</span>
      {children}
    </div>
  );
}

/**
 * One History mini map's own History Filter (round 6/8): a floating panel beside the map's filter
 * button (portaled, so the map never clips it); it stays open until Close, Submit or its button.
 */
export function MapHistoryFilter({
  anchor,
  plate,
  value,
  defaults,
  today,
  onApply,
  onClose,
}: {
  anchor: RefObject<HTMLButtonElement | null>;
  plate: string;
  value: MapFilter;
  defaults: MapFilter;
  today: string;
  onApply: (f: MapFilter) => void;
  onClose: () => void;
}) {
  const portal = usePortalRoot();
  const panel = useRef<HTMLDivElement>(null);
  const [s, setS] = useState<MapFilter>(value);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  useLayoutEffect(() => {
    const place = () => {
      const b = anchor.current;
      const p = panel.current;
      if (!b || !p) return;
      const r = b.getBoundingClientRect();
      const h = p.offsetHeight;
      setPos({
        top: Math.max(8, Math.min(r.top, window.innerHeight - h - 8)),
        left: Math.max(8, r.left - 8 - p.offsetWidth),
      });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [anchor, portal]);
  if (!portal) return null;
  const ok = choiceOk(s, today);
  return createPortal(
    <div
      ref={panel}
      className="mt-mhf"
      role="dialog"
      aria-label={ct('filters.mapFilterOf', { plate })}
      style={{ top: pos?.top ?? -9999, left: pos?.left ?? -9999 }}
    >
      <div className="mt-mhf__h">
        <b>{ct('filters.historyFilter')}</b>
        <small>{plate}</small>
        <button type="button" className="mt-mhf__x" aria-label={ct('common.close')} onClick={onClose}>
          <Icon name="X" size={13} />
        </button>
      </div>
      <div className="mt-hrow is-date">
        <span className="mt-vf__icon" aria-hidden="true">
          <Icon name="CalendarDays" size={15} />
        </span>
        <span className="mt-hrow__lbl">{ct('filters.date')}</span>
      </div>
      <DateBlock value={s} today={today} onChange={(c) => setS((x) => ({ ...x, ...c }))} />
      <div style={{ height: 8 }} />
      <HRow icon={<StopLimitIcon />} label={ct('filters.stopLimit')}>
        {/* The page's themed dropdown, not the browser's list (9 Dec 2026, Heeba) */}
        <Dropdown
          className="mt-stop-ddl"
          menuClassName="td-pop__menu--over"
          aria-label={ct('filters.stopLimit')}
          value={String(s.stop)}
          onChange={(v) => setS((x) => ({ ...x, stop: Number(v) }))}
          options={MAP_STOP_LIMITS.map((m) => ({ value: String(m), label: minText(m) }))}
        />
      </HRow>
      <div className="mt-hrow is-status">
        <span className="mt-vf__icon" aria-hidden="true">
          <Icon name="Activity" size={15} />
        </span>
        <span className="mt-hrow__lbl">{ct('filters.vehicleStatus')}</span>
      </div>
      <StatusChips
        className="mt-hchips mt-hchips--map"
        value={s.st}
        onChange={(st) => setS((x) => ({ ...x, st }))}
      />
      <div className="mt-mhf__foot">
        <button type="button" onClick={() => setS(defaults)}>
          {ct('common.reset')}
        </button>
        <button
          type="button"
          className="is-go"
          disabled={!ok}
          title={ok ? undefined : ct('filters.badDaysTitle', { max: MAX_DAYS })}
          onClick={() => onApply(s)}
        >
          {ct('common.submit')}
        </button>
      </div>
    </div>,
    portal,
  );
}

export const todayIso = () => isoDay(new Date());

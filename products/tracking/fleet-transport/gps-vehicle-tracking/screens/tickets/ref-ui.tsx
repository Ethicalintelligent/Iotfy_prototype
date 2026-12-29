// Small parts of the approved Ticket Management design (IT-0086; TICKET_MANAGEMENT_STANDALONE.html):
// icons, the status pill, the single-select dropdown, the multi-select with search and the date-range
// calendar, with the reference's markup sizes (styles in ref.css).
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';
import { useT } from '@iotify/ui';
import { dateText, fmtDate, monthShort, zoned } from '../shared/time';
import { sentence } from './format';
import { NS, tt } from './locales';

const P: Record<string, string> = {
  chev: '<path d="m6 9 6 6 6-6"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  back: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  funnel: '<path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  clip: '<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  hash: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  status: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  tag: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
  flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><path d="M4 22v-7"/>',
  siren: '<path d="M7 18v-6a5 5 0 1 1 10 0v6"/><path d="M5 21a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-1a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2z"/><path d="M21 12h1M18.5 4.5 18 5M2 12h1M12 2v1M4.93 4.93l.71.71"/>',
  bell: '<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>',
  table: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18"/>',
  chart: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
  gear: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  edit: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  file: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  cloud: '<path d="M12 13v8"/><path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="m8 17 4-4 4 4"/>',
  msg: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  inbox: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>',
  text: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  refresh: '<path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 21v-5h5"/><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5"/>',
  rotate: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  // status pill icons (reference PILL_ICON)
  s_open: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  s_progress: '<path d="M21 12a9 9 0 1 1-6.2-8.6"/><path d="M21 3v6h-6"/>',
  s_hold: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/><path d="M10 9v5M14 9v5"/>',
  s_await: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/><path d="M12 8v4l2 1.5"/>',
  s_visit: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="m9 16 2 2 4-4"/>',
  s_resolved: '<path d="M20 6 9 17l-5-5"/>',
  s_closed: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
};

export function RIcon({ name, size = 14, stroke = 2 }: { name: string; size?: number; stroke?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      // Static shapes from the table above (never user text).
      dangerouslySetInnerHTML={{ __html: P[name] ?? '' }}
    />
  );
}

/** Live status → the reference's pill look (Open ↔ Submitted, On Hold ↔ Awaiting, …). */
export const LOOK: Record<string, string> = {
  Open: 'open',
  'In Progress': 'progress',
  'Awaiting Response': 'await',
  'On Hold': 'hold',
  'Visit Scheduled': 'visit',
  Resolved: 'resolved',
  Closed: 'closed',
};
export function StatusPill({ status, small }: { status?: string | null; small?: boolean }) {
  const k = LOOK[status ?? 'Open'] ?? 'open';
  return (
    <span className={`tr-pill is-${k}${small ? ' tr-pill--sm' : ''}`}>
      <RIcon name={`s_${k}`} size={small ? 11 : 12} stroke={2.4} />
      <span>{sentence(status ?? 'Open')}</span>
    </span>
  );
}

/** Open pop-ups, newest last: Escape closes only the top one (calendar before the filter pop-up). */
const openStack: symbol[] = [];

/** Closes a pop-up on a click outside its box or on Escape. */
export function useOutside(open: boolean, close: () => void) {
  const box = useRef<HTMLDivElement>(null);
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (!open) return;
    const me = Symbol('pop');
    openStack.push(me);
    const down = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) closeRef.current();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && openStack[openStack.length - 1] === me) {
        e.stopPropagation();
        closeRef.current();
      }
    };
    document.addEventListener('mousedown', down);
    document.addEventListener('keydown', key, true);
    return () => {
      openStack.splice(openStack.indexOf(me), 1);
      document.removeEventListener('mousedown', down);
      document.removeEventListener('keydown', key, true);
    };
  }, [open]);
  return box;
}

export interface Opt {
  value: string;
  label: string;
  hint?: string;
}

/** The reference's dropdown: a button with the choice and a chevron, a white menu below it. */
export function Dropdown({
  value,
  options,
  placeholder,
  onChange,
  disabled,
  className = '',
  id,
  label,
  name,
}: {
  value: string;
  options: Opt[];
  placeholder: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  className?: string;
  id?: string;
  label?: string;
  /** For forms read with FormData: the value is sent under this name (hidden input). */
  name?: string;
}) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const box = useOutside(open, () => {
    // back to the field when the focus was in the menu (Esc); a click elsewhere keeps its own focus
    const inMenu = !!menu.current?.contains(document.activeElement);
    setOpen(false);
    if (inMenu) btn.current?.focus();
  });
  const cur = options.find((o) => o.value === value);
  // Keyboard as the browser's list (9 Dec 2026): ↓ / ↑ open the menu on the chosen option and move
  // through it, Home / End jump, Enter picks, Esc closes only the menu (useOutside), Tab leaves it.
  useEffect(() => {
    if (!open) return;
    (
      menu.current?.querySelector<HTMLButtonElement>('[aria-selected=true]') ??
      menu.current?.querySelector<HTMLButtonElement>('button')
    )?.focus();
  }, [open]);
  const onMenuKey = (e: ReactKeyboardEvent) => {
    const items = [...(menu.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])];
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    const go = (i: number) => {
      e.preventDefault();
      items[(i + items.length) % items.length]?.focus();
    };
    if (e.key === 'ArrowDown') go(at + 1);
    else if (e.key === 'ArrowUp') go(at - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(items.length - 1);
    else if (e.key === 'Tab') setOpen(false);
  };
  return (
    <div className={`tr-dd ${className}${open ? ' is-open' : ''}`} ref={box}>
      {name !== undefined && <input type="hidden" name={name} value={value} />}
      <button
        ref={btn}
        type="button"
        id={id}
        className={`tr-dd__btn${cur ? '' : ' is-empty'}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span>{cur ? cur.label : placeholder}</span>
        <span className="tr-dd__chev">
          <RIcon name="chev" size={14} />
        </span>
      </button>
      {open && (
        <div
          ref={menu}
          className="tr-dd__menu"
          role="listbox"
          aria-label={label ?? placeholder}
          onKeyDown={onMenuKey}
        >
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              role="option"
              aria-selected={o.value === value}
              className={`tr-dd__opt${o.value === value ? ' is-on' : ''}`}
              onClick={() => {
                onChange(o.value);
                setOpen(false);
                btn.current?.focus();
              }}
            >
              <span>{o.label}</span>
              {o.hint && <small>{o.hint}</small>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Box({ on, dash }: { on: boolean; dash?: boolean }) {
  return (
    <span className={`tr-box${on ? ' is-on' : dash ? ' is-dash' : ''}`}>
      {on && <RIcon name="check" size={11} stroke={3} />}
    </span>
  );
}

/** The filter's multi-select: search, Select all, tick boxes, "n of N selected", Done. */
export function MultiSelect({
  label,
  allText,
  search,
  options,
  value,
  onChange,
}: {
  label: string;
  allText: string;
  search: string;
  options: Opt[];
  value: string[];
  onChange: (v: string[]) => void;
}) {
  const t = useT(NS);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const box = useOutside(open, () => setOpen(false));
  const shown = options.filter((o) => o.label.toLowerCase().includes(q.trim().toLowerCase()));
  const on = new Set(value);
  const allOn = shown.length > 0 && shown.every((o) => on.has(o.value));
  const someOn = shown.some((o) => on.has(o.value));
  const text = !value.length
    ? allText
    : value.length === 1
      ? (options.find((o) => o.value === value[0])?.label ?? value[0]!)
      : t('ms.nSelected', { n: value.length });
  const toggle = (v: string) => onChange(on.has(v) ? value.filter((x) => x !== v) : [...value, v]);
  return (
    <div className={`tr-ms${value.length ? ' is-set' : ''}${open ? ' is-open' : ''}`} ref={box}>
      <button
        type="button"
        className={`tr-dd__btn${value.length ? '' : ' is-empty'}`}
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span>{text}</span>
        <span className="tr-dd__chev">
          <RIcon name="chev" size={14} />
        </span>
      </button>
      {open && (
        <div className="tr-ms__pop">
          <label className="tr-ms__search">
            <RIcon name="search" size={13} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={search} aria-label={search} />
          </label>
          <div className="tr-ms__list" role="group" aria-label={label}>
            {shown.length > 1 && (
              <button
                type="button"
                role="checkbox"
                aria-checked={allOn ? 'true' : someOn ? 'mixed' : 'false'}
                className="tr-check is-all"
                onClick={() =>
                  onChange(
                    allOn
                      ? value.filter((v) => !shown.some((o) => o.value === v))
                      : [...new Set([...value, ...shown.map((o) => o.value)])],
                  )
                }
              >
                <Box on={allOn} dash={!allOn && someOn} />
                <span>{t('ms.selectAll')}</span>
              </button>
            )}
            {shown.map((o) => (
              <button
                key={o.value}
                type="button"
                role="checkbox"
                aria-checked={on.has(o.value)}
                title={o.label}
                className="tr-check"
                onClick={() => toggle(o.value)}
              >
                <Box on={on.has(o.value)} />
                <span>{o.label}</span>
              </button>
            ))}
            {!shown.length && <span className="tr-note" style={{ padding: '6px 8px' }}>{t('ms.noMatch')}</span>}
          </div>
          <div className="tr-ms__foot">
            <span>{t('ms.nOfAll', { n: value.length, all: options.length })}</span>
            <button type="button" className="tr-btn" onClick={() => setOpen(false)}>
              {t('common.done')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Dates (company time) ─────────────────────────────────────────────
const dayFmt = zoned('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' });
/** YYYY-MM-DD of an ISO time in the company's zone. */
export const dayOf = (iso?: string | null) => (iso ? dayFmt.format(new Date(iso)) : '');
export const today = () => dayFmt.format(new Date());
export const addDays = (day: string, n: number) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const timeFmt = zoned('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true });
// Dates "23 Oct 2026" everywhere (the one date look, 9 Dec 2026; messages showed no year before).
const when = (iso: string) =>
  `${fmtDate(iso)}, ${timeFmt
    .format(new Date(iso))
    .replace(' am', tt('time.am'))
    .replace(' pm', tt('time.pm'))}`;
/** "23 Oct 2026, 11:40 AM" (messages). */
export const whenShort = (iso?: string | null) => (iso ? when(iso) : '—');
/** "23 Oct 2026, 11:40 AM" (details). */
export const whenLong = (iso?: string | null) => (iso ? when(iso) : '—');
/** "10m ago", "2h ago", "3d ago", "2w ago". */
export function ago(iso?: string | null) {
  const t = iso ? Date.parse(iso) : NaN;
  if (isNaN(t)) return '';
  const m = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (m < 1) return tt('ago.now');
  if (m < 60) return tt('ago.m', { n: m });
  const h = Math.floor(m / 60);
  if (h < 24) return tt('ago.h', { n: h });
  const d = Math.floor(h / 24);
  return d < 14 ? tt('ago.d', { n: d }) : tt('ago.w', { n: Math.floor(d / 7) });
}
export const dayText = (day: string) => {
  const [y, m, d] = day.split('-');
  return y ? dateText(Number(y), Number(m), Number(d)) : '';
};

export type DateMode = 'any' | 'today' | 'yesterday' | 'custom';
export interface DateRange {
  mode: DateMode;
  from: string;
  to: string;
}
export const ANY_DATE: DateRange = { mode: 'any', from: '', to: '' };
/** The [from, to] days a date choice means ('' = open). */
export function rangeOf(r: DateRange): [string, string] {
  if (r.mode === 'today') return [today(), today()];
  if (r.mode === 'yesterday') {
    const y = addDays(today(), -1);
    return [y, y];
  }
  if (r.mode === 'custom') return [r.from, r.to || r.from];
  return ['', ''];
}

/** Created / Updated date: Any · Today · Yesterday · Custom, and the range field with its calendar. */
export function DateFilter({
  icon,
  title,
  value,
  onChange,
}: {
  icon: string;
  title: string;
  value: DateRange;
  onChange: (r: DateRange) => void;
}) {
  const t = useT(NS);
  const [open, setOpen] = useState(false);
  const [from, to] = rangeOf(value);
  const text =
    value.mode === 'any'
      ? t('date.anyTime')
      : value.mode === 'custom' && !value.from
        ? t('date.selectRange')
        : from === to
          ? dayText(from)
          : `${dayText(from)} – ${dayText(to)}`;
  const box = useOutside(open, () => setOpen(false));
  return (
    <div className="tr-fdate">
      <div className="tr-fdate__head">
        <span className="tr-ficon">
          <RIcon name={icon} size={14} />
        </span>
        <span className="tr-flabel">{title}</span>
        <div className="tr-radios" role="radiogroup" aria-label={title}>
          {(
            [
              ['any', t('date.any')],
              ['today', t('date.today')],
              ['yesterday', t('date.yesterday')],
              ['custom', t('date.custom')],
            ] as [DateMode, string][]
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={value.mode === m}
              className={`tr-radio${value.mode === m ? ' is-on' : ''}`}
              onClick={() => {
                onChange(m === 'custom' ? { mode: m, from: value.from, to: value.to } : { mode: m, from: '', to: '' });
                setOpen(m === 'custom');
              }}
            >
              <i />
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="tr-range" ref={box}>
        <span>{t('date.range')}</span>
        <button
          type="button"
          className="tr-range__btn"
          disabled={value.mode !== 'custom'}
          aria-label={t('date.selectAria', { title: title.toLowerCase() })}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          <RIcon name="calendar" size={13} />
          <span>{text}</span>
          <RIcon name="chev" size={14} />
        </button>
        {open && value.mode === 'custom' && (
          <RangeCalendar
            from={value.from}
            to={value.to}
            onDone={(f, t) => {
              onChange({ mode: 'custom', from: f, to: t });
              setOpen(false);
            }}
          />
        )}
      </div>
    </div>
  );
}

function RangeCalendar({
  from: from0,
  to: to0,
  onDone,
}: {
  from: string;
  to: string;
  onDone: (from: string, to: string) => void;
}) {
  const t = useT(NS);
  const [from, setFrom] = useState(from0);
  const [to, setTo] = useState(to0);
  const now = today();
  const [month, setMonth] = useState((from0 || now).slice(0, 7));
  const days = useMemo(() => {
    const first = new Date(`${month}-01T12:00:00Z`);
    const start = addDays(`${month}-01`, -first.getUTCDay());
    return Array.from({ length: 42 }, (_, i) => addDays(start, i));
  }, [month]);
  const shift = (n: number) => {
    const d = new Date(`${month}-15T12:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() + n);
    setMonth(d.toISOString().slice(0, 7));
  };
  const pick = (d: string) => {
    if (!from || to || d < from) {
      setFrom(d);
      setTo('');
    } else setTo(d);
  };
  const end = to || from;
  const [y, m] = month.split('-');
  return (
    <div className="tr-cal" role="dialog" aria-label={t('date.range')}>
      <div className="tr-cal__ends">
        <div className={`tr-cal__end${!from || to ? ' is-active' : ''}`}>
          <span>{t('date.from')}</span>
          <b>{from ? dayText(from) : t('date.start')}</b>
        </div>
        <div className={`tr-cal__end${from && !to ? ' is-active' : ''}`}>
          <span>{t('date.to')}</span>
          <b>{to ? dayText(to) : t('date.end')}</b>
        </div>
      </div>
      <div className="tr-cal__month">
        <div className="tr-cal__nav">
          <button type="button" aria-label={t('date.prev')} onClick={() => shift(-1)}>
            <RIcon name="left" size={14} />
          </button>
          <span>
            {monthShort(Number(m))} {y}
          </span>
          <button type="button" aria-label={t('date.next')} onClick={() => shift(1)} disabled={month >= now.slice(0, 7)}>
            <RIcon name="right" size={14} />
          </button>
        </div>
        <div className="tr-cal__days">
          {['su', 'mo', 'tu', 'we', 'th', 'fr', 'sa'].map((d) => (
            <span key={d} className="tr-cal__dow">
              {t(`date.${d}`)}
            </span>
          ))}
          {days.map((d) => {
            const band = from && end && d >= from && d <= end;
            return (
              <div
                key={d}
                className={`tr-cal__cell${band ? ' is-band' : ''}${d === from ? ' is-start' : ''}${d === end ? ' is-end' : ''}`}
              >
                <button
                  type="button"
                  className={`tr-cal__day${d.slice(0, 7) !== month ? ' is-other' : ''}${d === now ? ' is-today' : ''}${d === from || d === to ? ' is-pick' : ''}`}
                  disabled={d > now}
                  onClick={() => pick(d)}
                >
                  {Number(d.slice(8))}
                </button>
              </div>
            );
          })}
        </div>
      </div>
      <div className="tr-cal__foot">
        <span>
          {!from
            ? t('date.pickFirst')
            : !to
              ? t('date.pickLast')
              : `${dayText(from)} – ${dayText(to)}`}
        </span>
        <button
          type="button"
          className="tr-btn tr-btn--ghost"
          onClick={() => {
            setFrom('');
            setTo('');
          }}
        >
          {t('common.clear')}
        </button>
        <button type="button" className="tr-btn" disabled={!from} onClick={() => onDone(from, to || from)}>
          {t('common.done')}
        </button>
      </div>
    </div>
  );
}

export function Kv({ label, children, late }: { label: string; children: ReactNode; late?: boolean }) {
  return (
    <div className="tr-kv">
      <span>{label}</span>
      <b className={late ? 'is-late' : undefined}>{children}</b>
    </div>
  );
}

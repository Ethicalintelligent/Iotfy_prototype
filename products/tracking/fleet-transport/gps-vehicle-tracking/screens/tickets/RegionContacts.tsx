// Regional support contacts (16 Dec 2026, the brief #1 / #4): India and Saudi Arabia, each with its
// phone (Call Support, tel: link), email (Email Support, Gmail compose with a mailto: fallback), time
// zone, weekly schedule (open / close per day, weekly off days) and dated exceptions. Data from
// gps.support_contacts (core 047), edited by the Company Admin in Support Tickets › Settings. Demo rows
// carry a Demo tag until the real values are entered.
import { useState } from 'react';
import type { SupportContactsRow } from '@iotify/data';
import { activeLanguage, useT } from '@iotify/ui';
import { NS } from './locales';
import { ScIcon } from './SupportCentre';
import { Dropdown } from './ref-ui';
import { composeEmail, gmailComposeUrl } from '../shared/eitSupport';

type Contact = SupportContactsRow;
type Day = { open?: string; close?: string; closed?: boolean };
type Exception = NonNullable<Contact['exceptions']>[number];

export const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
type DayKey = (typeof DAY_KEYS)[number];
/** The week as each region reads it: Saudi Arabia from Sunday, India from Monday. */
export const weekOrder = (region: string): DayKey[] =>
  region === 'SA' ? ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] : [...DAY_KEYS];

export const REGIONS: { region: 'IN' | 'SA'; label: string; tz: string }[] = [
  { region: 'IN', label: 'India', tz: 'Asia/Kolkata' },
  { region: 'SA', label: 'Saudi Arabia', tz: 'Asia/Riyadh' },
];
export const TIME_ZONES = ['Asia/Kolkata', 'Asia/Riyadh', 'Asia/Dubai', 'UTC'];

const lang = () => (activeLanguage() === 'ar' ? 'ar' : 'en-GB');
// 5 Jan 2026 was a Monday: day names in the language shown
const dayName = (k: DayKey, long = false) =>
  new Intl.DateTimeFormat(lang(), { weekday: long ? 'long' : 'short', timeZone: 'UTC' }).format(
    new Date(Date.UTC(2026, 0, 5 + DAY_KEYS.indexOf(k))),
  );
const dayOf = (c: Contact, k: DayKey): Day => (c.week?.[k] as Day | undefined) ?? { closed: true };
const isOpenDay = (d: Day) => !d.closed && !!d.open && !!d.close;

/** "GMT+5:30" for a time zone (now). */
export function tzOffset(tz: string): string {
  try {
    const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'shortOffset' })
      .formatToParts(new Date())
      .find((x) => x.type === 'timeZoneName');
    return p?.value ?? '';
  } catch {
    return '';
  }
}

/** The region's weekday now (its own time zone). */
function todayKey(c: Contact): DayKey | null {
  try {
    return new Intl.DateTimeFormat('en-US', { timeZone: c.time_zone || 'UTC', weekday: 'short' })
      .format(new Date())
      .toLowerCase()
      .slice(0, 3) as DayKey;
  } catch {
    return null;
  }
}
/** The region's local time now ("21:40"). */
function localNow(c: Contact): string {
  try {
    return new Intl.DateTimeFormat('en-GB', { timeZone: c.time_zone || 'UTC', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
  } catch {
    return '';
  }
}

/** Is the region open right now (its own time zone, exceptions first)? */
export function openNow(c: Contact): boolean | null {
  try {
    const tz = c.time_zone || 'UTC';
    const now = new Date();
    const date = new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(now); // yyyy-mm-dd
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);
    const get = (t: string) => parts.find((x) => x.type === t)?.value ?? '';
    const hm = `${get('hour')}:${get('minute')}`;
    const ex = (c.exceptions ?? []).find((e) => e.date === date);
    const d: Day = ex ?? dayOf(c, get('weekday').toLowerCase().slice(0, 3) as DayKey);
    if (!isOpenDay(d)) return false;
    return hm >= d.open! && hm < d.close!;
  } catch {
    return null;
  }
}

/** The week as lines: consecutive days with the same hours together ("Mon – Fri 09:00 – 18:00"),
 *  then the weekly off days. */
export function scheduleLines(c: Contact): { days: string; hours: string }[] {
  const order = weekOrder(c.region);
  const out: { days: string; hours: string }[] = [];
  let i = 0;
  while (i < order.length) {
    const d = dayOf(c, order[i]!);
    if (!isOpenDay(d)) {
      i++;
      continue;
    }
    let j = i;
    while (j + 1 < order.length) {
      const n = dayOf(c, order[j + 1]!);
      if (!isOpenDay(n) || n.open !== d.open || n.close !== d.close) break;
      j++;
    }
    out.push({
      days: i === j ? dayName(order[i]!) : `${dayName(order[i]!)} – ${dayName(order[j]!)}`,
      hours: `${d.open} – ${d.close}`,
    });
    i = j + 1;
  }
  return out;
}
const offDays = (c: Contact) =>
  weekOrder(c.region)
    .filter((k) => !isOpenDay(dayOf(c, k)))
    .map((k) => dayName(k));
const exDate = (iso: string) =>
  new Intl.DateTimeFormat(lang(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${iso}T00:00:00Z`),
  );

/** Call Support / Email Support: one card per region. */
/** The region the pop-up starts on: the first one open now, else the first one. */
export const defaultRegion = (contacts: Contact[]) =>
  (contacts.find((c) => openNow(c)) ?? contacts[0])?.region ?? null;

/** 17 Dec 2026, Heeba: the Call / Email pop-up shows one region at a time, picked here
 *  (flag code, name and an open dot), with one call / email button in the footer. */
export function RegionTabs({
  contacts,
  value,
  onPick,
}: {
  contacts: Contact[];
  value: string | null;
  onPick: (region: string) => void;
}) {
  const tx = useT(NS);
  if (contacts.length < 2) return null;
  return (
    <div className="sc-regtabs" role="tablist" aria-label={tx('contacts.pickRegion')}>
      {contacts.map((c) => {
        const open = openNow(c);
        const on = c.region === value;
        return (
          <button
            key={c.region}
            type="button"
            role="tab"
            aria-selected={on}
            className={`sc-regtab${on ? ' is-on' : ''}`}
            onClick={() => onPick(c.region)}
          >
            <span className="sc-regtab__flag" aria-hidden="true">{c.region}</span>
            {tx(`contacts.region.${c.region}`)}
            {open != null && (
              <span
                className={`sc-regtab__dot${open ? ' is-open' : ''}`}
                title={tx(open ? 'contacts.openNow' : 'contacts.closedNow')}
                aria-label={tx(open ? 'contacts.openNow' : 'contacts.closedNow')}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

/** 17 Dec 2026, Heeba: the pop-up's one main button, for the picked region: "Call India" dials its
 *  number (tel:), "Email India" opens Gmail with its address (mailto: fallback). Disabled when the
 *  region has no number / address yet. */
export function RegionAction({
  kind,
  contact,
  compact = false,
}: {
  kind: 'call' | 'email';
  contact?: Contact | null;
  /** Service Desk brief (20 Dec 2026): a small "Call" / "Write email" button inside each region section. */
  compact?: boolean;
}) {
  const tx = useT(NS);
  const value = contact ? (kind === 'call' ? contact.phone : contact.email) : '';
  const name = contact ? tx(`contacts.region.${contact.region}`) : '';
  const label = compact
    ? tx(kind === 'call' ? 'contacts.call' : 'contacts.write')
    : tx(kind === 'call' ? 'contacts.callRegion' : 'contacts.emailRegion', { r: name });
  const cls = compact ? 'tr-btn sc-rs__cta' : 'tr-btn tr-btn--lg sc-regcta';
  if (!value)
    return (
      <button type="button" className={cls} disabled title={tx('contacts.notSet')}>
        <ScIcon name={kind === 'call' ? 'phone' : 'mail'} size={compact ? 13 : 15} />
        {label}
      </button>
    );
  return kind === 'call' ? (
    <a
      className={cls}
      href={`tel:${value.replace(/[^+0-9]/g, '')}`}
      title={`${tx('contacts.callTitle')}: ${value}`}
    >
      <ScIcon name="phone" size={compact ? 13 : 15} />
      {label}
    </a>
  ) : (
    <a
      className={cls}
      href={gmailComposeUrl(value)}
      target="_blank"
      rel="noopener noreferrer"
      title={`${tx('sc.emailTitle')}: ${value}`}
      onClick={(e) => {
        e.preventDefault();
        composeEmail(value);
      }}
    >
      <ScIcon name="mail" size={compact ? 13 : 15} />
      {label}
    </a>
  );
}

/** The region's week as simple rows (Service Desk brief, 20 Dec 2026): consecutive days with the
 *  same state and hours together, in the region's own week order ("Monday – Friday · Working ·
 *  09:00 – 18:00", "Saturday – Sunday · Off"). Read from the configured schedule, nothing fixed. */
export function weekGroups(c: Contact): { days: string; on: boolean; hours: string }[] {
  const order = weekOrder(c.region);
  const out: { days: string; on: boolean; hours: string }[] = [];
  const keyOf = (d: Day) => (isOpenDay(d) ? `${d.open}-${d.close}` : 'off');
  let i = 0;
  while (i < order.length) {
    const d = dayOf(c, order[i]!);
    const k = keyOf(d);
    let j = i;
    while (j + 1 < order.length && keyOf(dayOf(c, order[j + 1]!)) === k) j++;
    out.push({
      days: i === j ? dayName(order[i]!, true) : `${dayName(order[i]!, true)} – ${dayName(order[j]!, true)}`,
      on: k !== 'off',
      hours: k !== 'off' ? `${d.open} – ${d.close}` : '',
    });
    i = j + 1;
  }
  return out;
}

/** Call / Email Support (Service Desk brief, 20 Dec 2026): India and Saudi Arabia both shown, one
 *  compact section each (no region switch). Call: phone with Call (tel:), weekly working / off days
 *  and operating hours. Email: address with Write email (Gmail, mailto: fallback); no schedule. */
export function RegionSummary({ kind, contacts }: { kind: 'call' | 'email'; contacts: Contact[] }) {
  const tx = useT(NS);
  if (!contacts.length)
    return (
      <section className="tr-sec sc-reg">
        <p className="sc-reg__empty">{tx('contacts.none')}</p>
      </section>
    );
  // 21 Dec 2026, Heeba: the regions side by side (one column each), not one under the other
  return (
    <div className="sc-rs-cols">
      {contacts.map((c) => {
        const value = kind === 'call' ? c.phone : c.email;
        const open = openNow(c);
        return (
          <section key={c.region} className={`tr-sec sc-rs sc-rs--${kind}`} aria-label={tx(`contacts.region.${c.region}`)}>
            <div className="sc-rs__head">
              <span className="sc-reg__flag" aria-hidden="true">
                {c.region}
              </span>
              <span className="sc-rs__name">{tx(`contacts.region.${c.region}`)}</span>
              {c.demo && (
                <span className="tr-demo" title={tx('contacts.demoTitle')}>
                  {tx('mail.demo')}
                </span>
              )}
              {kind === 'call' && open != null && (
                <span className={`sc-reg__now${open ? ' is-open' : ''}`}>
                  {tx(open ? 'contacts.openNow' : 'contacts.closedNow')}
                </span>
              )}
            </div>
            <div className="sc-rs__contact">
              <span className="sc-rs__ico" aria-hidden="true">
                <ScIcon name={kind === 'call' ? 'phone' : 'mail'} size={14} />
              </span>
              {value ? (
                <b className="sc-rs__val" dir="ltr" title={value}>{value}</b>
              ) : (
                <span className="sc-reg__unset">{tx('contacts.notSet')}</span>
              )}
              <RegionAction kind={kind} contact={c} compact />
            </div>
            {kind === 'call' && (
              <div className="sc-rs__week" role="list" aria-label={tx('contacts.weeklySchedule')}>
                <div className="sc-rs__whead">
                  <span>{tx('contacts.weeklySchedule')}</span>
                  <span dir="ltr">{tx('contacts.hoursTz', { tz: tzOffset(c.time_zone || 'UTC') })}</span>
                </div>
                {weekGroups(c).map((g) => (
                  <div key={g.days} role="listitem" className={`sc-rs__row${g.on ? ' is-on' : ' is-off'}`}>
                    <span className="sc-rs__days">{g.days}</span>
                    <span className="sc-rs__state">{tx(g.on ? 'contacts.working' : 'contacts.off')}</span>
                    <span className="sc-rs__hours" dir="ltr">{g.on ? g.hours : '—'}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

export function RegionCards({
  kind,
  contacts,
  region,
}: {
  kind: 'call' | 'email';
  contacts: Contact[];
  /** Only this region (the pop-up's region picker); all regions when not given. */
  region?: string | null;
}) {
  const tx = useT(NS);
  if (!contacts.length)
    return (
      <section className="tr-sec sc-reg">
        <p className="sc-reg__empty">{tx('contacts.none')}</p>
      </section>
    );
  const shown = region ? contacts.filter((c) => c.region === region) : contacts;
  return (
    <>
      {shown.map((c) => {
        const value = kind === 'call' ? c.phone : c.email;
        const open = openNow(c);
        const ex = [...(c.exceptions ?? [])].sort((a, b) => a.date.localeCompare(b.date));
        return (
          <section key={c.region} className="tr-sec sc-reg" aria-label={c.label}>
            <div className="tr-sec__head sc-reg__head">
              <span className="sc-reg__flag" aria-hidden="true">
                {c.region}
              </span>
              <span className="sc-reg__name">{tx(`contacts.region.${c.region}`)}</span>
              {c.demo && (
                <span className="tr-demo" title={tx('contacts.demoTitle')}>
                  {tx('mail.demo')}
                </span>
              )}
              {open != null && (
                <span className={`sc-reg__now${open ? ' is-open' : ''}`}>
                  {tx(open ? 'contacts.openNow' : 'contacts.closedNow')}
                </span>
              )}
            </div>
            {/* 17 Dec 2026, Heeba ("still very raw"): contact tile with its action, the week as 7 day tiles
                (hours or Off, today ringed), holidays as chips, time zone with the local time now. */}
            <div className="sc-reg__main">
              <span className="sc-reg__ico">
                <ScIcon name={kind === 'call' ? 'phone' : 'mail'} size={16} />
              </span>
              <span className="sc-reg__who">
                <small>{tx(kind === 'call' ? 'contacts.phone' : 'contacts.email')}</small>
                {value ? (
                  <b className="sc-reg__val" dir="ltr">{value}</b>
                ) : (
                  <span className="sc-reg__unset">{tx('contacts.notSet')}</span>
                )}
              </span>
              {/* 17 Dec 2026, Heeba: the call / email action is the pop-up's footer button (RegionAction) */}
            </div>
            <div className="sc-reg__week" role="list" aria-label={tx('contacts.hours')}>
              {weekOrder(c.region).map((k) => {
                const d = dayOf(c, k);
                const on = isOpenDay(d);
                const isToday = k === todayKey(c);
                return (
                  <span
                    key={k}
                    role="listitem"
                    className={`sc-reg__day${on ? ' is-open' : ' is-off'}${isToday ? ' is-today' : ''}`}
                    title={`${dayName(k, true)}: ${on ? `${d.open} – ${d.close}` : tx('contacts.off')}${isToday ? ` · ${tx('contacts.today')}` : ''}`}
                  >
                    <b>{dayName(k)}</b>
                    {on ? (
                      // 17 Dec 2026, Heeba: the hours on one line
                      <small dir="ltr">{`${d.open}–${d.close}`}</small>
                    ) : (
                      <small>{tx('contacts.off')}</small>
                    )}
                  </span>
                );
              })}
            </div>
            <div className="sc-reg__rows">
              <div className="sc-reg__row">
                <span className="sc-reg__rico" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></svg>
                </span>
                <span className="sc-reg__rlbl">{tx('contacts.exceptions')}</span>
                <span className="sc-reg__chips">
                  {ex.length
                    ? ex.map((e) => (
                        <span key={e.date} className="sc-reg__chip">
                          <b>{exDate(e.date)}</b>
                          {e.note ? ` · ${e.note}` : ''}
                          {' · '}
                          {e.closed || !e.open ? tx('contacts.closed') : <span dir="ltr">{`${e.open} – ${e.close}`}</span>}
                        </span>
                      ))
                    : <span className="sc-reg__none">{tx('contacts.noExceptions')}</span>}
                </span>
              </div>
              <div className="sc-reg__row">
                <span className="sc-reg__rico" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></svg>
                </span>
                <span className="sc-reg__rlbl">{tx('contacts.timeZone')}</span>
                <span className="sc-reg__tz" dir="ltr">
                  {c.time_zone} · {tzOffset(c.time_zone || 'UTC')}
                  {localNow(c) && <em>{tx('contacts.localNow', { t: localNow(c) })}</em>}
                </span>
              </div>
            </div>
          </section>
        );
      })}
    </>
  );
}

/** A blank region (no row saved yet): closed every day. */
export const blankContact = (region: 'IN' | 'SA'): Contact => {
  const r = REGIONS.find((x) => x.region === region)!;
  return { company_id: 0, region, label: r.label, phone: '', email: '', time_zone: r.tz, week: {}, exceptions: [], demo: false };
};

/** Problems with a region's values (shown before saving), or null. */
export function contactProblem(c: Contact, t: (k: string, o?: Record<string, unknown>) => string): string | null {
  const name = t(`contacts.region.${c.region}`);
  if (c.phone && !/^\+?[0-9 ()-]{4,30}$/.test(c.phone)) return t('contacts.badPhone', { region: name });
  if (c.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.email)) return t('contacts.badEmail', { region: name });
  for (const k of DAY_KEYS) {
    const d = dayOf(c, k);
    if (!d.closed && (!d.open || !d.close || d.open >= d.close))
      return t('contacts.badDay', { region: name, day: dayName(k, true) });
  }
  for (const e of c.exceptions ?? []) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date)) return t('contacts.badExDate', { region: name });
    if (!e.closed && (!e.open || !e.close || e.open >= e.close))
      return t('contacts.badExHours', { region: name, date: e.date });
  }
  return null;
}

/** Settings: one region's card, editable while the Settings form is in Edit. */
export function RegionEditor({
  value,
  onChange,
  disabled,
  part = 'all',
}: {
  value: Contact;
  onChange: (c: Contact) => void;
  disabled: boolean;
  /** 20 Dec 2026, Heeba (Settings as the pop-ups show them): 'call' = phone, time zone, weekly schedule
   *  and exceptions (Call Support); 'email' = the address only (Email Support). */
  part?: 'all' | 'call' | 'email';
}) {
  const call = part !== 'email';
  const mail = part !== 'call';
  const tx = useT(NS);
  const c = value;
  const set = (patch: Partial<Contact>) => onChange({ ...c, ...patch, demo: false });
  const setDay = (k: DayKey, d: Day) => set({ week: { ...(c.week ?? {}), [k]: d } });
  const ex = c.exceptions ?? [];
  const setEx = (i: number, e: Exception) => set({ exceptions: ex.map((x, j) => (j === i ? e : x)) });
  const [newDate, setNewDate] = useState('');
  return (
    <section className={`tr-scard sc-rege is-${part}`}>
      <div className="tr-scard__head">
        <span className="sc-reg__flag" aria-hidden="true">
          {c.region}
        </span>
        {tx(`contacts.region.${c.region}`)}
        {c.demo && (
          <span className="tr-demo" title={tx('contacts.demoTitle')}>
            {tx('mail.demo')}
          </span>
        )}
      </div>
      <div className="sc-rege__grid">
        {call && (
        <label className="tr-sfield">
          <span className="tr-slbl">{tx('contacts.phone')}</span>
          <span className="tr-sin-wrap">
            <input
              className="tr-sin tr-sin--text"
              type="tel"
              dir="ltr"
              maxLength={30}
              placeholder={tx('settings.phonePh')}
              value={c.phone ?? ''}
              disabled={disabled}
              onChange={(e) => set({ phone: e.target.value })}
            />
          </span>
        </label>
        )}
        {mail && (
        <label className="tr-sfield">
          <span className="tr-slbl">{tx('contacts.email')}</span>
          <span className="tr-sin-wrap">
            <input
              className="tr-sin tr-sin--text"
              type="email"
              dir="ltr"
              maxLength={120}
              placeholder="support@company.com"
              value={c.email ?? ''}
              disabled={disabled}
              onChange={(e) => set({ email: e.target.value })}
            />
          </span>
        </label>
        )}
        {call && (
        <label className="tr-sfield">
          <span className="tr-slbl">{tx('contacts.timeZone')}</span>
          <span className="tr-sin-wrap">
            <Dropdown
              className="tr-dd--sin sc-rege__tz"
              value={c.time_zone ?? ''}
              label={tx('contacts.timeZone')}
              placeholder={tx('contacts.timeZone')}
              disabled={disabled}
              options={[...new Set([c.time_zone || '', ...TIME_ZONES])]
                .filter(Boolean)
                .map((z) => ({ value: z, label: `${z} (${tzOffset(z)})` }))}
              onChange={(v) => set({ time_zone: v })}
            />
          </span>
        </label>
        )}
      </div>
      {call && (
      <>
      <div className="sc-rege__week" role="group" aria-label={tx('contacts.hours')}>
        {weekOrder(c.region).map((k) => {
          const d = dayOf(c, k);
          const on = !d.closed;
          return (
            <div key={k} className={`sc-rege__day${on ? '' : ' is-off'}`}>
              <label className="sc-rege__chk">
                <input
                  type="checkbox"
                  checked={on}
                  disabled={disabled}
                  onChange={(e) =>
                    setDay(k, e.target.checked ? { open: d.open || '09:00', close: d.close || '18:00' } : { closed: true })
                  }
                />
                <span>{dayName(k)}</span>
              </label>
              {on ? (
                <span className="sc-rege__times" dir="ltr">
                  <input
                    type="time"
                    value={d.open ?? ''}
                    disabled={disabled}
                    aria-label={`${dayName(k, true)} ${tx('contacts.opens')}`}
                    onChange={(e) => setDay(k, { ...d, open: e.target.value })}
                  />
                  <span>–</span>
                  <input
                    type="time"
                    value={d.close ?? ''}
                    disabled={disabled}
                    aria-label={`${dayName(k, true)} ${tx('contacts.closes')}`}
                    onChange={(e) => setDay(k, { ...d, close: e.target.value })}
                  />
                </span>
              ) : (
                <span className="sc-rege__offtxt">{tx('contacts.weeklyOffDay')}</span>
              )}
            </div>
          );
        })}
      </div>
      <div className="sc-rege__ex">
        <span className="tr-slbl">{tx('contacts.exceptions')}</span>
        {ex.map((e, i) => (
          <div key={`${e.date}-${i}`} className="sc-rege__exrow">
            <input
              type="date"
              value={e.date}
              disabled={disabled}
              aria-label={tx('contacts.exDate')}
              onChange={(ev) => setEx(i, { ...e, date: ev.target.value })}
            />
            <label className="sc-rege__chk">
              <input
                type="checkbox"
                checked={!!e.closed}
                disabled={disabled}
                onChange={(ev) =>
                  setEx(i, ev.target.checked ? { date: e.date, closed: true, note: e.note } : { date: e.date, open: '09:00', close: '13:00', note: e.note })
                }
              />
              <span>{tx('contacts.closed')}</span>
            </label>
            {!e.closed && (
              <span className="sc-rege__times" dir="ltr">
                <input type="time" value={e.open ?? ''} disabled={disabled} aria-label={tx('contacts.opens')} onChange={(ev) => setEx(i, { ...e, open: ev.target.value })} />
                <span>–</span>
                <input type="time" value={e.close ?? ''} disabled={disabled} aria-label={tx('contacts.closes')} onChange={(ev) => setEx(i, { ...e, close: ev.target.value })} />
              </span>
            )}
            <input
              className="sc-rege__note"
              type="text"
              maxLength={60}
              placeholder={tx('contacts.notePh')}
              value={e.note ?? ''}
              disabled={disabled}
              onChange={(ev) => setEx(i, { ...e, note: ev.target.value })}
            />
            {!disabled && (
              <button
                type="button"
                className="sc-rege__rm"
                title={tx('contacts.remove')}
                aria-label={tx('contacts.remove')}
                onClick={() => set({ exceptions: ex.filter((_, j) => j !== i) })}
              >
                <ScIcon name="x" size={12} stroke={2.2} />
              </button>
            )}
          </div>
        ))}
        {!ex.length && disabled && <span className="sc-rege__offtxt">{tx('contacts.noExceptions')}</span>}
        {!disabled && (
          <div className="sc-rege__exadd">
            <input type="date" value={newDate} aria-label={tx('contacts.exDate')} onChange={(e) => setNewDate(e.target.value)} />
            <button
              type="button"
              className="tr-btn tr-btn--ghost"
              disabled={!newDate || ex.length >= 20}
              onClick={() => {
                set({ exceptions: [...ex, { date: newDate, closed: true }] });
                setNewDate('');
              }}
            >
              {tx('contacts.addException')}
            </button>
          </div>
        )}
      </div>
      </>
      )}
    </section>
  );
}

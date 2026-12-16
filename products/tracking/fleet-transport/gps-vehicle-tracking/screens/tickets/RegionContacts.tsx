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

/** Is the region open right now (its own time zone, exceptions first)? */
function openNow(c: Contact): boolean | null {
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
export function RegionCards({ kind, contacts }: { kind: 'call' | 'email'; contacts: Contact[] }) {
  const tx = useT(NS);
  if (!contacts.length)
    return (
      <section className="tr-sec sc-reg">
        <p className="sc-reg__empty">{tx('contacts.none')}</p>
      </section>
    );
  return (
    <>
      {contacts.map((c) => {
        const value = kind === 'call' ? c.phone : c.email;
        const open = openNow(c);
        const lines = scheduleLines(c);
        const off = offDays(c);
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
            <div className="sc-reg__main">
              <span className="sc-reg__ico">
                <ScIcon name={kind === 'call' ? 'phone' : 'mail'} size={15} />
              </span>
              <span className="sc-reg__lbl">{tx(kind === 'call' ? 'contacts.phone' : 'contacts.email')}</span>
              {value ? (
                kind === 'call' ? (
                  <a className="sc-reg__val" dir="ltr" href={`tel:${value.replace(/[^+0-9]/g, '')}`} title={tx('contacts.callTitle')}>
                    {value}
                  </a>
                ) : (
                  <a
                    className="sc-reg__val"
                    dir="ltr"
                    href={gmailComposeUrl(value)}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={tx('sc.emailTitle')}
                    onClick={(e) => {
                      e.preventDefault();
                      composeEmail(value);
                    }}
                  >
                    {value}
                  </a>
                )
              ) : (
                <span className="sc-reg__unset">{tx('contacts.notSet')}</span>
              )}
            </div>
            <dl className="sc-reg__sched">
              <dt>{tx('contacts.hours')}</dt>
              <dd>
                {lines.length
                  ? lines.map((l) => (
                      <span key={l.days} className="sc-reg__line">
                        <b>{l.days}</b>
                        <span dir="ltr">{l.hours}</span>
                      </span>
                    ))
                  : tx('contacts.noHours')}
              </dd>
              <dt>{tx('contacts.weeklyOff')}</dt>
              <dd>{off.length ? off.join(', ') : tx('contacts.noOff')}</dd>
              <dt>{tx('contacts.exceptions')}</dt>
              <dd>
                {ex.length
                  ? ex.map((e) => (
                      <span key={e.date} className="sc-reg__line">
                        <b>{exDate(e.date)}</b>
                        <span>
                          {e.closed || !e.open ? tx('contacts.closed') : <span dir="ltr">{`${e.open} – ${e.close}`}</span>}
                          {e.note ? ` · ${e.note}` : ''}
                        </span>
                      </span>
                    ))
                  : tx('contacts.noExceptions')}
              </dd>
              <dt>{tx('contacts.timeZone')}</dt>
              <dd dir="ltr" className="sc-reg__tz">
                {c.time_zone} {tzOffset(c.time_zone || 'UTC') && `(${tzOffset(c.time_zone || 'UTC')})`}
              </dd>
            </dl>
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
}: {
  value: Contact;
  onChange: (c: Contact) => void;
  disabled: boolean;
}) {
  const tx = useT(NS);
  const c = value;
  const set = (patch: Partial<Contact>) => onChange({ ...c, ...patch, demo: false });
  const setDay = (k: DayKey, d: Day) => set({ week: { ...(c.week ?? {}), [k]: d } });
  const ex = c.exceptions ?? [];
  const setEx = (i: number, e: Exception) => set({ exceptions: ex.map((x, j) => (j === i ? e : x)) });
  const [newDate, setNewDate] = useState('');
  return (
    <section className="tr-scard sc-rege">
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
      </div>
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
    </section>
  );
}

// IT-0036. The Add / Edit Alert form's people and escalation, as in the original (`uQ` initial
// recipients, `h7` directory picker, `A7` new external contact, `mQ` escalation view with its
// `dQ` levels, conditions, checks and "What happens", `iQ` checks, `QK` default levels).
import { useState, type ReactNode } from 'react';
import { Icon } from '../../smart-track/kit';
import { Check, Select } from '../ui';
import { FUEL_ALERTS } from './fuelAlerts';
import { activeLanguage } from '@iotify/ui';
import { catText, ta } from './locales';

export const CHANNELS = ['PUSH', 'EMAIL', 'SMS'] as const;
export type Channel = (typeof CHANNELS)[number];
export const CHANNEL_LABEL: Record<string, string> = { PUSH: 'Push', EMAIL: 'Email', SMS: 'SMS' };
/** A channel's name as shown (the ids stay as stored). */
const chText = (c: string) => ta(`channel.${c}`, { defaultValue: CHANNEL_LABEL[c] ?? c });
const MAX_LEVELS = 5;
const MAX_CONDITIONS = 3;
export const OCCURRENCE_HOURS = 24;
const MAX_CONTACTS = 10;

export interface Contact {
  name: string;
  email?: string | null;
  mobile?: string | null;
  organisation?: string | null;
}
export interface Person {
  id: string;
  name: string;
  email?: string | null;
  mobile?: string | null;
  active: boolean;
}
export interface Recipient {
  userId?: string | null;
  contact?: Contact | null;
  channels?: string[];
}
export interface Condition {
  type: string;
  value: number | null;
}
export interface Level {
  enabled: boolean;
  conditions: Condition[];
  recipients: Recipient[];
  channels: string[];
  /** 21 Dec 2026, Heeba: when any one condition of this level is hit, a support ticket is raised
   *  automatically for the alert (one ticket per alert; the Alerts page creates it). */
  ticket?: boolean;
}
export interface Escalation {
  enabled: boolean;
  occurrenceHours: number;
  levels: Level[];
}
export const NO_ESCALATION: Escalation = {
  enabled: false,
  occurrenceHours: OCCURRENCE_HOURS,
  levels: [],
};
export interface People {
  users: Person[];
  contacts: Contact[];
  loading: boolean;
}
/** What the escalation checks need to know about the alert (original `F`). */
export interface AlertCtx {
  code: string;
  base: number | null;
  unit: string;
  users: Person[];
}

/* ------------------------------------------------------------------ rules */

const THRESHOLDS: Record<string, { key: string; label: string; up: boolean }> = {
  OVERSPEED: { key: 'speedLimit', label: 'Speed', up: true },
  LOW_BATTERY: { key: 'battLevel', label: 'Battery level', up: false },
  // IT-0088: Fuel Max / Min step on their threshold (the fuel design's `p`).
  ...Object.fromEntries(FUEL_ALERTS.flatMap((a) => (a.threshold ? [[a.code, a.threshold]] : []))),
};
export const thresholdOf = (code: string) => THRESHOLDS[code];
const ALL = ['ACTIVE_FOR', 'OCCURS', 'NOT_ACKNOWLEDGED', 'UNRESOLVED', 'IMMEDIATELY'];
const EVENTS = ['OCCURS', 'NOT_ACKNOWLEDGED', 'UNRESOLVED', 'IMMEDIATELY'];
const DATED = ['NOT_ACKNOWLEDGED', 'UNRESOLVED', 'IMMEDIATELY'];
const EVENT_CODES = new Set([
  'SOS',
  'PANIC',
  'HARSH_BRAKING',
  'HARSH_ACCELERATION',
  ...FUEL_ALERTS.filter((a) => a.eventOnly).map((a) => a.code),
]);
const DATE_CODES = new Set(['MAINTENANCE_DUE', 'SCHEDULED_MAINTENANCE']);
/** The condition types a level of this alert can use (original `vv`). */
export function conditionTypes(code: string) {
  const l = DATE_CODES.has(code) ? DATED : EVENT_CODES.has(code) ? EVENTS : ALL;
  return THRESHOLDS[code] ? ['THRESHOLD', ...l] : l;
}
function conditionLabel(type: string, t?: { label: string; up: boolean }) {
  switch (type) {
    case 'THRESHOLD':
      return ta(t?.up === false ? 'esc.fallsTo' : 'esc.reaches', {
        label: t ? catText(t.label) : ta('esc.threshold'),
      });
    case 'ACTIVE_FOR':
      return ta('esc.activeFor');
    case 'OCCURS':
      return ta('esc.occurs');
    case 'NOT_ACKNOWLEDGED':
      return ta('esc.notAckFor');
    case 'UNRESOLVED':
      return ta('esc.unresolvedFor');
    default:
      return ta('esc.immediately');
  }
}
const DEFAULT_VALUE: Record<string, number | null> = {
  ACTIVE_FOR: 20,
  OCCURS: 3,
  NOT_ACKNOWLEDGED: 15,
  UNRESOLVED: 60,
  IMMEDIATELY: null,
};
const stepThreshold = (c: AlertCtx) => {
  const b = c.base ?? 0;
  return THRESHOLDS[c.code]?.up === false ? Math.max(0, b - 10) : b + 20;
};
const newCondition = (type: string, c: AlertCtx): Condition => ({
  type,
  value: type === 'THRESHOLD' ? stepThreshold(c) : DEFAULT_VALUE[type]!,
});
function extraCondition(c: AlertCtx) {
  const t = conditionTypes(c.code);
  return newCondition(t.includes('NOT_ACKNOWLEDGED') ? 'NOT_ACKNOWLEDGED' : t[0]!, c);
}
function nextLevel(levels: Level[], c: AlertCtx): Level {
  const t = conditionTypes(c.code);
  const type = t.includes('UNRESOLVED') ? 'UNRESOLVED' : t[0]!;
  const last = levels[levels.length - 1];
  const top = Math.max(
    0,
    ...(last?.conditions.filter((x) => x.type === type).map((x) => x.value ?? 0) ?? []),
  );
  const value = type === 'THRESHOLD' ? stepThreshold(c) : top ? top * 2 : DEFAULT_VALUE[type]!;
  return {
    enabled: true,
    conditions: [{ type, value }],
    recipients: [],
    channels: ['PUSH', 'EMAIL'],
    // 22 Dec 2026, Heeba: automatic ticket on by default for every level (untick to use only manual tickets)
    ticket: true,
  };
}
/** The levels "Turn on escalation" starts with (original `QK`). */
export function defaultLevels(severity: string, c: AlertCtx): Level[] {
  const t = conditionTypes(c.code);
  const has = (x: string) => t.includes(x);
  const th = THRESHOLDS[c.code];
  const b = c.base;
  const step = (m: number): Condition | null =>
    th && b != null && b > 0
      ? {
          type: 'THRESHOLD',
          value: th.up
            ? b + m * Math.max(1, Math.round(b / 3))
            : Math.max(0, Math.round(b * (1 - [0, 0.33, 0.66, 0.85][m]!))),
        }
      : null;
  const level = (conds: (Condition | null)[], channels: string[]): Level => ({
    enabled: true,
    conditions: conds.filter((x): x is Condition => x != null),
    recipients: [],
    channels,
    // 22 Dec 2026, Heeba: "automatic ticket creation must be there by default if configured"
    ticket: true,
  });
  const active = (m: number): Condition | null =>
    has('ACTIVE_FOR') ? { type: 'ACTIVE_FOR', value: m } : null;
  if (severity === 'CRITICAL')
    return [
      level([{ type: 'IMMEDIATELY', value: null }], [...CHANNELS]),
      level([{ type: 'NOT_ACKNOWLEDGED', value: 10 }], [...CHANNELS]),
    ];
  return [
    level(
      [
        step(1) ?? { type: has('NOT_ACKNOWLEDGED') ? 'NOT_ACKNOWLEDGED' : t[0]!, value: 15 },
        active(20),
      ],
      ['PUSH', 'EMAIL'],
    ),
    level([step(2) ?? { type: 'UNRESOLVED', value: 60 }, active(40)], ['EMAIL', 'SMS']),
    level([step(3) ?? { type: 'UNRESOLVED', value: 120 }, active(60)], [...CHANNELS]),
  ];
}
/** A condition in words (original `nw`). */
export function describe(x: Condition, c: AlertCtx, hours = OCCURRENCE_HOURS) {
  const th = THRESHOLDS[c.code];
  switch (x.type) {
    case 'THRESHOLD':
      return `${th?.up === false ? '≤' : '≥'} ${x.value ?? '—'}${c.unit ? ` ${catText(c.unit)}` : ''}`;
    case 'ACTIVE_FOR':
      return ta('esc.dActive', { v: x.value ?? '—' });
    case 'OCCURS':
      return ta('esc.dOccurs', { v: x.value ?? '—', h: hours });
    case 'NOT_ACKNOWLEDGED':
      return ta('esc.dNotAck', { v: x.value ?? '—' });
    case 'UNRESOLVED':
      return ta('esc.dUnresolved', { v: x.value ?? '—' });
    default:
      return ta('esc.dImmediately');
  }
}
const low = (s?: string | null) => (s ?? '').trim().toLowerCase();
/** A recipient's identity (original `rs`). */
export const keyOf = (r: Recipient) =>
  r.userId
    ? `u:${r.userId}`
    : `c:${low(r.contact?.name)}|${low(r.contact?.email)}|${low(r.contact?.mobile)}`;
const userOf = (r: Recipient, users: Person[]) =>
  r.userId ? users.find((u) => u.id === r.userId) : undefined;
export const nameOf = (r: Recipient, users: Person[]) =>
  r.contact ? r.contact.name : (userOf(r, users)?.name ?? ta('esc.unknownUser'));
function reachable(r: Recipient, users: Person[]): Record<string, boolean> {
  if (r.contact) return { PUSH: false, EMAIL: !!r.contact.email, SMS: !!r.contact.mobile };
  const u = userOf(r, users);
  return { PUSH: u ? u.active : true, EMAIL: !!u?.email, SMS: !!u?.mobile };
}
const firstChannels = (r: Recipient, modes: string[], users: Person[]) => {
  const ok = reachable(r, users);
  return CHANNELS.filter((c) => modes.includes(c) && ok[c] && (r.contact || c !== 'SMS'));
};
/** Problems of the initial recipients (original `$K`). */
export function recipientProblems(list: Recipient[], modes: string[], users: Person[]) {
  const out: string[] = [];
  for (const r of list) {
    const n = nameOf(r, users);
    if (userOf(r, users)?.active === false) out.push(ta('esc.inactiveRemove', { name: n }));
    if (!(r.channels ?? []).some((c) => modes.includes(c)))
      out.push(ta('esc.chooseChannelFor', { name: n }));
  }
  return out;
}
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE = /^\+?[0-9 ()-]{6,20}$/;
function contactProblem(c: Contact) {
  if (!c.name.trim()) return ta('esc.enterName');
  if (c.name.trim().length > 100) return ta('esc.nameMax');
  if (!c.email?.trim() && !c.mobile?.trim()) return ta('esc.emailOrMobile');
  if (c.email?.trim() && (!EMAIL.test(c.email.trim()) || c.email.trim().length > 150))
    return ta('esc.validEmail');
  if (c.mobile?.trim() && !MOBILE.test(c.mobile.trim()))
    return ta('esc.validMobile');
  return null;
}
export type CheckItem = { state: 'ok' | 'bad' | 'warn'; text: string };
const mark = (text: string, n: number): CheckItem => ({
  state: n ? 'bad' : 'ok',
  text: n ? `${text} (${n})` : text,
});
export interface EscalationCheck {
  levels: { conditions: string[]; messages: string[] }[];
  checks: CheckItem[];
  problems: number;
  warnings: string[];
}
const ORDERED = ['THRESHOLD', 'ACTIVE_FOR', 'OCCURS', 'NOT_ACKNOWLEDGED', 'UNRESOLVED'];
/** The escalation checks (original `iQ`). */
export function checkEscalation(e: Escalation, first: Recipient[], c: AlertCtx): EscalationCheck {
  const th = THRESHOLDS[c.code];
  const n = { value: 0, order: 0, dup: 0, level: 0 };
  const seen = new Map(first.map((r) => [keyOf(r), ta('esc.levelN', { n: 0 })]));
  const warnings: string[] = [];
  const prev: Record<string, { n: number; v: number }> = {};
  const levels = e.levels.map((l, li) => {
    const res = { conditions: l.conditions.map(() => ''), messages: [] as string[] };
    if (!l.enabled) return res;
    const keys = new Set<string>();
    l.conditions.forEach((x, i) => {
      const v = x.value ?? Number.NaN;
      let m = '';
      if (x.type === 'THRESHOLD') {
        if (c.base == null)
          m = ta('esc.enterFirst', {
            label: th
              ? activeLanguage() === 'ar'
                ? catText(th.label)
                : th.label.toLowerCase()
              : ta('esc.thresholdLower'),
          });
        else if (th?.up === false ? !(v < c.base) : !(v > c.base))
          m = ta(th?.up === false ? 'esc.mustBeBelow' : 'esc.mustBeAbove', {
            value: `${c.base}${c.unit ? ` ${catText(c.unit)}` : ''}`,
          });
      } else if (x.type === 'OCCURS') {
        if (!(v >= 2) || v % 1)
          m = ta('esc.wholeTwo');
      } else if (x.type !== 'IMMEDIATELY' && !(v >= 1)) m = ta('esc.oneMinute');
      if (m) n.value++;
      const k = `${x.type}:${x.type === 'IMMEDIATELY' ? '' : v}`;
      if (!m && keys.has(k)) {
        m = ta('esc.dupTrigger');
        n.dup++;
      }
      keys.add(k);
      res.conditions[i] = m;
    });
    for (const type of ORDERED) {
      const at = l.conditions.map((x, i) => (x.type === type ? i : -1)).filter((i) => i >= 0);
      if (!at.length) continue;
      const down = type === 'THRESHOLD' && th?.up === false;
      const vals = at.map((i) => l.conditions[i]!.value ?? 0);
      const v = down ? Math.max(...vals) : Math.min(...vals);
      const p = prev[type];
      if (p && (down ? v >= p.v : v <= p.v)) {
        const i = at[vals.indexOf(v)]!;
        if (!res.conditions[i]) {
          res.conditions[i] = ta(down ? 'esc.mustBeLower' : 'esc.mustBeHigher', { n: p.n, v: p.v });
          n.order++;
        }
      }
      prev[type] = { n: li + 1, v };
    }
    if (!l.conditions.length) {
      res.messages.push(ta('esc.addTrigger'));
      n.level++;
    }
    if (!l.recipients.length) {
      res.messages.push(ta('esc.addRecipient'));
      n.level++;
    }
    if (!l.channels.length) {
      res.messages.push(ta('esc.chooseChannel'));
      n.level++;
    }
    for (const r of l.recipients) {
      const nm = nameOf(r, c.users);
      if (userOf(r, c.users)?.active === false) {
        res.messages.push(ta('esc.inactiveRemove', { name: nm }));
        n.level++;
      }
      const at = seen.get(keyOf(r));
      if (at)
        warnings.push(ta('esc.notifiedTwice', { name: nm, a: at, b: ta('esc.levelN', { n: li + 1 }) }));
      else seen.set(keyOf(r), ta('esc.levelN', { n: li + 1 }));
    }
    return res;
  });
  const noneOn = e.enabled && !e.levels.some((l) => l.enabled) ? 1 : 0;
  const checks: CheckItem[] = [
    mark(ta('esc.chkBeyond'), n.value),
    mark(ta('esc.chkStricter'), n.order),
    mark(ta('esc.chkNoDup'), n.dup),
    mark(ta('esc.chkEvery'), n.level),
    ...(noneOn ? [{ state: 'bad' as const, text: ta('esc.chkTurnOn') }] : []),
    warnings.length
      ? {
          state: 'warn',
          text: ta('esc.chkMulti', { n: warnings.length }),
        }
      : { state: 'ok', text: ta('esc.chkNoTwice') },
  ];
  return {
    levels,
    checks,
    problems: e.enabled ? n.value + n.order + n.dup + n.level + noneOn : 0,
    warnings,
  };
}

/* ------------------------------------------------------------------ pieces */

function Switch({
  on,
  onChange,
  label,
}: {
  on: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      className={`ui-switch ${on ? 'is-on' : ''}`}
      onClick={() => onChange(!on)}
    >
      <span>{ta('esc.on')}</span>
      <span className="ui-switch__track">
        <span className="ui-switch__knob" />
      </span>
    </button>
  );
}

export function Checks({ checks }: { checks: CheckItem[] }) {
  return (
    <ul className="vm-acx__checks">
      {checks.map((c) => (
        <li key={c.text} className={`is-${c.state}`}>
          {c.state === 'ok' ? '✔' : c.state === 'warn' ? '⚠' : '✖'} {c.text}
        </li>
      ))}
    </ul>
  );
}

const contactKey = (c: Contact) => keyOf({ contact: c });
/** "Add from directory…" (original `h7`). */
function PeoplePicker({
  people,
  used,
  label,
  onPick,
}: {
  people: People;
  used: Recipient[];
  label: string;
  onPick: (r: Recipient) => void;
}) {
  const taken = new Set(used.map(keyOf));
  const options = [
    ...people.users
      .filter((u) => u.active && !taken.has(`u:${u.id}`))
      .map((u) => ({ value: `u:${u.id}`, label: ta('esc.userTag', { name: u.name }) })),
    ...people.contacts
      .filter((c) => !taken.has(contactKey(c)))
      .map((c) => ({ value: contactKey(c), label: `${c.name} · ${c.organisation || ta('esc.external')}` })),
  ];
  return (
    <Select
      value=""
      placeholder={
        people.loading ? ta('esc.loadingPeople') : options.length ? label : ta('esc.nobodyElse')
      }
      aria-label={label}
      disabled={!options.length}
      options={options}
      onChange={(v) => {
        if (v.startsWith('u:')) onPick({ userId: v.slice(2) });
        else {
          const c = people.contacts.find((x) => contactKey(x) === v);
          if (c) onPick({ contact: c });
        }
      }}
    />
  );
}

const BLANK_CONTACT: Contact = { name: '', email: '', mobile: '', organisation: '' };
/** "+ New external contact" or "Edit external contact". */
function ContactForm({
  initial,
  onSave,
  onCancel,
}: {
  initial?: Contact;
  onSave: (c: Contact) => void;
  onCancel: () => void;
}) {
  const editing = !!initial;
  const [c, setC] = useState<Contact>(initial ?? BLANK_CONTACT);
  const [err, setErr] = useState<string | null>(null);
  const field = (k: keyof Contact) => (e: { target: { value: string } }) =>
    setC((x) => ({ ...x, [k]: e.target.value }));
  return (
    <div className="vm-acx__contact" role="group" aria-label={editing ? ta('esc.editContact') : ta('esc.newContact')}>
      <input
        value={c.name}
        onChange={field('name')}
        placeholder={ta('esc.namePh')}
        aria-label={ta('esc.name')}
      />
      <input
        value={c.email ?? ''}
        onChange={field('email')}
        placeholder={ta('esc.email')}
        aria-label={ta('esc.email')}
        inputMode="email"
      />
      <input
        value={c.mobile ?? ''}
        onChange={field('mobile')}
        placeholder={ta('esc.mobilePh')}
        aria-label={ta('esc.mobile')}
        inputMode="tel"
      />
      <input
        value={c.organisation ?? ''}
        onChange={field('organisation')}
        placeholder={ta('esc.organisation')}
        aria-label={ta('esc.organisation')}
      />
      <div className="vm-acx__contact-foot">
        <small className={err ? 'is-bad' : ''}>
          {err ?? ta('esc.externalOnly')}
        </small>
        <button type="button" className="td-btn td-btn--ghost" onClick={onCancel}>
          {ta('esc.cancel')}
        </button>
        <button
          type="button"
          className="td-btn td-btn--primary"
          onClick={() => {
            const p = contactProblem(c);
            setErr(p);
            if (!p) onSave(c);
          }}
        >
          {editing ? ta('esc.save') : ta('esc.addContact')}
        </button>
      </div>
    </div>
  );
}

function Who({ r, users }: { r: Recipient; users: Person[] }) {
  const u = userOf(r, users);
  const email = r.contact ? r.contact.email : u?.email;
  const mobile = r.contact ? r.contact.mobile : u?.mobile;
  return (
    <div className="vm-acx__who">
      <b>{nameOf(r, users)}</b>
      <span className="vm-acx__tag">{r.contact ? ta('esc.external') : ta('esc.user')}</span>
      {u && !u.active && <span className="vm-acx__tag is-bad">{ta('esc.inactive')}</span>}
      <small>
        {[r.contact?.organisation, email || ta('esc.noEmail'), mobile || ta('esc.noMobile')]
          .filter(Boolean)
          .join(' · ')}
      </small>
    </div>
  );
}

/** "Initial notification recipients" under the notification modes (original `uQ`). */
export function InitialRecipients({
  people,
  recipients,
  modes,
  errors,
  onChange,
  onAddContact,
}: {
  people: People;
  recipients: Recipient[];
  modes: string[];
  errors: string[];
  onChange: (r: Recipient[]) => void;
  onAddContact: (c: Contact) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const shown = CHANNELS.filter((c) => modes.includes(c));
  const add = (r: Recipient) =>
    onChange([...recipients, { ...r, channels: firstChannels(r, modes, people.users) }]);
  return (
    <section className="vm-acx__people" aria-label={ta('esc.initialTitle')}>
      <h4>
        <Icon name="Users" size={15} />
        {ta('esc.initialHead', { n: recipients.length })}
        <small>{ta('esc.initialHelp')}</small>
      </h4>
      {recipients.map((r, i) => {
        const ok = reachable(r, people.users);
        return (
          <div key={keyOf(r)} className="vm-acx__person">
            {editingIdx === i && r.contact ? (
              <ContactForm
                initial={r.contact}
                onCancel={() => setEditingIdx(null)}
                onSave={(c) => {
                  onChange(recipients.map((x, j) => j !== i ? x : { ...x, contact: c }));
                  setEditingIdx(null);
                }}
              />
            ) : (
              <>
                <Who r={r} users={people.users} />
                <div className="vm-acx__modes">
                  {shown.map((c) => (
                    <Check
                      key={c}
                      checked={(r.channels ?? []).includes(c)}
                      disabled={!ok[c]}
                      onChange={(on) =>
                        onChange(
                          recipients.map((x, j) =>
                            j !== i
                              ? x
                              : {
                                  ...x,
                                  channels: on
                                    ? [...(x.channels ?? []), c]
                                    : (x.channels ?? []).filter((y) => y !== c),
                                },
                          ),
                        )
                      }
                    >
                      {chText(c)}
                    </Check>
                  ))}
                </div>
                {r.contact && (
                  <button
                    type="button"
                    className="vm-acx__edit"
                    aria-label={ta('esc.editName', { name: nameOf(r, people.users) })}
                    onClick={() => setEditingIdx(i)}
                  >
                    <Icon name="Pencil" size={13} />
                  </button>
                )}
                <button
                  type="button"
                  className="vm-acx__x"
                  aria-label={ta('esc.removeName', { name: nameOf(r, people.users) })}
                  onClick={() => onChange(recipients.filter((_, j) => j !== i))}
                >
                  <Icon name="X" size={13} />
                </button>
              </>
            )}
          </div>
        );
      })}
      {errors.map((e) => (
        <em key={e} className="vm-acx__err">
          {e}
        </em>
      ))}
      {recipients.length >= MAX_CONTACTS && (
        <small className="vm-acx__err">{ta('esc.maxContacts', { n: MAX_CONTACTS })}</small>
      )}
      {recipients.length < MAX_CONTACTS && (
        <div className="vm-acx__add">
          <PeoplePicker people={people} used={recipients} label={ta('esc.addFromDirectory')} onPick={add} />
          <button type="button" className="td-link" onClick={() => setAdding(true)}>
            {ta('esc.plusNewContact')}
          </button>
        </div>
      )}
      {adding && (
        <ContactForm
          onCancel={() => setAdding(false)}
          onSave={(c) => {
            onAddContact(c);
            add({ contact: c });
            setAdding(false);
          }}
        />
      )}
    </section>
  );
}

function valueHint(type: string, v: number | null, c: AlertCtx, hours: number) {
  if (v == null) return '';
  if (type === 'THRESHOLD' && c.base != null)
    return THRESHOLDS[c.code]?.up === false
      ? ta('esc.hintBelow', { d: c.base - v, base: c.base })
      : ta('esc.hintOver', { d: v - c.base, base: c.base });
  if (type === 'OCCURS') return ta('esc.hintIn', { h: hours });
  if (type !== 'IMMEDIATELY' && v >= 60)
    return ta('esc.hintHours', { h: (v / 60).toFixed(v % 60 ? 1 : 0) });
  return '';
}

/** One escalation level (original `dQ`). */
function LevelEditor({
  level,
  n,
  check,
  ctx,
  hours,
  people,
  onChange,
  onRemove,
  onAddContact,
}: {
  level: Level;
  n: number;
  check: { conditions: string[]; messages: string[] };
  ctx: AlertCtx;
  hours: number;
  people: People;
  onChange: (l: Level) => void;
  onRemove: () => void;
  onAddContact: (c: Contact) => void;
}) {
  const [confirming, setConfirming] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const types = conditionTypes(ctx.code);
  const th = THRESHOLDS[ctx.code];
  const setCond = (i: number, p: Partial<Condition>) =>
    onChange({
      ...level,
      conditions: level.conditions.map((x, j) => (j === i ? { ...x, ...p } : x)),
    });
  const addPerson = (r: Recipient) => onChange({ ...level, recipients: [...level.recipients, r] });
  return (
    <section className={`vm-acx__level ${level.enabled ? '' : 'is-off'}`} aria-label={ta('esc.levelN', { n })}>
      <h4>
        {ta('esc.levelN', { n })}
        <span className="vm-acx__level-tools">
          <Switch
            on={level.enabled}
            label={ta('esc.levelOnOff', { n })}
            onChange={(on) => onChange({ ...level, enabled: on })}
          />
          <button
            type="button"
            className="vm-acx__x"
            aria-label={ta('esc.removeLevel', { n })}
            onClick={onRemove}
          >
            <Icon name="X" size={13} />
          </button>
        </span>
      </h4>
      <div className="vm-acx__k">
        {ta('esc.conditions')}
        <small>{ta('esc.conditionsHelp')}</small>
      </div>
      <ul className="vm-acx__conds" aria-label={ta('esc.levelConditions', { n })}>
        {level.conditions.map((x, i) => {
          const err = check.conditions[i];
          const hint = valueHint(x.type, x.value, ctx, hours);
          return (
            <li key={i} className={err ? 'is-bad' : ''}>
              <span className="vm-acx__dot" aria-hidden="true" />
              <div className="vm-acx__cond">
                <Select
                  value={x.type}
                  aria-label={ta('esc.condType', { n: i + 1 })}
                  options={types.map((t) => ({ value: t, label: conditionLabel(t, th) }))}
                  onChange={(t) => setCond(i, newCondition(t, ctx))}
                />
                {x.type !== 'IMMEDIATELY' && (
                  <>
                    <input
                      type="number"
                      min={0}
                      value={x.value ?? ''}
                      aria-label={ta('esc.condValue', { n: i + 1 })}
                      aria-invalid={!!err}
                      onChange={(e) =>
                        setCond(i, { value: e.target.value === '' ? null : Number(e.target.value) })
                      }
                    />
                    <span className="vm-acx__unit">
                      {x.type === 'THRESHOLD'
                        ? catText(ctx.unit)
                        : x.type === 'OCCURS'
                          ? ta('esc.times')
                          : ta('esc.minutes')}
                    </span>
                  </>
                )}
                {hint && (
                  <span className="vm-acx__hint" title={hint}>
                    {hint}
                  </span>
                )}
              </div>
              <div className="vm-acx__cond-act">
                <button
                  type="button"
                  className="vm-acx__x vm-acx__x--del"
                  disabled={level.conditions.length < 2}
                  title={
                    level.conditions.length < 2
                      ? ta('esc.needOne')
                      : ta('esc.removeCond')
                  }
                  aria-label={ta('esc.removeCondAria', { n: i + 1, text: describe(x, ctx, hours) })}
                  onClick={() => setConfirming(i)}
                >
                  <Icon name="Trash" size={14} />
                </button>
              </div>
              {confirming === i && (
                <div
                  className="vm-acx__confirm"
                  role="group"
                  aria-label={ta('esc.confirmRemoveAria', { n: i + 1 })}
                >
                  <span>{ta('esc.confirmRemove', { n })}</span>
                  <button
                    type="button"
                    className="td-btn gp-btn-danger"
                    onClick={() => {
                      setConfirming(null);
                      onChange({
                        ...level,
                        conditions: level.conditions.filter((_, j) => j !== i),
                      });
                    }}
                  >
                    {ta('esc.remove')}
                  </button>
                  <button
                    type="button"
                    className="td-btn td-btn--ghost"
                    onClick={() => setConfirming(null)}
                  >
                    {ta('esc.cancel')}
                  </button>
                </div>
              )}
              {err && <em className="vm-acx__err">{err}</em>}
            </li>
          );
        })}
      </ul>
      {level.conditions.length < MAX_CONDITIONS && (
        <button
          type="button"
          className="vm-acx__acb"
          onClick={() =>
            onChange({ ...level, conditions: [...level.conditions, extraCondition(ctx)] })
          }
        >
          {ta('esc.addCondition')}
        </button>
      )}
      <div className="vm-acx__k">{ta('esc.notify')}</div>
      <div className="vm-acx__chips">
        {level.recipients.map((r, i) => (
          <span key={keyOf(r)} className="vm-acx__chip">
            {nameOf(r, people.users)} · {r.contact ? ta('esc.external') : ta('esc.user')}
            <button
              type="button"
              aria-label={ta('esc.removeName', { name: nameOf(r, people.users) })}
              onClick={() =>
                onChange({ ...level, recipients: level.recipients.filter((_, j) => j !== i) })
              }
            >
              <Icon name="X" size={11} />
            </button>
          </span>
        ))}
      </div>
      <div className="vm-acx__add">
        <PeoplePicker
          people={people}
          used={level.recipients}
          label={ta('esc.selectRecipients')}
          onPick={addPerson}
        />
        <button type="button" className="td-link" onClick={() => setAdding(true)}>
          {ta('esc.plusNewContact')}
        </button>
      </div>
      {adding && (
        <ContactForm
          onCancel={() => setAdding(false)}
          onSave={(c) => {
            onAddContact(c);
            addPerson({ contact: c });
            setAdding(false);
          }}
        />
      )}
      <div className="vm-acx__k">{ta('esc.channels')}</div>
      <div className="vm-acx__modes">
        {CHANNELS.map((c) => (
          <Check
            key={c}
            checked={level.channels.includes(c)}
            onChange={(on) =>
              onChange({
                ...level,
                channels: on ? [...level.channels, c] : level.channels.filter((x) => x !== c),
              })
            }
          >
            {chText(c)}
          </Check>
        ))}
      </div>
      {/* 21 Dec 2026, Heeba: automatic ticket when this level is reached (any one condition hit) */}
      <div className="vm-acx__k">
        {ta('esc.ticket')}
        <small>{ta('esc.ticketHelp')}</small>
      </div>
      <div className="vm-acx__modes">
        <Check checked={!!level.ticket} onChange={(on) => onChange({ ...level, ticket: on })}>
          {ta('esc.ticketAuto')}
        </Check>
      </div>
      {check.messages.map((m) => (
        <em key={m} className="vm-acx__err">
          {m}
        </em>
      ))}
    </section>
  );
}

/** The Escalation view (original `mQ`). */
export function EscalationView({
  name,
  severity,
  severityLabel,
  severityTone,
  vehicles,
  trigger,
  escalation,
  first,
  firstNeeded,
  ctx,
  check,
  people,
  onChange,
  onAddContact,
  onEditTrigger,
  onTurnOn,
}: {
  name: string;
  severity: string;
  severityLabel: string;
  severityTone: string;
  vehicles: number;
  trigger: ReactNode;
  escalation: Escalation;
  first: Recipient[];
  firstNeeded: boolean;
  ctx: AlertCtx;
  check: EscalationCheck;
  people: People;
  onChange: (e: Escalation) => void;
  onAddContact: (c: Contact) => void;
  onEditTrigger: () => void;
  onTurnOn: () => void;
}) {
  const hours = escalation.occurrenceHours ?? OCCURRENCE_HOURS;
  // levels that raise a ticket automatically (banner "Ticket: L1, L2" / "Ticket: off")
  const ticketLevels = escalation.enabled
    ? escalation.levels.flatMap((l, i) => (l.enabled && l.ticket ? [i + 1] : []))
    : [];
  const setLevel = (i: number, l: Level) =>
    onChange({ ...escalation, levels: escalation.levels.map((x, j) => (j === i ? l : x)) });
  void severity;
  return (
    <div className="vm-acx__esc">
      <div className="vm-acx__banner">
        <b>{name}</b>
        <span className={`vm-acx__sevpill tone-${severityTone}`}>
          {ta('esc.severity', { label: severityLabel })}
        </span>
        <span>{ta(vehicles === 1 ? 'esc.vehicles_one' : 'esc.vehicles_other', { n: vehicles })}</span>
        <span>{trigger}</span>
        <span>
          {ticketLevels.length
            ? ta('esc.ticketOn', { levels: ticketLevels.map((n) => `L${n}`).join(', ') })
            : ta('esc.ticketOff')}
        </span>
        <button type="button" className="td-link" onClick={onEditTrigger}>
          {ta('esc.editTrigger')}
        </button>
      </div>
      <div className="vm-acx__lvchips" aria-label={ta('esc.levels')}>
        <div className="vm-acx__lvchip">
          <b>{ta('esc.level0')}</b>
          {ta('esc.initialAlert')}
          {firstNeeded
            ? ta(first.length === 1 ? 'esc.recipients_one' : 'esc.recipients_other', {
                n: first.length,
              })
            : ta('esc.pushOnly')}
          {' · '}
          <button
            type="button"
            className="td-link"
            onClick={onEditTrigger}
            title={ta('esc.configureL0')}
          >
            {ta('esc.configure')}
          </button>
        </div>
        {escalation.levels.map((l, i) => (
            <span key={i} className="vm-acx__lvstep">
              <Icon name="ChevronRight" size={14} />
              <div
                className={`vm-acx__lvchip ${l.enabled ? '' : 'is-off'} ${check.levels[i]?.conditions.some(Boolean) || check.levels[i]?.messages.length ? 'is-bad' : ''}`}
              >
                <b>{ta('esc.levelN', { n: i + 1 })}</b>
                {l.conditions.map((x) => describe(x, ctx, hours)).join(' · ') ||
                  ta('esc.noCondition')}
              </div>
            </span>
          ))}
      </div>
      <p className="vm-acx__info" role="note">
        <Icon name="Info" size={14} />
        {ta('esc.info')}
      </p>
      <div className="vm-acx__escbody">
        <div className="vm-acx__esclevels">
          {escalation.enabled ? (
            <>
              {escalation.levels.map((l, i) => (
                <LevelEditor
                  key={i}
                  level={l}
                  n={i + 1}
                  check={check.levels[i] ?? { conditions: [], messages: [] }}
                  ctx={ctx}
                  hours={hours}
                  people={people}
                  onChange={(x) => setLevel(i, x)}
                  onAddContact={onAddContact}
                  onRemove={() =>
                    onChange({ ...escalation, levels: escalation.levels.filter((_, j) => j !== i) })
                  }
                />
              ))}
              <div className="vm-acx__escfoot">
                {escalation.levels.length < MAX_LEVELS && (
                  <button
                    type="button"
                    className="td-btn td-btn--ghost"
                    onClick={() =>
                      onChange({
                        ...escalation,
                        levels: [...escalation.levels, nextLevel(escalation.levels, ctx)],
                      })
                    }
                  >
                    {ta('esc.addLevel', { n: escalation.levels.length, max: MAX_LEVELS })}
                  </button>
                )}
                <button
                  type="button"
                  className="td-btn td-btn--ghost"
                  onClick={() => onChange({ ...escalation, enabled: false })}
                >
                  {ta('esc.turnOff')}
                </button>
              </div>
            </>
          ) : (
            <section className="vm-acx__level">
              <h4>
                <Icon name="Layers" size={15} />
                {ta('esc.isOff')}
              </h4>
              <p className="vm-acx__hint">{ta('esc.offHint')}</p>
              <button type="button" className="td-btn td-btn--primary" onClick={onTurnOn}>
                {ta('esc.turnOn')}
              </button>
            </section>
          )}
        </div>
        <div className="vm-acx__escside">
          <section className="vm-acx__level">
            <h4>{ta('esc.checks')}</h4>
            <Checks
              checks={
                escalation.enabled
                  ? check.checks
                  : [{ state: 'ok', text: ta('esc.offAllowed') }]
              }
            />
            {check.warnings.map((w) => (
              <small key={w} className="vm-acx__warn">
                {w}
              </small>
            ))}
          </section>
          <section className="vm-acx__level">
            <h4>{ta('esc.whatHappens')}</h4>
            <ol className="vm-acx__steps">
              <li>
                1 · <b>{ta('esc.step1b')}</b>
                {ta('esc.step1')}
              </li>
              <li>
                2 · <b>{ta('esc.step2b')}</b>
                {ta('esc.step2')}
              </li>
              <li>
                3 · <b>{ta('esc.step3b')}</b>
                {ta('esc.step3')}
              </li>
              <li>
                4 · <b>{ta('esc.step4b')}</b>
                {ta('esc.step4')}
              </li>
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
}

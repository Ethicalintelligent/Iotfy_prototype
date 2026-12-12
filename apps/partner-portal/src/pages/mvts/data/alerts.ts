// MVTS - Configuration (28): a company's alert values and the Partner's overrides, ported from the
// design (cmRes, cmPol, cmCoKeys, cmFmt, cmApplyTpl, cdActivate). A company value is resolved:
// Partner override > country reference (Overspeed) > platform default.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { ROLE_NAME, audit, brandName, fmtNow, notify, type Company, type State } from './store';

export const SEVS = ['Critical', 'High', 'Medium', 'Low'];
const UNIT: Record<string, string> = { min: 'minutes', s: 'seconds', d: 'days', h: 'hours' };
export interface Field {
  k: string;
  l: string;
  c: string;
  d?: any;
  u?: string;
  o?: string[];
}
export const alertDef = (s: State, aid: number): any => s.alerts.find((x) => x.id === aid);
const master = (s: State, aid: number): any => s.CM.pub.al[aid];

/** key = 'sev' | 'tk' | 'on' | 'f:<field>' → { v, src, o? } */
export function res(
  s: State,
  co: Company | null,
  aid: number,
  key: string,
): { v: any; src: string; o?: any } {
  const M = master(s, aid);
  const ov = co && co.ov[aid] && co.ov[aid][key];
  if (ov) return { v: ov.v, src: 'Partner', o: ov };
  if (aid === 1 && key === 'f:speed_limit' && co) {
    const c = s.CM.pub.cty[co.cty];
    if (c && c.v !== '' && c.v != null) return { v: c.v, src: 'Country default (' + co.cty + ')' };
  }
  if (key === 'sev' || key === 'tk' || key === 'on') return { v: M[key], src: 'Platform default' };
  const f = M.f[key.slice(2)];
  return { v: f ? f.d : undefined, src: 'Platform default' };
}
/** The master's policy for a value, before any company lock: 'lock' | 'super' | 'company'. */
export function masterPol(s: State, aid: number, key: string): string {
  const M = master(s, aid);
  const A = alertDef(s, aid);
  if (key === 'sev') return M.sevPol;
  if (key === 'tk') return A.always ? 'lock' : M.tkPol;
  if (key === 'on') return 'company';
  return (M.f[key.slice(2)] || {}).pol || 'company';
}
export function pol(s: State, co: Company, aid: number, key: string): string {
  let p = masterPol(s, aid, key);
  if (key === 'tk' && alertDef(s, aid).always) p = 'lock';
  if (p === 'company' && co && co.lk[aid] && co.lk[aid][key]) p = 'super';
  return p;
}
export const canPartner = (s: State, co: Company, aid: number, key: string) =>
  pol(s, co, aid, key) !== 'lock';
export const canCompany = (s: State, co: Company, aid: number, key: string) =>
  pol(s, co, aid, key) === 'company';
/** Values the Partner may review: severity, default status, ticket, then the alert's fields. */
export function coKeys(s: State, aid: number): [string, string, Field | null][] {
  const A = alertDef(s, aid);
  const M = master(s, aid);
  return [
    ['sev', 'Severity', null],
    ['on', 'Default status', null],
    ['tk', 'Ticket Management', null],
    ...A.f
      .filter((f: Field) => M.f[f.k])
      .map((f: Field): [string, string, Field] => ['f:' + f.k, f.l, f]),
  ];
}
export function fmtVal(v: any, f?: Field | null): string {
  if (v === '' || v == null) return '—';
  if (f && f.c === 'tog') return v ? 'Enabled' : 'Disabled';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  return String(v) + (f && f.u && f.c !== 'sel' && f.c !== 'time' ? ' ' + (UNIT[f.u] || f.u) : '');
}
export function parseVal(f: { c: string }, raw: string): any {
  if (f.c === 'tog') return raw === '1';
  if (f.c === 'num' || f.c === 'dur') return raw === '' ? '' : +raw;
  return raw;
}
/** The design's alert icon tile at another size. */
export const tileAt = (html: string, size: number) =>
  (html || '').replace('width:26px;height:26px', `width:${size}px;height:${size}px`);
/** The older audit entry shape used by the alert screens (no area). */
export function auditLine(s: State, co: string, what: string) {
  s.CM.aud.unshift({ at: fmtNow(), by: ROLE_NAME, co, what });
  s.CM.aud = s.CM.aud.slice(0, 400);
}
/** Applies a customer template's overrides (values the platform locked are skipped). */
export function applyTemplate(s: State, co: Company, t: any, why?: string): number {
  let n = 0;
  Object.entries(t.ov).forEach(([a, o]: [string, any]) =>
    Object.entries(o).forEach(([k, v]) => {
      const aid = +a;
      if (pol(s, co, aid, k) === 'lock') return;
      const cur = co.ov[aid] && co.ov[aid][k];
      if (cur && !cur.tpl) return;
      co.ov[aid] = co.ov[aid] || {};
      co.ov[aid][k] = {
        v,
        by: 'Template: ' + t.n,
        at: fmtNow(),
        why: why || 'Applied from template',
        tpl: t.id,
      };
      n++;
    }),
  );
  co.tpl = t.id;
  return n;
}
/** Activates a customer: invitations go out and the contract starts. */
export function activate(s: State, co: Company) {
  co.status = 'Active';
  co.activated = Date.now();
  (co.users || []).forEach((u: any) => {
    // The partner set the passwords: users can sign in at once (no invitation, 12 Dec 2026)
    if (u.status === 'Prepared' || u.status === 'Invited') u.status = 'Active';
  });
  notify(
    s,
    co,
    `Welcome to ${brandName(s, co)}. ${((co.users || [])[0] || {}).email} can sign in with the password set by the partner.`,
  );
  audit(s, co.n, 'Lifecycle', 'Customer activated', 'Pending activation', 'Active');
}

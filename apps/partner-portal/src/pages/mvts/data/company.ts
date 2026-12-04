// MVTS - Configuration (28): company settings, alert / report assignment and plans, ported from
// the design (cdSFmt, cdSApply, cdSelSave, cdApplyPlan, cdRenewAll …). Functions that change data
// edit a state copy: call them inside update().
/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  CAT,
  LIMITS,
  ROLE_NAME,
  alertName,
  alertsOf,
  audit,
  brandName,
  isoDay,
  notify,
  plan,
  sDef,
  sOwn,
  sVal,
  solName,
  subDays,
  tzLabel,
  type Company,
  type SetDef,
  type State,
} from './store';

/* ---------- company settings (Operations, Notifications) ---------- */
export function sFmt(D: SetDef, v: any): string {
  if (D.t === 'tz') return v ? tzLabel(v) : 'Country default';
  if (v === '' || v == null) return 'Not set';
  if (D.t === 'num' && D.u === 'min' && +v >= 120) return `${v} min (${+(v / 60).toFixed(1)} h)`;
  return D.u ? `${v} ${D.u}` : String(v);
}
export const sDefs = (co: Company, gs: string[]) =>
  CAT.setdef.filter(
    (D) => gs.includes(D.g) && (D.sol === '*' || D.sol.some((x) => co.sol.includes(x))),
  );
/** The Partner may change every setting unless the company is suspended or deactivated. */
export const sEd = (co: Company) => !['Suspended', 'Deactivated'].includes(co.status);
/** Sets (v = null removes) a company value, with history, audit entry and customer message. */
/** ca: changed inside the customer's application (View as Customer): recorded with the company name, no message to the customer. */
export function sApply(s: State, co: Company, k: string, v: any, why: string, ca?: boolean) {
  const D = sDef(s, k)!;
  const o = sOwn(s, co, k);
  const from = sVal(s, co, k);
  s.CM.sets = s.CM.sets || {};
  s.CM.sets[co.id] = s.CM.sets[co.id] || {};
  if (v === null) delete s.CM.sets[co.id][k];
  else
    s.CM.sets[co.id][k] = {
      v,
      by: ROLE_NAME + (ca ? ' (' + co.n + ')' : ''),
      role: ca ? 'ca' : 'sa',
      at: Date.now(),
      ver: ((o || {}).ver || 0) + 1,
    };
  const to = sVal(s, co, k);
  s.CM.setv = s.CM.setv || [];
  s.CM.setv.unshift({ co: co.id, k, from, to, by: ROLE_NAME, at: Date.now(), why: why || '' });
  if (s.CM.setv.length > 400) s.CM.setv.length = 400;
  audit(
    s,
    co.n,
    'Company settings',
    D.n + (v === null ? ' reset to the platform default' : ' changed'),
    sFmt(D, from),
    sFmt(D, to),
    why || '',
  );
  if (!ca && D.st) notify(s, co, `${brandName(s, co)} changed ${D.n} to ${sFmt(D, to)}.`);
  s.CM.srev[co.id] = (s.CM.srev[co.id] || []).filter((r: any) => r.k !== k);
}

/* ---------- solutions: alert and report assignment ---------- */
export const solIds = (s: State, k: string): number[] =>
  ((s.CM.pub.sol[k] || {}).al || []).filter((a: number) => s.alerts.some((x) => x.id === a));
export const asgOf = (s: State, co: Company, k: string): number[] =>
  co.asg && co.asg[k] ? co.asg[k].filter((a: number) => solIds(s, k).includes(a)) : solIds(s, k);
export const repIds = (s: State, k: string): string[] =>
  Object.entries(s.CM.pub.rep || {})
    .filter(([, r]: [string, any]) => !r.off && (r.sol || []).includes(k))
    .map(([id]) => id);
export const repOf = (s: State, co: Company, k: string): string[] =>
  co.rasg && co.rasg[k] ? co.rasg[k].filter((r: string) => repIds(s, k).includes(r)) : repIds(s, k);
export function reportsOf(s: State, co: Company): string[] {
  const set = new Set<string>();
  co.sol.forEach((k) => repOf(s, co, k).forEach((r) => set.add(r)));
  return [...set];
}
export const repName = (s: State, id: string) => (s.CM.pub.rep[id] || {}).n || id;
/** Alerts the product team added to a solution after this company's assignment was saved. */
export function asgNew(s: State, co: Company, k: string): number[] {
  if (!(co.asg && co.asg[k])) return [];
  const base = (co.asgBase && co.asgBase[k]) || [];
  return solIds(s, k).filter((a) => !base.includes(a) && !co.asg[k].includes(a));
}
/** Saves the unified alert / report selection per solution (the design's cdSelSave). */
export function selSave(s: State, co: Company, selA: number[], selR: string[], why: string | null) {
  const add: number[] = [];
  const rm: number[] = [];
  const radd: string[] = [];
  const rrm: string[] = [];
  co.asg = co.asg || {};
  co.asgBase = co.asgBase || {};
  co.rasg = co.rasg || {};
  co.sol.forEach((k) => {
    const bA = asgOf(s, co, k);
    const nA = solIds(s, k).filter((a) => selA.includes(a));
    const bR = repOf(s, co, k);
    const nR = repIds(s, k).filter((r) => selR.includes(r));
    nA.filter((a) => !bA.includes(a) && !add.includes(a)).forEach((a) => add.push(a));
    bA.filter((a) => !nA.includes(a) && !rm.includes(a)).forEach((a) => rm.push(a));
    nR.filter((r) => !bR.includes(r) && !radd.includes(r)).forEach((r) => radd.push(r));
    bR.filter((r) => !nR.includes(r) && !rrm.includes(r)).forEach((r) => rrm.push(r));
    co.asg[k] = nA;
    co.asgBase[k] = solIds(s, k).slice();
    co.rasg[k] = nR;
  });
  const rmA = rm.filter((a) => !alertsOf(s, co).includes(a));
  const rmR = rrm.filter((r) => !reportsOf(s, co).includes(r));
  if ((add.length || rmA.length || radd.length || rmR.length) && why !== null) {
    audit(
      s,
      co.n,
      'Alert and report assignment',
      `Assignment changed: alerts +${add.length} −${rmA.length}, reports +${radd.length} −${rmR.length}`,
      '',
      `${alertsOf(s, co).length} alerts, ${reportsOf(s, co).length} reports`,
      why || '',
    );
    const an = (l: number[]) => l.map((a) => alertName(s, a)).join(', ');
    const rn = (l: string[]) => l.map((r) => repName(s, r)).join(', ');
    notify(
      s,
      co,
      [
        add.length ? 'New alerts available: ' + an(add) + '.' : '',
        rmA.length ? 'Alerts no longer available: ' + an(rmA) + ' (settings kept).' : '',
        radd.length ? 'New reports: ' + rn(radd) + '.' : '',
        rmR.length ? 'Reports no longer available: ' + rn(rmR) + '.' : '',
      ]
        .filter(Boolean)
        .join(' '),
    );
  }
  return { add, rm: rmA, radd, rrm: rmR };
}

/* ---------- plans ---------- */
export const planName = (s: State, co: Company) => {
  const p = plan(s, co);
  if (p) return p.n + ' plan';
  return co.planReq
    ? 'Requested: ' + ((s.CM.plans.find((x: any) => x.id === co.planReq) || {}).n || '—')
    : 'No plan';
};
const ptnOwn = (s: State, ptn: string) =>
  !ptn ? 'platform' : (s.CM.ptns.find((p: any) => p.id === ptn) || {}).own || 'dealer';
/** The platform manages subscriptions of customers of platform-owned partners ("model A"). */
export const modelA = (s: State, ptn: string) => !!ptn && ptnOwn(s, ptn) === 'platform';
export const canSub = (s: State, co: Company) => !modelA(s, co.ptn || '');
export const planOwner = (s: State, co: Company) =>
  co.ptn && ptnOwn(s, co.ptn) === 'dealer' ? co.ptn : 'platform';
export const plansFor = (s: State, co: Company) =>
  s.CM.plans.filter((p: any) => p.own === planOwner(s, co) && p.st === 'Active');
export const limTxt = (p: any) =>
  LIMITS.map(([k, l]) =>
    p.lim && p.lim[k] != null ? p.lim[k] + ' ' + (k === 'sim' ? 'SIMs' : l.toLowerCase()) : '',
  )
    .filter(Boolean)
    .join(', ') || 'No limits';
const isDown = (o: any, n: any) =>
  !o
    ? false
    : LIMITS.some(([k]) => n.lim[k] != null && (o.lim[k] == null || +n.lim[k] < +o.lim[k])) ||
      o.sol.some((k: string) => !n.sol.includes(k));
/** Upgrades apply now, downgrades at the next renewal. Returns an error text or ''. */
export function applyPlan(s: State, co: Company, np: any, why: string): string {
  const o = plan(s, co);
  const miss = co.sol.filter((k) => !np.sol.includes(k));
  if (miss.length) return `${np.n} does not include ${miss.map((k) => solName(s, k)).join(', ')}.`;
  if (isDown(o, np)) {
    co.planNext = np.id;
    audit(s, co.n, 'Subscription', 'Plan downgrade scheduled for renewal', o ? o.n : '', np.n, why);
    notify(s, co, 'Your plan changes to ' + np.n + ' at the next renewal.');
  } else {
    co.plan = np.id;
    co.planNext = null;
    audit(s, co.n, 'Subscription', 'Plan changed', o ? o.n : '', np.n, why);
    notify(s, co, 'Your plan is now ' + np.n + '.');
  }
  return '';
}
export function renewAll(s: State, co: Company, why: string) {
  const p = plan(s, co);
  const m = (p && p.months) || 12;
  Object.entries(co.subs || {}).forEach(([k, x]) => {
    if (x.status === 'Removed') return;
    const base = x.end && subDays(x.end)! > 0 ? new Date(x.end + 'T00:00:00') : new Date();
    base.setMonth(base.getMonth() + m);
    const old = x.end;
    x.end = isoDay(base.getTime());
    if (x.status === 'Expired') {
      x.status = 'Active';
      if (!co.sol.includes(k)) co.sol.push(k);
    }
    audit(
      s,
      co.n,
      'Subscription',
      'Renewed ' + solName(s, k) + ' for ' + m + ' months',
      old || 'open',
      x.end,
      why || '',
    );
  });
  if (co.planNext) {
    const n = s.CM.plans.find((x: any) => x.id === co.planNext);
    audit(
      s,
      co.n,
      'Subscription',
      'Scheduled plan change applied at renewal',
      (p || {}).n || '',
      (n || {}).n || '',
    );
    co.plan = co.planNext;
    co.planNext = null;
  }
  notify(s, co, 'Your subscription was renewed.');
}

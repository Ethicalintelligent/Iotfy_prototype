// MVTS - Configuration (28): Alert Configuration logic, ported from the design (acFresh, acSlots,
// acWhen, acSchCheck, acTillEnd / acTillDate, acValidate, acGridData, cmBuildCat …). Pure functions
// over a company's alert store; the screens keep the drafts and call update() to save.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { CAT, alertsOf, type Company, type State } from './store';
import { masterPol, res } from './alerts';

export const AC_SEVS = ['Critical', 'High', 'Medium', 'Low'];
export const AC_SEV: Record<string, [string, string]> = {
  Critical: ['bad', '#C3161A'],
  High: ['warn', '#F76C09'],
  Medium: ['neu', '#025EFE'],
  Low: ['neu', '#8B97A8'],
};
export const AC_CH: Record<string, string> = { pu: 'Push', em: 'Email', sm: 'SMS', bz: 'Buzzer' };
export const AC_UNIT: Record<string, string> = {
  min: 'minutes',
  s: 'seconds',
  d: 'days',
  h: 'hours',
};
export const AC_DNF = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];
export const AC_DN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const AC_LAB: Record<string, string> = {
  active: 'Active for',
  occurs: 'Occurs',
  noack: 'Not acknowledged for',
  unres: 'Unresolved for',
  now: 'Immediately',
};
export const AC_DEF: Record<string, number> = {
  active: 20,
  occurs: 3,
  noack: 15,
  unres: 60,
  now: 0,
};
export const AC_TPL: Record<string, string> = {
  std: 'Standard 3-level (High severity)',
  crit: 'Critical: immediate response',
  low: 'Low severity: reminder only',
};
export const AC_TILL = ['One Week', 'One Month', 'Forever', 'Custom Date Range'];
export const AC_GC: [string, string][] = [
  ['plate', 'Plate Number'],
  ['name', 'Alert Name'],
  ['iv', 'Interval Time'],
  ['till', 'Effective Till'],
  ['sub', 'Alert On/Off'],
  ['st', 'Start Time'],
  ['en', 'End Time'],
  ['mode', 'Notification Mode'],
];
/** The directory of people and groups who can be notified (the design's AC_DIR). */
export const AC_DIR = [
  {
    id: 'sup',
    n: 'Fleet Supervisors',
    r: 'Group · 6 members',
    k: 'group',
    e: 'fleet-supervisors@eit.example',
    m: '+91 98400 10001',
    a: 1,
  },
  {
    id: 'rm',
    n: 'Regional Managers',
    r: 'Group · 3 members',
    k: 'group',
    e: 'regional-managers@eit.example',
    m: '+91 98400 10010',
    a: 1,
  },
  {
    id: 'crt',
    n: 'Critical Response Team',
    r: 'Group · 4 members',
    k: 'group',
    e: 'crt@eit.example',
    m: '+91 98400 10003',
    a: 1,
  },
  {
    id: 'ravi',
    n: 'Ravi K.',
    r: 'Fleet Supervisor',
    k: 'user',
    e: 'ravi.k@eit.example',
    m: '+91 98400 10004',
    a: 1,
  },
  {
    id: 'anita',
    n: 'Anita R.',
    r: 'Fleet Manager',
    k: 'user',
    e: 'anita.r@eit.example',
    m: '+91 98400 10002',
    a: 1,
  },
  {
    id: 'suresh',
    n: 'Suresh N.',
    r: 'Fleet Manager',
    k: 'user',
    e: 'suresh.n@eit.example',
    m: '+91 98400 10007',
    a: 1,
  },
  {
    id: 'priya',
    n: 'Priya S.',
    r: 'Administrator',
    k: 'user',
    e: 'priya.s@eit.example',
    m: '',
    a: 1,
  },
  {
    id: 'meena',
    n: 'Meena T.',
    r: 'Fleet Supervisor',
    k: 'user',
    e: 'meena.t@eit.example',
    m: '+91 98400 10006',
    a: 0,
  },
];
export const ORG_TZ = 'Asia/Kolkata';
export const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));

/* ---------- the company's alert catalogue (the design's cmBuildCat for the Partner in company context) ---------- */
export function buildCat(s: State, co: Company): any[] {
  const ids = alertsOf(s, co).filter((a) => !co.dis[a]);
  return ids
    .map((id) => {
      const A0 = s.alerts.find((x) => x.id === id);
      const M = s.CM.pub.al[id];
      if (!A0 || !M) return null;
      const A: any = { ...A0, desc: M.desc || A0.desc, s: res(s, co, id, 'sev').v };
      A.f = A0.f.map((f: any) => {
        const mf = M.f[f.k];
        if (!mf) return f;
        const r = res(s, co, id, 'f:' + f.k);
        const g = {
          ...f,
          d: clone(r.v),
          src: r.src,
          lockBy: masterPolCo(s, co, id, 'f:' + f.k),
          lock: masterPolCo(s, co, id, 'f:' + f.k) === 'lock',
        };
        if (mf.min != null) g.a = mf.min;
        else delete g.a;
        if (mf.max != null) g.z = mf.max;
        else delete g.z;
        return g;
      });
      A.sevBy = masterPolCo(s, co, id, 'sev');
      A.sevLock = A.sevBy === 'lock';
      A.tk = res(s, co, id, 'tk');
      A.tkBy = masterPolCo(s, co, id, 'tk');
      A.tkLock = A.tkBy === 'lock';
      A.defOn = res(s, co, id, 'on').v;
      A.cap = M.cap || { esc: true, tkSup: true, ch: { pu: 1, em: 1, sm: 1, bz: 1 } };
      // the No Transmission alert shows the company threshold as its condition
      if (id === 26)
        A.f = [
          {
            k: 'cond',
            l: 'Alert Condition',
            m: 0,
            c: 'info',
            d:
              'No data for longer than ' +
              ntText(s, co) +
              ' (No Transmission threshold in Company settings, set by the provider)',
          },
        ];
      return A;
    })
    .filter(Boolean);
}
function masterPolCo(s: State, co: Company, id: number, key: string) {
  let p = masterPol(s, id, key);
  if (p === 'company' && co.lk[id] && co.lk[id][key]) p = 'super';
  return p;
}
function ntText(s: State, co: Company) {
  const own = ((s.CM.sets || {})[co.id] || {}).nt;
  const v = own ? own.v : 1440;
  return +v >= 120 ? `${v} min (${+(v / 60).toFixed(1)} h)` : `${v} min`;
}
export const look = (n: string) => (CAT as any).acLook[n] || ['blue', 'warn'];
export const pal = (k: string) => (CAT as any).acPal[k] as [string, string];
export const glyph = (k: string) => (CAT as any).acGlyph[k] as string;
export const lockTxt = (by: string) => (by === 'lock' ? 'Set by platform' : 'Set by your provider');
export const srcTxt = (src?: string) =>
  !src
    ? 'from your provider'
    : /^Country default \((.+)\)$/.test(src)
      ? 'country reference (' + src.replace(/^Country default \((.+)\)$/, '$1') + ')'
      : 'from your provider';

/* ---------- a config ---------- */
export function fresh(A: any): any {
  const v: any = {};
  A.f.forEach((f: any) => {
    v[f.k] = clone(f.d);
    if (f.u === 'L or %') v[f.k + '_u'] = /Minimum/.test(f.l) ? '%' : 'L';
  });
  return {
    v,
    set: {},
    com: {
      till: 'Forever',
      sub: A.defOn !== false,
      days: [1, 1, 1, 1, 1, 1, 1],
      st: '00:00',
      en: '23:59',
      mode: { pu: 1, em: 0, sm: 0, bz: 0 },
      ig: A.igd != null ? A.igd : 30,
      iv: 10,
    },
    veh: [],
    rc: [],
    esc: { on: false, tpl: '', lv: [], grp: 10, occ: 24 },
  };
}
export const ivOf = (c: any) => (c.com.iv == null ? 10 : c.com.iv);
export const igL = (A: any) =>
  A.igu === 'min' ? ['Minutes to Ignore', 'minutes', 'min'] : ['Seconds to Ignore', 'seconds', 's'];
export function sevOf(A: any, c: any): string {
  if (c && AC_SEVS.includes(c.sev)) return c.sev;
  const p = c && c.esc && c.esc.pri;
  if (p) return p === 'High' && A.s === 'Critical' ? 'Critical' : p;
  return A.s;
}
export const priOf = (A: any, c: any) => {
  const x = sevOf(A, c);
  return x === 'Critical' ? 'High' : x;
};
export const tkOn = (A: any, c: any) =>
  A.cap && A.cap.tkSup === false
    ? false
    : c && c.tk != null && !A.tkLock
      ? !!c.tk
      : !!(A.tk && A.tk.v);
export const needRc = (c: any) => !!(c.com.mode.em || c.com.mode.sm);
export const pfOf = (A: any) => (A.p ? A.f.find((f: any) => f.k === A.p.k) : null);
export const puOf = (A: any, c: any) => {
  const f = pfOf(A);
  return f ? (f.u === 'L or %' ? c.v[f.k + '_u'] || 'L' : f.u || '') : '';
};
export const pName = (A: any) =>
  A.p.l.replace(/\s*(Limit|Maximum Threshold|Minimum Threshold|Threshold)$/, '');
export const trLabel = (A: any, t: string) =>
  t === 'param' ? pName(A) + (A.p.dir === 'up' ? ' reaches' : ' falls to') : AC_LAB[t];

/* ---------- people ---------- */
export const pool = (ext: any[]) => (AC_DIR as any[]).concat(ext);
export const person = (ext: any[], id: string) =>
  pool(ext).find((d) => d.id === id) || { n: '?', r: '', k: 'user', e: '', m: '', a: 0 };
export const capOf = (p: any) =>
  p.k === 'group'
    ? { pu: 1, em: 1, sm: 1 }
    : p.k === 'external'
      ? { pu: 0, em: !!p.e, sm: !!p.m }
      : { pu: !!p.a, em: !!p.e, sm: !!p.m };
export const defCh = (p: any) => {
  const c = capOf(p);
  return p.k === 'external'
    ? { pu: 0, em: c.em ? 1 : 0, sm: c.sm ? 1 : 0 }
    : { pu: c.pu ? 1 : 0, em: c.em ? 1 : 0, sm: 0 };
};

/* ---------- day-wise notification schedule ---------- */
export const t12 = (h: string) => {
  if (!h) return '';
  const [H, M] = h.split(':').map(Number);
  return (H! % 12 || 12) + ':' + String(M).padStart(2, '0') + ' ' + (H! < 12 ? 'AM' : 'PM');
};
const legacy = (c: any) => {
  const st = c.com.st || '00:00';
  const en = c.com.en || '23:59';
  return st <= en
    ? [{ s: st, e: en }]
    : [
        { s: '00:00', e: en },
        { s: st, e: '23:59' },
      ];
};
export const slotsOf = (c: any): Record<number, { s: string; e: string }[]> => {
  if (c.com.sched) return c.com.sched;
  const o: any = {};
  const l = legacy(c);
  for (let k = 0; k < 7; k++) o[k] = l.map((x) => ({ ...x }));
  return o;
};
export const schedW = (c: any) => {
  if (!c.com.sched) c.com.sched = slotsOf(c);
  return c.com.sched;
};
export const sortSl = (l: any[]) =>
  l.sort(
    (a, b) => (a.s || '~').localeCompare(b.s || '~') || (a.e || '~').localeCompare(b.e || '~'),
  );
export const syncSE = (c: any) => {
  const act: any[] = [];
  const sl = slotsOf(c);
  c.com.days.forEach((dd: number, k: number) => {
    if (dd) (sl[k] || []).forEach((x) => x.s && x.e && x.s < x.e && act.push(x));
  });
  if (act.length) {
    c.com.st = act.map((x) => x.s).sort()[0];
    c.com.en = act
      .map((x) => x.e)
      .sort()
      .pop();
  }
};
const isDefWin = (c: any) => {
  if (!c.com.days.every(Boolean)) return false;
  if (c.com.sched)
    return [0, 1, 2, 3, 4, 5, 6].every((k) => {
      const l = (c.com.sched[k] || []).filter((x: any) => x.s || x.e);
      return l.length === 1 && l[0].s === '00:00' && l[0].e === '23:59';
    });
  return (c.com.st || '00:00') === '00:00' && (c.com.en || '23:59') === '23:59';
};
export const whenOf = (c: any) =>
  c.com.when === 'always' || c.com.when === 'schedule'
    ? c.com.when
    : isDefWin(c)
      ? 'always'
      : 'schedule';
export function schText(A: any, c: any): string {
  if (A.always) return 'Always (safety alert)';
  if (A.id !== 4 && whenOf(c) === 'always') return 'Always';
  const sl = slotsOf(c);
  return c.com.days
    .map((dd: number, k: number) =>
      dd
        ? AC_DN[k] +
          ' ' +
          (sl[k] || [])
            .filter((x) => x.s && x.e)
            .map((x) => t12(x.s) + '–' + t12(x.e))
            .join(', ')
        : '',
    )
    .filter(Boolean)
    .join('; ');
}
export function schCheck(A: any, c: any) {
  const err: any = {};
  let n = 0;
  if (A.id !== 4 && (A.always || whenOf(c) === 'always')) return { err, n };
  if (!c.com.days.some(Boolean)) {
    err.none = 'Select at least one day.';
    n++;
  }
  if (A.id === 4) return { err, n };
  const sl = slotsOf(c);
  c.com.days.forEach((dd: number, k: number) => {
    if (!dd) return;
    const l = sl[k] || [];
    const r: any = { slots: l.map(() => ''), day: '' };
    if (!l.length) {
      r.day = 'Add at least one time slot, or remove ' + AC_DNF[k] + '.';
      n++;
    }
    l.forEach((x, q) => {
      let m = '';
      if (!x.s && !x.e) m = 'Start and end time are required.';
      else if (!x.s) m = 'Start time is required.';
      else if (!x.e) m = 'End time is required.';
      else if (x.s === x.e) m = 'Start and end time cannot be the same.';
      else if (x.e < x.s) m = 'End time must be later than start time.';
      r.slots[q] = m;
      if (m) n++;
    });
    const v = l
      .map((x, q) => ({ ...x, q }))
      .filter((x) => !r.slots[x.q])
      .sort((a, b) => a.s.localeCompare(b.s) || a.e.localeCompare(b.e));
    for (let q = 1; q < v.length; q++) {
      const a = v[q - 1]!;
      const b = v[q]!;
      let m = '';
      if (a.s === b.s && a.e === b.e) m = 'Duplicate of ' + t12(a.s) + ' – ' + t12(a.e) + '.';
      else if (b.s < a.e) m = 'Overlaps ' + t12(a.s) + ' – ' + t12(a.e) + '.';
      if (m) {
        r.slots[b.q] = m;
        n++;
      }
    }
    if (r.day || r.slots.some(Boolean)) err[k] = r;
  });
  return { err, n };
}

/* ---------- Effective till ---------- */
function zParts(ms: number, tz: string) {
  const p: Record<string, number> = {};
  new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  })
    .formatToParts(new Date(ms))
    .forEach((x) => x.type !== 'literal' && (p[x.type] = +x.value));
  return p;
}
function utcOf(y: number, m: number, d: number, h: number, mi: number, tz: string) {
  let t = Date.UTC(y, m - 1, d, h, mi);
  for (let i = 0; i < 3; i++) {
    const z = zParts(t, tz);
    t += Date.UTC(y, m - 1, d, h, mi) - Date.UTC(z.year!, z.month! - 1, z.day!, z.hour!, z.minute!);
  }
  return t;
}
export function tillEnd(c: any): number | null {
  const t = c.com.till;
  const at = c.com.tillAt || Date.now();
  if (t === 'One Week') return at + 7 * 864e5;
  if (t === 'One Month') {
    const z = zParts(at, ORG_TZ);
    let y = z.year!;
    let m = z.month! + 1;
    if (m > 12) {
      m = 1;
      y++;
    }
    const dim = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return utcOf(y, m, Math.min(z.day!, dim), z.hour!, z.minute!, ORG_TZ);
  }
  return null;
}
export const fmtD = (ms: number, time?: boolean) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: ORG_TZ,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(time ? { hour: 'numeric', minute: '2-digit', hour12: true } : {}),
  }).format(new Date(ms));
export const fmtYmd = (ymd: string) => {
  if (!ymd) return '';
  const [y, m, dd] = ymd.split('-').map(Number);
  return (
    dd +
    ' ' +
    ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m! - 1] +
    ' ' +
    y
  );
};
export function tillCheck(c: any, showReq: boolean) {
  if (c.com.till !== 'Custom Date Range') return '';
  const st = c.com.tillS || '';
  const en = c.com.tillE || '';
  if (!st || !en) return showReq ? 'Select a start date and an end date.' : '';
  if (en < st) return 'End date cannot be earlier than the start date.';
  return '';
}
export function tillDate(c: any, mod: string): string {
  if (c.com.till === 'One Week' || c.com.till === 'One Month') return fmtD(tillEnd(c)!);
  if (c.com.till === 'Custom Date Range') return c.com.tillE ? fmtYmd(c.com.tillE) : '—';
  const t = c.com.till;
  if (t === 'Forever') return 'Forever';
  const n = parseInt(t) || 0;
  const b = Date.parse(mod);
  if (!n || isNaN(b)) return t;
  const d = new Date(b + n * 864e5);
  return d.getDate() + ' ' + d.toLocaleString('en-GB', { month: 'short' }) + ' ' + d.getFullYear();
}

/* ---------- the list grid (one row per vehicle and alert) ---------- */
export function gridData(AL: any[], store: { cfg: any; sv: any }) {
  const hm = (x: string) => String(x || '').replace(/^0(\d)/, '$1');
  return Object.keys(store.sv).flatMap((id) => {
    const c = store.cfg[id];
    const A = AL.find((a) => a.id === +id);
    if (!c || !A) return [];
    return c.veh.map((p: string) => ({
      id: +id,
      plate: p,
      name: A.n,
      iv: A.noiv ? '—' : String(ivOf(c)) + (c.com.ivu === 'Hours' ? ' h' : ''),
      till: tillDate(c, store.sv[id].mod),
      sub: c.com.sub ? 'On' : 'Off',
      st: hm(A.id === 4 ? c.v.op_st || '00:00' : c.com.st),
      en: hm(A.id === 4 ? c.v.op_en || '23:59' : c.com.en),
      sched: schText(A, c),
      mode:
        ['pu', 'em', 'sm', 'bz']
          .filter((k) => c.com.mode[k])
          .map((k) => AC_CH[k])
          .join(', ') || '—',
    }));
  });
}

/* ---------- validation (the design's acValidate) ---------- */
export function validate(A: any, c: any, ext: any[], tried: boolean) {
  const fe: Record<string, string> = {};
  let nf = 0;
  A.f.forEach((f: any) => {
    const v = c.v[f.k];
    let m = '';
    if (f.m && (v === '' || v == null || (Array.isArray(v) && !v.length))) m = 'Required.';
    else if ((f.c === 'num' || f.c === 'dur') && v !== '' && v != null) {
      if (f.a != null && v < f.a) m = 'Minimum ' + f.a;
      else if (f.z != null && v > f.z) m = 'Maximum ' + f.z;
      else if (v < 0) m = 'Cannot be negative.';
    }
    fe[f.k] = m;
    if (m) nf++;
  });
  const warns: string[] = [];
  const recErr: string[] = [];
  const nr = needRc(c);
  if (nr && !c.rc.length) recErr.push('Add at least one recipient.');
  if (nr)
    c.rc.forEach((r: any) => {
      const p = person(ext, r.id);
      if (!p.a) recErr.push(p.n + ' is inactive; remove them.');
      if (!(r.ch.pu || r.ch.em || r.ch.sm)) recErr.push('Choose a channel for ' + p.n + '.');
      if (p.k === 'external' && !p.v)
        warns.push(p.n + ' is unverified (format checked, reachability not confirmed).');
    });
  const vehErr = c.veh.length ? '' : 'Select at least one vehicle.';
  const sch = schCheck(A, c);
  const tillErr = tillCheck(c, tried);
  const pf = pfOf(A);
  const base = pf && c.v[pf.k] !== '' && c.v[pf.k] != null ? +c.v[pf.k] : null;
  const pu = puOf(A, c);
  const esc = c.esc;
  const bad = { a: 0, o: 0, d: 0, l: 0 };
  const prev: any = {};
  const seenP: any = {};
  c.rc.forEach((r: any) => (seenP[r.id] = 'Level 0'));
  const lv = esc.lv.map((L: any, i: number) => {
    const o: any = { tr: L.tr.map(() => ''), msgs: [] };
    if (!L.en) return o;
    const seen: any = {};
    L.tr.forEach((t: any, j: number) => {
      const v = +t.value;
      let e = '';
      if (t.type === 'param') {
        if (base == null) {
          e = 'Enter the ' + pf.l.toLowerCase() + ' in step 1 first.';
          bad.a++;
        } else if (A.p.dir === 'up' ? !(v > base) : !(v < base)) {
          e =
            'Must be ' +
            (A.p.dir === 'up' ? 'above ' : 'below ') +
            base +
            ' ' +
            pu +
            ', the level at which this alert already fires.';
          bad.a++;
        }
      } else if (t.type === 'occurs') {
        if (!(v >= 2) || v % 1) {
          e = 'Whole number of 2 or more (the first occurrence is Level 0).';
          bad.a++;
        }
      } else if (t.type !== 'now' && !(v >= 1)) {
        e = 'Enter at least 1 minute.';
        bad.a++;
      }
      const key = t.type + ':' + (t.type === 'now' ? '' : v);
      if (!e && seen[key]) {
        e = 'Duplicate trigger in this level.';
        bad.d++;
      }
      seen[key] = 1;
      o.tr[j] = e;
    });
    ['param', 'active', 'occurs', 'noack', 'unres'].forEach((ty) => {
      const ix: number[] = [];
      L.tr.forEach((t: any, j: number) => t.type === ty && ix.push(j));
      if (!ix.length) return;
      const dn = ty === 'param' && A.p.dir === 'down';
      const vs = ix.map((j) => +L.tr[j].value);
      const cu = dn ? Math.max(...vs) : Math.min(...vs);
      const p = prev[ty];
      if (p && (dn ? cu >= p.v : cu <= p.v)) {
        const j = ix[vs.indexOf(cu)]!;
        if (!o.tr[j]) {
          o.tr[j] =
            'Must be ' + (dn ? 'lower' : 'higher') + ' than Level ' + p.n + ' (' + p.v + ').';
          bad.o++;
        }
      }
      prev[ty] = { n: i + 1, v: cu };
    });
    if (!L.tr.length) {
      o.msgs.push('Add at least one trigger.');
      bad.l++;
    }
    if (!L.rc.length) {
      o.msgs.push('Add at least one recipient.');
      bad.l++;
    }
    if (!(L.ch.pu || L.ch.em || L.ch.sm)) {
      o.msgs.push('Choose at least one channel.');
      bad.l++;
    }
    L.rc.forEach((id: string) => {
      const p = person(ext, id);
      if (seenP[id])
        warns.push(p.n + ' is notified in ' + seenP[id] + ' and Level ' + (i + 1) + '.');
      else seenP[id] = 'Level ' + (i + 1);
    });
    return o;
  });
  const on = esc.on && esc.lv.some((L: any) => L.en);
  const eerr = bad.a + bad.o + bad.d + bad.l + (esc.on && !on ? 1 : 0);
  const checks = (
    [
      ['Thresholds are beyond the configured trigger', bad.a],
      ['Each type gets stricter with each level', bad.o],
      ['No duplicate triggers', bad.d],
      ['Every level has a trigger, recipients and a channel', bad.l],
    ] as [string, number][]
  ).map((x) => ({
    cls: x[1] ? 'bad' : 'ok',
    t: (x[1] ? '✖ ' : '✔ ') + x[0] + (x[1] ? ' (' + x[1] + ')' : ''),
  }));
  if (esc.on && !on)
    checks.push({ cls: 'bad', t: '✖ Turn on at least one level, or switch escalation off' });
  const dupW = warns.filter((w) => /is notified in/.test(w)).length;
  checks.push(
    dupW
      ? { cls: 'w', t: '⚠ ' + dupW + ' person notified at more than one level' }
      : { cls: 'ok', t: '✔ No level notifies the same person twice' },
  );
  const tc = tillCheck(c, true);
  const all = [
    {
      cls: nf ? 'bad' : 'ok',
      t: (nf ? '✖ ' : '✔ ') + 'Trigger conditions' + (nf ? ' (' + nf + ' to fix)' : ''),
    },
    {
      cls: sch.n ? 'bad' : 'ok',
      t: (sch.n ? '✖ ' : '✔ ') + 'Notification period' + (sch.n ? ' (' + sch.n + ' to fix)' : ''),
    },
    { cls: tc ? 'bad' : 'ok', t: (tc ? '✖ ' : '✔ ') + 'Effective till' },
    {
      cls: vehErr ? 'bad' : 'ok',
      t:
        (vehErr ? '✖ ' : '✔ ') +
        'Vehicles' +
        (vehErr ? ' (none selected)' : ' (' + c.veh.length + ')'),
    },
    {
      cls: recErr.length ? 'bad' : 'ok',
      t:
        (recErr.length ? '✖ ' : '✔ ') +
        'Recipients and channels' +
        (recErr.length ? ' (' + recErr.length + ')' : ''),
    },
    {
      cls: esc.on && eerr ? 'bad' : 'ok',
      t: esc.on
        ? (eerr ? '✖ ' : '✔ ') + 'Escalation (' + esc.lv.length + ' levels)'
        : '✔ Escalation is off (allowed)',
    },
  ].concat(warns.length ? [{ cls: 'w', t: '⚠ ' + warns.length + ' warning(s): ' + warns[0] }] : []);
  return {
    fe,
    nf,
    vehErr,
    recErr,
    warns,
    lv,
    checks,
    all,
    base,
    pu,
    sch,
    tillErr,
    cant: nf > 0 || sch.n > 0 || !!tc || !!vehErr || recErr.length > 0 || (esc.on && eerr > 0),
  };
}

/** Changes ignored when telling whether an alert has unsaved edits (vehicles and _keys). */
export const strip = (x: any) => {
  const o = clone(x);
  delete o.veh;
  Object.keys(o).forEach((k) => k[0] === '_' && delete o[k]);
  if (o.esc) Object.keys(o.esc).forEach((k) => k[0] === '_' && delete o.esc[k]);
  return JSON.stringify(o);
};

// MVTS - Configuration (28) › Customers › Onboard customer (the design's cdWizView / cdWzNext), as React.
// Six steps: Company details, Solutions and contract, Alerts and reports, Alert settings,
// Company Admin, Review and activate. The company is created as a Draft after step 1, so
// "Save and close" keeps it; "Continue setup" on the list reopens it.
// Only the platform-staff Partner flow is built: it uses platform plans and activates directly
// (the "Send to the platform for activation" path is for customers of platform-owned partners).
/* eslint-disable @typescript-eslint/no-explicit-any -- the design's demo records are loosely shaped */
import { useState } from 'react';
import {
  CTY,
  CTY_TZ,
  alertName,
  alertsOf,
  audit,
  coById,
  emailOk,
  fmtDate,
  isoDay,
  PARTNER,
  solName,
  update,
  type Company,
  type State,
} from './data/store';
import { limTxt, repIds, repName, reportsOf, selSave, solIds } from './data/company';
import { activate, applyTemplate } from './data/alerts';
import { AlertRows } from './AlertOverrides';
import { SelTabs } from './Selector';
import { Ic, PhSelect } from './ui';
import { RolePicker, useCompanyRoleState } from './CompanyRoles';
import { checkCompanyRoles } from '@iotify/core';
import {
  hashPassword,
  passwordProblem,
  useCreateRealCompany,
  useCustomerRoles,
  useEmailTaken,
} from './RealCompany';

const STEPS = [
  'Company details',
  'Solutions and contract',
  'Alerts and reports',
  'Alert settings',
  'Company Admin',
  'Review and activate',
];
export interface WizState {
  step: number;
  id: string | null;
  d: Record<string, any>;
}

/** A new wizard, or one reopened for a Draft company ("Continue setup"). */
export function newWiz(): WizState {
  return { step: 0, id: null, d: { cty: 'India', sol: ['vt'] } };
}
export function continueWiz(s: State, c: Company): WizState {
  const sub = (c.subs || {})[c.sol[0]!] || ({} as any);
  return {
    step: c.sol.length ? 2 : 1,
    id: c.id,
    d: {
      n: c.n,
      code: c.code,
      cty: c.cty,
      tz: c.tz,
      addr: c.addr,
      city: c.city,
      cname: c.contact.name,
      cemail: c.contact.email,
      cphone: c.contact.phone,
      sol: c.sol.slice(),
      start: sub.start,
      end: sub.end,
      trial: sub.trial,
      tpl: c.tpl || '',
      plan: c.plan || c.planReq || '',
      selA: alertsOf(s, c).slice(),
      selR: reportsOf(s, c).slice(),
      selInit: c.sol.slice(),
      aname: ((c.users || [])[0] || {}).name,
      aemail: ((c.users || [])[0] || {}).email,
      pwHash: ((c.users || [])[0] || {}).pw,
      roles: Array.isArray(c.roles) ? c.roles.slice() : undefined,
    },
  };
}

export function Wizard(p: {
  s: State;
  wiz: WizState;
  setWiz: (w: WizState | null) => void;
  onClose: () => void;
  onDone: (id: string) => void;
  toast: (m: string) => void;
}) {
  const { s, wiz } = p;
  const z = wiz;
  const d = z.d;
  const co = z.id ? coById(s, z.id) : undefined;
  // the signed-in partner decides the solutions on offer and whose plans apply (cdWizView)
  const planOwn = PARTNER || 'platform';
  const offer: string[] = PARTNER
    ? (s.CM.ptns.find((x: any) => x.id === PARTNER) || {}).offer || []
    : Object.keys(s.CM.pub.sol);
  const [err, setErr] = useState('');
  const [pendRm, setPendRm] = useState<string | null>(null);
  // Roles available to the company (developer's request, 12 Dec 2026; not in the design)
  const rs = useCompanyRoleState(co);
  const roleSel: string[] = d.roles ?? rs.current;
  // Real company and sign-in accounts on activation; the partner sets the passwords (12 Dec 2026)
  const createReal = useCreateRealCompany();
  const emailTaken = useEmailTaken();
  const custRoles = useCustomerRoles();
  const [busy, setBusy] = useState(false);
  const setD = (patch: Record<string, any>) => p.setWiz({ ...z, d: { ...d, ...patch } });
  const go = (step: number) => {
    setErr('');
    p.setWiz({ ...z, step });
  };

  /** Validates and saves the current step (the design's cdWzNext). Returns the new wizard or null. */
  const next = (pwHash?: string): WizState | null => {
    const e = (t: string) => {
      setErr(t);
      return null;
    };
    const v = (k: string) => String(d[k] || '').trim();
    if (z.step === 0) {
      if (
        !v('n') ||
        !v('code') ||
        !v('addr') ||
        !v('city') ||
        !v('cname') ||
        !v('cemail') ||
        !v('cphone')
      )
        return e('Fill in all required fields.');
      if (!/^[A-Za-z0-9]{3,12}$/.test(v('code')))
        return e('Company code: 3–12 letters and digits.');
      if (!emailOk(v('cemail'))) return e('Enter a valid contact e-mail.');
      const dup = s.CM.cos.find(
        (c: Company) =>
          c.id !== z.id &&
          (c.ptn || '') === PARTNER &&
          (c.n.toLowerCase() === v('n').toLowerCase() ||
            (c.code || '').toLowerCase() === v('code').toLowerCase()),
      );
      if (dup) return e('A customer with this name or code already exists.');
      // a partner with its own brand has a company allowance from the platform (cdEntCos)
      if (!z.id) {
        const pt = PARTNER && s.CM.ptns.find((x: any) => x.id === PARTNER);
        if (pt && pt.own === 'dealer' && pt.ent) {
          const n = s.CM.cos.filter(
            (c: Company) => c.ptn === PARTNER && c.status !== 'Deactivated',
          ).length;
          if (n >= pt.ent.cos)
            return e(
              `Your platform allowance is ${pt.ent.cos} companies and you have ${n}. Contact the platform to raise it.`,
            );
        }
      }
      let id = z.id;
      update((st) => {
        let c = id ? coById(st, id) : undefined;
        if (!c) {
          id = 'c' + (Math.max(...st.CM.cos.map((x: Company) => +x.id.slice(1))) + 1);
          c = {
            id,
            n: v('n'),
            cty: d.cty || 'India',
            ptn: PARTNER,
            sol: [],
            ov: {},
            lk: {},
            dis: {},
            rel: st.CM.pub.rel,
            status: 'Draft',
            created: Date.now(),
            subs: {},
            users: [],
            notices: [],
            grants: [],
          } as any;
          st.CM.cos.push(c);
          audit(st, v('n'), 'Customer', 'Customer created as draft', '', 'Draft', '');
        }
        Object.assign(c!, {
          n: v('n'),
          code: c!.status === 'Draft' ? v('code').toUpperCase() : c!.code,
          cty: d.cty || 'India',
          tz: d.tz || CTY_TZ[d.cty || 'India'],
          addr: v('addr'),
          city: v('city'),
          contact: { name: v('cname'), email: v('cemail'), phone: v('cphone') },
        });
      });
      return { ...z, id, step: 1 };
    }
    if (z.step === 1) {
      const sol: string[] = d.sol || [];
      const start = d.start || isoDay(Date.now());
      if (!sol.length) return e('Select at least one solution.');
      if (!start) return e('Enter the contract start date.');
      if (d.end && d.end <= start) return e('Contract end must be after the start.');
      const pl = s.CM.plans.find((x: any) => x.id === d.plan);
      if (!pl) return e('Choose a plan.');
      const miss = sol.filter((k) => !pl.sol.includes(k));
      if (miss.length)
        return e(`The ${pl.n} plan does not include ${miss.map((k) => solName(s, k)).join(', ')}.`);
      const selA: number[] = (d.selA || []).slice();
      const selR: string[] = (d.selR || []).slice();
      const selInit: string[] = (d.selInit || []).filter((k: string) => sol.includes(k));
      sol.forEach((k) => {
        if (!selInit.includes(k)) {
          solIds(s, k).forEach((a) => selA.includes(a) || selA.push(a));
          repIds(s, k).forEach((x) => selR.includes(x) || selR.push(x));
          selInit.push(k);
        }
      });
      update((st) => {
        const c = coById(st, z.id!)!;
        c.plan = pl.id;
        c.planReq = null;
        c.sol = sol.slice();
        c.subs = {};
        sol.forEach((k) => (c.subs![k] = { start, end: d.end || '', trial: '', status: 'Active' }));
        if (d.tpl && c.tpl !== d.tpl) {
          const t = st.CM.tpls.find((x: any) => x.id === d.tpl);
          if (t) applyTemplate(st, c, t);
        }
      });
      return { ...z, step: 2, d: { ...d, start, selA, selR, selInit } };
    }
    if (z.step === 2) {
      update((st) => {
        selSave(st, coById(st, z.id!)!, d.selA || [], d.selR || [], null);
      });
      return { ...z, step: 3 };
    }
    if (z.step === 3) return { ...z, step: 4 };
    if (z.step === 4) {
      if (!v('aname') || !v('aemail')) return e('Enter the Company Admin name and e-mail.');
      if (!emailOk(v('aemail'))) return e('Enter a valid e-mail.');
      const em = v('aemail').toLowerCase();
      if (
        s.CM.cos.some((c: Company) =>
          (c.users || []).some(
            (u: any) => u.email.toLowerCase() === em && !(c.id === z.id && u.id === z.id + 'u1'),
          ),
        )
      )
        return e('This e-mail is already used by another user.');
      if (emailTaken(v('aemail')))
        return e('This e-mail already signs in to IoTIFY. Use another e-mail.');
      const hash = pwHash || d.pwHash;
      if (!hash) return e('Set the Company Admin password.');
      const chk = checkCompanyRoles(rs.roles, roleSel, {});
      if (!chk.roleIds.length) return e('The roles could not be loaded. Try again.');
      update((st) => {
        const rc = coById(st, z.id!)!;
        rc.roles = chk.roleIds;
      });
      update((st) => {
        const c = coById(st, z.id!)!;
        c.users = (c.users || []).filter((u: any) => u.id !== c.id + 'u1');
        c.users.unshift({
          id: c.id + 'u1',
          name: v('aname'),
          email: v('aemail'),
          role: 'Admin',
          roleId: custRoles.admin?.id,
          status: 'Prepared',
          pw: hash,
          last: 0,
        });
      });
      return { ...z, step: 5, d: { ...d, pwHash: hash, pw: '', pw2: '' } };
    }
    return z;
  };
  const doNext = async () => {
    let hash: string | undefined;
    // A new password (or none yet): check it, then keep only its hash (never the password).
    if (z.step === 4 && (d.pw || d.pw2 || !d.pwHash)) {
      const pr = passwordProblem(String(d.pw || ''), String(d.pw2 || ''));
      if (pr) return setErr(pr);
      hash = await hashPassword(String(d.pw));
    }
    const r = next(hash);
    if (r) {
      setErr('');
      p.setWiz(r);
    }
  };

  /* items selected only because of one solution (removing it removes them) */
  const exclusive = (k: string, kind: 'a' | 'r') => {
    const rest: string[] = (d.sol || []).filter((x: string) => x !== k);
    const ids = (x: string) => (kind === 'a' ? solIds(s, x) : repIds(s, x)) as (number | string)[];
    const keep = new Set(rest.flatMap(ids));
    const sel: (number | string)[] = (kind === 'a' ? d.selA : d.selR) || [];
    return ids(k).filter((id) => !keep.has(id) && sel.includes(id));
  };
  const toggleSol = (k: string, on: boolean) => {
    const sol: string[] = d.sol || [];
    if (
      !on &&
      (d.selInit || []).includes(k) &&
      (exclusive(k, 'a').length || exclusive(k, 'r').length)
    ) {
      setPendRm(k);
      return;
    }
    setD({
      sol: on ? [...sol, k] : sol.filter((x) => x !== k),
      ...(on ? {} : { selInit: (d.selInit || []).filter((x: string) => x !== k) }),
    });
  };

  const inp = (k: string, l: string, req: boolean, ph = '', dis = false) => (
    <label className="cmf">
      <span>
        {l}
        {req ? ' *' : ''}
      </span>
      <input
        className="cmin"
        value={d[k] || ''}
        placeholder={ph}
        disabled={dis}
        onChange={(e) => setD({ [k]: e.target.value })}
      />
    </label>
  );

  let body: React.ReactNode = null;
  if (z.step === 0)
    body = (
      <div className="cmform">
        {inp('n', 'Company name', true, 'e.g. Coastal Movers')}
        {inp(
          'code',
          'Company code',
          true,
          '3–12 letters and digits',
          !!co && co.status !== 'Draft',
        )}
        <label className="cmf">
          <span>Country *</span>
          <select
            className="cmin"
            value={d.cty || 'India'}
            onChange={(e) => setD({ cty: e.target.value })}
          >
            {CTY.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label className="cmf">
          <span>Time zone</span>
          <input
            className="cmin"
            value={d.tz || CTY_TZ[d.cty || 'India']}
            onChange={(e) => setD({ tz: e.target.value })}
          />
        </label>
        {inp('addr', 'Address line 1', true)}
        {inp('city', 'City', true)}
        {inp('cname', 'Primary contact name', true)}
        {inp('cemail', 'Primary contact e-mail', true)}
        {inp('cphone', 'Primary contact phone', true)}
      </div>
    );
  else if (z.step === 1) {
    const plans = s.CM.plans.filter(
      (x: any) => x.own === planOwn && x.st === 'Active' && !x.legacy,
    );
    const ea = pendRm ? exclusive(pendRm, 'a') : [];
    const er = pendRm ? exclusive(pendRm, 'r') : [];
    body = (
      <>
        <div className="cmf s2">
          <span>Purchased solutions *</span>
          <div className="cmchips">
            {Object.entries(s.CM.pub.sol)
              .filter(([k]) => offer.includes(k))
              .map(([k, x]: [string, any]) => (
                <label className="cmck" key={k}>
                  <input
                    type="checkbox"
                    checked={(d.sol || []).includes(k)}
                    onChange={(e) => toggleSol(k, e.target.checked)}
                  />
                  {x.n} <small className="hint">{x.al.length} alerts</small>
                </label>
              ))}
          </div>
        </div>
        <div className="cmform" style={{ marginTop: 10 }}>
          <label className="cmf">
            <span>Contract start *</span>
            <input
              className="cmin"
              type="date"
              value={d.start || isoDay(Date.now())}
              onChange={(e) => setD({ start: e.target.value })}
            />
          </label>
          <label className="cmf">
            <span>Contract end</span>
            <input
              className="cmin"
              type="date"
              value={d.end || ''}
              onChange={(e) => setD({ end: e.target.value })}
            />
          </label>
          <label className="cmf">
            <span>Plan *</span>
            <PhSelect
              value={d.plan || ''}
              onChange={(v) => setD({ plan: v })}
              empty="Choose a plan"
              opts={plans.map((x: any) => [x.id, `${x.n} · ${limTxt(x)}`])}
            />
          </label>
          <label className="cmf">
            <span>Template</span>
            <PhSelect
              value={d.tpl || ''}
              onChange={(v) => setD({ tpl: v })}
              empty="None: product defaults"
              opts={s.CM.tpls.filter((t: any) => t.ptn === PARTNER).map((t: any) => [t.id, t.n])}
            />
          </label>
        </div>
        <div className="hint">
          The plan sets vehicle, device and SIM limits. No trial period. You choose the alerts and
          reports in the next step.
        </div>
        {pendRm ? (
          <div className="note warn">
            Removing <b>{solName(s, pendRm)}</b> also removes {ea.length} selected alert
            {ea.length === 1 ? '' : 's'} and {er.length} report{er.length === 1 ? '' : 's'} that
            belong only to it:{' '}
            {[
              ...ea.map((a) => alertName(s, a as number)),
              ...er.map((x) => repName(s, x as string)),
            ].join(', ')}
            . Shared ones stay selected.
            <span className="sp" />
            <button type="button" className="btn2" onClick={() => setPendRm(null)}>
              Keep the solution
            </button>
            <button
              type="button"
              className="cta"
              onClick={() => {
                setD({
                  selA: (d.selA || []).filter((a: number) => !ea.includes(a)),
                  selR: (d.selR || []).filter((x: string) => !er.includes(x)),
                  sol: (d.sol || []).filter((x: string) => x !== pendRm),
                  selInit: (d.selInit || []).filter((x: string) => x !== pendRm),
                });
                setPendRm(null);
              }}
            >
              Remove
            </button>
          </div>
        ) : null}
      </>
    );
  } else if (z.step === 2)
    body = (
      <>
        <div className="hint" style={{ marginBottom: 8 }}>
          Only selected alerts and reports are given to the customer. Lists come from the alert
          master and report master for{' '}
          {(d.sol || []).map((k: string) => solName(s, k)).join(' and ')}.
        </div>
        <SelTabs
          s={s}
          sols={d.sol || []}
          selA={d.selA || []}
          selR={d.selR || []}
          setSelA={(v) => setD({ selA: v })}
          setSelR={(v) => setD({ selR: v })}
        />
      </>
    );
  else if (z.step === 3 && co) {
    const ids = alertsOf(s, co);
    body = (
      <>
        <div className="note">
          {ids.length} alerts from the purchased solutions, pre-filled from product defaults
          {co.cty ? ', the ' + co.cty + ' speed reference' : ''}
          {co.tpl ? ' and the template' : ''}. Review values the product lets you change; recipients
          and escalation are set by the customer.
        </div>
        <div className="gridwrap cmtw" style={{ padding: 0 }}>
          <table className="cmtbl">
            <thead>
              <tr>
                <th>Alert</th>
                <th>Severity</th>
                <th>Key values</th>
                <th>Ticket</th>
                <th>Company status</th>
                <th>Changes</th>
                <th />
              </tr>
            </thead>
            <tbody>
              <AlertRows s={s} co={co} ids={ids.filter((a) => !co.dis[a])} toast={p.toast} />
            </tbody>
          </table>
        </div>
      </>
    );
  } else if (z.step === 4)
    body = (
      <>
        <div className="cmform">
          {inp('aname', 'Company Admin name', true)}
          {inp('aemail', 'Company Admin e-mail', true)}
          <div className="cmf">
            <span>Role</span>
            <b>{custRoles.admin?.name ?? 'Company Admin'}</b>
          </div>
          <label className="cmf">
            <span>Password{d.pwHash ? '' : ' *'}</span>
            <input
              className="cmin"
              type="password"
              autoComplete="new-password"
              value={d.pw || ''}
              placeholder={
                d.pwHash ? 'Set · type to change' : 'At least 8 characters, a letter and a digit'
              }
              onChange={(e) => setD({ pw: e.target.value })}
            />
          </label>
          <label className="cmf">
            <span>Confirm password{d.pwHash ? '' : ' *'}</span>
            <input
              className="cmin"
              type="password"
              autoComplete="new-password"
              value={d.pw2 || ''}
              onChange={(e) => setD({ pw2: e.target.value })}
            />
          </label>
        </div>
        <div className="hint">
          You set the Company Admin’s password and give it to them yourself. Once you activate the
          customer, they sign in to the Customer portal with this e-mail and password. No invitation
          or link is sent; only a secure hash of the password is stored.
        </div>
        <div className="cmf" style={{ marginTop: 16 }}>
          <span>Roles available to this company</span>
          <small className="hint">
            Only these roles can be given to the company’s users. Roles come from the Role Master.
          </small>
        </div>
        {rs.error ? (
          <div className="err">The roles could not be loaded.</div>
        ) : rs.loading ? (
          <div className="hint">Loading roles…</div>
        ) : (
          <RolePicker roles={rs.roles} sel={roleSel} setSel={(v) => setD({ roles: v })} />
        )}
      </>
    );
  else if (z.step === 5 && co) {
    const selA = alertsOf(s, co);
    const selR = reportsOf(s, co);
    const sub = (co.subs || {})[co.sol[0]!] || ({} as any);
    const pl = s.CM.plans.find((x: any) => x.id === co.plan);
    const rows: [string, React.ReactNode, number][] = [
      ['Company', `${co.n} · ${co.code} · ${co.cty} (${co.tz || CTY_TZ[co.cty]})`, 0],
      ['Contact', `${co.contact.name} · ${co.contact.email} · ${co.contact.phone}`, 0],
      [
        'Solutions',
        co.sol.map((k) => solName(s, k)).join(', ') +
          ' · from ' +
          fmtDate(sub.start) +
          (sub.end ? ' to ' + fmtDate(sub.end) : ''),
        1,
      ],
      ['Plan', pl ? pl.n + ' plan' : 'No plan', 1],
      [
        'Totals',
        <>
          <b>{selA.length}</b> alerts · <b>{selR.length}</b> reports
        </>,
        2,
      ],
      [
        'Alert settings',
        Object.values(co.ov).reduce((n: number, o: any) => n + Object.keys(o).length, 0) +
          ' partner overrides',
        3,
      ],
      ['Company Admin', `${d.aname || ''} · ${d.aemail || ''}`, 4],
      [
        'Roles',
        rs.roles
          .filter((r) => ((co.roles as string[] | undefined) ?? rs.current).includes(r.id))
          .map((r) => r.name)
          .join(', ') || '—',
        4,
      ],
    ];
    body = (
      <>
        <div className="cdsum">
          {rows.map(([k, v, st]) => (
            <div className="cdsr" key={k}>
              <span>{k}</span>
              <b>{v}</b>
              <button type="button" className="aclink" onClick={() => go(st)}>
                Edit
              </button>
            </div>
          ))}
          <div className="cdsr">
            <span>Alerts and reports by solution</span>
            <div>
              {co.sol.map((k) => {
                const A = solIds(s, k).filter((a) => selA.includes(a));
                const R = repIds(s, k).filter((r) => selR.includes(r));
                return (
                  <div className="cdrevsol" key={k}>
                    <b>{solName(s, k)}</b>
                    <div>
                      <span className="hint">
                        Alerts {A.length} of {solIds(s, k).length}:
                      </span>{' '}
                      {A.length ? (
                        A.map((a) => (
                          <span className="cdsumc" key={a}>
                            {alertName(s, a)}
                          </span>
                        ))
                      ) : (
                        <span className="hint">none</span>
                      )}
                    </div>
                    <div>
                      <span className="hint">
                        Reports {R.length} of {repIds(s, k).length}:
                      </span>{' '}
                      {R.length ? (
                        R.map((r) => (
                          <span className="cdsumc" key={r}>
                            {repName(s, r)}
                          </span>
                        ))
                      ) : (
                        <span className="hint">none</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <button type="button" className="aclink" onClick={() => go(2)}>
              Edit
            </button>
          </div>
        </div>
        <div className="note">
          Activate sends the invitation from <b>EIT Smart Track</b> (platform sender until your
          sender is verified) and starts the contract. You and the customer then add vehicles,
          devices and SIMs from Manage company.
        </div>
      </>
    );
  }

  return (
    <div className="sec cdwiz">
      <h4>
        <Ic n="plus" s={16} />
        Onboard customer{co ? ' · ' + co.n : ''}
        <span className="sp" />
        <span className="pill neu">{co ? co.status : 'New'}</span>
      </h4>
      <div className="cdsteps">
        {STEPS.map((x, i) => (
          <span className={'cdstep' + (i === z.step ? ' on' : i < z.step ? ' done' : '')} key={x}>
            <b>{i + 1}</b>
            {x}
          </span>
        ))}
      </div>
      {body}
      <div className="err">{err}</div>
      <div className="acts2">
        <button type="button" className="btn2" onClick={p.onClose}>
          {co ? 'Save and close' : 'Cancel'}
        </button>
        <span className="sp" />
        {z.step > 0 ? (
          <button type="button" className="btn2" onClick={() => go(z.step - 1)}>
            Back
          </button>
        ) : null}
        {z.step < 5 ? (
          <button type="button" className="cta" onClick={() => void doNext()}>
            Next
          </button>
        ) : (
          <>
            <button
              type="button"
              className="btn2"
              onClick={() => {
                update((st) => {
                  const c = coById(st, z.id!)!;
                  c.status = 'Pending activation';
                  audit(
                    st,
                    c.n,
                    'Lifecycle',
                    'Saved as pending activation',
                    'Draft',
                    'Pending activation',
                    '',
                  );
                });
                p.toast(co!.n + ' saved as pending activation');
                p.onDone(z.id!);
              }}
            >
              Save as pending activation
            </button>
            <button
              type="button"
              className="cta"
              disabled={busy}
              onClick={async () => {
                if (!co!.sol.length || !(co!.users || []).length)
                  return setErr('A solution and a Company Admin are required.');
                // Creates the real company and its sign-in accounts first; nothing changes if it fails.
                setBusy(true);
                const r = await createReal(co!);
                setBusy(false);
                if ('error' in r) return setErr(r.error);
                update((st) => {
                  const c = coById(st, z.id!)!;
                  c.real = r.id;
                  activate(st, c);
                });
                p.toast(co!.n + ' activated · its users can sign in now');
                p.onDone(z.id!);
              }}
            >
              <Ic n="check" s={14} />
              Activate customer
            </button>
          </>
        )}
      </div>
    </div>
  );
}

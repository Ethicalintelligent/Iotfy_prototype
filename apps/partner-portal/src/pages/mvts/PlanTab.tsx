// MVTS - Configuration (28) › Customers › company › Plan and solutions (the design's cdPlanCard and
// the "subs" tab of cdWorkspace): plan and usage, change plan, renew, solutions with add / renew /
// remove, and the alert and report assignment editor.
// The "Request change" form only appears for customers of platform-owned partners, whose
// subscriptions the platform manages; the platform-staff Partner never sees those customers.
/* eslint-disable @typescript-eslint/no-explicit-any -- the design's demo records are loosely shaped */
import { useState } from 'react';
import {
  LIMITS,
  alertName,
  alertsOf,
  audit,
  coById,
  fmtDate,
  isoDay,
  limit,
  notify,
  plan,
  solName,
  subDays,
  subSt,
  update,
  usage,
  planWarn,
  type Company,
  type State,
} from './data/store';
import {
  applyPlan,
  asgNew,
  asgOf,
  canSub,
  limTxt,
  modelA,
  planName,
  planOwner,
  plansFor,
  renewAll,
  repIds,
  repOf,
  reportsOf,
  selSave,
  solIds,
} from './data/company';
import { SelTabs } from './Selector';
import { useSolutionSync } from './data/neonSolutions';
import { Ic, fmtT } from './ui';

const D = 864e5;
const GRACE = 3;

export function PlanTab({ s, co, toast }: { s: State; co: Company; toast: (m: string) => void }) {
  const can = canSub(s, co);
  const offer: string[] = co.ptn
    ? (s.CM.ptns.find((x: any) => x.id === co.ptn) || {}).offer || []
    : Object.keys(s.CM.pub.sol);
  const avail = offer.filter((k) => !co.sol.includes(k));
  const [planEd, setPlanEd] = useState(false);
  const [np, setNp] = useState('');
  const [pWhy, setPWhy] = useState('');
  const [pErr, setPErr] = useState('');
  const [subAdd, setSubAdd] = useState(false);
  const [sa, setSa] = useState({ k: '', start: '', end: '' });
  const [rm, setRm] = useState<string | null>(null);
  const [rmWhy, setRmWhy] = useState('');
  const [asg, setAsg] = useState<{ selA: number[]; selR: string[] } | null>(null);
  const [aWhy, setAWhy] = useState('');
  const [aErr, setAErr] = useState('');
  // Solutions the customer apps act on (GPS Fuel Monitoring = N005) are also written to Neon for the
  // paired real company; a failed save shows Neon's own error text.
  const syncSol = useSolutionSync();
  const toNeon = (k: string, active: boolean, start?: string) =>
    void syncSol(co.id, k, active, start).catch((e: unknown) =>
      toast(solName(s, k) + ' was not saved for the customer app: ' + ((e as Error)?.message ?? String(e))),
    );
  const editCo = (fn: (st: State, c: Company) => void) =>
    update((st) => fn(st, coById(st, co.id)!));
  const openAsg = () => {
    setAsg({ selA: alertsOf(s, co).slice(), selR: reportsOf(s, co).slice() });
    setAWhy('');
    setAErr('');
  };

  /* ---------- plan and usage ---------- */
  const p = plan(s, co);
  const A = modelA(s, co.ptn || '');
  const pend = s.CM.sreq.filter((r: any) => r.co === co.id && r.status === 'Pending');
  const nx = co.planNext && s.CM.plans.find((x: any) => x.id === co.planNext);
  const w = planWarn(s, co);
  const opts = plansFor(s, co).filter((x: any) => x.id !== co.plan);
  const usageCell = (k: string) => {
    const u = usage(s, co)[k]!;
    const l = limit(s, co, k);
    if (l == null)
      return (
        <>
          {u} <small className="hint">no limit</small>
        </>
      );
    const pc = l ? u / l : 1;
    return (
      <span className={'cduse' + (pc >= 1 ? ' bad' : pc >= 0.8 ? ' warn' : '')}>
        {u} of {l}
      </span>
    );
  };
  const savePlan = () => {
    const npl = s.CM.plans.find((x: any) => x.id === (np || (opts[0] || {}).id));
    if (!npl) return setPErr('Choose a plan.');
    if (!pWhy.trim()) return setPErr('Add a reason.');
    let e = '';
    let next = '';
    editCo((st, c) => {
      e = applyPlan(st, c, npl, pWhy.trim());
      next = c.planNext;
    });
    if (e) return setPErr(e);
    setPlanEd(false);
    toast(
      next === npl.id ? 'Downgrade scheduled for the next renewal' : 'Plan changed to ' + npl.n,
    );
  };
  const planCard = (
    <div className="card cdplan">
      <div className="chead">
        <h3>Plan and usage</h3>
        <span className="sp" />
        <small>
          {A
            ? 'Managed by the platform'
            : planOwner(s, co) === 'platform'
              ? 'Platform plan'
              : 'Your plan'}
        </small>
        {can && !planEd ? (
          <>
            <button
              type="button"
              className="btn2"
              onClick={() => {
                setPlanEd(true);
                setNp('');
                setPWhy('');
                setPErr('');
              }}
            >
              Change plan
            </button>
            <button
              type="button"
              className="btn2"
              onClick={() => {
                editCo((st, c) => renewAll(st, c, ''));
                toast('Renewed for ' + ((p || {}).months || 12) + ' months');
              }}
            >
              Renew all solutions
            </button>
          </>
        ) : null}
      </div>
      <div style={{ padding: '0 12px 12px' }}>
        <div className="cmform cdplanf">
          <div className="cmf">
            <span>Plan</span>
            <b>
              {p
                ? p.n
                : co.planReq
                  ? 'Requested: ' +
                    ((s.CM.plans.find((x: any) => x.id === co.planReq) || {}).n || '—')
                  : 'None'}
            </b>
            <small className="hint">{p ? p.desc || '' : ''}</small>
          </div>
          {LIMITS.map(([k, lab]) => (
            <div className="cmf" key={k}>
              <span>{lab}</span>
              <b>{usageCell(k)}</b>
            </div>
          ))}
          <div className="cmf s2">
            <span>Features</span>
            <b style={{ fontWeight: 500 }}>{p ? (p.feat || []).join(', ') || '—' : '—'}</b>
          </div>
        </div>
        {nx ? (
          <div className="note">
            Changes to <b>{nx.n}</b> at the next renewal.
          </div>
        ) : null}
        {w.length ? (
          <div className="note warn">{w.join(' · ')}. Adding more is blocked at the limit.</div>
        ) : null}
        {pend.map((r: any) => (
          <div className="note" key={r.id}>
            Request {r.id}: {r.type}
            {r.plan ? ' · ' + ((s.CM.plans.find((x: any) => x.id === r.plan) || {}).n || '—') : ''},
            waiting for the platform since {fmtT(r.at)}.
          </div>
        ))}
        {planEd ? (
          <div className="sec cdinl">
            <h4>
              <Ic n="layers" s={15} />
              Change plan
            </h4>
            <div className="cmform">
              <label className="cmf">
                <span>New plan</span>
                <select
                  className="cmin"
                  value={np || (opts[0] || {}).id || ''}
                  onChange={(e) => setNp(e.target.value)}
                >
                  {opts.map((x: any) => (
                    <option value={x.id} key={x.id}>
                      {x.n} · {limTxt(x)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="cmf s2">
                <span>Reason (required)</span>
                <input className="cmin" value={pWhy} onChange={(e) => setPWhy(e.target.value)} />
              </label>
            </div>
            <div className="hint">
              Upgrades apply now. Downgrades apply at the next renewal; nothing is deleted, but
              adding is blocked while the company is over a limit.
            </div>
            <div className="err">{pErr}</div>
            <div className="acts2">
              <span className="sp" />
              <button type="button" className="btn2" onClick={() => setPlanEd(false)}>
                Cancel
              </button>
              <button type="button" className="cta" onClick={savePlan}>
                Save plan
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );

  /* ---------- solutions ---------- */
  const addSol = () => {
    const k = sa.k || avail[0]!;
    const st = sa.start || isoDay(Date.now());
    const en = sa.end;
    if (en && st && en <= st) return toast('End must be after start');
    if (p && !p.sol.includes(k))
      return toast(`The ${p.n} plan does not include ${solName(s, k)}. Change the plan first.`);
    const box: { c?: Company } = {};
    editCo((S, c) => {
      c.subs = c.subs || {};
      c.subs[k] = { start: st, end: en, trial: '', status: 'Active' };
      if (!c.sol.includes(k)) c.sol.push(k);
      c.asg = c.asg || {};
      c.asgBase = c.asgBase || {};
      c.asg[k] = solIds(S, k).slice();
      c.asgBase[k] = solIds(S, k).slice();
      audit(
        S,
        c.n,
        'Subscription',
        'Solution added: ' + solName(S, k),
        '',
        st + ' to ' + (en || 'open'),
      );
      c.rasg = c.rasg || {};
      c.rasg[k] = repIds(S, k).slice();
      box.c = c;
    });
    setSubAdd(false);
    toNeon(k, true, st);
    if (box.c) {
      // the editor opens with the company's alerts and reports, the new solution's all selected
      setAsg({ selA: alertsOf(s, box.c), selR: reportsOf(s, box.c) });
      setAWhy('');
      setAErr('');
    }
    toast('Solution added · choose its alerts and reports');
  };
  const renew = (k: string) => {
    let end = '';
    editCo((S, c) => {
      const x = c.subs![k]!;
      const base = x.end && subDays(x.end)! > 0 ? Date.parse(x.end) : Date.now();
      const old = x.end;
      x.end = isoDay(base + 365 * D);
      x.status = 'Active';
      if (!c.sol.includes(k)) c.sol.push(k);
      audit(S, c.n, 'Subscription', 'Renewed ' + solName(S, k), old, x.end);
      notify(S, c, solName(S, k) + ' renewed until ' + fmtDate(x.end) + '.');
      end = x.end;
    });
    toNeon(k, true);
    toast('Renewed until ' + fmtDate(end));
  };
  const lost = rm
    ? alertsOf(s, co).filter(
        (a) => !alertsOf(s, { ...co, sol: co.sol.filter((x) => x !== rm) }).includes(a),
      )
    : [];
  const confirmRm = () => {
    if (!rmWhy.trim()) return toast('Add a reason');
    const k = rm!;
    editCo((S, c) => {
      c.sol = c.sol.filter((x) => x !== k);
      if (c.subs && c.subs[k]) c.subs[k]!.status = 'Removed';
      audit(
        S,
        c.n,
        'Subscription',
        'Solution removed: ' + solName(S, k),
        'Active',
        'Removed',
        rmWhy.trim(),
      );
    });
    setRm(null);
    toNeon(k, false);
    toast('Solution removed · alerts suspended, settings kept');
  };
  const saveAsg = () => {
    if (!aWhy.trim()) return setAErr('Add a reason.');
    let r0 = { add: [] as number[], rm: [] as number[], radd: [] as string[], rrm: [] as string[] };
    editCo((S, c) => {
      r0 = selSave(S, c, asg!.selA, asg!.selR, aWhy.trim());
    });
    setAsg(null);
    const nch = r0.add.length + r0.rm.length + r0.radd.length + r0.rrm.length;
    toast(
      nch
        ? `Assignment saved · alerts +${r0.add.length} −${r0.rm.length}, reports +${r0.radd.length} −${r0.rrm.length} · customer notified`
        : 'No changes',
    );
  };

  return (
    <>
      {co.sol.map((k) => {
        const nw = asgNew(s, co, k);
        return nw.length ? (
          <div className="note warn" key={k}>
            {nw.length} alert{nw.length === 1 ? '' : 's'} added to {solName(s, k)} by the product
            team {nw.length === 1 ? 'is' : 'are'} not assigned:{' '}
            {nw.map((a) => alertName(s, a)).join(', ')}.
            <span className="sp" />
            <button type="button" className="btn2" onClick={openAsg}>
              Review assignment
            </button>
          </div>
        ) : null;
      })}
      {planCard}
      <div className="card">
        <div className="chead">
          <h3>Solutions and subscription</h3>
          <span className="sp" />
          <small>{planName(s, co)}</small>
          {!can || !avail.length || subAdd ? null : (
            <button
              type="button"
              className="cta"
              onClick={() => {
                setSa({ k: avail[0]!, start: isoDay(Date.now()), end: '' });
                setSubAdd(true);
              }}
            >
              <Ic n="plus" s={14} />
              Add solution
            </button>
          )}
        </div>
        {subAdd ? (
          <>
            <div className="cmform" style={{ padding: '0 12px' }}>
              <label className="cmf">
                <span>Solution</span>
                <select
                  className="cmin"
                  value={sa.k}
                  onChange={(e) => setSa({ ...sa, k: e.target.value })}
                >
                  {avail.map((k) => (
                    <option value={k} key={k}>
                      {solName(s, k)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="cmf">
                <span>Start</span>
                <input
                  className="cmin"
                  type="date"
                  value={sa.start}
                  onChange={(e) => setSa({ ...sa, start: e.target.value })}
                />
              </label>
              <label className="cmf">
                <span>End</span>
                <input
                  className="cmin"
                  type="date"
                  value={sa.end}
                  onChange={(e) => setSa({ ...sa, end: e.target.value })}
                />
              </label>
            </div>
            <div className="acts2" style={{ padding: '0 12px 10px' }}>
              <span className="sp" />
              <button type="button" className="btn2" onClick={() => setSubAdd(false)}>
                Cancel
              </button>
              <button type="button" className="cta" onClick={addSol}>
                Add
              </button>
            </div>
          </>
        ) : null}
        {rm ? (
          <div className="note warn">
            Removing suspends {lost.length} alert{lost.length === 1 ? '' : 's'} (
            {lost.map((a) => alertName(s, a)).join(', ') || 'none'}); settings and history are kept
            and return if re-added.{' '}
            <input
              className="cmin"
              placeholder="Reason (required)"
              style={{ width: 220 }}
              value={rmWhy}
              onChange={(e) => setRmWhy(e.target.value)}
            />
            <span className="sp" />
            <button type="button" className="btn2" onClick={() => setRm(null)}>
              Cancel
            </button>
            <button type="button" className="cta" onClick={confirmRm}>
              Confirm removal
            </button>
          </div>
        ) : null}
        <div className="gridwrap cmtw">
          <table className="cmtbl">
            <thead>
              <tr>
                <th>Solution</th>
                <th>Status</th>
                <th>Start</th>
                <th>End</th>
                <th>Alerts</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {Object.entries(co.subs || {}).length ? (
                Object.entries(co.subs || {}).map(([k, x]) => {
                  const st = subSt(x);
                  return (
                    <tr key={k}>
                      <td className="key">{solName(s, k)}</td>
                      <td>
                        <span
                          className={
                            'pill ' +
                            (st === 'Active'
                              ? 'ok'
                              : st === 'Ending soon'
                                ? 'warn'
                                : st === 'Expired' || st === 'Grace period'
                                  ? 'bad'
                                  : 'neu')
                          }
                        >
                          {st}
                        </span>
                      </td>
                      <td>{fmtDate(x.start)}</td>
                      <td>{x.end ? fmtDate(x.end) : 'Open-ended'}</td>
                      <td>
                        {st === 'Removed' || st === 'Expired'
                          ? '—'
                          : `${asgOf(s, co, k).length} of ${solIds(s, k).length} alerts · ${repOf(s, co, k).length} of ${repIds(s, k).length} reports`}
                      </td>
                      <td>
                        {st === 'Removed' ? null : (
                          <>
                            {st !== 'Expired' ? (
                              <>
                                <button type="button" className="btn2" onClick={openAsg}>
                                  Edit alerts and reports
                                </button>{' '}
                              </>
                            ) : null}
                            {can ? (
                              <>
                                <button type="button" className="btn2" onClick={() => renew(k)}>
                                  Renew 1 year
                                </button>
                                {st !== 'Expired' ? (
                                  <>
                                    {' '}
                                    <button
                                      type="button"
                                      className="btn2"
                                      onClick={() => {
                                        setRm(k);
                                        setRmWhy('');
                                      }}
                                    >
                                      Remove
                                    </button>
                                  </>
                                ) : null}
                              </>
                            ) : null}
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="hint">
                    No solutions
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      {asg ? (
        <div className="sec">
          <h4>
            <Ic n="bell" s={16} />
            Alerts and reports for {co.n}
            <span className="sp" />
            <small className="hint">
              Unselected items stay in the masters and are hidden from this customer only
            </small>
          </h4>
          <SelTabs
            s={s}
            sols={co.sol}
            selA={asg.selA}
            selR={asg.selR}
            setSelA={(v) => setAsg({ ...asg, selA: v })}
            setSelR={(v) => setAsg({ ...asg, selR: v })}
          />
          <div className="cmsaverow">
            <label className="cmf" style={{ flex: 1 }}>
              <span>Reason (required, kept in the audit log)</span>
              <input
                className="cmin"
                style={{ width: '100%' }}
                value={aWhy}
                onChange={(e) => setAWhy(e.target.value)}
              />
            </label>
            <button type="button" className="btn2" onClick={() => setAsg(null)}>
              Cancel
            </button>
            <button type="button" className="cta" onClick={saveAsg}>
              <Ic n="check" s={14} />
              Save assignment
            </button>
          </div>
          <div className="err">{aErr}</div>
        </div>
      ) : null}
      <div className="hint">
        Expiry reminders go to you and to the customer&apos;s admins 30, 7 and 1 day before the end
        date. After the end date there is a {GRACE}-day grace period, then the solution stops.
      </div>
    </>
  );
}

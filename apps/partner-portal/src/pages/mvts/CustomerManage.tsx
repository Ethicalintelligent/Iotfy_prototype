// MVTS - Configuration (28) › View as Customer › Manage: the pages only the customer's application has
// (the design's cmCaReqView, cdCaSupView, caSubView, caOpsView), plus the brand chip and the customer
// banners (cmBrandChip, cdCaBanners). The company modules come from CompanyContext's ModBody.
/* eslint-disable @typescript-eslint/no-explicit-any -- the design's demo records are loosely shaped */
import { useState } from 'react';
import {
  LIMITS,
  audit,
  coById,
  fmtDate,
  fmtNow,
  plan,
  planWarn,
  solName,
  subDays,
  subSt,
  update,
  type Company,
  type State,
} from './data/store';
import { modelA, planOwner } from './data/company';
import { brandOf, cpDay, cpHM, zoneOf, type Brand } from './data/customer';
import { BarPick } from './ManagePick';
import { SettingsTab } from './SettingsTab';
import { UsageCell } from './SubscriptionsScreen';
import { Ic } from './ui';

const GRACE = 3;
const D_MS = 864e5;

export function BrandChip({ b }: { b: Brand }) {
  return (
    <span className="cmbrand" style={{ ['--bc' as any]: b.color }}>
      {b.logo ? (
        <img src={b.logo} alt="" className="cmblogo" />
      ) : (
        <span className="cmbini">{b.ini}</span>
      )}
      {b.name}
    </span>
  );
}

/** Expiry, scheduled suspension and plan-limit messages for the customer (cdCaBanners). */
export function caBanners(s: State, co: Company, b: Brand): string[] {
  const z = zoneOf(s, co),
    t = (ms: number) => cpDay(z, ms) + ', ' + cpHM(z, ms, true),
    out: string[] = [];
  if ((co as any).suspPend)
    out.push(
      `Your service will be suspended on ${t((co as any).suspPend.eff)}. While suspended, alerts and notifications stop, including SOS and Panic. Contact ${b.name}.`,
    );
  Object.entries(co.subs || {}).forEach(([k, x]) => {
    if (subSt(x) === 'Ending soon')
      out.push(
        `${solName(s, k)} ends on ${fmtDate(x.end)} (${subDays(x.end)} days). Contact ${b.name} to renew.`,
      );
  });
  planWarn(s, co).forEach((x) =>
    out.push('Plan limit: ' + x + '. Contact ' + b.name + ' to upgrade.'),
  );
  Object.entries(co.subs || {}).forEach(([k, x]) => {
    if (subSt(x) === 'Grace period')
      out.push(
        `${solName(s, k)} ended on ${fmtDate(x.end)}. It stops after the ${GRACE}-day grace period unless renewed.`,
      );
  });
  return out;
}

const Bar = () => (
  <div className="bar">
    <BarPick />
  </div>
);

/* ---------- Alert Requests (cmCaReqView) ---------- */
const CM_RS: Record<string, string> = {
  Submitted: 'neu',
  'In review': 'neu',
  'Forwarded to product team': 'warn',
  Planned: 'warn',
  Declined: 'bad',
  Available: 'ok',
  'Available in another solution': 'warn',
};
export function ReqView({ s, co, toast }: { s: State; co: Company; toast: (m: string) => void }) {
  const b = brandOf(s, co);
  const mine = (s.CM.creq || []).filter((r: any) => r.co === co.id).reverse();
  const [f, setF] = useState({ title: '', desc: '', sol: co.sol[0] || '', urg: 'Normal' });
  const [err, setErr] = useState('');
  const send = () => {
    if (!f.title.trim() || !f.desc.trim()) return setErr('Describe the alert you need.');
    let id = '';
    update((st) => {
      st.CM.creq = st.CM.creq || [];
      id = 'R' + (st.CM.creq.length + 1);
      st.CM.creq.push({
        id,
        co: co.id,
        title: f.title.trim(),
        desc: f.desc.trim(),
        sol: f.sol,
        urg: f.urg,
        at: fmtNow(),
        status: 'Submitted',
        msgs: [],
        preq: null,
      });
      audit(st, co.n, 'Alert requests', 'Alert request ' + id + ' submitted');
    });
    setF({ title: '', desc: '', sol: co.sol[0] || '', urg: 'Normal' });
    setErr('');
    toast('Request sent to ' + b.name);
  };
  return (
    <>
      <Bar />
      <div className="sx" id="cmx">
        <div className="note">
          <Ic n="info" s={14} />
          <span>
            Ask for an alert your company needs. <b>{b.name}</b> reviews it and keeps you updated
            here.
          </span>
        </div>
        <div className="sgrid cmgrid2">
          <div className="sec">
            <h4>
              <Ic n="plus" s={16} />
              Request a new alert
            </h4>
            <div className="cmform cm1">
              <label className="cmf">
                <span>What should the alert tell you? *</span>
                <input
                  className="cmin"
                  value={f.title}
                  placeholder="e.g. Alert when a trailer door stays open"
                  maxLength={80}
                  onChange={(e) => setF({ ...f, title: e.target.value })}
                />
              </label>
              <label className="cmf">
                <span>Describe the situation *</span>
                <textarea
                  className="cmin"
                  rows={4}
                  value={f.desc}
                  placeholder="When does it happen, which vehicles, what should happen next?"
                  onChange={(e) => setF({ ...f, desc: e.target.value })}
                />
              </label>
              <label className="cmf">
                <span>Related solution</span>
                <select
                  className="cmin"
                  value={f.sol}
                  onChange={(e) => setF({ ...f, sol: e.target.value })}
                >
                  {co.sol.map((k) => (
                    <option value={k} key={k}>
                      {solName(s, k)}
                    </option>
                  ))}
                  <option value="">Not sure</option>
                </select>
              </label>
              <label className="cmf">
                <span>How urgent is it?</span>
                <select
                  className="cmin"
                  value={f.urg}
                  onChange={(e) => setF({ ...f, urg: e.target.value })}
                >
                  {['Low', 'Normal', 'High'].map((u) => (
                    <option key={u}>{u}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="err">{err}</div>
            <div className="acts2">
              <button type="button" className="cta" onClick={send}>
                <Ic n="check" s={14} />
                Send request
              </button>
            </div>
          </div>
          <div className="card">
            <div className="chead">
              <h3>My requests</h3>
              <span className="sp" />
              <small>{mine.length}</small>
            </div>
            <div className="slist">
              {mine.length ? (
                mine.map((r: any) => (
                  <div className="sitem cmrel" key={r.id}>
                    <span>
                      <b>{r.title}</b>
                      <small>
                        {r.id} · sent {r.at} · {r.urg} urgency
                      </small>
                      <span className="cmnote">{r.desc}</span>
                      {(r.msgs || [])
                        .filter((m: any) => m.pub)
                        .map((m: any, i: number) => (
                          <span className="cmmsg" key={i}>
                            <b>{m.by}</b> · {m.at}
                            <br />
                            {m.txt}
                          </span>
                        ))}
                    </span>
                    <span className={'pill ' + (CM_RS[r.status] || 'neu')}>{r.status}</span>
                  </div>
                ))
              ) : (
                <div className="hint" style={{ padding: 10 }}>
                  No requests yet
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

/* ---------- Help and support (cdCaSupView) ---------- */
const PRI = ['Low', 'Medium', 'High', 'Urgent'];
export function SupView({ s, co, toast }: { s: State; co: Company; toast: (m: string) => void }) {
  const b = brandOf(s, co);
  const z = zoneOf(s, co);
  const T = (ms: number) => (ms ? cpDay(z, ms) + ', ' + cpHM(z, ms, true) : '—');
  const [tab, setTab] = useState('tickets');
  const [selId, setSelId] = useState('');
  const [f, setF] = useState({ subj: '', cat: 'Device offline', pri: 'Medium', ref: '', desc: '' });
  const [err, setErr] = useState('');
  const [reply, setReply] = useState('');
  const mine = (s.CM.tk || []).filter((t: any) => t.co === co.id && t.kind === 'support').reverse();
  const sel = mine.find((t: any) => t.id === selId);
  const who = ((co as any).users || [])[0]?.name || 'Company Admin';
  const send = () => {
    if (!f.subj.trim() || !f.desc.trim()) return setErr('Add a subject and a description.');
    let id = '';
    update((st) => {
      id = 'T' + (1001 + st.CM.tk.filter((t: any) => t.kind === 'support').length);
      st.CM.tk.push({
        id,
        co: co.id,
        kind: 'support',
        subj: f.subj.trim(),
        cat: f.cat,
        pri: f.pri,
        status: 'New',
        assignee: '',
        at: Date.now(),
        ref: f.ref,
        msgs: [{ by: who, at: Date.now(), txt: f.desc.trim(), int: false }],
      });
      audit(st, co.n, 'Support', 'Support request ' + id + ' raised');
    });
    setSelId(id);
    setF({ subj: '', cat: 'Device offline', pri: 'Medium', ref: '', desc: '' });
    setErr('');
    toast('Sent to ' + b.name);
  };
  const sendReply = () => {
    if (!reply.trim() || !sel) return;
    update((st) => {
      const t = st.CM.tk.find((x: any) => x.id === sel.id);
      t.msgs.push({ by: who, at: Date.now(), txt: reply.trim(), int: false });
      if (['Resolved', 'Waiting on customer'].includes(t.status)) t.status = 'Open';
    });
    setReply('');
    toast('Reply sent');
  };
  const changes = (s.CM.aud || [])
    .filter((a: any) => a.co === co.n && /^Partner/.test(a.by))
    .slice(0, 40);
  const svs = (s.CM.svs || []).filter((x: any) => x.co === co.id);
  let body;
  if (tab === 'tickets')
    body = (
      <div className="sgrid cmgrid2">
        <div className="sec">
          <h4>
            <Ic n="plus" s={16} />
            Raise a support request
          </h4>
          <div className="cmform cm1">
            <label className="cmf">
              <span>Subject *</span>
              <input
                className="cmin"
                maxLength={90}
                value={f.subj}
                onChange={(e) => setF({ ...f, subj: e.target.value })}
              />
            </label>
            <label className="cmf">
              <span>Category</span>
              <select
                className="cmin"
                value={f.cat}
                onChange={(e) => setF({ ...f, cat: e.target.value })}
              >
                {[
                  'Device offline',
                  'Data issue',
                  'Alert not received',
                  'Training',
                  'Account or billing',
                  'Other',
                ].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="cmf">
              <span>Priority</span>
              <select
                className="cmin"
                value={f.pri}
                onChange={(e) => setF({ ...f, pri: e.target.value })}
              >
                {PRI.slice()
                  .reverse()
                  .map((p) => (
                    <option key={p}>{p}</option>
                  ))}
              </select>
            </label>
            <label className="cmf">
              <span>Vehicle or device (optional)</span>
              <input
                className="cmin"
                placeholder="e.g. TN 09 BX 4412"
                value={f.ref}
                onChange={(e) => setF({ ...f, ref: e.target.value })}
              />
            </label>
            <label className="cmf">
              <span>Describe the problem *</span>
              <textarea
                className="cmin"
                rows={4}
                value={f.desc}
                onChange={(e) => setF({ ...f, desc: e.target.value })}
              />
            </label>
          </div>
          <div className="err">{err}</div>
          <div className="acts2">
            <span className="sp" />
            <button type="button" className="cta" onClick={send}>
              Send to {b.name}
            </button>
          </div>
        </div>
        <div className="card">
          <div className="chead">
            <h3>My support requests</h3>
            <span className="sp" />
            <small>{mine.length}</small>
          </div>
          <div className="slist">
            {mine.length ? (
              mine.map((t: any) => (
                <button
                  type="button"
                  key={t.id}
                  className={'sitem' + (sel && sel.id === t.id ? ' on' : '')}
                  onClick={() => setSelId(t.id)}
                >
                  <span>
                    <b>{t.subj}</b>
                    <small>
                      {t.id} · {t.cat} · {T(t.at)}
                    </small>
                  </span>
                  <span
                    className={
                      'pill ' +
                      (['Resolved', 'Closed'].includes(t.status)
                        ? 'ok'
                        : t.status === 'Waiting on customer'
                          ? 'warn'
                          : 'neu')
                    }
                  >
                    {t.status}
                  </span>
                </button>
              ))
            ) : (
              <div className="hint" style={{ padding: 10 }}>
                No requests yet
              </div>
            )}
          </div>
          {sel ? (
            <div style={{ padding: '0 12px 12px' }}>
              <div className="cmthread">
                {sel.msgs
                  .filter((m: any) => !m.int)
                  .map((m: any, i: number) => (
                    <span className="cmmsg" key={i}>
                      <b>{m.dealer ? b.name : m.by}</b> · {T(m.at)}
                      <br />
                      {m.txt}
                    </span>
                  ))}
              </div>
              <textarea
                className="cmin"
                rows={2}
                placeholder="Reply"
                style={{ width: '100%', marginTop: 6 }}
                value={reply}
                onChange={(e) => setReply(e.target.value)}
              />
              <div className="acts2">
                <span className="sp" />
                <button type="button" className="cta" onClick={sendReply}>
                  Send reply
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    );
  else if (tab === 'access')
    body = (
      <>
        <div className="note">
          <Ic n="info" s={14} />
          <span>
            {b.name} can manage your vehicles, devices, SIMs and alert rules, as you can. Every
            change is recorded below and marked &quot;By your provider&quot; in your lists. You are
            notified when they delete a record.
          </span>
        </div>
        <div className="card">
          <div className="chead">
            <h3>Changes by your provider</h3>
            <span className="sp" />
            <small>{changes.length}</small>
          </div>
          <div className="gridwrap cmtw">
            <table className="cmtbl">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Who</th>
                  <th>Area</th>
                  <th>What</th>
                </tr>
              </thead>
              <tbody>
                {changes.length ? (
                  changes.map((a: any, i: number) => (
                    <tr key={i}>
                      <td>{a.at}</td>
                      <td>{a.by}</td>
                      <td>{a.mod}</td>
                      <td>{a.what}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="hint">
                      No changes yet
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
        <div className="card">
          <div className="chead">
            <h3>Read-only support views</h3>
          </div>
          <div className="gridwrap cmtw">
            <table className="cmtbl">
              <thead>
                <tr>
                  <th>From</th>
                  <th>Until</th>
                  <th>By</th>
                </tr>
              </thead>
              <tbody>
                {svs.length ? (
                  svs.map((x: any, i: number) => (
                    <tr key={i}>
                      <td>{T(x.start)}</td>
                      <td>{x.end ? T(x.end) : 'In progress'}</td>
                      <td>{x.by}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={3} className="hint">
                      None
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </>
    );
  else
    body = (
      <div className="card">
        <div className="chead">
          <h3>Messages from {b.name}</h3>
          <span className="sp" />
          <small>Also sent by e-mail to your admins</small>
        </div>
        <div style={{ padding: '0 12px 12px' }}>
          {((co as any).notices || []).length ? (
            (co as any).notices.map((n: any, i: number) => (
              <div className="cdfeed" key={i}>
                <span className="hint">{T(n.at)}</span>
                <span>{n.txt}</span>
              </div>
            ))
          ) : (
            <div className="hint">No messages</div>
          )}
        </div>
      </div>
    );
  const tabs: [string, string][] = [
    ['tickets', 'Support requests'],
    ['access', 'Your provider'],
    ['msgs', 'Messages from ' + b.name],
  ];
  return (
    <>
      <Bar />
      <div className="sx" id="cmx">
        <div className="note">
          <BrandChip b={b} />
          <span>
            Help from {b.name} · {b.email}
            {b.phone ? ' · ' + b.phone : ''}
          </span>
        </div>
        <div className="tabs">
          {tabs.map(([k, l]) => (
            <button
              type="button"
              key={k}
              className={'tab' + (k === tab ? ' on' : '')}
              onClick={() => setTab(k)}
            >
              {l}
            </button>
          ))}
        </div>
        {body}
      </div>
    </>
  );
}

/* ---------- My subscription (caSubView) ---------- */
export function SubView({ s, co }: { s: State; co: Company }) {
  const b = brandOf(s, co);
  const z = zoneOf(s, co);
  const p = plan(s, co),
    A = modelA(s, co.ptn || ''),
    pend = (s.CM.sreq || []).filter((r: any) => r.co === co.id && r.status === 'Pending'),
    nx = (co as any).planNext && s.CM.plans.find((x: any) => x.id === (co as any).planNext),
    w = planWarn(s, co),
    planNm = (id: string) => (s.CM.plans.find((x: any) => x.id === id) || {}).n || '—';
  return (
    <>
      <Bar />
      <div className="sx" id="cmx">
        <h2 className="cmh">My subscription</h2>
        <div className="note">
          <BrandChip b={b} />
          <span>
            Provided by {b.name}. To change your plan, contact {b.email}.
          </span>
        </div>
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
          </div>
          <div style={{ padding: '0 12px 12px' }}>
            <div className="cmform cdplanf">
              <div className="cmf">
                <span>Plan</span>
                <b>
                  {p
                    ? p.n
                    : (co as any).planReq
                      ? 'Requested: ' + planNm((co as any).planReq)
                      : 'None'}
                </b>
                <small className="hint">{p ? p.desc || '' : ''}</small>
              </div>
              {LIMITS.map(([k, lab]) => (
                <div className="cmf" key={k}>
                  <span>{lab}</span>
                  <b>
                    <UsageCell s={s} co={co} k={k} />
                  </b>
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
                {r.plan ? ' · ' + planNm(r.plan) : ''}, waiting for the platform since{' '}
                {cpDay(z, r.at)}, {cpHM(z, r.at, true)}.
              </div>
            ))}
          </div>
        </div>
        <div className="card">
          <div className="chead">
            <h3>Solutions</h3>
          </div>
          <div className="gridwrap cmtw">
            <table className="cmtbl">
              <thead>
                <tr>
                  <th>Solution</th>
                  <th>Status</th>
                  <th>Start</th>
                  <th>End</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(co.subs || {})
                  .filter(([, x]) => x.status !== 'Removed')
                  .map(([k, x]) => {
                    const st = subSt(x);
                    return (
                      <tr key={k}>
                        <td className="key">{solName(s, k)}</td>
                        <td>
                          <span
                            className={
                              'pill ' +
                              (st === 'Active' ? 'ok' : st === 'Ending soon' ? 'warn' : 'bad')
                            }
                          >
                            {st}
                          </span>
                          {st === 'Grace period' ? (
                            <>
                              {' '}
                              <small className="hint">
                                stops on{' '}
                                {fmtDate(
                                  new Date(new Date(x.end + 'T00:00:00').getTime() + GRACE * D_MS)
                                    .toISOString()
                                    .slice(0, 10),
                                )}
                              </small>
                            </>
                          ) : null}
                        </td>
                        <td>{fmtDate(x.start)}</td>
                        <td>{x.end ? fmtDate(x.end) : 'Open-ended'}</td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}

/* ---------- Company settings (caOpsView) ---------- */
export function OpsView({ s, co, toast }: { s: State; co: Company; toast: (m: string) => void }) {
  const b = brandOf(s, co);
  return (
    <>
      <Bar />
      <div className="sx" id="cmx">
        <h2 className="cmh">Company settings</h2>
        <SettingsTab
          s={s}
          co={coById(s, co.id)!}
          gs={['ops', 'notif', 'rep']}
          ca
          intro={`${b.name} sets how statuses and connectivity are calculated for your company. You can change the settings marked "Customer can change".`}
          toast={toast}
        />
      </div>
    </>
  );
}

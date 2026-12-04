// MVTS - Configuration (28) › Partner portal › Requests and support (the design's cdHelpView):
// Alert requests (cmSaReqView: customers ask for an alert; resolve with an existing one, forward to
// the product team, or decline) and Support tickets (cdSupView: queue with filters, ticket detail
// with status / priority / assignee, replies and internal notes, and SLA settings).
/* eslint-disable @typescript-eslint/no-explicit-any -- the design's demo records are loosely shaped */
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ROLE_NAME,
  alertsOf,
  audit,
  brandName,
  coById,
  fmtNow,
  scope,
  sla,
  update,
  useMvts,
  type Company,
  type State,
} from './data/store';
import { solIds } from './data/company';
import { auditLine } from './data/alerts';
import { Ic, MvtsRoot, PhSelect, fmtT, useToast } from './ui';
import { CtxPick } from './CtxPick';

const PRI = ['Critical', 'High', 'Medium', 'Low'];
const REQ_TONE: Record<string, string> = {
  Submitted: 'neu',
  'In review': 'neu',
  'Forwarded to product team': 'warn',
  Planned: 'warn',
  Declined: 'bad',
  Available: 'ok',
  'Available in another solution': 'warn',
};
const SCOPE_KEY = 'direct'; // the platform-staff Partner's SLA and team

export default function HelpScreen() {
  const s = useMvts();
  // Opened from a Dashboard link: ?tab=sup&breach=1 | ?tab=req
  const [params] = useSearchParams();
  const [tab, setTab] = useState(params.get('tab') === 'sup' ? 'sup' : 'req');
  const [toast, showToast] = useToast();
  return (
    <MvtsRoot toast={toast} top={<CtxPick />}>
      <div className="tabs">
        {(
          [
            ['req', 'Alert requests'],
            ['sup', 'Support tickets'],
          ] as const
        ).map(([k, l]) => (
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
      {tab === 'req' ? (
        <Requests s={s} toast={showToast} />
      ) : (
        <Support s={s} toast={showToast} breach={params.get('breach') === '1'} />
      )}
    </MvtsRoot>
  );
}

/* ------------------------------ alert requests ------------------------------ */
const reqCo = (s: State, r: any): Company => coById(s, r.co) || ({ n: r.co, ptn: '' } as any);
const msg = (r: any, by: string, txt: string, pub = true) =>
  r.msgs.push({ at: fmtNow(), by, txt, pub });

function Requests({ s, toast }: { s: State; toast: (m: string) => void }) {
  const sc = scope(s).map((c) => c.id);
  const list = s.CM.creq
    .filter((r: any) => sc.includes(r.co))
    .slice()
    .reverse();
  const [selId, setSelId] = useState<string | null>(null);
  const [act, setAct] = useState('');
  const [x, setX] = useState<Record<string, string>>({});
  const [err, setErr] = useState('');
  const sel = list.find((r: any) => r.id === selId);
  const open = s.CM.preq.filter((p: any) => p.status === 'Under review' || p.status === 'Planned');

  const select = (id: string) => {
    setSelId(id);
    setAct('');
    setX({});
    setErr('');
    update((st) => {
      const r = st.CM.creq.find((y: any) => y.id === id);
      if (r && r.status === 'Submitted') {
        r.status = 'In review';
        msg(r, brandName(st, reqCo(st, r)), 'We are reviewing your request.');
      }
    });
  };
  const doAct = (kind: string) => {
    if (kind === 'dec' && !(x.reason || '').trim()) return setErr('Add a reason for the customer.');
    update((st) => {
      const r = st.CM.creq.find((y: any) => y.id === selId);
      const co = reqCo(st, r);
      const br = brandName(st, co);
      const setReq = (status: string, txt: string) => {
        r.status = status;
        if (txt) msg(r, br, txt);
      };
      if (kind === 'exist') {
        const aid = +(x.alert || st.alerts[0]!.id);
        const A = st.alerts.find((a) => a.id === aid)!;
        const m = (x.msg || '').trim();
        // the alert is given to the company if one of its solutions has it (the design's cdEnsureAssigned)
        let found = false;
        co.sol.forEach((k) => {
          if (solIds(st, k).includes(aid)) {
            found = true;
            if (co.asg && co.asg[k] && !co.asg[k].includes(aid)) co.asg[k].push(aid);
          }
        });
        if (found && co.dis && co.dis[aid]) delete co.dis[aid];
        if (found)
          setReq('Available', (m ? m + ' ' : '') + A.n + ' is available in Alert Configuration.');
        else {
          const sols = Object.values(st.CM.pub.sol)
            .filter((y: any) => y.al.includes(aid))
            .map((y: any) => y.n);
          setReq(
            'Available in another solution',
            (m ? m + ' ' : '') +
              A.n +
              ' is part of ' +
              sols.join(', ') +
              '. We will contact you about adding it.',
          );
        }
        auditLine(st, co.n, 'Request ' + r.id + ' resolved with existing alert ' + A.n);
      }
      if (kind === 'dec') {
        setReq('Declined', x.reason!.trim());
        auditLine(st, co.n, 'Request ' + r.id + ' declined');
      }
      if (kind === 'fwd') {
        const pid = x.preq || 'new';
        const note = (x.note || '').trim();
        let p = pid !== 'new' ? st.CM.preq.find((y: any) => y.id === pid) : null;
        if (!p) {
          p = {
            id: 'P' + (st.CM.preq.length + 1),
            title: r.title,
            desc: r.desc + (note ? ' · Provider note: ' + note : ''),
            status: 'Under review',
            target: '',
            reason: '',
            alert: null,
            at: fmtNow(),
            links: [],
          };
          st.CM.preq.push(p);
        }
        p.links.push(r.id);
        r.preq = p.id;
        setReq(
          'Forwarded to product team',
          'Your request needs a new capability and has been passed to the product team. We will update you here.',
        );
        if (note) msg(r, ROLE_NAME, note, false);
        auditLine(
          st,
          co.n,
          'Request ' + r.id + (pid !== 'new' ? ' linked to ' + p.id : ' forwarded as ' + p.id),
        );
      }
    });
    setAct('');
    setErr('');
    toast('Request updated');
  };

  let det: React.ReactNode = null;
  if (sel) {
    const co = reqCo(s, sel);
    const done = ['Declined', 'Available', 'Available in another solution'].includes(sel.status);
    const fld = (k: string, ph = '') => (
      <input
        className="cmin"
        placeholder={ph}
        value={x[k] || ''}
        onChange={(e) => setX({ ...x, [k]: e.target.value })}
      />
    );
    det = (
      <div className="sec">
        <h4>
          <Ic n="inbox" s={16} />
          {sel.title}
          <span className="sp" />
          <span className={'pill ' + REQ_TONE[sel.status]}>{sel.status}</span>
        </h4>
        <div className="cmform">
          <div className="cmf">
            <span>Customer</span>
            <b>{co.n}</b>
          </div>
          <div className="cmf">
            <span>Solution</span>
            <b>{(s.CM.pub.sol[sel.sol] || {}).n || 'Not sure'}</b>
          </div>
          <div className="cmf">
            <span>Urgency</span>
            <b>{sel.urg}</b>
          </div>
          <div className="cmf s2">
            <span>Description</span>
            {sel.desc}
          </div>
        </div>
        {sel.msgs.length ? (
          <div className="cmthread">
            {sel.msgs.map((m: any, i: number) => (
              <span className={'cmmsg' + (m.pub ? '' : ' int')} key={i}>
                <b>{m.by}</b> · {m.at}
                {m.pub ? '' : ' · internal'}
                <br />
                {m.txt}
              </span>
            ))}
          </div>
        ) : null}
        {done ? null : (
          <>
            <div className="cmacts">
              {(
                [
                  ['exist', 'check', 'An existing alert fits'],
                  ['fwd', 'upload', 'Forward to product team'],
                  ['dec', 'ban', 'Decline'],
                ] as const
              ).map(([k, i, l]) => (
                <button
                  type="button"
                  key={k}
                  className={'btn2' + (act === k ? ' on' : '')}
                  onClick={() => {
                    setAct(act === k ? '' : k);
                    setErr('');
                  }}
                >
                  <Ic n={i} s={13} />
                  {l}
                </button>
              ))}
            </div>
            {act === 'exist' ? (
              <>
                <div className="cmform cm1">
                  <label className="cmf">
                    <span>Alert</span>
                    <select
                      className="cmin"
                      value={x.alert || ''}
                      onChange={(e) => setX({ ...x, alert: e.target.value })}
                    >
                      {s.alerts.map((a) => (
                        <option value={a.id} key={a.id}>
                          {a.n}
                          {alertsOf(s, co).includes(a.id) ? '' : ' (other solution)'}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="cmf">
                    <span>Message to the customer</span>
                    {fld('msg', 'Optional')}
                  </label>
                </div>
                <div className="acts2">
                  <button type="button" className="cta" onClick={() => doAct('exist')}>
                    Resolve
                  </button>
                </div>
              </>
            ) : null}
            {act === 'fwd' ? (
              <>
                <div className="cmform cm1">
                  <label className="cmf">
                    <span>Product request</span>
                    <select
                      className="cmin"
                      value={x.preq || 'new'}
                      onChange={(e) => setX({ ...x, preq: e.target.value })}
                    >
                      <option value="new">New product request</option>
                      {open.map((p: any) => (
                        <option value={p.id} key={p.id}>
                          Link to {p.id}: {p.title} ({p.links.length} customer
                          {p.links.length === 1 ? '' : 's'})
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="cmf">
                    <span>Note for the product team</span>
                    {fld('note', 'Why this needs a new capability')}
                  </label>
                </div>
                <div className="acts2">
                  <button type="button" className="cta" onClick={() => doAct('fwd')}>
                    Forward
                  </button>
                </div>
              </>
            ) : null}
            {act === 'dec' ? (
              <>
                <div className="cmform cm1">
                  <label className="cmf">
                    <span>Reason shown to the customer *</span>
                    {fld('reason')}
                  </label>
                </div>
                <div className="acts2">
                  <button type="button" className="cta" onClick={() => doAct('dec')}>
                    Decline
                  </button>
                </div>
              </>
            ) : null}
            <div className="err">{err}</div>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="sgrid cmgrid2">
      <div className="card">
        <div className="chead">
          <h3>Customer requests</h3>
          <span className="sp" />
          <small>
            {list.filter((r: any) => r.status === 'Submitted' || r.status === 'In review').length}{' '}
            need a decision
          </small>
        </div>
        <div className="slist">
          {list.length ? (
            list.map((r: any) => (
              <button
                type="button"
                key={r.id}
                className={'sitem' + (r.id === selId ? ' on' : '')}
                onClick={() => select(r.id)}
              >
                <span>
                  <b>{r.title}</b>
                  <small>
                    {reqCo(s, r).n} · {r.at}
                  </small>
                </span>
                <span className={'pill ' + (REQ_TONE[r.status] || 'neu')}>{r.status}</span>
              </button>
            ))
          ) : (
            <div className="hint" style={{ padding: 10 }}>
              No requests
            </div>
          )}
        </div>
      </div>
      <div className="scol">
        {det || (
          <div className="note">
            Select a request. Resolve it with an existing alert where one fits; forward only what
            needs a new capability.
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------ support tickets ------------------------------ */
function Support({ s, toast, breach }: { s: State; toast: (m: string) => void; breach: boolean }) {
  const ids = scope(s)
    .filter((c) => c.status !== 'Draft')
    .map((c) => c.id);
  const cos = scope(s).filter((c) => c.status !== 'Draft');
  const team = s.CM.team.filter((m: any) => (m.ptn || 'direct') === SCOPE_KEY || m.ptn === '');
  const [tab, setTab] = useState<'queue' | 'sla'>('queue');
  const [f, setF] = useState({
    kind: breach ? 'support' : '',
    st: 'open',
    co: '',
    pri: '',
    as: '',
    breach,
  });
  const [tkSel, setTkSel] = useState<string | null>(null);
  const [txt, setTxt] = useState('');
  const set = (k: keyof typeof f) => (v: any) => setF({ ...f, [k]: v });
  const coName = (id: string) => (coById(s, id) || ({} as any)).n || '';

  const tabs = (
    <div className="tabs">
      {(
        [
          ['queue', 'Queue'],
          ['sla', 'SLA settings'],
        ] as const
      ).map(([k, l]) => (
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
  );

  if (tab === 'sla') {
    const S = s.CM.sla[SCOPE_KEY];
    return (
      <>
        {tabs}
        <div className="card">
          <div className="chead">
            <h3>Support SLA</h3>
            <span className="sp" />
            <small>Applies to support tickets only</small>
          </div>
          <div className="gridwrap cmtw">
            <table className="cmtbl">
              <thead>
                <tr>
                  <th>Priority</th>
                  <th>First response (hours)</th>
                  <th>Resolution (hours)</th>
                </tr>
              </thead>
              <tbody>
                {PRI.map((p) => (
                  <tr key={p}>
                    <td className="key">{p}</td>
                    {[0, 1].map((i) => (
                      <td key={i}>
                        <input
                          className="cmin"
                          type="number"
                          min={1}
                          style={{ width: 80 }}
                          defaultValue={S[p][i]}
                          onChange={(e) =>
                            update((st) => {
                              const T = st.CM.sla[SCOPE_KEY];
                              const old = T[p][i];
                              T[p][i] = Math.max(1, +e.target.value || 1);
                              audit(
                                st,
                                '',
                                'Support',
                                'SLA ' +
                                  p +
                                  (i === 0 ? ' first response' : ' resolution') +
                                  ' hours',
                                old,
                                T[p][i],
                              );
                            })
                          }
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </>
    );
  }

  let list = s.CM.tk.filter((t: any) => ids.includes(t.co));
  if (f.kind) list = list.filter((t: any) => t.kind === f.kind);
  if (f.st === 'open') list = list.filter((t: any) => !['Resolved', 'Closed'].includes(t.status));
  else if (f.st) list = list.filter((t: any) => t.status === f.st);
  if (f.co) list = list.filter((t: any) => t.co === f.co);
  if (f.pri) list = list.filter((t: any) => t.pri === f.pri);
  if (f.as) list = list.filter((t: any) => t.assignee === f.as);
  if (f.breach) list = list.filter((t: any) => sla(s, t).breach);
  const t = tkSel ? s.CM.tk.find((y: any) => y.id === tkSel && ids.includes(y.co)) : null;

  const setTk = (k: string, v: string) =>
    update((st) => {
      const tk = st.CM.tk.find((y: any) => y.id === tkSel);
      const old = tk[k];
      tk[k] = v;
      audit(st, coName(tk.co), 'Support', tk.id + ' ' + k + ' changed', old, v);
    });
  const send = (int: boolean) => {
    if (!txt.trim()) return;
    update((st) => {
      const tk = st.CM.tk.find((y: any) => y.id === tkSel);
      tk.msgs.push({ by: ROLE_NAME, at: Date.now(), txt: txt.trim(), int, dealer: true });
      if (!int && tk.status === 'New') tk.status = 'Open';
      audit(st, coName(tk.co), 'Support', (int ? 'Internal note on ' : 'Reply on ') + tk.id);
    });
    setTxt('');
    toast(int ? 'Internal note added' : 'Reply sent to the customer');
  };

  let det: React.ReactNode = null;
  if (t) {
    const sup = t.kind === 'support';
    const sl = sla(s, t);
    det = (
      <div className="sec">
        <h4>
          <Ic n="headset" s={16} />
          {t.id} · {t.subj}
          <span className="sp" />
          <button type="button" className="btn2" onClick={() => setTkSel(null)}>
            Close
          </button>
        </h4>
        <div className="cmform">
          <div className="cmf">
            <span>Company</span>
            <b>{coName(t.co)}</b>
          </div>
          <div className="cmf">
            <span>Kind</span>
            <b>{sup ? 'Support (yours)' : 'Alert ticket (customer-owned, comment only)'}</b>
          </div>
          <div className="cmf">
            <span>Category</span>
            <b>{t.cat}</b>
          </div>
          {sup ? (
            <>
              <label className="cmf">
                <span>Status</span>
                <select
                  className="cmin"
                  value={t.status}
                  onChange={(e) => setTk('status', e.target.value)}
                >
                  {['New', 'Open', 'Waiting on customer', 'Resolved', 'Closed'].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label className="cmf">
                <span>Priority</span>
                <select
                  className="cmin"
                  value={t.pri}
                  onChange={(e) => setTk('pri', e.target.value)}
                >
                  {PRI.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label className="cmf">
                <span>Assignee</span>
                <PhSelect
                  value={t.assignee || ''}
                  onChange={(v) => setTk('assignee', v)}
                  empty="Unassigned"
                  opts={team.map((m: any) => [m.id, m.name])}
                />
              </label>
            </>
          ) : (
            <div className="cmf">
              <span>Status</span>
              <b>{t.status}</b>
            </div>
          )}
        </div>
        {sup ? (
          <div className="hint">
            SLA: first response by {fmtT(sl.respDue)} · resolution by {fmtT(sl.resDue)}
            {sl.breach ? (
              <>
                {' · '}
                <b>breached</b>
              </>
            ) : null}
          </div>
        ) : null}
        <div className="cmthread">
          {t.msgs.length ? (
            t.msgs.map((m: any, i: number) => (
              <span className={'cmmsg' + (m.int ? ' int' : '')} key={i}>
                <b>{m.by}</b> · {fmtT(m.at)}
                {m.int ? ' · internal note' : ''}
                <br />
                {m.txt}
              </span>
            ))
          ) : (
            <span className="hint">No messages</span>
          )}
        </div>
        <div className="cmform cm1" style={{ marginTop: 8 }}>
          <textarea
            className="cmin"
            rows={2}
            placeholder={
              sup
                ? 'Reply to the customer, or add an internal note'
                : 'Comment (visible to the customer)'
            }
            value={txt}
            onChange={(e) => setTxt(e.target.value)}
          />
        </div>
        <div className="acts2">
          <span className="sp" />
          {sup ? (
            <button type="button" className="btn2" onClick={() => send(true)}>
              Add internal note
            </button>
          ) : null}
          <button type="button" className="cta" onClick={() => send(false)}>
            {sup ? 'Send reply' : 'Comment'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      {tabs}
      <div className="card">
        <div className="chead">
          <h3>Support queue</h3>
          <span className="sp" />
          <PhSelect
            value={f.kind}
            onChange={set('kind')}
            empty="All kinds"
            opts={[
              ['support', 'Support tickets'],
              ['alert', 'Alert tickets'],
            ]}
          />
          <PhSelect
            value={f.st}
            onChange={set('st')}
            empty="Any status"
            opts={[
              ['open', 'Open'],
              ['New', 'New'],
              ['Waiting on customer', 'Waiting on customer'],
              ['Resolved', 'Resolved'],
              ['Closed', 'Closed'],
            ]}
          />
          <PhSelect
            value={f.co}
            onChange={set('co')}
            empty="All companies"
            opts={cos.map((c) => [c.id, c.n])}
          />
          <PhSelect
            value={f.pri}
            onChange={set('pri')}
            empty="Any priority"
            opts={PRI.map((p) => [p, p])}
          />
          <PhSelect
            value={f.as}
            onChange={set('as')}
            empty="Any assignee"
            opts={team.map((m: any) => [m.id, m.name])}
          />
          <label className="cmck">
            <input
              type="checkbox"
              checked={f.breach}
              onChange={(e) => set('breach')(e.target.checked)}
            />
            Past SLA only
          </label>
        </div>
        <div style={{ padding: '0 12px 12px' }}>
          <div className="gridwrap cmtw" style={{ padding: 0 }}>
            <table className="cmtbl">
              <thead>
                <tr>
                  <th>Ticket</th>
                  <th>Company</th>
                  <th>Kind</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Assignee</th>
                  <th>SLA</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {list.length ? (
                  list.map((x: any) => {
                    const sl = sla(s, x);
                    return (
                      <tr key={x.id}>
                        <td className="key">
                          {x.id} · {x.subj}
                          <div className="hint">
                            {x.cat} · {fmtT(x.at)}
                          </div>
                        </td>
                        <td>{coName(x.co)}</td>
                        <td>
                          <span className={'pill ' + (x.kind === 'support' ? 'neu' : 'warn')}>
                            {x.kind === 'support' ? 'Support' : 'Alert (customer-owned)'}
                          </span>
                        </td>
                        <td>{x.pri}</td>
                        <td>{x.status}</td>
                        <td>
                          {(s.CM.team.find((m: any) => m.id === x.assignee) || {}).name || '—'}
                        </td>
                        <td>
                          {x.kind !== 'support' ? (
                            '—'
                          ) : sl.breach ? (
                            <span className="pill bad">Breached</span>
                          ) : ['Resolved', 'Closed'].includes(x.status) ? (
                            'Met'
                          ) : (
                            'Due ' + fmtT(sl.resDue)
                          )}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn2"
                            onClick={() => {
                              setTkSel(x.id);
                              setTxt('');
                            }}
                          >
                            Open
                          </button>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={8} className="hint">
                      No tickets
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      {det}
    </>
  );
}

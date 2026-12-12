// MVTS - Configuration (28) › Partner › Reports, Audit log and Setup (the design's cdRepView,
// cdAuditView and cdSetupView with White label, Customer templates, Solutions you offer, My team and the
// read-only Product catalogue, cmMasterView). Platform-staff Partner only. Demo data (CLAUDE.md §8).
/* eslint-disable @typescript-eslint/no-explicit-any -- the design's demo records are loosely shaped */
import { useState, type ReactNode } from 'react';
import {
  CAT,
  PARTNER,
  ROLE_NAME,
  partnerName,
  alertsOf,
  audit,
  devices,
  emailOk,
  fmtNow,
  nt,
  scope,
  sla,
  subDays,
  subSt,
  update,
  useMvts,
  type Company,
  type State,
} from './data/store';
import {
  SEVS,
  applyTemplate,
  coKeys,
  fmtVal,
  masterPol,
  parseVal,
  res,
  tileAt,
} from './data/alerts';
import { AuditTable } from './CustomersScreen';
import { Ic, MvtsRoot, downloadCsv, fmtT, useToast } from './ui';
import { DefaultAlerts } from './DefaultAlerts';
import { CtxPick } from './CtxPick';

const cos = (s: State) => scope(s).filter((c) => c.status !== 'Draft');
const solN = (s: State, k: string) => (s.CM.pub.sol[k] || {}).n || k;

/* ================================ Reports ================================ */
const REP: [string, string][] = [
  ['company', 'Company summary'],
  ['solution', 'Solution-wise customers'],
  ['devices', 'Device utilisation'],
  ['expiry', 'Subscription expiry'],
  ['activity', 'Customer activity'],
  ['alerts', 'Alerts across companies'],
  ['tickets', 'Tickets and support'],
  ['notify', 'Notification usage'],
];
function repData(s: State, k: string): [string[], (string | number)[][]] {
  const C = cos(s);
  const st = (id: string) => s.acStore[id] || { cfg: {} };
  if (k === 'company')
    return [
      ['Company', 'Code', 'Country', 'Status', 'Solutions', 'Users', 'Devices', 'Contract end'],
      C.map((c: any) => [
        c.n,
        c.code,
        c.cty,
        c.status,
        c.sol.map((x: string) => solN(s, x)).join(', '),
        (c.users || []).filter((u: any) => u.status !== 'Inactive').length,
        devices(s, [c.id]).length,
        Object.values(c.subs || {})
          .map((x: any) => x.end)
          .filter(Boolean)
          .sort()[0] || '',
      ]),
    ];
  if (k === 'solution')
    return [
      ['Solution', 'Customers', 'Customer names'],
      Object.entries(s.CM.pub.sol).map(([x, v]: [string, any]) => {
        const l = C.filter((c) => c.sol.includes(x));
        return [v.n, l.length, l.map((c) => c.n).join(', ')];
      }),
    ];
  if (k === 'devices')
    return [
      ['Company', 'Devices', 'Online', 'Under 24 h', 'Over 24 h', 'Never'],
      C.map((c) => {
        const d = devices(s, [c.id]),
          n = (x: string) => d.filter((v) => nt(s, v) === x).length;
        return [c.n, d.length, n('Online'), n('Recent'), n('Not transmitting'), n('Never')];
      }),
    ];
  if (k === 'expiry')
    return [
      ['Company', 'Solution', 'End date', 'Days left', 'Status'],
      C.flatMap((c) =>
        Object.entries(c.subs || {})
          .filter(([, x]) => x.end && (subDays(x.end) as number) <= 90 && x.status !== 'Removed')
          .map(([k2, x]) => [c.n, solN(s, k2), x.end, subDays(x.end) as number, subSt(x)]),
      ).sort((a, b) => (a[3] as number) - (b[3] as number)),
    ];
  if (k === 'activity')
    return [
      ['Company', 'Active users', 'Last sign-in', 'Changes logged'],
      C.map((c: any) => {
        const last = (c.users || [])
          .map((u: any) => u.last || 0)
          .sort()
          .pop();
        return [
          c.n,
          (c.users || []).filter((u: any) => u.status === 'Active').length,
          last ? fmtT(last) : '—',
          s.CM.aud.filter((a: any) => a.co === c.n).length,
        ];
      }),
    ];
  if (k === 'alerts')
    return [
      ['Company', 'Alerts available', 'Alerts configured', 'Alert tickets'],
      C.map((c) => {
        const al = alertsOf(s, c);
        return [
          c.n,
          al.length,
          Object.keys(st(c.id).cfg).filter((a) => al.includes(+a)).length,
          s.CM.tk.filter((t: any) => t.co === c.id && t.kind === 'alert').length,
        ];
      }),
    ];
  if (k === 'tickets')
    return [
      ['Company', 'Support open', 'Support resolved', 'Past SLA', 'Alert tickets open'],
      C.map((c) => {
        const t = s.CM.tk.filter((x: any) => x.co === c.id);
        const done = (x: any) => ['Resolved', 'Closed'].includes(x.status);
        return [
          c.n,
          t.filter((x: any) => x.kind === 'support' && !done(x)).length,
          t.filter((x: any) => x.kind === 'support' && done(x)).length,
          t.filter((x: any) => sla(s, x).breach).length,
          t.filter((x: any) => x.kind === 'alert' && !done(x)).length,
        ];
      }),
    ];
  const jobs = s.jobs || [];
  return [
    ['Company', 'E-mail sent', 'SMS sent', 'Failed or expired'],
    C.map((c) => {
      const j: any[] = jobs.filter((x) => (x.co || 'c1') === c.id);
      return [
        c.n,
        j.filter((x) => x.ch === 'em' && x.status === 'Sent').length,
        j.filter((x) => x.ch === 'sm' && x.status === 'Sent').length,
        j.filter((x) => ['Failed', 'Expired'].includes(x.status)).length,
      ];
    }),
  ];
}
export function ReportsScreen() {
  const s = useMvts();
  const [toast, showToast] = useToast();
  const [k, setK] = useState('company');
  const [h, rows] = repData(s, k);
  return (
    <MvtsRoot toast={toast} top={<CtxPick />}>
      <div className="sgrid cmgrid">
        <div className="card">
          <div className="chead">
            <h3>Reports</h3>
          </div>
          <div className="slist">
            {REP.map(([id, l]) => (
              <button
                type="button"
                key={id}
                className={'sitem' + (id === k ? ' on' : '')}
                onClick={() => setK(id)}
              >
                <span>
                  <b>{l}</b>
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className="card">
          <div className="chead">
            <h3>{REP.find((r) => r[0] === k)![1]}</h3>
            <span className="sp" />
            <small>{rows.length} rows · your customers only</small>
            <button
              type="button"
              className="btn2"
              onClick={() => showToast('Exported ' + downloadCsv('report-' + k, h, rows) + ' rows')}
            >
              <Ic n="download" s={13} />
              Export CSV
            </button>
          </div>
          <div className="gridwrap cmtw">
            <table className="cmtbl">
              <thead>
                <tr>
                  {h.map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.length ? (
                  rows.map((r, i) => (
                    <tr key={i}>
                      {r.map((v, j) => (
                        <td key={j} className={j ? undefined : 'key'}>
                          {String(v)}
                        </td>
                      ))}
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={h.length} className="hint">
                      No data
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </MvtsRoot>
  );
}

/* ================================ Audit log ================================ */
export function AuditScreen() {
  const s = useMvts();
  const [toast, showToast] = useToast();
  const [f, setF] = useState({ co: '', mod: '', q: '' });
  const names = scope(s).map((c) => c.n);
  let list = s.CM.aud.filter((a: any) => !a.co || names.includes(a.co));
  if (f.co) list = list.filter((a: any) => a.co === f.co);
  if (f.mod) list = list.filter((a: any) => a.mod === f.mod);
  if (f.q) {
    const q = f.q.toLowerCase();
    list = list.filter((a: any) =>
      (a.what + ' ' + a.by + ' ' + (a.why || '')).toLowerCase().includes(q),
    );
  }
  const mods = [...new Set(s.CM.aud.map((a: any) => a.mod).filter(Boolean))] as string[];
  return (
    <MvtsRoot toast={toast} top={<CtxPick />}>
      <div className="card">
        <div className="chead">
          <h3>Audit log</h3>
          <span className="sp" />
          <input
            className="cmin"
            placeholder="Search"
            value={f.q}
            style={{ width: 180 }}
            onChange={(e) => setF({ ...f, q: e.target.value })}
          />
          <select
            className="cmin"
            value={f.co}
            onChange={(e) => setF({ ...f, co: e.target.value })}
          >
            <option value="">All companies</option>
            {names.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
          <select
            className="cmin"
            value={f.mod}
            onChange={(e) => setF({ ...f, mod: e.target.value })}
          >
            <option value="">All areas</option>
            {mods.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
          <button
            type="button"
            className="btn2"
            onClick={() =>
              showToast(
                'Exported ' +
                  downloadCsv(
                    'audit-log',
                    ['When', 'Who', 'Company', 'Area', 'What', 'Before', 'After', 'Reason'],
                    s.CM.aud.map((a: any) => [
                      a.at,
                      a.by,
                      a.co,
                      a.mod || '',
                      a.what,
                      a.before || '',
                      a.after || '',
                      a.why || '',
                    ]),
                  ) +
                  ' rows',
              )
            }
          >
            <Ic n="download" s={13} />
            Export
          </button>
        </div>
        <div style={{ padding: '0 12px 12px' }}>
          <AuditTable list={list} />
        </div>
        <div className="hint" style={{ padding: '0 12px 12px' }}>
          Entries cannot be edited. Kept with the customer record; archived 12 months after
          deactivation.
        </div>
      </div>
    </MvtsRoot>
  );
}

/* ================================ Setup ================================ */
const POL: Record<string, string> = {
  lock: 'Locked (platform only)',
  super: 'Partner',
  company: 'Partner and Company Admin',
};
const CH: Record<string, string> = { pu: 'Push', em: 'Email', sm: 'SMS', bz: 'Buzzer' };
const UNIT: Record<string, string> = { min: 'minutes', s: 'seconds', d: 'days', h: 'hours' };
const CTY = ['India', 'UAE', 'Saudi Arabia'];
const Tile = ({ n, size }: { n: string; size: number }) => (
  <span
    style={{ display: 'contents' }}
    dangerouslySetInnerHTML={{ __html: tileAt(CAT.tiles[n] || '', size) }}
  />
);

export function SetupScreen() {
  const s = useMvts();
  const [toast, showToast] = useToast();
  const [tab, setTab] = useState('wl');
  const myPtn = PARTNER ? s.CM.ptns.find((x: any) => x.id === PARTNER) : null;
  const tabs: [string, string][] = [
    ['wl', 'White label'],
    ['tpl', 'Customer templates'],
    ['offer', 'Solutions you offer'],
    ['team', 'My team'],
    ['cat', 'Product catalogue'],
    // Global default alerts for every new vehicle (12 Dec 2026; not in the design, see CLAUDE.md)
    ['defal', 'Default alerts'],
  ];
  return (
    <MvtsRoot toast={toast} top={<CtxPick />}>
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
      {tab === 'wl' && myPtn && myPtn.own !== 'platform' ? (
        <WhiteLabel s={s} toast={showToast} />
      ) : tab === 'wl' ? (
        // no partner record (platform staff) or a platform-branded partner: the design shows this note
        <div className="note">
          Direct customers use the platform brand, managed by Platform Admin. Partner Partners
          manage their own white label here.
        </div>
      ) : tab === 'tpl' ? (
        <Templates s={s} toast={showToast} />
      ) : tab === 'offer' && myPtn ? (
        <Offer s={s} />
      ) : tab === 'offer' ? (
        <div className="note">Platform staff can offer every solution to direct customers.</div>
      ) : tab === 'team' ? (
        <Team s={s} toast={showToast} />
      ) : tab === 'defal' ? (
        <DefaultAlerts toast={showToast} />
      ) : (
        <Catalogue s={s} />
      )}
    </MvtsRoot>
  );
}

/* ---------- My team (cdTeamView) ---------- */
function Team({ s, toast }: { s: State; toast: (m: string) => void }) {
  const list = s.CM.team.filter((m: any) => m.ptn === PARTNER);
  const [add, setAdd] = useState(false);
  const [f, setF] = useState({ name: '', email: '', role: 'Operator' });
  const [err, setErr] = useState('');
  const ok = () => {
    const n = f.name.trim(),
      em = f.email.trim();
    if (!n || !emailOk(em)) return setErr('Enter a name and a valid e-mail.');
    if (s.CM.team.some((m: any) => m.email.toLowerCase() === em.toLowerCase()))
      return setErr('Already a team member.');
    update((st) => {
      st.CM.team.push({
        id: 'm' + (st.CM.team.length + 1) + (Date.now() % 1000),
        ptn: PARTNER,
        name: n,
        email: em,
        role: f.role,
        status: 'Invited',
      });
      audit(st, '', 'Team', 'Team member invited: ' + em, '', f.role);
    });
    setAdd(false);
    setF({ name: '', email: '', role: 'Operator' });
    setErr('');
    toast('Invitation sent');
  };
  const setSt = (id: string, on: boolean) =>
    update((st) => {
      const m = st.CM.team.find((x: any) => x.id === id);
      m.status = on ? 'Active' : 'Inactive';
      audit(st, '', 'Team', 'Team member ' + (on ? 'activated' : 'deactivated') + ': ' + m.email);
    });
  return (
    <div className="card">
      <div className="chead">
        <h3>My team</h3>
        <span className="sp" />
        <small>
          Partner accounts belong to {PARTNER ? partnerName(s, PARTNER) : 'EIT Smart Track'}, never
          to a customer
        </small>
        {add ? null : (
          <button type="button" className="cta" onClick={() => setAdd(true)}>
            <Ic n="plus" s={14} />
            Add team member
          </button>
        )}
      </div>
      {add ? (
        <>
          <div className="cmform" style={{ padding: '0 12px' }}>
            <label className="cmf">
              <span>Name *</span>
              <input
                className="cmin"
                value={f.name}
                onChange={(e) => setF({ ...f, name: e.target.value })}
              />
            </label>
            <label className="cmf">
              <span>E-mail *</span>
              <input
                className="cmin"
                value={f.email}
                onChange={(e) => setF({ ...f, email: e.target.value })}
              />
            </label>
            <label className="cmf">
              <span>Role</span>
              <select
                className="cmin"
                value={f.role}
                onChange={(e) => setF({ ...f, role: e.target.value })}
              >
                <option>Operator</option>
                <option>Owner</option>
              </select>
            </label>
          </div>
          <div className="err" style={{ padding: '0 12px' }}>
            {err}
          </div>
          <div className="acts2" style={{ padding: '0 12px 10px' }}>
            <span className="sp" />
            <button
              type="button"
              className="btn2"
              onClick={() => {
                setAdd(false);
                setErr('');
              }}
            >
              Cancel
            </button>
            <button type="button" className="cta" onClick={ok}>
              Send invitation
            </button>
          </div>
        </>
      ) : null}
      <div className="gridwrap cmtw">
        <table className="cmtbl">
          <thead>
            <tr>
              <th>Name</th>
              <th>E-mail</th>
              <th>Role</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {list.map((m: any) => (
              <tr key={m.id}>
                <td className="key">{m.name}</td>
                <td>{m.email}</td>
                <td>
                  {m.role}
                  <div className="hint">
                    {m.role === 'Owner'
                      ? 'Everything, including white label and team'
                      : 'Customers, support and requests'}
                  </div>
                </td>
                <td>
                  <span
                    className={
                      'pill ' +
                      (m.status === 'Active' ? 'ok' : m.status === 'Invited' ? 'warn' : 'neu')
                    }
                  >
                    {m.status}
                  </span>
                </td>
                <td>
                  {m.status !== 'Inactive' ? (
                    <button type="button" className="btn2" onClick={() => setSt(m.id, false)}>
                      Deactivate
                    </button>
                  ) : (
                    <button type="button" className="btn2" onClick={() => setSt(m.id, true)}>
                      Activate
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------- Customer templates (cmTplView) ---------- */
interface TplRow {
  aid: number;
  k: string;
  v: any;
}
function Templates({ s, toast }: { s: State; toast: (m: string) => void }) {
  const list = s.CM.tpls.filter((t: any) => t.ptn === PARTNER);
  const [selId, setSelId] = useState('');
  const [ed, setEd] = useState<{ id: string; n: string; desc: string; rows: TplRow[] } | null>(
    null,
  );
  const [err, setErr] = useState('');
  const sel = list.find((t: any) => t.id === selId);
  const keyOpts = (aid: number) => coKeys(s, aid).filter(([k]) => masterPol(s, aid, k) !== 'lock');
  const label = (aid: number, k: string) =>
    (coKeys(s, aid).find((x) => x[0] === k) || [k, k, null]) as [string, string, any];
  const nm = (aid: number) =>
    (s.alerts.find((a) => a.id === aid) || ({} as any)).n || 'Alert ' + aid;
  const setRow = (i: number, p: 'aid' | 'k' | 'v', raw: string) => {
    if (!ed) return;
    const rows = ed.rows.map((r) => ({ ...r }));
    const r = rows[i]!;
    if (p === 'aid') {
      r.aid = +raw;
      const ks = keyOpts(r.aid);
      r.k = ks[0] ? ks[0][0] : '';
      r.v = r.k ? res(s, null, r.aid, r.k).v : '';
    } else if (p === 'k') {
      r.k = raw;
      r.v = res(s, null, r.aid, raw).v;
    } else {
      const f = label(r.aid, r.k)[2];
      r.v =
        r.k === 'tk' || r.k === 'on'
          ? raw === '1'
          : r.k === 'sev'
            ? raw
            : f
              ? parseVal(f, raw)
              : raw;
    }
    setEd({ ...ed, rows });
  };
  const save = () => {
    if (!ed) return;
    const n = ed.n.trim();
    if (!n) return setErr('Enter a name.');
    if (list.some((t: any) => t.id !== ed.id && t.n.toLowerCase() === n.toLowerCase()))
      return setErr('A template with this name exists.');
    let id = ed.id;
    update((st) => {
      const ov: any = {};
      ed.rows.forEach((r) => {
        if (!r.k) return;
        (ov[r.aid] = ov[r.aid] || {})[r.k] = r.v;
      });
      let t = st.CM.tpls.find((x: any) => x.id === ed.id);
      if (!t) {
        t = { id: 't' + (st.CM.tpls.length + 1) + (Date.now() % 1000), ptn: PARTNER };
        st.CM.tpls.push(t);
      }
      t.n = n;
      t.desc = ed.desc;
      t.ov = ov;
      id = t.id;
      st.CM.aud.unshift({
        at: fmtNow(),
        by: ROLE_NAME,
        co: '',
        what: 'Template ' + t.n + ' saved',
      });
    });
    setEd(null);
    setSelId(id);
    setErr('');
    toast('Template saved');
  };
  const apply = (tid: string) => {
    update((st) => {
      const t = st.CM.tpls.find((x: any) => x.id === tid);
      st.CM.cos
        .filter((c: any) => c.tpl === t.id)
        .forEach((co: any) => {
          Object.keys(co.ov).forEach((a) =>
            Object.keys(co.ov[a]).forEach((k) => {
              if (co.ov[a][k].tpl === t.id) delete co.ov[a][k];
            }),
          );
          applyTemplate(st, co, t, 'Template updated');
          const u = inherit(st, co);
          if (u) co.upd = { n: u, at: fmtNow() };
          st.CM.aud.unshift({
            at: fmtNow(),
            by: ROLE_NAME,
            co: co.n,
            what: 'Template ' + t.n + ' re-applied',
          });
        });
    });
    toast('Template applied to its customers');
  };
  const ctl = (r: TplRow, i: number) => {
    const kk = label(r.aid, r.k);
    const f = kk[2];
    if (r.k === 'sev')
      return (
        <select className="cmin" value={r.v} onChange={(e) => setRow(i, 'v', e.target.value)}>
          {SEVS.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      );
    if (r.k === 'tk' || r.k === 'on')
      return (
        <select
          className="cmin"
          value={r.v ? '1' : '0'}
          onChange={(e) => setRow(i, 'v', e.target.value)}
        >
          <option value="1">{r.k === 'tk' ? 'Yes' : 'On when added'}</option>
          <option value="0">{r.k === 'tk' ? 'No' : 'Off when added'}</option>
        </select>
      );
    if (!f) return null;
    return <FieldCtl f={f} v={r.v} onChange={(v) => setRow(i, 'v', v)} />;
  };
  let det: ReactNode = null;
  if (ed)
    det = (
      <div className="sec">
        <h4>
          <Ic n="copy" s={16} />
          {ed.id ? 'Edit template' : 'New template'}
        </h4>
        <div className="cmform cm1">
          <label className="cmf">
            <span>Name *</span>
            <input
              className="cmin"
              value={ed.n}
              onChange={(e) => setEd({ ...ed, n: e.target.value })}
            />
          </label>
          <label className="cmf">
            <span>Description</span>
            <input
              className="cmin"
              value={ed.desc}
              onChange={(e) => setEd({ ...ed, desc: e.target.value })}
            />
          </label>
        </div>
        <div className="gridwrap cmtw" style={{ padding: '8px 0' }}>
          <table className="cmtbl">
            <thead>
              <tr>
                <th>Alert</th>
                <th>Value</th>
                <th>Customer starts with</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {ed.rows.length ? (
                ed.rows.map((r, i) => {
                  const ks = keyOpts(r.aid);
                  return (
                    <tr key={i}>
                      <td>
                        <select
                          className="cmin"
                          value={r.aid}
                          onChange={(e) => setRow(i, 'aid', e.target.value)}
                        >
                          {s.alerts.map((a) => (
                            <option value={a.id} key={a.id}>
                              {a.n}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        {ks.length ? (
                          <select
                            className="cmin"
                            value={r.k}
                            onChange={(e) => setRow(i, 'k', e.target.value)}
                          >
                            {ks.map(([k, l]) => (
                              <option value={k} key={k}>
                                {l}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="hint">Nothing adjustable</span>
                        )}
                      </td>
                      <td>{ks.length ? ctl(r, i) : null}</td>
                      <td>
                        <button
                          type="button"
                          className="acx"
                          aria-label="Remove"
                          onClick={() => setEd({ ...ed, rows: ed.rows.filter((_, j) => j !== i) })}
                        >
                          <Ic n="trash" s={13} />
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={4} className="hint">
                    No values yet: the template then uses product defaults
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="hint">
          Only values the product lets providers change are offered. A template never adds an alert:
          customers only get alerts from their solutions.
        </div>
        <div className="err">{err}</div>
        <div className="acts2">
          <button
            type="button"
            className="btn2"
            onClick={() =>
              setEd({ ...ed, rows: [...ed.rows, { aid: 1, k: 'f:speed_limit', v: 80 }] })
            }
          >
            <Ic n="plus" s={13} />
            Add value
          </button>
          <span className="sp" />
          <button
            type="button"
            className="btn2"
            onClick={() => {
              setEd(null);
              setErr('');
            }}
          >
            Cancel
          </button>
          <button type="button" className="cta" onClick={save}>
            <Ic n="check" s={14} />
            Save template
          </button>
        </div>
      </div>
    );
  else if (sel) {
    const users = s.CM.cos.filter((c: any) => c.tpl === sel.id);
    const vals = Object.entries(sel.ov).flatMap(([a, o]: [string, any]) =>
      Object.entries(o).map(([k, v]) => [+a, k, v] as [number, string, any]),
    );
    det = (
      <div className="sec">
        <h4>
          <Ic n="copy" s={16} />
          {sel.n}
          <span className="sp" />
          <button
            type="button"
            className="btn2"
            onClick={() =>
              setEd({
                id: sel.id,
                n: sel.n,
                desc: sel.desc,
                rows: vals.map(([aid, k, v]) => ({ aid, k, v })),
              })
            }
          >
            <Ic n="edit" s={13} />
            Edit
          </button>
        </h4>
        <div className="cmnote">{sel.desc || ''}</div>
        <div className="gridwrap cmtw" style={{ padding: '8px 0' }}>
          <table className="cmtbl">
            <thead>
              <tr>
                <th>Alert</th>
                <th>Value</th>
                <th>Customer starts with</th>
              </tr>
            </thead>
            <tbody>
              {vals.length ? (
                vals.map(([aid, k, v]) => {
                  const kk = label(aid, k);
                  return (
                    <tr key={aid + k}>
                      <td className="key">{nm(aid)}</td>
                      <td>{kk[1]}</td>
                      <td>
                        {k === 'tk'
                          ? v
                            ? 'Yes'
                            : 'No'
                          : k === 'on'
                            ? v
                              ? 'On'
                              : 'Off'
                            : fmtVal(v, kk[2])}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={3} className="hint">
                    Product defaults
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="note">
          {users.length} customer{users.length === 1 ? '' : 's'} created with this template
          {users.length ? ': ' + users.map((c: any) => c.n).join(', ') : ''}. Editing it does not
          change them until you apply it.
          {users.length ? (
            <>
              <span className="sp" />
              <button type="button" className="cta" onClick={() => apply(sel.id)}>
                Apply to these customers
              </button>
            </>
          ) : null}
        </div>
      </div>
    );
  }
  return (
    <div className="sgrid cmgrid2">
      <div className="card">
        <div className="chead">
          <h3>Customer templates</h3>
          <span className="sp" />
          <button
            type="button"
            className="cta"
            onClick={() => {
              setEd({ id: '', n: '', desc: '', rows: [] });
              setSelId('');
            }}
          >
            <Ic n="plus" s={14} />
            New template
          </button>
        </div>
        <div className="slist">
          {list.length ? (
            list.map((t: any) => (
              <button
                type="button"
                key={t.id}
                className={'sitem' + (t.id === selId ? ' on' : '')}
                onClick={() => {
                  setSelId(t.id);
                  setEd(null);
                }}
              >
                <span>
                  <b>{t.n}</b>
                  <small>
                    {Object.values(t.ov).reduce(
                      (n: number, o: any) => n + Object.keys(o).length,
                      0,
                    )}{' '}
                    values · {s.CM.cos.filter((c: any) => c.tpl === t.id).length} customers
                  </small>
                </span>
              </button>
            ))
          ) : (
            <div className="hint" style={{ padding: 10 }}>
              No templates yet
            </div>
          )}
        </div>
      </div>
      <div className="scol">
        {det || (
          <div className="note">
            A template is a named set of starting values for new customers, applied as your
            overrides. It never defines alerts.
          </div>
        )}
      </div>
    </div>
  );
}
/** Default values a company has not set follow the provider's values (cmApplyInherit). */
function inherit(s: State, co: Company): number {
  const st = s.acStore[co.id];
  if (!st) return 0;
  let n = 0;
  Object.keys(st.cfg).forEach((k) => {
    const aid = +k,
      c = st.cfg[k],
      A = s.alerts.find((x) => x.id === aid);
    if (!c || !A || !c.set) return;
    (A.f || []).forEach((f: any) => {
      if (!s.CM.pub.al[aid].f[f.k] || c.set[f.k]) return;
      const v = res(s, co, aid, 'f:' + f.k).v;
      if (JSON.stringify(c.v[f.k]) !== JSON.stringify(v)) {
        c.v[f.k] = JSON.parse(JSON.stringify(v));
        n++;
      }
    });
  });
  return n;
}
/** The design's cmCtl: the control for one alert field. */
function FieldCtl({
  f,
  v,
  onChange,
  dis,
}: {
  f: any;
  v: any;
  onChange?: (raw: string) => void;
  dis?: boolean;
}) {
  const ch = (e: { target: { value: string } }) => onChange?.(e.target.value);
  if (f.c === 'sel')
    return (
      <select className="cmin" value={v} disabled={dis} onChange={ch}>
        {(f.o || []).map((o: string) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    );
  if (f.c === 'tog')
    return (
      <select className="cmin" value={v ? '1' : '0'} disabled={dis} onChange={ch}>
        <option value="1">Enabled</option>
        <option value="0">Disabled</option>
      </select>
    );
  if (f.c === 'time')
    return <input className="cmin" type="time" value={v ?? ''} disabled={dis} onChange={ch} />;
  return (
    <input
      className="cmin"
      type="number"
      value={v ?? ''}
      style={{ width: 90 }}
      disabled={dis}
      onChange={ch}
    />
  );
}

/* ---------- Product catalogue: the published alert master, read-only (cmMasterView) ---------- */
function Catalogue({ s }: { s: State }) {
  const W = s.CM.pub;
  const [tab, setTab] = useState('alerts');
  const [selA, setSelA] = useState(1);
  const tabs: [string, string][] = [
    ['alerts', 'Alerts'],
    ['sol', 'Solutions'],
    ['rep', 'Reports'],
    ['cty', 'Country speed references'],
    ['rel', 'Releases and audit'],
  ];
  let body: ReactNode;
  if (tab === 'alerts') {
    const sel = W.al[selA] ? selA : 1,
      A: any = s.alerts.find((x) => x.id === sel),
      M = W.al[sel],
      sols = Object.values(W.sol)
        .filter((x: any) => x.al.includes(sel))
        .map((x: any) => x.n as string);
    const fr = (A.f || []).filter((f: any) => M.f[f.k]);
    const PolSel = ({ v }: { v: string }) => (
      <select className="cmin" value={v} disabled>
        {Object.entries(POL).map(([k, l]) => (
          <option value={k} key={k}>
            {l}
          </option>
        ))}
      </select>
    );
    body = (
      <div className="sgrid cmgrid">
        <div className="card">
          <div className="chead">
            <h3>Alert definitions</h3>
            <span className="sp" />
            <small>{s.alerts.length} alerts</small>
          </div>
          <div className="slist cmlist">
            {s.alerts.map((a: any) => {
              const m = W.al[a.id],
                n = Object.values(W.sol).filter((x: any) => x.al.includes(a.id)).length;
              return (
                <button
                  type="button"
                  key={a.id}
                  className={'sitem' + (a.id === sel ? ' on' : '')}
                  onClick={() => setSelA(a.id)}
                >
                  <Tile n={a.n} size={22} />
                  <span>
                    <b>{a.n}</b>
                    <small>
                      {n} solution{n === 1 ? '' : 's'} · {a.c}
                    </small>
                  </span>
                  <span className={'pill ' + (CAT.sev[m.sev] || ['neu'])[0]}>{m.sev}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="scol">
          <div className="sec">
            <h4>
              <Tile n={A.n} size={24} />
              {A.n}
              <span className="pill neu">{A.cl}</span>
              {A.always ? <span className="pill bad">Safety alert</span> : null}
              <span className="sp" />
              <small className="hint">
                Id {A.id} · {A.c}
              </small>
            </h4>
            <div className="cmform">
              <label className="cmf s2">
                <span>Description</span>
                <textarea
                  className="cmin"
                  rows={2}
                  aria-label="Description"
                  disabled
                  value={M.desc}
                  readOnly
                />
              </label>
              <label className="cmf">
                <span>Default severity</span>
                <select className="cmin" value={M.sev} disabled>
                  {SEVS.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              </label>
              <label className="cmf">
                <span>Who may change severity</span>
                <PolSel v={M.sevPol} />
              </label>
              <label className="cmf">
                <span>Default status for a company</span>
                <select className="cmin" value={M.on ? '1' : '0'} disabled>
                  <option value="1">On when added</option>
                  <option value="0">Off when added</option>
                </select>
              </label>
              <label className="cmf">
                <span>Ticket Management</span>
                <select className="cmin" value={M.tk ? '1' : '0'} disabled>
                  <option value="1">Yes, open a ticket per incident</option>
                  <option value="0">No</option>
                </select>
              </label>
              <label className="cmf">
                <span>Who may change Ticket Management</span>
                <PolSel v={A.always ? 'lock' : M.tkPol} />
                {A.always ? <small className="hint">Safety alerts: locked</small> : null}
              </label>
              <div className="cmf">
                <span>Solutions</span>
                <div className="cmchips">
                  {sols.length ? (
                    sols.map((x) => (
                      <span className="cmtag" key={x}>
                        {x}
                      </span>
                    ))
                  ) : (
                    <span className="hint">Not in any solution: no company receives it</span>
                  )}
                </div>
              </div>
            </div>
          </div>
          <div className="sec">
            <h4>
              <Ic n="layers" s={16} />
              Product capabilities
              <span className="sp" />
              <small className="hint">
                What this alert supports; lower levels cannot turn these on
              </small>
            </h4>
            <div className="cmform">
              <label className="cmf">
                <span>Escalation</span>
                <select className="cmin" value={M.cap.esc ? '1' : '0'} disabled>
                  <option value="1">Supported</option>
                  <option value="0">Not supported</option>
                </select>
              </label>
              <label className="cmf">
                <span>Ticket Management</span>
                <select className="cmin" value={M.cap.tkSup ? '1' : '0'} disabled>
                  <option value="1">Supported</option>
                  <option value="0">Not supported</option>
                </select>
              </label>
              <div className="cmf">
                <span>Notification channels</span>
                <div className="cmchips">
                  {['pu', 'em', 'sm', ...(A.bz ? ['bz'] : [])].map((k) => (
                    <label className="cmck" key={k}>
                      <input type="checkbox" checked={!!M.cap.ch[k]} disabled readOnly />
                      {CH[k]}
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <div className="sec">
            <h4>
              <Ic n="sliders" s={16} />
              Alert-specific defaults
              <span className="sp" />
              <small className="hint">
                {fr.length ? 'Defaults, bounds and who may change each value' : ''}
              </small>
            </h4>
            {fr.length ? (
              <div className="gridwrap cmtw">
                <table className="cmtbl">
                  <thead>
                    <tr>
                      <th>Field</th>
                      <th>Default</th>
                      <th>Unit</th>
                      <th>Min</th>
                      <th>Max</th>
                      <th>Who may change</th>
                    </tr>
                  </thead>
                  <tbody>
                    {fr.map((f: any) => {
                      const mf = M.f[f.k];
                      const num = f.c === 'num' || f.c === 'dur';
                      return (
                        <tr key={f.k}>
                          <td className="key">{f.l}</td>
                          <td>
                            <FieldCtl f={f} v={mf.d} dis />
                            {sel === 1 && f.k === 'speed_limit' ? (
                              <div className="hint">
                                Used when the company&apos;s country has no reference
                              </div>
                            ) : null}
                          </td>
                          <td>{UNIT[f.u] || f.u || '—'}</td>
                          <td>
                            {num ? (
                              <input
                                className="cmin"
                                type="number"
                                aria-label={f.l + ' minimum'}
                                value={mf.min ?? ''}
                                style={{ width: 70 }}
                                disabled
                                readOnly
                              />
                            ) : (
                              '—'
                            )}
                          </td>
                          <td>
                            {num ? (
                              <input
                                className="cmin"
                                type="number"
                                aria-label={f.l + ' maximum'}
                                value={mf.max ?? ''}
                                style={{ width: 70 }}
                                disabled
                                readOnly
                              />
                            ) : (
                              '—'
                            )}
                          </td>
                          <td>
                            <PolSel v={mf.pol} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="hint">
                This alert has no adjustable values. Its common settings (effective till,
                notification period, mode, recipients) are set by each company.
              </div>
            )}
            <div className="hint" style={{ marginTop: 8 }}>
              Common settings as today: Interval {A.noiv ? 'not applicable' : 'applicable'} ·{' '}
              {A.igu === 'min' ? 'Minutes' : 'Seconds'} to Ignore{' '}
              {A.noig ? 'not applicable' : 'applicable'} · Effective till, Notification period,
              Mode, Escalation: set by each company.
            </div>
          </div>
          {sel === 1 ? (
            <div className="note">
              <Ic n="globe" s={14} /> The Overspeed default for a company comes from{' '}
              <b>Country speed references</b> when its country has one. It is the company&apos;s
              operational threshold, not a verified legal limit.
            </div>
          ) : null}
        </div>
      </div>
    );
  } else if (tab === 'sol') {
    const S = Object.entries(W.sol) as [string, any][];
    body = (
      <>
        <div className="card">
          <div className="chead">
            <h3>Solution-wise alert availability</h3>
            <span className="sp" />
            <small>An alert can belong to several solutions; it stays one definition</small>
          </div>
          <div className="gridwrap cmtw">
            <table className="cmtbl cmmx">
              <thead>
                <tr>
                  <th>Alert</th>
                  {S.map(([k, x]) => (
                    <th key={k}>{x.n}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {s.alerts.map((a) => (
                  <tr key={a.id}>
                    <td className="key">{a.n}</td>
                    {S.map(([k, x]) => (
                      <td key={k}>
                        <input
                          type="checkbox"
                          aria-label={a.n + ' in ' + x.n}
                          checked={x.al.includes(a.id)}
                          disabled
                          readOnly
                        />
                      </td>
                    ))}
                  </tr>
                ))}
                <tr className="cmfoot">
                  <td>Alerts per solution</td>
                  {S.map(([k, x]) => (
                    <td key={k}>{x.al.length}</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        {W.sol.tm && !W.sol.tm.al.length ? (
          <div className="note warn">
            GPS Temperature Monitoring has no alerts yet. Temperature alerts need detection support
            in the alert engine before they can be defined here.
          </div>
        ) : null}
      </>
    );
  } else if (tab === 'rep') {
    const S = Object.entries(W.sol) as [string, any][],
      R = Object.entries(W.rep || {}) as [string, any][];
    body = (
      <>
        {W.repSeed ? (
          <div className="note warn">
            <b>Seeded from the example list you provided.</b> No report definitions were found in
            the material available; replace these with the reports in your Reports module, keeping
            their ids, so nothing is duplicated.
          </div>
        ) : null}
        <div className="card">
          <div className="chead">
            <h3>Report master</h3>
            <span className="sp" />
            <small>One definition per report; map it to every solution that offers it</small>
          </div>
          <div className="gridwrap cmtw">
            <table className="cmtbl cmmx">
              <thead>
                <tr>
                  <th>Report</th>
                  <th>Category</th>
                  <th>Description</th>
                  {S.map(([k, x]) => (
                    <th key={k}>{x.n}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {R.map(([id, r]) => (
                  <tr key={id}>
                    <td className="key">{r.n}</td>
                    <td>{r.cat}</td>
                    <td style={{ textAlign: 'left' }}>{r.desc}</td>
                    {S.map(([k, x]) => (
                      <td key={k}>
                        <input
                          type="checkbox"
                          aria-label={r.n + ' in ' + x.n}
                          checked={(r.sol || []).includes(k)}
                          disabled
                          readOnly
                        />
                      </td>
                    ))}
                  </tr>
                ))}
                <tr className="cmfoot">
                  <td>Reports per solution</td>
                  <td></td>
                  <td></td>
                  {S.map(([k]) => (
                    <td key={k}>{R.filter(([, r]) => (r.sol || []).includes(k)).length}</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </>
    );
  } else if (tab === 'cty') {
    body = (
      <>
        <div className="note warn">
          <b>Example values.</b> Enter the official reference speed and its source for each country.
          Companies see it as the default <b>operational</b> Overspeed threshold, never as a
          verified legal limit. Road- and area-specific limits stay in Geo Configuration.
        </div>
        <div className="card">
          <div className="chead">
            <h3>Country speed references (Overspeed default)</h3>
            <span className="sp" />
            <small>Country default only; vehicle categories not used</small>
          </div>
          <div className="gridwrap cmtw">
            <table className="cmtbl">
              <thead>
                <tr>
                  <th>Country</th>
                  <th>Reference speed (km/h)</th>
                  <th>Source (regulation or link)</th>
                  <th>Effective from</th>
                  <th>Companies</th>
                </tr>
              </thead>
              <tbody>
                {CTY.map((k) => {
                  const r = W.cty[k] || { v: '', src: '', eff: '' };
                  return (
                    <tr key={k}>
                      <td className="key">{k}</td>
                      <td>
                        <input
                          className="cmin"
                          type="number"
                          aria-label={k + ' reference speed'}
                          value={r.v}
                          style={{ width: 90 }}
                          disabled
                          readOnly
                        />
                      </td>
                      <td>
                        <input
                          className="cmin"
                          aria-label={k + ' source'}
                          value={r.src}
                          placeholder="Not entered"
                          style={{ width: 260 }}
                          disabled
                          readOnly
                        />
                      </td>
                      <td>
                        <input
                          className="cmin"
                          type="date"
                          aria-label={k + ' effective from'}
                          value={r.eff}
                          disabled
                          readOnly
                        />
                      </td>
                      <td>{s.CM.cos.filter((c: any) => c.cty === k).length}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </>
    );
  } else {
    body = (
      <div className="sgrid cmgrid2">
        <div className="card">
          <div className="chead">
            <h3>Releases</h3>
            <span className="sp" />
            <small>Newest first</small>
          </div>
          <div className="slist">
            {s.CM.rels.map((r: any) => (
              <div className="sitem cmrel" key={r.n}>
                <span>
                  <b>
                    Release {r.n} · {r.at}
                  </b>
                  <small>
                    {r.by}
                    {r.mode
                      ? ' · ' +
                        (r.mode === 'inherit'
                          ? 'applied to companies using defaults'
                          : 'new configurations only')
                      : ''}
                  </small>
                  <span className="cmnote">{r.note}</span>
                  {r.ch.length ? (
                    <ul>
                      {r.ch.map((x: string) => (
                        <li key={x}>{x}</li>
                      ))}
                    </ul>
                  ) : null}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="card">
          <div className="chead">
            <h3>Audit log</h3>
            <span className="sp" />
            <small>{s.CM.aud.length} entries</small>
          </div>
          <div className="gridwrap cmtw">
            <table className="cmtbl">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Who</th>
                  <th>Company</th>
                  <th>What</th>
                </tr>
              </thead>
              <tbody>
                {s.CM.aud.length ? (
                  s.CM.aud.slice(0, 60).map((x: any, i: number) => (
                    <tr key={i}>
                      <td>{x.at}</td>
                      <td>{x.by}</td>
                      <td>{x.co || '—'}</td>
                      <td>{x.what}</td>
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
      </div>
    );
  }
  return (
    <>
      <div className="note">
        <b>Read-only.</b> The alert master is maintained by Platform Admin. You see the published
        release {W.rel}; companies receive these alerts and defaults through their solutions.
      </div>
      <div className="tabs">
        {tabs.map(([k, l]) => (
          <button
            type="button"
            key={k}
            className={'tab' + (k === tab ? ' on' : '')}
            aria-pressed={k === tab}
            onClick={() => setTab(k)}
          >
            {l}
          </button>
        ))}
      </div>
      {body}
    </>
  );
}

/* ---------- Setup › Solutions you offer (cdOfferView) ---------- */
function Offer({ s }: { s: State }) {
  const p = s.CM.ptns.find((x: any) => x.id === PARTNER);
  const set = (k: string, on: boolean) =>
    update((st) => {
      const q = st.CM.ptns.find((x: any) => x.id === PARTNER);
      q.offer = on ? [...new Set([...q.offer, k])] : q.offer.filter((x: string) => x !== k);
      st.CM.aud.unshift({
        at: fmtNow(),
        by: ROLE_NAME,
        co: '',
        what: 'Offer changed: ' + q.offer.map((x: string) => solN(st, x)).join(', '),
      });
    });
  return (
    <div className="sec">
      <h4>
        <Ic n="layers" s={16} />
        Solutions you offer
      </h4>
      <div className="cmchips">
        {Object.entries(s.CM.pub.sol).map(([k, x]: [string, any]) => (
          <label className="cmck" key={k}>
            <input
              type="checkbox"
              checked={p.offer.includes(k)}
              onChange={(e) => set(k, e.target.checked)}
            />
            {x.n} <small className="hint">{x.al.length} alerts</small>
          </label>
        ))}
      </div>
      <div className="hint" style={{ marginTop: 6 }}>
        Only these can be assigned to your customers. The product team defines what each solution
        contains.
      </div>
    </div>
  );
}

/* ---------- Setup › White label, for a partner with its own brand (cdWlView) ---------- */
const SMS_TONE: Record<string, string> = { Approved: 'ok', Pending: 'warn' };
function WhiteLabel({ s, toast }: { s: State; toast: (m: string) => void }) {
  const b = s.CM.ptns.find((x: any) => x.id === PARTNER).brand;
  const edit = (fn: (b: any) => void) =>
    update((st) => fn(st.CM.ptns.find((x: any) => x.id === PARTNER).brand));
  /** Text fields save when they lose focus, as the design's change event. */
  const setB = (k: string, v: string) => {
    if (b[k] === v) return;
    edit((x) => (x[k] = v));
    update((st) =>
      st.CM.aud.unshift({ at: fmtNow(), by: ROLE_NAME, co: '', what: 'Brand ' + k + ' changed' }),
    );
  };
  const txt = (k: string, label: string, extra: Record<string, any> = {}, cls = 'cmf') => (
    <label className={cls}>
      <span>{label}</span>
      <input
        className="cmin"
        key={b[k]}
        defaultValue={b[k]}
        onBlur={(e) => setB(k, e.target.value)}
        {...extra}
      />
    </label>
  );
  const upload = (k: 'logo' | 'favicon', f?: File) => {
    if (!f) return;
    if (f.size > (k === 'logo' ? 200 : 50) * 1024) return toast('File too large');
    const rd = new FileReader();
    rd.onload = () => {
      edit((x) => (x[k] = rd.result));
      update((st) => audit(st, '', 'White label', k + ' uploaded', '', f.name, ''));
    };
    rd.readAsDataURL(f);
  };
  const verify = (what: 'sender' | 'domain') => {
    edit((x) => (what === 'sender' ? (x.senderSt = 'Verified') : (x.domainSt = 'Verified')));
    update((st) =>
      audit(
        st,
        '',
        'White label',
        (what === 'sender' ? 'E-mail sender ' : 'Custom domain ') + 'verified',
        '',
        'Verified',
        '',
      ),
    );
    toast('Verified');
  };
  const smsId = (k: string, v: string) => {
    if (!/^[A-Za-z0-9]{0,11}$/.test(v)) return toast('Sender ID: up to 11 letters and digits');
    edit((x) => (x.sms[k] = { id: v.toUpperCase(), st: '' }));
  };
  const smsReq = (k: string) => {
    const nst = b.sms[k].st === 'Pending' ? 'Approved' : 'Pending';
    edit((x) => (x.sms[k].st = nst));
    update((st) =>
      audit(
        st,
        '',
        'White label',
        'SMS sender ' + b.sms[k].id + ' (' + k + ') ' + nst,
        '',
        nst,
        '',
      ),
    );
  };
  const ctys = ['India', 'UAE', 'Saudi Arabia'];
  return (
    <div className="sgrid cmgrid2">
      <div className="scol">
        <div className="sec">
          <h4>
            <Ic n="brush" s={16} />
            Identity
          </h4>
          <div className="cmform">
            {txt('name', 'Product name *')}
            {txt('ini', 'Initials (shown without a logo)', { maxLength: 3 })}
            <label className="cmf">
              <span>Brand colour</span>
              <input
                className="cmin"
                type="color"
                value={b.color}
                style={{ width: 80, padding: 2 }}
                onChange={(e) => setB('color', e.target.value)}
              />
            </label>
            <label className="cmf">
              <span>Logo (PNG or SVG, max 200 KB)</span>
              <input
                type="file"
                accept="image/png,image/svg+xml"
                onChange={(e) => upload('logo', e.target.files?.[0])}
              />
            </label>
            <label className="cmf">
              <span>Favicon (PNG, max 50 KB)</span>
              <input
                type="file"
                accept="image/png"
                onChange={(e) => upload('favicon', e.target.files?.[0])}
              />
            </label>
            {txt('email', 'Support e-mail')}
            {txt('phone', 'Support phone')}
            {txt('login', 'Login page welcome text', {}, 'cmf s2')}
          </div>
        </div>
        <div className="sec">
          <h4>
            <Ic n="inbox" s={16} />
            E-mail sender
          </h4>
          <div className="cmform">
            {txt('sender', 'Sender name')}
            {txt('senderEmail', 'Sender address')}
            <div className="cmf">
              <span>Status</span>
              <b>
                <span className={'pill ' + (b.senderSt === 'Verified' ? 'ok' : 'warn')}>
                  {b.senderSt}
                </span>
              </b>
            </div>
          </div>
          <div className="hint">
            Add the SPF and DKIM records shown by the platform to your domain&apos;s DNS, then
            verify. Until verified, e-mails use the platform sender with your name.
          </div>
          <div className="acts2">
            <span className="sp" />
            <button type="button" className="btn2" onClick={() => verify('sender')}>
              Verify sender (prototype)
            </button>
          </div>
        </div>
        <div className="sec">
          <h4>
            <Ic n="globe" s={16} />
            Custom domain
          </h4>
          <div className="cmform">
            {txt('domain', 'Domain', { placeholder: 'track.yourbrand.com' })}
            <div className="cmf">
              <span>Status</span>
              <b>
                {b.domain ? (
                  <span className={'pill ' + (b.domainSt === 'Verified' ? 'ok' : 'warn')}>
                    {b.domainSt || 'Pending'}
                  </span>
                ) : (
                  '—'
                )}
              </b>
            </div>
          </div>
          {b.domain ? (
            <>
              <div className="hint">
                Create a CNAME record: <code>{b.domain}</code> →{' '}
                <code>partners.eit-platform.example</code>. The platform issues the certificate
                after verification. Customers then sign in at https://{b.domain}.
              </div>
              <div className="acts2">
                <span className="sp" />
                <button type="button" className="btn2" onClick={() => verify('domain')}>
                  Check DNS (prototype)
                </button>
              </div>
            </>
          ) : null}
        </div>
        <div className="sec">
          <h4>
            <Ic n="bell" s={16} />
            SMS sender ID
          </h4>
          <div className="gridwrap cmtw" style={{ padding: 0 }}>
            <table className="cmtbl">
              <thead>
                <tr>
                  <th>Country</th>
                  <th>Sender ID</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {ctys.map((k) => {
                  const r = b.sms[k] || { id: '', st: '' };
                  return (
                    <tr key={k}>
                      <td className="key">{k}</td>
                      <td>
                        <input
                          className="cmin"
                          value={r.id}
                          maxLength={11}
                          placeholder="Up to 11 characters"
                          style={{ width: 150 }}
                          onChange={(e) => smsId(k, e.target.value)}
                        />
                      </td>
                      <td>
                        {r.st ? (
                          <span className={'pill ' + (SMS_TONE[r.st] || 'neu')}>{r.st}</span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        {r.id && r.st !== 'Approved' ? (
                          <button type="button" className="btn2" onClick={() => smsReq(k)}>
                            {r.st === 'Pending'
                              ? 'Mark approved (prototype)'
                              : 'Request registration'}
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="hint">
            Registered per country with the SMS provider (for example DLT in India). Until approved,
            SMS use the platform sender.
          </div>
        </div>
      </div>
      <div className="scol">
        <div className="sec">
          <h4>
            <Ic n="eye" s={16} />
            Preview
          </h4>
          <div className="cdprev-login" style={{ ['--bc' as any]: b.color }}>
            {b.logo ? (
              <img src={b.logo} alt="" style={{ maxHeight: 36 }} />
            ) : (
              <span className="cmbini" style={{ ['--bc' as any]: b.color }}>
                {b.ini}
              </span>
            )}
            <b>{b.login}</b>
            <span className="cdfake">Username</span>
            <span className="cdfake">Password</span>
            <span className="cdfakebtn">Sign in</span>
            <small className="hint">{b.domain ? 'https://' + b.domain : 'Platform domain'}</small>
          </div>
          <div className="cdprev-mail">
            <div className="cdpm-h" style={{ background: b.color }}>
              {b.logo ? <img src={b.logo} alt="" style={{ maxHeight: 20 }} /> : b.name}
            </div>
            <div className="cdpm-b">
              <small className="hint">
                From: {b.sender} &lt;
                {b.senderSt === 'Verified' ? b.senderEmail : 'no-reply@eit-platform.example'}&gt;
              </small>
              <b>Overspeed alert · TN 09 BX 4412</b>
              <span>Speed 96 km/h exceeded the 80 km/h limit.</span>
              <small className="hint">Support: {b.email}</small>
            </div>
          </div>
          <div className="cdprev-sms">
            <b>{(b.sms.UAE || {}).st === 'Approved' ? b.sms.UAE.id : 'EITALRT'}</b>
            <span>Overspeed: D 45120 at 112 km/h. Reply STOP to opt out.</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// MVTS - Configuration (28) › Partner › Reports, Audit log and Setup (the design's cdRepView,
// cdAuditView and cdSetupView with White label, Customer templates, Solutions you offer, My team and the
// read-only Product catalogue, cmMasterView). Platform-staff Partner only. Demo data (CLAUDE.md §8).
/* eslint-disable @typescript-eslint/no-explicit-any -- the design's demo records are loosely shaped */
import { useState, type ReactNode } from 'react';
import {
  CAT,
  PARTNER,
  partnerName,
  alertsOf,
  audit,
  devices,
  emailOk,
  nt,
  scope,
  sla,
  subDays,
  subSt,
  update,
  useMvts,
  type State,
} from './data/store';
import { SEVS, tileAt } from './data/alerts';
import { AuditTable } from './CustomersScreen';
import { IconBtn, Ic, MvtsRoot, downloadCsv, fmtT, useToast } from './ui';
import { DefaultAlerts } from './DefaultAlerts';
import { CtxPick } from './CtxPick';

const cos = (s: State) => scope(s).filter((c) => c.status !== 'Draft');
const solN = (s: State, k: string) => (s.CM.pub.sol[k] || {}).n || k;

/* ================================ Reports ================================ */
/** The partner's reports: id, name, group, icon (GPS Vehicle Tracking's report icons) and subtitle.
 *  Shown in the company login's Reports look (PartnerReports.tsx, 15 Dec 2026). */
export const REP: [string, string, string, string, string][] = [
  [
    'company',
    'Company summary',
    'Customers',
    'ClipboardList',
    'Every customer with its plan details',
  ],
  ['solution', 'Solution-wise customers', 'Customers', 'LayoutGrid', 'Customers per solution'],
  ['expiry', 'Subscription expiry', 'Customers', 'CalendarDays', 'Subscriptions ending in 90 days'],
  ['activity', 'Customer activity', 'Customers', 'LogIn', 'Users, sign-ins and changes'],
  ['devices', 'Device utilisation', 'Devices', 'Activity', 'Devices online and not transmitting'],
  [
    'alerts',
    'Alerts across companies',
    'Alerts and support',
    'Siren',
    'Alerts available and configured',
  ],
  [
    'tickets',
    'Tickets and support',
    'Alerts and support',
    'ClipboardCheck',
    'Support and alert tickets',
  ],
  ['notify', 'Notification usage', 'Alerts and support', 'Mail', 'E-mail and SMS sent'],
];
export function repData(s: State, k: string): [string[], (string | number)[][]] {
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
  // White label, Customer templates and Solutions you offer were removed at the developer's
  // request (15 Dec 2026); the code is in git history.
  const [tab, setTab] = useState('team');
  const tabs: [string, string][] = [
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
      {tab === 'team' ? (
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
              <th>Action</th>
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
                  <div className="acts">
                    {m.status !== 'Inactive' ? (
                      <IconBtn
                        n="ban"
                        label="Deactivate"
                        danger
                        onClick={() => setSt(m.id, false)}
                      />
                    ) : (
                      <IconBtn n="check" label="Activate" onClick={() => setSt(m.id, true)} />
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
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

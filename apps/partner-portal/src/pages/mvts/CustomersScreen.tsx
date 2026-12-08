// MVTS - Configuration (28) › Partner portal › Customers (the design's cdCustList + cdWorkspace), as React.
// List of the Partner's customer companies; Open shows the company workspace.
// Done: list, filters, workspace header and lifecycle (activate, suspend, reactivate, deactivate),
// Overview (view / edit details, country change), Users (invite, resend, reset, (de)activate), History.
// Operations / Notifications: SettingsTab.tsx; Plan and solutions: PlanTab.tsx.
// Onboard customer and Continue setup: Wizard.tsx.
/* eslint-disable @typescript-eslint/no-explicit-any -- the design's demo records are loosely shaped */
import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  COMPANY_STATUS_TONE,
  CTY,
  ROLE_NAME,
  alertsOf,
  REAL_COMPANY,
  audit,
  brandName,
  coById,
  devices,
  emailOk,
  fmtDate,
  fmtNow,
  isoDay,
  notify,
  partnerName,
  scope,
  solName,
  speedDefault,
  subSt,
  tick,
  timeFmtOf,
  tzLabel,
  tzOf,
  update,
  useMvts,
  type Company,
  type State,
} from './data/store';
import { Ic, MvtsRoot, PhSelect, fmtT, useToast } from './ui';
import { CtxPick } from './CtxPick';
import { useAuth } from '@iotify/auth';
import { SettingsTab } from './SettingsTab';
import { PlanTab } from './PlanTab';
import { Wizard, continueWiz, newWiz, type WizState } from './Wizard';

const D = 864e5;
type Flag = '' | 'pending' | 'ending' | 'expired' | 'trial' | 'new';
const WS: [string, string][] = [
  ['overview', 'Overview'],
  ['ops', 'Operations'],
  ['notif', 'Notifications'],
  ['subs', 'Plan and solutions'],
  ['users', 'Users'],
  ['history', 'History'],
];

export default function CustomersScreen() {
  const s = useMvts();
  const { id } = useParams();
  const navigate = useNavigate();
  const [toast, showToast] = useToast();
  // a message passed by the screen that sent the user here
  const loc = useLocation();
  useEffect(() => {
    const m = (loc.state as any)?.toast;
    if (m) showToast(m);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loc.key]);
  // timed changes (scheduled suspension, expiry) are applied while the screen is open
  useEffect(() => {
    const run = () => {
      const copy = JSON.parse(JSON.stringify(s));
      if (tick(copy)) update(tick);
    };
    run();
    const t = setInterval(run, 30000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const co = id ? scope(s).find((c) => c.id === id) : undefined;
  const [wiz, setWiz] = useState<WizState | null>(null);
  return (
    <MvtsRoot toast={toast} top={<CtxPick />}>
      {wiz ? (
        <Wizard
          s={s}
          wiz={wiz}
          setWiz={setWiz}
          toast={showToast}
          onClose={() => {
            setWiz(null);
            navigate('/mvts-customers');
          }}
          onDone={(cid) => {
            setWiz(null);
            navigate('/mvts-customers/' + cid);
          }}
        />
      ) : co ? (
        <Workspace s={s} co={co} toast={showToast} onBack={() => navigate('/mvts-customers')} />
      ) : (
        <CustList
          s={s}
          onOpen={(cid) => navigate('/mvts-customers/' + cid)}
          onOnboard={() => setWiz(newWiz())}
          onContinue={(c) => setWiz(continueWiz(s, c))}
        />
      )}
    </MvtsRoot>
  );
}

/* ---------------------------------- list ---------------------------------- */
function CustList({
  s,
  onOpen,
  onOnboard,
  onContinue,
}: {
  s: State;
  onOpen: (id: string) => void;
  onOnboard: () => void;
  onContinue: (c: Company) => void;
}) {
  // Opened from a Dashboard link: ?q=&st=&sol=&flag=
  const [params] = useSearchParams();
  const p0 = (k: string) => params.get(k) || '';
  const [f, setF] = useState({
    q: p0('q'),
    st: p0('st'),
    cty: '',
    sol: p0('sol'),
    flag: p0('flag') as Flag,
  });
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  let list = scope(s);
  const subsOf = (c: Company) => Object.values(c.subs || {});
  if (f.st) list = list.filter((c) => c.status === f.st);
  if (f.cty) list = list.filter((c) => c.cty === f.cty);
  if (f.sol) list = list.filter((c) => c.sol.includes(f.sol));
  if (f.flag === 'pending')
    list = list.filter((c) => c.status === 'Pending activation' || c.status === 'Draft');
  if (f.flag === 'ending')
    list = list.filter((c) => subsOf(c).some((x) => subSt(x) === 'Ending soon'));
  if (f.flag === 'expired')
    list = list.filter((c) => subsOf(c).some((x) => subSt(x) === 'Expired'));
  if (f.flag === 'trial') list = list.filter((c) => subsOf(c).some((x) => subSt(x) === 'Trial'));
  if (f.flag === 'new') list = list.filter((c) => c.created && Date.now() - c.created < 30 * D);
  if (f.q) {
    const q = f.q.toLowerCase();
    list = list.filter((c) =>
      (c.n + ' ' + c.code + ' ' + (c.contact || {}).name).toLowerCase().includes(q),
    );
  }
  const chip = (k: Flag, l: string) =>
    f.flag === k ? (
      <span className="cmtag chg">
        {l}{' '}
        <button type="button" className="cdx" onClick={() => setF({ ...f, flag: '' })}>
          ×
        </button>
      </span>
    ) : null;
  return (
    <div className="card">
      <div className="chead">
        <h3>Customers</h3>
        <span className="sp" />
        {chip('pending', 'Pending activation')}
        {chip('ending', 'Ending in 30 days')}
        {chip('expired', 'Expired subscription')}
        {chip('trial', 'In trial')}
        {chip('new', 'New in 30 days')}
        <input
          className="cmin"
          placeholder="Search name, code, contact"
          value={f.q}
          style={{ width: 200 }}
          onChange={(e) => set('q')(e.target.value)}
        />
        <PhSelect
          value={f.st}
          onChange={set('st')}
          empty="All statuses"
          opts={Object.keys(COMPANY_STATUS_TONE).map((x) => [x, x])}
        />
        <PhSelect
          value={f.cty}
          onChange={set('cty')}
          empty="All countries"
          opts={CTY.map((x) => [x, x])}
        />
        <PhSelect
          value={f.sol}
          onChange={set('sol')}
          empty="All solutions"
          opts={Object.entries(s.CM.pub.sol).map(([k, x]: [string, any]) => [k, x.n])}
        />
        <button type="button" className="cta" onClick={onOnboard}>
          <Ic n="plus" s={14} />
          Onboard customer
        </button>
      </div>
      <div className="gridwrap cmtw">
        <table className="cmtbl">
          <thead>
            <tr>
              <th>Company</th>
              <th>Country</th>
              <th>Status</th>
              <th>Solutions</th>
              <th>Users</th>
              <th>Devices</th>
              <th>Next contract end</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.length ? (
              list.map((co) => {
                const end = subsOf(co)
                  .filter((x) => x.status !== 'Removed')
                  .map((x) => x.end)
                  .filter(Boolean)
                  .sort()[0];
                const ending = subsOf(co).some((x) => subSt(x) === 'Ending soon');
                return (
                  <tr key={co.id}>
                    <td className="key">
                      {co.n}
                      <div className="hint">{co.code || ''}</div>
                    </td>
                    <td>{co.cty}</td>
                    <td>
                      <span className={'pill ' + (COMPANY_STATUS_TONE[co.status] || 'neu')}>
                        {co.status}
                      </span>
                      {co.suspPend ? <div className="hint">Suspension scheduled</div> : null}
                    </td>
                    <td>
                      {co.sol.length
                        ? co.sol.map((k, i) => (
                            <span key={k}>
                              {i ? <br /> : null}
                              {solName(s, k)}
                            </span>
                          ))
                        : '—'}
                    </td>
                    <td>{(co.users || []).filter((u: any) => u.status !== 'Inactive').length}</td>
                    <td>{devices(s, [co.id]).length}</td>
                    <td>
                      {end ? fmtDate(end) : '—'}
                      {ending ? (
                        <>
                          {' '}
                          <span className="pill warn">Ending</span>
                        </>
                      ) : null}
                    </td>
                    <td>
                      {co.status === 'Draft' ? (
                        <button type="button" className="btn2" onClick={() => onContinue(co)}>
                          Continue setup
                        </button>
                      ) : (
                        <button type="button" className="btn2" onClick={() => onOpen(co.id)}>
                          Open
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={8} className="hint">
                  No customers match
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* -------------------------------- workspace -------------------------------- */
type Lc = 'activate' | 'suspend' | 'reactivate' | 'deactivate' | null;

function Workspace(p: { s: State; co: Company; toast: (m: string) => void; onBack: () => void }) {
  const { s, co, toast } = p;
  const navigate = useNavigate();
  const auth = useAuth();
  const [vacBusy, setVacBusy] = useState(false);
  /** View as Customer: opens the paired real company's actual Customer portal on its dashboard, in a
   *  new tab, through the logged one-time session link (no intermediate screen; the reason is
   *  recorded for the Partner). This tab stays on the company, so returning restores it. */
  const viewAsCustomer = async () => {
    const real = String(REAL_COMPANY[co.id]);
    const apps = auth.rules ? auth.rules.myApps(real) : [];
    // Open the app of the company's own solution (GPS Vehicle Tracking first), never another one.
    const SOL_APP: Record<string, RegExp> = {
      vt: /^gps vehicle tracking$/i,
      fm: /fuel monitoring/i,
      at: /asset tracking/i,
      tm: /temperature/i,
      wm: /waste/i,
    };
    const app = co.sol
      .map((k) => SOL_APP[k] && apps.find((x: any) => SOL_APP[k]!.test(x.name || '')))
      .find(Boolean);
    if (!app)
      return toast(
        'The paired company in the Customer portal has no ' +
          co.sol.map((k) => solName(s, k)).join(' or ') +
          ' app, so there is nothing to open.',
      );
    const win = window.open('about:blank', '_blank'); // opened now, so the browser does not block it
    setVacBusy(true);
    try {
      const l = await auth.startSupport({
        level: 'Company',
        account: real,
        product: app.id,
        reason: 'View as Customer (' + co.n + ', from Customers)',
      });
      if (win) win.location.href = l.url;
      else window.location.href = l.url;
      update((st) =>
        audit(st, co.n, 'View as Customer', 'Customer portal opened (session ' + l.id + ')'),
      );
      toast('Customer portal opened in a new tab');
    } catch (e) {
      win?.close();
      toast((e as Error).message);
    } finally {
      setVacBusy(false);
    }
  };
  // ?tab=subs opens Plan and solutions (Subscriptions › Open, as in the design)
  const [params] = useSearchParams();
  const t0 = params.get('tab') || '';
  const [tab, setTab] = useState(WS.some((w) => w[0] === t0) ? t0 : 'overview');
  const [lc, setLc] = useState<Lc>(null);
  const [why, setWhy] = useState('');
  const [ok, setOk] = useState(false);
  const [lcErr, setLcErr] = useState('');
  const openLc = (x: Lc) => {
    setLc(x);
    setWhy('');
    setOk(false);
    setLcErr('');
  };
  /** Edits this company in a copy of the state, then saves. */
  const edit = (fn: (st: State, c: Company) => void) => update((st) => fn(st, coById(st, co.id)!));

  const doLc = (a: string) => {
    const w = why.trim();
    if (['suspend', 'deactivate', 'reactivate'].includes(a) && !w) return setLcErr('Add a reason.');
    if (a === 'deactivate' && !ok) return setLcErr('Confirm that you understand.');
    edit((st, c) => {
      if (a === 'activate') {
        c.status = 'Active';
        c.activated = Date.now();
        (c.users || []).forEach((u: any) => {
          if (u.status === 'Prepared') {
            u.status = 'Invited';
            u.inv = Date.now();
          }
        });
        notify(
          st,
          c,
          `Welcome to ${brandName(st, c)}. Invitation sent to ${((c.users || [])[0] || {}).email}.`,
        );
        audit(st, c.n, 'Lifecycle', 'Customer activated', 'Pending activation', 'Active');
      }
      if (a === 'suspend') {
        c.suspPend = { at: Date.now(), eff: Date.now() + 24 * 3600000, reason: w, by: ROLE_NAME };
        notify(
          st,
          c,
          'Your service will be suspended on ' +
            fmtT(c.suspPend.eff) +
            ' (' +
            w +
            '). While suspended, no alerts or notifications are sent, including SOS and Panic.',
        );
        audit(
          st,
          c.n,
          'Lifecycle',
          'Suspension scheduled (24-hour notice)',
          'Active',
          'Suspended from ' + fmtT(c.suspPend.eff),
          w,
        );
      }
      if (a === 'unsuspend') {
        audit(st, c.n, 'Lifecycle', 'Scheduled suspension cancelled');
        delete c.suspPend;
        notify(st, c, 'The scheduled suspension has been cancelled.');
      }
      if (a === 'suspnow') {
        c.suspPend.eff = Date.now() - 1;
        tick(st);
      }
      if (a === 'reactivate') {
        const was = c.status;
        c.status = 'Active';
        delete c.susp;
        delete c.deact;
        notify(st, c, 'Your service is active again.');
        audit(st, c.n, 'Lifecycle', 'Customer reactivated', was, 'Active', w);
      }
      if (a === 'deactivate') {
        const was = c.status;
        c.status = 'Deactivated';
        delete c.suspPend;
        c.deact = { at: Date.now(), reason: w, archive: isoDay(Date.now() + 365 * D) };
        notify(st, c, 'Your account has been deactivated (' + w + ').');
        audit(st, c.n, 'Lifecycle', 'Customer deactivated', was, 'Deactivated', w);
      }
    });
    toast(
      (
        {
          activate: 'Activated · invitation sent',
          suspend: 'Suspension scheduled · customer admins e-mailed',
          unsuspend: 'Suspension cancelled',
          suspnow: 'Suspension applied',
          reactivate: 'Reactivated',
          deactivate: 'Deactivated · history kept 12 months',
        } as Record<string, string>
      )[a]!,
    );
    setLc(null);
  };

  const acts = (
    <>
      {co.status !== 'Draft' ? (
        <button
          type="button"
          className="btn2"
          data-leave=""
          onClick={() => navigate('/mvts-co/' + co.id + '/vehicle')}
        >
          <Ic n="truck" s={13} />
          Manage company
        </button>
      ) : null}
      {co.status === 'Pending activation' ? (
        <button type="button" className="cta" onClick={() => openLc('activate')}>
          Activate
        </button>
      ) : null}
      {co.status === 'Active' && !co.suspPend ? (
        <button type="button" className="btn2" onClick={() => openLc('suspend')}>
          Suspend
        </button>
      ) : null}
      {co.suspPend ? (
        <>
          <button type="button" className="btn2" onClick={() => doLc('unsuspend')}>
            Cancel suspension
          </button>
          <button type="button" className="btn2" onClick={() => doLc('suspnow')}>
            Apply suspension now (prototype)
          </button>
        </>
      ) : null}
      {['Suspended', 'Deactivated'].includes(co.status) ? (
        <button type="button" className="btn2" onClick={() => openLc('reactivate')}>
          Reactivate
        </button>
      ) : null}
      {['Active', 'Suspended'].includes(co.status) ? (
        <button type="button" className="btn2" onClick={() => openLc('deactivate')}>
          Deactivate
        </button>
      ) : null}
      {co.status === 'Active' && REAL_COMPANY[co.id] ? (
        <button
          type="button"
          className="btn2"
          data-leave=""
          title="Open this company's own Customer portal, as its Company Admin sees it. The session is logged under your name."
          disabled={vacBusy || !!auth.support}
          onClick={() => void viewAsCustomer()}
        >
          <Ic n="eye" s={13} />
          View as Customer
        </button>
      ) : null}
    </>
  );

  const lcForm = lc ? (
    <div className="note warn cdlcf">
      <b>
        {
          {
            activate: 'Activate customer',
            suspend: 'Suspend customer',
            reactivate: 'Reactivate customer',
            deactivate: 'Deactivate customer',
          }[lc]
        }
      </b>{' '}
      {lc === 'suspend' ? (
        <span>
          Takes effect in 24 hours; the customer&apos;s admins are e-mailed now. While suspended, no
          notifications are sent, <b>including SOS and Panic</b>.
        </span>
      ) : lc === 'deactivate' ? (
        <>
          <span>
            Users lose access and data reception stops. History is kept for 12 months, then
            archived.
          </span>
          <label className="cmck">
            <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} />I
            understand
          </label>
        </>
      ) : lc === 'activate' ? (
        <span>Sends the Company Admin invitation and starts the contract.</span>
      ) : (
        <span>Restores access and notifications at once.</span>
      )}
      {lc !== 'activate' ? (
        <input
          className="cmin"
          placeholder="Reason (required)"
          style={{ width: 260 }}
          value={why}
          onChange={(e) => setWhy(e.target.value)}
        />
      ) : null}
      <span className="sp" />
      <button type="button" className="btn2" onClick={() => setLc(null)}>
        Cancel
      </button>
      <button type="button" className="cta" onClick={() => doLc(lc)}>
        Confirm
      </button>
      <span className="err">{lcErr}</span>
    </div>
  ) : null;

  let body: React.ReactNode;
  if (tab === 'overview') body = <Overview s={s} co={co} edit={edit} toast={toast} go={setTab} />;
  else if (tab === 'users') body = <Users co={co} edit={edit} toast={toast} s={s} />;
  else if (tab === 'history')
    body = <AuditTable list={s.CM.aud.filter((a: any) => a.co === co.n)} />;
  else if (tab === 'ops')
    body = (
      <SettingsTab
        s={s}
        co={co}
        gs={['ops']}
        hideD
        intro="Values here apply to this company only. Status settings are yours alone; the customer sees them read-only."
        toast={toast}
      />
    );
  else if (tab === 'notif') body = <SettingsTab s={s} co={co} gs={['notif']} toast={toast} />;
  else body = <PlanTab s={s} co={co} toast={toast} />;

  return (
    <>
      <div className="cmback">
        <button type="button" className="btn2" data-leave="" onClick={p.onBack}>
          <Ic n="back" s={14} />
          All customers
        </button>
      </div>
      <div className="sec cdhead">
        <h4>
          <Ic n="building" s={16} />
          {co.n}
          <span className={'pill ' + (COMPANY_STATUS_TONE[co.status] || '')}>{co.status}</span>
          <small className="hint">
            {co.code || ''} · {co.cty} · {partnerName(s, co.ptn)}
          </small>
          <span className="sp" />
          {acts}
        </h4>
        {co.suspPend ? (
          <div className="note warn">
            Suspension scheduled for {fmtT(co.suspPend.eff)} ({co.suspPend.reason}). The
            customer&apos;s admins were e-mailed.
          </div>
        ) : null}
        {co.status === 'Suspended' ? (
          <div className="note bad">
            Suspended since {fmtT(co.susp && co.susp.at)}: {(co.susp || {}).reason || ''}. No
            notifications are sent.
          </div>
        ) : null}
        {co.status === 'Deactivated' ? (
          <div className="note">
            Deactivated {fmtT(co.deact && co.deact.at)}. History archived on{' '}
            {fmtDate(co.deact && co.deact.archive)}.
          </div>
        ) : null}
        {lcForm}
        <div className="tabs">
          {WS.map(([k, l]) => (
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
      </div>
      {body}
    </>
  );
}

type Edit = (fn: (st: State, c: Company) => void) => void;

function Overview(p: {
  s: State;
  co: Company;
  edit: Edit;
  toast: (m: string) => void;
  go: (tab: string) => void;
}) {
  const { s, co } = p;
  const [ed, setEd] = useState(false);
  const [v, setV] = useState<Record<string, string>>({});
  const [err, setErr] = useState('');
  const [ctyPend, setCtyPend] = useState<string | null>(null);
  const startEdit = () => {
    setV({
      n: co.n,
      addr: co.addr || '',
      city: co.city || '',
      cname: co.contact.name,
      cemail: co.contact.email,
      cphone: co.contact.phone,
      notes: co.notes || '',
    });
    setErr('');
    setEd(true);
  };
  const save = () => {
    const g = (k: string) => (v[k] || '').trim();
    if (!g('n') || !g('cname') || !emailOk(g('cemail')))
      return setErr('Name, contact name and a valid e-mail are required.');
    p.edit((st, c) => {
      const before = JSON.stringify([c.n, c.addr, c.city, c.contact, c.notes]);
      c.n = g('n');
      c.addr = g('addr');
      c.city = g('city');
      c.contact = { name: g('cname'), email: g('cemail'), phone: g('cphone') };
      c.notes = g('notes');
      audit(
        st,
        c.n,
        'Customer',
        'Details edited',
        before,
        JSON.stringify([c.n, c.addr, c.city, c.contact, c.notes]),
      );
    });
    setEd(false);
    p.toast('Details saved');
  };
  const fld = (k: string, l: string) => (
    <label className="cmf">
      <span>{l}</span>
      <input
        className="cmin"
        value={v[k] || ''}
        onChange={(e) => setV({ ...v, [k]: e.target.value })}
      />
    </label>
  );
  const dv = devices(s, [co.id]);
  const todo = [
    !dv.length ? 'No devices added yet' : '',
    (co.users || []).some((u: any) => u.status === 'Invited')
      ? 'Company Admin has not accepted the invitation'
      : '',
    ...Object.entries(co.subs || {})
      .filter(([, x]) => subSt(x) === 'Ending soon')
      .map(([k, x]) => solName(s, k) + ' ends on ' + fmtDate(x.end)),
  ].filter(Boolean);
  const sp = speedDefault(s, co);
  const inUse = (s.alertCfg[co.id] || []).filter((a) => alertsOf(s, co).includes(a)).length;
  const tiles: [string, number, string][] = [
    ['Users', (co.users || []).filter((u: any) => u.status !== 'Inactive').length, 'users'],
    ['Devices', dv.length, 'devices'],
    [
      'Open tickets',
      s.CM.tk.filter((t: any) => t.co === co.id && !['Resolved', 'Closed'].includes(t.status))
        .length,
      'support',
    ],
    ['Alerts in use', inUse, 'subs'],
  ];
  return (
    <div className="sgrid cmgrid2">
      <div className="sec">
        <h4>
          <Ic n="info" s={16} />
          Details
          <span className="sp" />
          {ed ? (
            <button type="button" className="cta" onClick={save}>
              Save details
            </button>
          ) : (
            <button type="button" className="btn2" onClick={startEdit}>
              <Ic n="edit" s={13} />
              Edit details
            </button>
          )}
        </h4>
        {ed ? (
          <>
            <div className="cmform">
              {fld('n', 'Company name')}
              <label className="cmf">
                <span>Company code</span>
                <input
                  className="cmin"
                  value={co.code}
                  disabled
                  title="Fixed after activation"
                  readOnly
                />
              </label>
              <label className="cmf">
                <span>Country</span>
                <select
                  className="cmin"
                  value={ctyPend || co.cty}
                  onChange={(e) => setCtyPend(e.target.value !== co.cty ? e.target.value : null)}
                >
                  {CTY.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              {fld('addr', 'Address')}
              {fld('city', 'City')}
              {fld('cname', 'Contact name')}
              {fld('cemail', 'Contact e-mail')}
              {fld('cphone', 'Contact phone')}
              {fld('notes', 'Notes')}
            </div>
            <div className="err">{err}</div>
          </>
        ) : (
          <div className="cmform">
            <div className="cmf">
              <span>Country, time zone and format</span>
              <b>
                {co.cty} · {tzLabel(tzOf(s, co))}
              </b>
              <small className="hint">{timeFmtOf(s, co)} · set in Operations</small>
            </div>
            <div className="cmf">
              <span>Address</span>
              <b>
                {co.addr || '—'}, {co.city || ''}
              </b>
            </div>
            <div className="cmf">
              <span>Primary contact</span>
              <b>{co.contact.name}</b>
              <small className="hint">
                {co.contact.email} · {co.contact.phone}
              </small>
            </div>
            <div className="cmf">
              <span>Overspeed default</span>
              <b>{sp.v} km/h</b>
              <small className="cmsrc">{sp.src}</small>
            </div>
            <div className="cmf">
              <span>Solutions</span>
              <b>{co.sol.map((k) => solName(s, k)).join(', ') || '—'}</b>
            </div>
            <div className="cmf">
              <span>Activated</span>
              <b>{co.activated ? fmtT(co.activated) : co.mig ? 'Before migration' : '—'}</b>
            </div>
          </div>
        )}
        {ctyPend ? (
          <div className="note warn">
            Change country to <b>{ctyPend}</b>? The Overspeed default changes for configurations
            still using it. <span className="sp" />
            <button type="button" className="btn2" onClick={() => setCtyPend(null)}>
              Cancel
            </button>
            <button
              type="button"
              className="cta"
              onClick={() => {
                p.edit((st, c) => {
                  const o = c.cty;
                  c.cty = ctyPend;
                  st.CM.aud.unshift({
                    at: fmtNow(),
                    by: ROLE_NAME,
                    co: c.n,
                    what: 'Country changed ' + o + ' → ' + c.cty,
                  });
                });
                setCtyPend(null);
                p.toast('Country updated');
              }}
            >
              Confirm
            </button>
          </div>
        ) : null}
      </div>
      <div className="scol">
        <div className="sec">
          <h4>
            <Ic n="chart" s={16} />
            At a glance
          </h4>
          <div className="cdtiles">
            {tiles.map(([l, n, t]) => (
              <button
                type="button"
                className="cdtile"
                key={l}
                onClick={() => (t === 'users' || t === 'subs' ? p.go(t) : undefined)}
              >
                <b>{n}</b>
                <span>{l}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="sec">
          <h4>
            <Ic n="bell" s={16} />
            To do
          </h4>
          {todo.length ? (
            todo.map((t) => (
              <div className="cdtodo" key={t}>
                {t}
              </div>
            ))
          ) : (
            <div className="hint">Nothing outstanding</div>
          )}
        </div>
        <div className="sec">
          <h4>
            <Ic n="inbox" s={16} />
            Messages sent to the customer
          </h4>
          {(co.notices || []).length ? (
            (co.notices || []).slice(0, 6).map((n: any, i: number) => (
              <div className="cdfeed" key={i}>
                <span className="hint">{fmtT(n.at)}</span>
                <span>{n.txt}</span>
              </div>
            ))
          ) : (
            <div className="hint">None yet</div>
          )}
        </div>
      </div>
    </div>
  );
}

function Users(p: { s: State; co: Company; edit: Edit; toast: (m: string) => void }) {
  const { s, co } = p;
  const [inv, setInv] = useState(false);
  const [u, setU] = useState({ name: '', email: '', role: 'Admin' });
  const [err, setErr] = useState('');
  const [err2, setErr2] = useState('');
  const send = () => {
    const n = u.name.trim();
    const em = u.email.trim();
    if (!n || !emailOk(em)) return setErr('Enter a name and a valid e-mail.');
    if (
      s.CM.cos.some((c: Company) =>
        (c.users || []).some((x: any) => x.email.toLowerCase() === em.toLowerCase()),
      )
    )
      return setErr('This e-mail is already used.');
    p.edit((st, c) => {
      c.users.push({
        id: c.id + 'u' + (c.users.length + 1) + (Date.now() % 1000),
        name: n,
        email: em,
        role: u.role,
        status: 'Invited',
        inv: Date.now(),
        last: 0,
      });
      audit(st, c.n, 'Users', 'User invited: ' + em, '', u.role);
    });
    setInv(false);
    p.toast('Invitation sent to ' + em);
  };
  const act = (a: string, id: string) => {
    const x = co.users.find((y: any) => y.id === id);
    if (
      a === 'off' &&
      x.role === 'Admin' &&
      co.users.filter((y: any) => y.role === 'Admin' && y.status !== 'Inactive').length <= 1
    )
      return setErr2('Every company needs at least one active Admin.');
    setErr2('');
    p.edit((st, c) => {
      const y = c.users.find((z: any) => z.id === id);
      if (a === 'resend') y.inv = Date.now();
      if (a === 'off') y.status = 'Inactive';
      if (a === 'on') y.status = y.last ? 'Active' : 'Invited';
      const what = (
        {
          resend: 'Invitation resent',
          reset: 'Reset link sent',
          off: 'User deactivated',
          on: 'User activated',
        } as Record<string, string>
      )[a];
      audit(st, c.n, 'Users', what + ': ' + y.email);
    });
    p.toast(
      a === 'resend'
        ? 'Invitation resent to ' + x.email
        : a === 'reset'
          ? 'Password reset link sent to ' + x.email + ' (you never see the password)'
          : a === 'off'
            ? x.name + ' deactivated'
            : x.name + ' activated',
    );
  };
  return (
    <div className="card">
      <div className="chead">
        <h3>Company users</h3>
        <span className="sp" />
        <small>Passwords are set by each user; you never see them</small>
        {inv ? null : (
          <button
            type="button"
            className="cta"
            onClick={() => {
              setU({ name: '', email: '', role: 'Admin' });
              setErr('');
              setInv(true);
            }}
          >
            <Ic n="plus" s={14} />
            Invite user
          </button>
        )}
      </div>
      {inv ? (
        <>
          <div className="cmform" style={{ padding: '0 12px' }}>
            <label className="cmf">
              <span>Name *</span>
              <input
                className="cmin"
                value={u.name}
                onChange={(e) => setU({ ...u, name: e.target.value })}
              />
            </label>
            <label className="cmf">
              <span>E-mail *</span>
              <input
                className="cmin"
                value={u.email}
                onChange={(e) => setU({ ...u, email: e.target.value })}
              />
            </label>
            <label className="cmf">
              <span>Role</span>
              <select
                className="cmin"
                value={u.role}
                onChange={(e) => setU({ ...u, role: e.target.value })}
              >
                {['Admin', 'Fleet Manager', 'Supervisor', 'Viewer'].map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="err" style={{ padding: '0 12px' }}>
            {err}
          </div>
          <div className="acts2" style={{ padding: '0 12px 10px' }}>
            <span className="sp" />
            <button type="button" className="btn2" onClick={() => setInv(false)}>
              Cancel
            </button>
            <button type="button" className="cta" onClick={send}>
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
              <th>Last sign-in</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {(co.users || []).length ? (
              co.users.map((x: any) => (
                <tr key={x.id}>
                  <td className="key">{x.name}</td>
                  <td>{x.email}</td>
                  <td>{x.role}</td>
                  <td>
                    <span
                      className={
                        'pill ' +
                        (x.status === 'Active' ? 'ok' : x.status === 'Inactive' ? 'neu' : 'warn')
                      }
                    >
                      {x.status}
                    </span>
                  </td>
                  <td>{x.last ? fmtT(x.last) : '—'}</td>
                  <td>
                    {x.status === 'Invited' ? (
                      <button type="button" className="btn2" onClick={() => act('resend', x.id)}>
                        Resend invitation
                      </button>
                    ) : null}{' '}
                    {x.status === 'Active' ? (
                      <button type="button" className="btn2" onClick={() => act('reset', x.id)}>
                        Send reset link
                      </button>
                    ) : null}{' '}
                    {x.status !== 'Inactive' ? (
                      <button type="button" className="btn2" onClick={() => act('off', x.id)}>
                        Deactivate
                      </button>
                    ) : (
                      <button type="button" className="btn2" onClick={() => act('on', x.id)}>
                        Activate
                      </button>
                    )}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={6} className="hint">
                  No users
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="err" style={{ padding: '0 12px 10px' }}>
        {err2}
      </div>
    </div>
  );
}

/** The design's audit table (also used by Audit log later). */
export function AuditTable({ list }: { list: any[] }) {
  return (
    <div className="gridwrap cmtw" style={{ padding: 0 }}>
      <table className="cmtbl">
        <thead>
          <tr>
            <th>When</th>
            <th>Who</th>
            <th>Company</th>
            <th>Area</th>
            <th>What</th>
            <th>Before</th>
            <th>After</th>
            <th>Reason</th>
          </tr>
        </thead>
        <tbody>
          {list.length ? (
            list.slice(0, 120).map((a, i) => (
              <tr key={i}>
                <td>{a.at}</td>
                <td>{a.by}</td>
                <td>{a.co || '—'}</td>
                <td>{a.mod || ''}</td>
                <td>{a.what}</td>
                <td>{a.before || ''}</td>
                <td>{a.after || ''}</td>
                <td>{a.why || ''}</td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={8} className="hint">
                No entries
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

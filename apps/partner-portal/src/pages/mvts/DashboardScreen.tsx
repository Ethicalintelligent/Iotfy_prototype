// MVTS - Configuration (28) › Partner portal › Dashboard (the design's cdDashView3), as React.
// Consolidated Vehicle Tracking dashboard across the Partner's customer companies.
/* eslint-disable @typescript-eslint/no-explicit-any -- the design's demo records are loosely shaped */
import { Component, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  COMPANY_STATUS_TONE,
  D_DAY,
  LIMITS,
  coById,
  demoDevices,
  partnerDevices,
  limit,
  nt,
  scope,
  sims as simsOf,
  sla,
  solName,
  subSt,
  usage,
  useMvts,
  planWarn,
  vehicles,
  type Company,
  type Device,
  type State,
} from './data/store';
import { Combo, IconBtn, Ic, MvtsRoot, SEV_TONE, VTG, vtPl } from './ui';

const VT_VK: [string, string][] = [
  ['Reporting', 'green'],
  ['No Transmission', 'red'],
  ['Never connected', 'grey'],
  ['No device', 'dark'],
];

/** Open items across the companies (the design's cdDashAtt). */
function attention(s: State, all: Company[], cos: Company[], devs: Device[]) {
  const ids = cos.map((c) => c.id);
  const subs = cos.flatMap((c) => Object.values(c.subs || {}).map(subSt));
  const reqs = s.CM.creq.filter(
    (r: any) => ids.includes(r.co) && ['Submitted', 'In review'].includes(r.status),
  );
  const tks = s.CM.tk.filter((t: any) => ids.includes(t.co));
  const ntd = devs.filter((d) => nt(s, d) === 'Not transmitting' || nt(s, d) === 'Never');
  const fails = s.jobs.filter(
    (j) =>
      ['Failed', 'Expired'].includes(j.status || '') &&
      ids.includes(j.co || 'c1') &&
      Date.now() - (j.triggeredAt || 0) < D_DAY,
  );
  const rows: [string, number][] = [
    [
      'Customers pending activation',
      all.filter((c) => c.status === 'Pending activation' || c.status === 'Draft').length,
    ],
    ['Subscriptions ending in 30 days', subs.filter((x) => x === 'Ending soon').length],
    ['Support tickets past their SLA', tks.filter((t: any) => sla(s, t).breach).length],
    ['Alert requests awaiting a decision', reqs.length],
    ['Devices not transmitting', ntd.length],
    ['Delivery failures in 24 hours', fails.length],
    ['Customers at 80% or more of a plan limit', cos.filter((c) => planWarn(s, c).length).length],
    [
      'Subscription requests waiting for the platform',
      s.CM.sreq.filter((r: any) => r.status === 'Pending' && all.some((c) => c.id === r.co)).length,
    ],
    [
      'Settings to review after a platform default change',
      cos.filter((c) => (s.CM.srev[c.id] || []).length || s.CM.ntrev[c.id]).length,
    ],
  ];
  return rows.filter((r) => r[1] > 0);
}

/** The design's cpSafeP: if the dashboard fails, an error state with Try again instead of a blank page. */
class SafeDash extends Component<{ children: ReactNode }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) {
    return { err };
  }
  render() {
    if (!this.state.err) return this.props.children;
    return (
      <MvtsRoot>
        <div className="cpstate">
          <span className="vti" style={{ background: VTG.red![0] }}>
            <Ic n="info" s={18} />
          </span>
          <b>The dashboard could not be loaded</b>
          <p>{this.state.err.message || 'Unexpected error'}</p>
          <button type="button" className="cta" onClick={() => this.setState({ err: null })}>
            Try again
          </button>
        </div>
      </MvtsRoot>
    );
  }
}

export default function DashboardScreen() {
  return (
    <SafeDash>
      <Dashboard />
    </SafeDash>
  );
}

function Dashboard() {
  const s = useMvts();
  const [fc, setFc] = useState(''); // company filter
  const [fs, setFs] = useState(''); // solution filter
  const [rs, setRs] = useState<'v' | 'pct' | 'al' | 'm'>('v');
  const [showAll, setShowAll] = useState(false);
  const navigate = useNavigate();
  /** Opens the company context on a menu (the design's data-cdctxgo). */
  const coGo = (cid: string, m: string) => () => navigate('/mvts-co/' + cid + '/' + m);
  /** The design's dsubs links: company subscriptions are in Customers since 14 Dec 2026. */
  const subsGo =
    (flag = '') =>
    () =>
      navigate(
        '/mvts-customers?' + new URLSearchParams({ q: fc ? coById(s, fc)?.n || '' : '', flag }),
      );
  /** Opens Customers with a filter (the design's cust: links; the company filter becomes the search). */
  const cust =
    (more: Record<string, string> = {}) =>
    () =>
      navigate(
        '/mvts-customers?' +
          new URLSearchParams({ q: fc ? coById(s, fc)?.n || '' : '', ...more }).toString(),
      );
  /** Opens Fleet on a tab with a filter, as the design's tiles do (the company filter carries over). */
  const fleet =
    (tab: 'veh' | 'sim' | 'dev', st = '', more: Record<string, string> = {}) =>
    () =>
      navigate('/mvts-fleet?' + new URLSearchParams({ tab, st, co: fc, ...more }).toString());

  const all = scope(s).filter((c) => c.status !== 'Draft');
  const solAv = [...new Set(all.flatMap((c) => c.sol))];
  const cos = all.filter((c) => (!fc || c.id === fc) && (!fs || c.sol.includes(fs)));
  const ids = cos.map((c) => c.id);
  // Device figures: the partner's real devices with customers (bug sheet #10 / #11, 12 Dec 2026);
  // the demo vehicles keep their demo devices for their reporting status.
  const devs = fc || fs ? partnerDevices(s).filter((d) => ids.includes(d.co)) : partnerDevices(s);
  const veh = vehicles(s, cos, demoDevices(s));
  const sims = simsOf(s, cos);
  // Alerts raised today (from the alert dispatch queue): none when the design loads.
  const t0 = new Date();
  t0.setHours(0, 0, 0, 0);
  const incs: Record<string, { co: string; a: number; at: number }> = {};
  s.jobs
    .filter((j) => ids.includes(j.co || 'c1'))
    .forEach((j) => {
      if (!incs[j.incId])
        incs[j.incId] = { co: j.co || 'c1', a: j.alertId, at: j.triggeredAt || 0 };
    });
  const today = Object.values(incs)
    .filter((x) => x.at >= t0.getTime())
    .map((x) => ({ ...x, sev: 'Medium' }));
  const counts = today.reduce<Record<number, number>>(
    (m, x) => ((m[x.a] = (m[x.a] || 0) + 1), m),
    {},
  );
  const chips = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([a, n]): [string, number, string] => {
      const sv = today.find((x) => x.a === +a)?.sev || '';
      return ['Alert ' + a, n, SEV_TONE[sv] || 'blue'];
    });

  const vc = (k: string) => veh.filter((x) => x.st === k).length;
  const st = (k: string) => cos.filter((c) => c.status === k).length;
  const subs = cos.flatMap((c) =>
    Object.values(c.subs || {})
      .filter((x) => x.status !== 'Removed')
      .map(subSt),
  );
  const att = attention(s, all, cos, devs);
  const rank = cos.map((c) => {
    const v = veh.filter((x) => x.c.id === c.id);
    const rep = v.filter((x) => x.st === 'Reporting').length;
    const u = usage(s, c);
    const m = Math.max(
      0,
      ...LIMITS.map(([k]) => {
        const l = limit(s, c, k);
        return l ? u[k]! / l : 0;
      }),
    );
    return {
      c,
      v: v.length,
      rep,
      pct: v.length ? Math.round((rep / v.length) * 100) : 0,
      al: today.filter((x) => x.co === c.id).length,
      m,
    };
  });
  rank.sort((a, b) =>
    rs === 'al' ? b.al - a.al : rs === 'm' ? b.m - a.m : rs === 'pct' ? a.pct - b.pct : b.v - a.v,
  );

  if (!all.length)
    return (
      <MvtsRoot>
        <div className="cpstate">
          <span className="vti" style={{ background: VTG.green![0] }}>
            <Ic n="users" s={18} />
          </span>
          <b>No customers yet</b>
          <p>Onboard your first customer to see its vehicles, alerts and subscriptions here.</p>
          <button type="button" className="cta">
            Go to Customers
          </button>
        </div>
      </MvtsRoot>
    );

  const fcName = fc ? coById(s, fc)?.n || '' : '';
  // Partner Portal redesign (IT-0087): what needs action → 4 key numbers → fleet health and
  // subscriptions → companies; the old tiles' other links stay in the cards below.
  const ATT: Record<string, [string, string, string, () => void]> = {
    'Customers pending activation': [
      'Customers pending activation',
      'Finish onboarding to activate them',
      'info',
      cust({ flag: 'pending' }),
    ],
    'Subscriptions ending in 30 days': [
      'Subscriptions ending',
      'In the next 30 days',
      'warn',
      cust({ flag: 'ending' }),
    ],
    'Support tickets past their SLA': [
      'Support tickets past their SLA',
      'Waiting longer than agreed',
      'bad',
      () => navigate('/mvts-help?tab=sup&breach=1'),
    ],
    'Alert requests awaiting a decision': [
      'Alert requests',
      'Waiting for your decision',
      'info',
      () => navigate('/mvts-help?tab=req'),
    ],
    'Devices not transmitting': [
      'Devices not transmitting',
      'No data received recently',
      'bad',
      fleet('dev', '', { mon: 'nt' }),
    ],
    'Delivery failures in 24 hours': [
      'Delivery failures',
      'Alerts not delivered in 24 hours',
      'bad',
      fleet('dev', '', { mon: 'df' }),
    ],
    'Customers at 80% or more of a plan limit': [
      'Customers near a plan limit',
      'At 80% or more of a limit',
      'info',
      subsGo('near'),
    ],
    'Subscription requests waiting for the platform': [
      'Subscription requests',
      'Waiting for the platform',
      'neu',
      subsGo(),
    ],
    'Settings to review after a platform default change': [
      'Settings to review',
      'After a platform default change',
      'warn',
      cust(),
    ],
  };
  const withDev = veh.filter((x) => x.st !== 'No device').length;
  const rep = vc('Reporting');
  const pctRep = withDev ? Math.round((rep / withDev) * 100) : 0;
  const top = chips[0];
  const subN = (k: string) => subs.filter((x) => x === k).length;
  const near = rank.filter((x) => x.m > 0).sort((a, b) => b.m - a.m)[0];
  const nearLim = near
    ? LIMITS.map(([k, lab]) => {
        const l = limit(s, near.c, k);
        return [l ? usage(s, near.c)[k]! / l : 0, lab.toLowerCase()] as const;
      }).sort((a, b) => b[0] - a[0])[0]![1]
    : '';
  const hMax = Math.max(1, ...cos.map((c) => veh.filter((x) => x.c.id === c.id).length));
  const shown = showAll ? rank : rank.slice(0, 6);
  const bar = (pct: number, color: string) => (
    <span className="rdbar">
      <span className="rdbart">
        <span style={{ width: Math.min(100, pct) + '%', background: color }} />
      </span>
      <span className="rdbarn">{pct}%</span>
    </span>
  );
  return (
    <MvtsRoot>
      <div className="rddash">
        <div className="rdhead">
          <p>
            Today across your {cos.length} customer compan{cos.length === 1 ? 'y' : 'ies'} · demo
            data
          </p>
          <span className="sp" />
          <label className="rdlbl">
            Company
            <Combo
              opts={[['', 'All companies'], ...all.map((c): [string, string] => [c.id, c.n])]}
              value={fc}
              placeholder="All companies"
              onChange={setFc}
            />
          </label>
          <label className="rdlbl">
            Solution
            <select className="cmin" value={fs} onChange={(e) => setFs(e.target.value)}>
              <option value="">All solutions</option>
              {solAv.map((k) => (
                <option value={k} key={k}>
                  {solName(s, k)}
                </option>
              ))}
            </select>
          </label>
        </div>
        {fc ? (
          <span className="cpshown">
            <Ic n="building" s={13} />
            Showing <b>{fcName}</b>
            <button type="button" className="cplink" onClick={() => setFc('')}>
              All companies
            </button>
          </span>
        ) : null}
        {!veh.length ? (
          <div className="note">
            <Ic n="info" s={14} />
            <span>
              {fc ? fcName || 'This company' : 'The selected companies'} {fc ? 'has' : 'have'} no
              vehicles yet.
            </span>
          </div>
        ) : null}

        <section className="rdcard rdatt" aria-labelledby="rd-att">
          <h2 id="rd-att">
            <Ic n="bell" s={16} />
            Needs your attention
          </h2>
          {att.length ? (
            <div className="rdattg">
              {att.map(([l, v]) => {
                const [t, sub, tone, go] = ATT[l] || [l, '', 'neu', cust()];
                return (
                  <button type="button" className="rdact" key={l} onClick={go}>
                    <span className={'rdn ' + tone}>{v}</span>
                    <span className="rdactt">
                      <b>{t}</b>
                      <span>{sub}</span>
                    </span>
                    <span aria-hidden="true" className="rdchev">
                      ›
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="hint">Nothing needs attention right now.</div>
          )}
        </section>

        <div className="rdkpis">
          <button type="button" className="rdcard rdkpi" onClick={cust()}>
            <i className="t-ok">
              <Ic n="building" s={18} />
            </i>
            <span className="rdkl">Companies</span>
            <span className="rdkv">{cos.length}</span>
            <span className="rdkn">
              {st('Active')} active
              {st('Suspended') ? ' · ' + st('Suspended') + ' suspended' : ''}
              {st('Pending activation') ? ' · ' + st('Pending activation') + ' pending' : ''}
            </span>
          </button>
          <button type="button" className="rdcard rdkpi" onClick={fleet('veh')}>
            <i className="t-info">
              <Ic n="truck" s={18} />
            </i>
            <span className="rdkl">Vehicles</span>
            <span className="rdkv">{veh.length.toLocaleString()}</span>
            <span className="rdkn">{withDev.toLocaleString()} with a device</span>
          </button>
          <button type="button" className="rdcard rdkpi" onClick={fleet('veh', 'Reporting')}>
            <i className="t-ok">
              <Ic n="live" s={18} />
            </i>
            <span className="rdkl">Reporting now</span>
            <span className="rdkv">{pctRep}%</span>
            <span className="rdkn rdgood">
              {rep.toLocaleString()} of {withDev.toLocaleString()} vehicles
            </span>
          </button>
          <button type="button" className="rdcard rdkpi" onClick={() => setRs('al')}>
            <i className="t-warn">
              <Ic n="bell" s={18} />
            </i>
            <span className="rdkl">Alerts today</span>
            <span className="rdkv">{today.length}</span>
            <span className="rdkn">
              {top ? 'Most: ' + top[0] + ' (' + top[1] + ')' : 'No alerts raised today'}
            </span>
          </button>
        </div>

        <div className="rdrow">
          <section className="rdcard rdhealth" aria-labelledby="rd-fh">
            <div className="rdcardh">
              <h2 id="rd-fh">
                <Ic n="live" s={16} />
                Fleet health by company
              </h2>
              {VT_VK.map(([k], i) => (
                <button
                  type="button"
                  key={k}
                  className="rdleg"
                  onClick={k === 'No device' ? fleet('veh') : fleet('veh', k)}
                >
                  <span style={{ background: HEALTH[i] }} />
                  {k === 'No Transmission' ? 'No transmission' : k}
                </button>
              ))}
            </div>
            {cos.map((c) => {
              const v = veh.filter((x) => x.c.id === c.id);
              return (
                <button type="button" className="rdhrow" key={c.id} onClick={coGo(c.id, 'vehicle')}>
                  <span className="rdhn">{c.n}</span>
                  <span className="rdstack">
                    {VT_VK.map(([k], i) => (
                      <span
                        key={k}
                        style={{
                          width: (v.filter((x) => x.st === k).length / hMax) * 100 + '%',
                          background: HEALTH[i],
                        }}
                      />
                    ))}
                  </span>
                  <span className="rdht">{v.length} veh.</span>
                </button>
              );
            })}
          </section>
          <section className="rdcard rdsubs" aria-labelledby="rd-sb">
            <h2 id="rd-sb">
              <Ic n="refresh" s={16} />
              Subscriptions
            </h2>
            {(
              [
                ['Active', subN('Active') + subN('Ending soon'), '#009863', subsGo('active')],
                ['Ending in 30 days', subN('Ending soon'), '#e07b00', cust({ flag: 'ending' })],
                ['Grace period', subN('Grace period'), '#b42318', cust({ flag: 'expired' })],
                ['Expired', subN('Expired'), '#3b4754', cust({ flag: 'expired' })],
              ] as const
            ).map(([t, n, col, go]) => (
              <button type="button" className="rdsrow" key={t} onClick={go}>
                <span className="rddot" style={{ background: col }} />
                <span className="sp">{t}</span>
                <b>{n}</b>
              </button>
            ))}
            {near ? (
              <button type="button" className="rdnear" onClick={subsGo('near')}>
                Closest to plan limit: <b>{near.c.n}</b> at {Math.round(near.m * 100)}% of {nearLim}
                .
              </button>
            ) : (
              <span className="rdnear">No selected company has a plan with limits.</span>
            )}
          </section>
        </div>

        <section className="rdcard rdcos" aria-labelledby="rd-co">
          <div className="rdcardh rdpad">
            <h2 id="rd-co">
              <Ic n="building" s={16} />
              Companies
            </h2>
            <div role="group" aria-label="Sort companies by" className="rdseg">
              {(
                [
                  ['v', 'Vehicles'],
                  ['pct', 'Lowest reporting'],
                  ['al', 'Alerts today'],
                  ['m', 'Plan usage'],
                ] as const
              ).map(([k, l]) => (
                <button
                  type="button"
                  key={k}
                  aria-pressed={rs === k}
                  className={rs === k ? 'on' : ''}
                  onClick={() => setRs(k)}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div className="gridwrap">
            <table className="rdtbl">
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Status</th>
                  <th className="r">Vehicles</th>
                  <th style={{ width: 160 }}>Reporting</th>
                  <th className="r">Alerts today</th>
                  <th style={{ width: 140 }}>Plan usage</th>
                  <th>
                    <span className="rdsr">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.length ? (
                  shown.map((x) => (
                    <tr key={x.c.id}>
                      <td>
                        <b>{x.c.n}</b>
                        <div className="rdsub">{x.c.sol.map((k) => solName(s, k)).join(' · ')}</div>
                      </td>
                      <td>
                        <span className={'pill ' + (COMPANY_STATUS_TONE[x.c.status] || '')}>
                          {x.c.status}
                        </span>
                      </td>
                      <td className="r">{x.v}</td>
                      <td>{bar(x.pct, x.pct < 85 ? '#e07b00' : '#009863')}</td>
                      <td className="r">{x.al}</td>
                      <td>{bar(Math.round(x.m * 100), x.m >= 0.8 ? '#1d4ed8' : '#8296a8')}</td>
                      <td className="r">
                        <div className="acts" style={{ justifyContent: 'flex-end' }}>
                          <IconBtn
                            n="building"
                            label={'Manage ' + x.c.n}
                            onClick={coGo(x.c.id, 'vehicle')}
                          />
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="hint">
                      No companies
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="rdfoot">
            Showing {shown.length} of {rank.length} compan{rank.length === 1 ? 'y' : 'ies'}
            {rank.length > 6 ? (
              <>
                {' · '}
                <button type="button" className="rdlink" onClick={() => setShowAll(!showAll)}>
                  {showAll ? 'Show fewer' : 'Show all'}
                </button>
              </>
            ) : null}
            {' · '}
            <button type="button" className="rdlink" onClick={cust()}>
              View all customers
            </button>
          </div>
        </section>

        <div className="rdrow">
          <section className="rdcard rdsubs" aria-labelledby="rd-ds">
            <h2 id="rd-ds">
              <Ic n="cpu" s={16} />
              Devices and SIM cards
            </h2>
            {(
              [
                ['Active devices', devs.filter((d) => d.status === 'Active').length, fleet('dev')],
                [
                  'Devices not transmitting',
                  devs.filter((d) => nt(s, d) === 'Not transmitting').length,
                  fleet('dev', '', { mon: 'nt' }),
                ],
                [
                  'SIM cards active',
                  sims.filter((x) => x.r[7] === 'Active').length,
                  fleet('sim', 'Active'),
                ],
                [
                  'SIM cards inactive',
                  sims.filter((x) => x.r[7] !== 'Active').length,
                  fleet('sim', 'Inactive'),
                ],
              ] as const
            ).map(([t, n, go]) => (
              <button type="button" className="rdsrow" key={t} onClick={go}>
                <span className="sp">{t}</span>
                <b>{n}</b>
              </button>
            ))}
          </section>
          <section className="rdcard rdsubs" aria-labelledby="rd-sol">
            <h2 id="rd-sol">
              <Ic n="layers" s={16} />
              Solutions
            </h2>
            {solAv
              .map((k): [string, number, () => void] => [
                solName(s, k),
                cos.filter((c) => c.sol.includes(k)).length,
                cust({ sol: k }),
              ])
              .sort((a, b) => b[1] - a[1])
              .map(([t, n, go]) => (
                <button type="button" className="rdsrow" key={t} onClick={go}>
                  <span className="sp">{t}</span>
                  <b>{n}</b>
                  <span className="rdsub">{vtPl(n, 'company')}</span>
                </button>
              ))}
          </section>
        </div>
      </div>
    </MvtsRoot>
  );
}

/** The redesign's fleet-health colours, in VT_VK order. */
const HEALTH = ['#009863', '#e07b00', '#b8c0c9', '#3b4754'];

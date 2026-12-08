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
  devices,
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
import {
  Combo,
  Ic,
  MvtsRoot,
  SEV_TONE,
  VTG,
  VtBoxes,
  VtCard,
  VtLegend,
  VtRows,
  VtSevGrid,
  VtStack,
  VtStatus,
  VtStrip,
  vtPct,
  vtPl,
} from './ui';

const VT_VK: [string, string][] = [
  ['Reporting', 'green'],
  ['No Transmission', 'red'],
  ['Never connected', 'grey'],
  ['No device', 'dark'],
];
const SEVS = ['Critical', 'High', 'Medium', 'Low'];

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
  const navigate = useNavigate();
  /** Opens the company context on a menu (the design's data-cdctxgo). */
  const coGo = (cid: string, m: string) => () => navigate('/mvts-co/' + cid + '/' + m);
  /** Opens Subscriptions (the design's dsubs links). */
  const subsGo = () => navigate('/mvts-subs');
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
  const devs = devices(s).filter((d) => ids.includes(d.co));
  const veh = vehicles(s, cos, devs);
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
  const sev = (list: { sev: string }[]) => SEVS.map((x) => list.filter((y) => y.sev === x).length);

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
  return (
    <MvtsRoot>
      <div className="vtdash">
        <div className="vtbar">
          <div className="vtbart">
            <small>{cos.length} selected</small>
          </div>
          <span className="sp" />
          <label className="cpflt">
            Companies{' '}
            <Combo
              opts={[['', 'All companies'], ...all.map((c): [string, string] => [c.id, c.n])]}
              value={fc}
              placeholder="All companies"
              onChange={setFc}
            />
          </label>
          <label className="cpflt">
            Solution{' '}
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
        <VtStrip chips={chips} />
        <div className="vtpad">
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
          <VtStatus
            title="Portfolio Status Summary"
            sub={'Today, across ' + cos.length + ' compan' + (cos.length === 1 ? 'y' : 'ies')}
            tiles={[
              ['Companies', cos.length, st('Active') + ' active', 'grey', 'users', cust()],
              ['Vehicles', veh.length, 'Total vehicles', 'dark', 'truck', fleet('veh')],
              [
                'Reporting',
                vc('Reporting'),
                vtPct(vc('Reporting'), veh.length),
                'green',
                'live',
                fleet('veh', 'Reporting'),
              ],
              [
                'No Transmission',
                vc('No Transmission'),
                vtPct(vc('No Transmission'), veh.length),
                'red',
                'ban',
                fleet('veh', 'No Transmission'),
              ],
              [
                'Never connected',
                vc('Never connected'),
                vtPct(vc('Never connected'), veh.length),
                'grey',
                'minus',
                fleet('veh', 'Never connected'),
              ],
              [
                'Devices',
                devs.length,
                devs.filter((d) => d.status === 'Active').length + ' active',
                'blue',
                'cpu',
                fleet('dev'),
              ],
              [
                'SIMs',
                sims.length,
                sims.filter((x) => x.r[7] === 'Active').length + ' active',
                'teal',
                'sim',
                fleet('sim'),
              ],
              [
                'Subscriptions ending',
                subs.filter((x) => x === 'Ending soon').length,
                'In the next 30 days',
                'orange',
                'layers',
                cust({ flag: 'ending' }),
              ],
            ]}
          />
          <div className="vtg2">
            <VtCard
              t="Vehicle status"
              sub="By company · Running, Idle and Stopped need the live status feed"
              icon="truck"
              tone="green"
            >
              <VtLegend keys={VT_VK} />
              <VtStack
                rows={cos.map((c) => [
                  c.n,
                  VT_VK.map(([k]) => veh.filter((x) => x.c.id === c.id && x.st === k).length),
                  coGo(c.id, 'vehicle'),
                ])}
                keys={VT_VK}
                max={Math.max(1, ...cos.map((c) => veh.filter((x) => x.c.id === c.id).length))}
              />
            </VtCard>
            <VtCard t="Devices and SIMs" sub="Connectivity by company" icon="cpu" tone="blue">
              <VtBoxes
                bx={[
                  [
                    'Active devices',
                    devs.filter((d) => d.status === 'Active').length,
                    'green',
                    'cpu',
                    fleet('dev'),
                  ],
                  [
                    'No Transmission',
                    devs.filter((d) => nt(s, d) === 'Not transmitting').length,
                    'red',
                    'ban',
                    fleet('dev', '', { mon: 'nt' }),
                  ],
                  [
                    'SIMs active',
                    sims.filter((x) => x.r[7] === 'Active').length,
                    'teal',
                    'sim',
                    fleet('sim', 'Active'),
                  ],
                  [
                    'SIMs inactive',
                    sims.filter((x) => x.r[7] !== 'Active').length,
                    'grey',
                    'sim',
                    fleet('sim', 'Inactive'),
                  ],
                ]}
              />
              <VtRows
                tone="blue"
                rows={cos.map((c) => {
                  const d = devs.filter((x) => x.co === c.id);
                  const on = d.filter((x) => ['Online', 'Recent'].includes(nt(s, x))).length;
                  return [
                    c.n,
                    d.length ? Math.round((on / d.length) * 100) : 0,
                    '% reporting',
                    fleet('dev', '', { co: c.id }),
                  ];
                })}
              />
            </VtCard>
          </div>
          <div className="vtg2">
            <VtCard
              t="Alerts today"
              sub="By company and severity"
              icon="bell"
              tone="red"
              right={
                <span className="vtpills">
                  <span>Alerts today - {today.length}</span>
                </span>
              }
            >
              <VtSevGrid
                label="Company"
                rows={cos
                  .map((c): [string, number[], () => void] => [
                    c.n,
                    sev(today.filter((x) => x.co === c.id)),
                    coGo(c.id, 'alertconfig'),
                  ])
                  .filter((r) => r[1].some(Boolean))}
              />
            </VtCard>
            <VtCard t="Subscriptions" sub="Status and plan usage" icon="layers" tone="violet">
              <VtBoxes
                bx={[
                  [
                    'Active',
                    subs.filter((x) => x === 'Active' || x === 'Ending soon').length,
                    'green',
                    'check',
                    subsGo,
                  ],
                  [
                    'Ending in 30 days',
                    subs.filter((x) => x === 'Ending soon').length,
                    'orange',
                    'layers',
                    cust({ flag: 'ending' }),
                  ],
                  [
                    'Grace period',
                    subs.filter((x) => x === 'Grace period').length,
                    'red',
                    'layers',
                    cust({ flag: 'expired' }),
                  ],
                  [
                    'Expired',
                    subs.filter((x) => x === 'Expired').length,
                    'red',
                    'ban',
                    cust({ flag: 'expired' }),
                  ],
                ]}
              />
              {rank.some((x) => x.m > 0) ? (
                <VtRows
                  tone="violet"
                  rows={rank
                    .filter((x) => x.m > 0)
                    .sort((a, b) => b.m - a.m)
                    .slice(0, 6)
                    .map((x) => [x.c.n, Math.round(x.m * 100), '% of plan limit', subsGo])}
                />
              ) : (
                <div className="hint">No selected company has a plan with limits.</div>
              )}
            </VtCard>
          </div>
          <div className="vtg2">
            <VtCard
              t="Solutions"
              sub={`${cos.reduce((n, c) => n + c.sol.length, 0)} assigned · ${
                cos.filter((c) => c.sol.length > 1).length
              }${vtPl(cos.filter((c) => c.sol.length > 1).length, 'company')} with 2 or more`}
              icon="layers"
              tone="teal"
            >
              <VtRows
                tone="teal"
                rows={solAv
                  .map((k): [string, number, string, () => void] => {
                    const n = cos.filter((c) => c.sol.includes(k)).length;
                    return [solName(s, k), n, vtPl(n, 'company'), cust({ sol: k })];
                  })
                  .sort((a, b) => b[1] - a[1])}
              />
            </VtCard>
            <VtCard
              t="Needs attention"
              sub="Open items across your companies"
              icon="info"
              tone="orange"
            >
              {att.length ? (
                <div className="vtneed">
                  {att.map(([l, v]) => (
                    <button
                      type="button"
                      className="cdattr"
                      key={l}
                      onClick={
                        l === 'Devices not transmitting'
                          ? fleet('dev', '', { mon: 'nt' })
                          : l === 'Delivery failures in 24 hours'
                            ? fleet('dev', '', { mon: 'df' })
                            : l === 'Customers pending activation'
                              ? cust({ flag: 'pending' })
                              : l === 'Subscriptions ending in 30 days'
                                ? cust({ flag: 'ending' })
                                : l.startsWith('Settings to review')
                                  ? cust()
                                  : l === 'Support tickets past their SLA'
                                    ? () => navigate('/mvts-help?tab=sup&breach=1')
                                    : l === 'Alert requests awaiting a decision'
                                      ? () => navigate('/mvts-help?tab=req')
                                      : l.startsWith('Customers at 80%')
                                        ? subsGo
                                        : undefined
                      }
                    >
                      <span>{l}</span>
                      <b>{v}</b>
                      <Ic n="chev" s={13} />
                    </button>
                  ))}
                </div>
              ) : (
                <div className="hint">Nothing needs attention right now.</div>
              )}
            </VtCard>
          </div>
          <VtCard
            t="Companies at a glance"
            sub="Ranked by the selected measure; Manage opens the company"
            icon="users"
            tone="green"
            cls="vtfull"
          >
            <div className="vtsegs">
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
                  className={'vtseg' + (rs === k ? ' on' : '')}
                  onClick={() => setRs(k)}
                >
                  {l}
                </button>
              ))}
            </div>
            <div className="gridwrap cmtw">
              <table className="cmtbl vttbl">
                <thead>
                  <tr>
                    <th>Company</th>
                    <th>Status</th>
                    <th>Solutions</th>
                    <th>Vehicles</th>
                    <th>Reporting</th>
                    <th>Alerts today</th>
                    <th>Plan usage</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rank.length ? (
                    rank.map((x) => (
                      <tr key={x.c.id}>
                        <td className="key">{x.c.n}</td>
                        <td>
                          <span className={'pill ' + (COMPANY_STATUS_TONE[x.c.status] || '')}>
                            {x.c.status}
                          </span>
                        </td>
                        <td>{x.c.sol.map((k) => solName(s, k)).join(', ')}</td>
                        <td>{x.v}</td>
                        <td>{x.pct}%</td>
                        <td>{x.al}</td>
                        <td>{x.m ? Math.round(x.m * 100) + '%' : '—'}</td>
                        <td>
                          <button type="button" className="btn2" onClick={coGo(x.c.id, 'vehicle')}>
                            Manage
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={8} className="hint">
                        No companies
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </VtCard>
        </div>
      </div>
    </MvtsRoot>
  );
}

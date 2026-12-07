// MVTS - Configuration (28) › Partner portal › Subscriptions (the design's cdSubsView), as React.
// For the platform-staff Partner: Company subscriptions and the (read-only) Platform plans.
// The design's other variants are for other partners: a partner that owns its plans gets an
// allowance strip, "New plan" and plan editing; a platform-managed partner gets
// "Requests to the platform". This Partner sees neither, so they are not built.
/* eslint-disable @typescript-eslint/no-explicit-any -- the design's demo records are loosely shaped */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LIMITS,
  fmtDate,
  limit,
  scope,
  solName,
  subSt,
  usage,
  useMvts,
  type Company,
  type State,
} from './data/store';
import { limTxt, planName } from './data/company';
import { Ic, MvtsRoot } from './ui';
import { CtxPick } from './CtxPick';

export default function SubscriptionsScreen() {
  const s = useMvts();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'cos' | 'plans'>('cos');
  const cos = scope(s).filter((c) => c.status !== 'Draft');
  const planNm = (id: string) => (s.CM.plans.find((x: any) => x.id === id) || {}).n || '—';

  return (
    <MvtsRoot top={<CtxPick />}>
      <div className="note">
        <Ic n="info" s={14} />
        <span>You act for the platform: you assign platform plans to direct customers.</span>
      </div>
      <div className="tabs">
        {(
          [
            ['cos', 'Company subscriptions'],
            ['plans', 'Platform plans'],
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
      {tab === 'cos' ? (
        <div className="card">
          <div className="gridwrap cmtw">
            <table className="cmtbl">
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Plan</th>
                  <th>Status</th>
                  <th>Ends</th>
                  {LIMITS.map((x) => (
                    <th key={x[0]}>{x[1]}</th>
                  ))}
                  <th />
                </tr>
              </thead>
              <tbody>
                {cos.length ? (
                  cos.map((c) => {
                    const ss = Object.values(c.subs || {}).filter((x) => x.status !== 'Removed');
                    const sts = ss.map(subSt);
                    const st =
                      ['Expired', 'Grace period', 'Ending soon', 'Active'].find((x) =>
                        sts.includes(x),
                      ) || '—';
                    const end = ss
                      .map((x) => x.end)
                      .filter(Boolean)
                      .sort()[0];
                    return (
                      <tr key={c.id}>
                        <td className="key">{c.n}</td>
                        <td>
                          {planName(s, c)}
                          {c.planNext ? (
                            <>
                              <br />
                              <small className="hint">→ {planNm(c.planNext)} at renewal</small>
                            </>
                          ) : null}
                        </td>
                        <td>
                          <span
                            className={
                              'pill ' +
                              (st === 'Active'
                                ? 'ok'
                                : st === 'Ending soon'
                                  ? 'warn'
                                  : st === '—'
                                    ? 'neu'
                                    : 'bad')
                            }
                          >
                            {st}
                          </span>
                          {c.status !== 'Active' ? (
                            <>
                              {' '}
                              <small className="hint">{c.status}</small>
                            </>
                          ) : null}
                        </td>
                        <td>{end ? fmtDate(end) : 'Open-ended'}</td>
                        {LIMITS.map(([k]) => (
                          <td key={k}>
                            <UsageCell s={s} co={c} k={k} />
                          </td>
                        ))}
                        <td>
                          <button
                            type="button"
                            className="btn2"
                            onClick={() => navigate('/mvts-customers/' + c.id + '?tab=subs')}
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
                      No customers yet
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="card">
          <div className="chead">
            <h3>Platform plans</h3>
            <span className="sp" />
            <small>Set by Platform Admin</small>
          </div>
          <PlanTable s={s} plans={s.CM.plans.filter((x: any) => x.own === 'platform')} />
        </div>
      )}
    </MvtsRoot>
  );
}

/** "10 no limit" or "45 of 50" (amber from 80 %, red at the limit). */
export function UsageCell({ s, co, k }: { s: State; co: Company; k: string }) {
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
}

function PlanTable({ s, plans }: { s: State; plans: any[] }) {
  const n = (id: string) =>
    s.CM.cos.filter((c: Company) => c.plan === id || c.planNext === id).length;
  return (
    <div className="gridwrap cmtw">
      <table className="cmtbl">
        <thead>
          <tr>
            <th>Plan</th>
            <th>Solutions</th>
            <th>Limits</th>
            <th>Features</th>
            <th>Months</th>
            <th>Status</th>
            <th>Companies</th>
          </tr>
        </thead>
        <tbody>
          {plans.length ? (
            plans.map((p) => (
              <tr key={p.id}>
                <td className="key">
                  {p.n}
                  <br />
                  <small className="hint">{p.desc || ''}</small>
                </td>
                <td>{p.sol.map((k: string) => solName(s, k)).join(', ')}</td>
                <td>{limTxt(p)}</td>
                <td>{(p.feat || []).join(', ')}</td>
                <td>{p.months}</td>
                <td>
                  <span className={'pill ' + (p.st === 'Active' ? 'ok' : 'neu')}>{p.st}</span>
                </td>
                <td>{n(p.id)}</td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={8} className="hint">
                No plans yet
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

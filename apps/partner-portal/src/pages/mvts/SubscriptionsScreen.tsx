// MVTS - Configuration (28) › Partner portal › Plans (the design's cdSubsView, plans part), as React.
// Each company's subscription (plan, status, end, usage) is in Customers (list columns and filter,
// and the company's Plan and solutions tab); this menu keeps only the plans (14 Dec 2026, developer's
// request: the company list was shown twice).
// By partner type (IT-0084): platform staff assign platform plans (read-only Platform plans);
// a partner with its own brand (Falcon Telematics) sees its platform allowance and owns its plans
// (Your plans: New plan, Edit). The design's platform-managed partner (Requests to the platform) is
// not used (developer's decision, IT-0084).
/* eslint-disable @typescript-eslint/no-explicit-any -- the design's demo records are loosely shaped */
import { useState } from 'react';
import {
  LIMITS,
  PARTNER,
  audit,
  limit,
  scope,
  solName,
  update,
  usage,
  useMvts,
  type Company,
  type State,
} from './data/store';
import { limTxt } from './data/company';
import { IconBtn, Ic, MvtsRoot, useToast } from './ui';

const FEAT = [
  'Ticket Management',
  'Track Playback',
  'Fuel analytics',
  'Driver behaviour scoring',
  'Scheduled reports',
];

export default function SubscriptionsScreen() {
  const s = useMvts();
  const [toast, showToast] = useToast();
  const [form, setForm] = useState<{ id: string } | null>(null);
  const cos = scope(s).filter((c) => c.status !== 'Draft');
  const p = PARTNER ? s.CM.ptns.find((x: any) => x.id === PARTNER) : null;
  const own = PARTNER || 'platform';
  const ed = own !== 'platform';
  const tot = (k: string) => cos.reduce((n, c) => n + usage(s, c)[k]!, 0);

  return (
    <MvtsRoot toast={toast}>
      {!PARTNER ? (
        <div className="note">
          <Ic n="info" s={14} />
          <span>You act for the platform: you assign platform plans to direct customers.</span>
        </div>
      ) : (
        <>
          <div className="note">
            <Ic n="info" s={14} />
            <span>
              You own the subscription plans for your customers, within your platform allowance.
            </span>
          </div>
          <div className="cdtiles cdallow">
            {(
              [
                ['Companies', scope(s).length, p.ent.cos],
                ['Vehicles', tot('veh'), p.ent.veh],
                ['Devices', tot('dev'), p.ent.dev],
                ['SIMs', tot('sim'), p.ent.sim],
              ] as [string, number, number][]
            ).map(([l, u, m]) => (
              <div className={'cdtile' + (m && u / m >= 0.8 ? ' warn' : '')} key={l}>
                <b>
                  {u} <small>of {m}</small>
                </b>
                <span>{l} in your allowance</span>
              </div>
            ))}
          </div>
        </>
      )}
      <>
        {form && ed ? (
          <PlanForm
            s={s}
            own={own}
            id={form.id}
            onClose={() => setForm(null)}
            onSaved={(n) => {
              setForm(null);
              showToast('Plan saved: ' + n);
            }}
          />
        ) : null}
        <div className="card">
          <div className="chead">
            <h3>{own === 'platform' ? 'Platform plans' : 'Your plans'}</h3>
            <span className="sp" />
            <small>
              {own === 'platform'
                ? 'Set by Platform Admin'
                : 'Customers see the plan name, limits and features'}
            </small>
            {ed && !form ? (
              <button type="button" className="cta" onClick={() => setForm({ id: '' })}>
                <Ic n="plus" s={14} />
                New plan
              </button>
            ) : null}
          </div>
          <PlanTable
            s={s}
            plans={s.CM.plans.filter((x: any) => x.own === own)}
            onEdit={ed ? (id) => setForm({ id }) : undefined}
          />
        </div>
      </>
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

function PlanTable({
  s,
  plans,
  onEdit,
}: {
  s: State;
  plans: any[];
  onEdit?: (id: string) => void;
}) {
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
            {onEdit ? <th>Action</th> : null}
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
                {onEdit ? (
                  <td>
                    {p.legacy ? (
                      <small className="hint">Legacy</small>
                    ) : (
                      <div className="acts">
                        <IconBtn n="edit" label="Edit plan" onClick={() => onEdit(p.id)} />
                      </div>
                    )}
                  </td>
                ) : null}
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

/* ---------- New plan / Edit plan (cdPlanForm, cdPlanSave): a partner's own plans, within its allowance ---------- */
function PlanForm(p: {
  s: State;
  own: string;
  id: string;
  onClose: () => void;
  onSaved: (n: string) => void;
}) {
  const { s, own } = p;
  const old = p.id ? s.CM.plans.find((x: any) => x.id === p.id) : null;
  const pt = own !== 'platform' && s.CM.ptns.find((x: any) => x.id === own);
  const offer: string[] = pt ? pt.offer : Object.keys(s.CM.pub.sol);
  const ent = pt && pt.ent;
  const [f, setF] = useState(() => ({
    n: old?.n || '',
    desc: old?.desc || '',
    sol: (old?.sol || []) as string[],
    feat: (old?.feat || []) as string[],
    lim: Object.fromEntries(
      LIMITS.map(([k]) => [k, old?.lim?.[k] != null ? String(old.lim[k]) : '']),
    ) as Record<string, string>,
    months: String(old?.months || 12),
    st: old?.st || 'Active',
  }));
  const [err, setErr] = useState('');
  const tog = (k: 'sol' | 'feat', v: string, on: boolean) =>
    setF({ ...f, [k]: on ? [...new Set([...f[k], v])] : f[k].filter((x) => x !== v) });
  const save = () => {
    const n = f.n.trim(),
      months = +f.months,
      lim: Record<string, number> = {};
    if (!n) return setErr('Enter a plan name.');
    if (
      s.CM.plans.some(
        (x: any) => x.own === own && x.id !== p.id && x.n.toLowerCase() === n.toLowerCase(),
      )
    )
      return setErr('A plan with this name already exists.');
    if (!f.sol.length) return setErr('Select at least one solution.');
    if (!(months >= 1)) return setErr('Enter the duration in months.');
    for (const [k, l] of LIMITS) {
      const v = f.lim[k]!.trim();
      if (v === '') {
        if (ent && !ent.unl) return setErr(l + ' limit is required by your platform allowance.');
        continue;
      }
      if (!(+v >= 1) || !Number.isInteger(+v))
        return setErr(l + ' limit must be a whole number of 1 or more.');
      if (ent && +v > ent[k])
        return setErr(`${l} limit cannot exceed your platform allowance of ${ent[k]}.`);
      lim[k] = +v;
    }
    update((st) => {
      let pl = p.id ? st.CM.plans.find((x: any) => x.id === p.id) : null;
      const before = pl ? pl.n + ' · ' + limTxt(pl) : '';
      const v = { n, desc: f.desc.trim(), sol: f.sol, feat: f.feat, lim, months, st: f.st };
      if (pl) Object.assign(pl, v);
      else {
        pl = { id: (own === 'platform' ? 'p' : own) + '-' + Date.now().toString(36), own, ...v };
        st.CM.plans.push(pl);
      }
      audit(
        st,
        '',
        'Plans',
        (p.id ? 'Plan updated: ' : 'Plan created: ') + n,
        before,
        n + ' · ' + limTxt(pl),
        '',
      );
    });
    p.onSaved(n);
  };
  return (
    <div className="sec cdinl">
      <h4>
        <Ic n="layers" s={15} />
        {p.id ? 'Edit plan · ' + old?.n : 'New plan'}
      </h4>
      <div className="cmform">
        <label className="cmf">
          <span>Name *</span>
          <input className="cmin" value={f.n} onChange={(e) => setF({ ...f, n: e.target.value })} />
        </label>
        <label className="cmf s2">
          <span>Description</span>
          <input
            className="cmin"
            value={f.desc}
            onChange={(e) => setF({ ...f, desc: e.target.value })}
          />
        </label>
        <div className="cmf s2">
          <span>Solutions *</span>
          <div className="cmchips">
            {offer.map((k) => (
              <label className="cmck" key={k}>
                <input
                  type="checkbox"
                  checked={f.sol.includes(k)}
                  onChange={(e) => tog('sol', k, e.target.checked)}
                />
                {solName(s, k)}
              </label>
            ))}
          </div>
        </div>
        <div className="cmf s2">
          <span>Features</span>
          <div className="cmchips">
            {FEAT.map((x) => (
              <label className="cmck" key={x}>
                <input
                  type="checkbox"
                  checked={f.feat.includes(x)}
                  onChange={(e) => tog('feat', x, e.target.checked)}
                />
                {x}
              </label>
            ))}
          </div>
        </div>
        {LIMITS.map(([k, l]) => (
          <label className="cmf" key={k}>
            <span>
              {l} limit{ent ? ' (max ' + ent[k] + ')' : ''}
            </span>
            <input
              className="cmin"
              type="number"
              min={1}
              value={f.lim[k]}
              placeholder={ent && !ent.unl ? 'Required' : 'No limit'}
              onChange={(e) => setF({ ...f, lim: { ...f.lim, [k]: e.target.value } })}
            />
          </label>
        ))}
        <label className="cmf">
          <span>Duration (months) *</span>
          <input
            className="cmin"
            type="number"
            min={1}
            value={f.months}
            onChange={(e) => setF({ ...f, months: e.target.value })}
          />
        </label>
        <label className="cmf">
          <span>Status</span>
          <select
            className="cmin"
            value={f.st}
            onChange={(e) => setF({ ...f, st: e.target.value })}
          >
            {['Active', 'Inactive'].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="hint">
        Users are not limited.{' '}
        {ent
          ? `Your platform allowance applies across all your customers.${ent.unl ? '' : ' Each limit is required.'}`
          : 'Leave a limit empty for no limit.'}{' '}
        An inactive plan cannot be newly assigned; companies already on it keep it.
      </div>
      <div className="err">{err}</div>
      <div className="acts2">
        <span className="sp" />
        <button type="button" className="btn2" onClick={p.onClose}>
          Cancel
        </button>
        <button type="button" className="cta" onClick={save}>
          <Ic n="check" s={14} />
          Save plan
        </button>
      </div>
    </div>
  );
}

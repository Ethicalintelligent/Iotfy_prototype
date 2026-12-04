// MVTS - Configuration (28): the Partner's alert settings for one company (the design's cmCoRow +
// cmCoEdit). Used by the onboarding wizard (step 4, "Alert settings"). Review opens a value editor:
// override per value, lock a value for the Company Admin, make the alert unavailable; a reason is
// required and every change is written to the audit log.
/* eslint-disable @typescript-eslint/no-explicit-any -- the design's demo records are loosely shaped */
import { Fragment, useState } from 'react';
import { CAT, coById, fmtNow, update, type Company, type State } from './data/store';
import {
  SEVS,
  alertDef,
  auditLine,
  canPartner,
  coKeys,
  fmtVal,
  masterPol,
  parseVal,
  res,
  tileAt,
  type Field,
} from './data/alerts';
import { Ic } from './ui';

export function AlertRows(p: { s: State; co: Company; ids: number[]; toast: (m: string) => void }) {
  const { s, co } = p;
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      {p.ids.map((aid) => {
        const A = alertDef(s, aid);
        const sev = res(s, co, aid, 'sev').v;
        const nov = Object.keys(co.ov[aid] || {}).length;
        const nlk = Object.keys(co.lk[aid] || {}).length;
        const kf = A.f.filter((f: Field) => s.CM.pub.al[aid].f[f.k]).slice(0, 2);
        const tk = res(s, co, aid, 'tk').v;
        return (
          <Fragment key={aid}>
            <tr className={open === aid ? 'cmon' : ''}>
              <td className="key">
                <span
                  style={{ display: 'contents' }}
                  dangerouslySetInnerHTML={{ __html: tileAt(CAT.tiles[A.n]!, 20) }}
                />{' '}
                {A.n}
              </td>
              <td>
                <span className={'pill ' + (CAT.sev[sev] || ['neu'])[0]}>{sev}</span>
              </td>
              <td>
                {kf.length ? (
                  kf.map((f: Field, i: number) => {
                    const r = res(s, co, aid, 'f:' + f.k);
                    return (
                      <Fragment key={f.k}>
                        {i ? <br /> : null}
                        {f.l}: <b>{fmtVal(r.v, f)}</b> <span className="cmsrc">{r.src}</span>
                      </Fragment>
                    );
                  })
                ) : (
                  <span className="hint">No adjustable values</span>
                )}
              </td>
              <td>{tk ? 'Yes' : 'No'}</td>
              <td>
                <span className="pill neu">Available · not added</span>
              </td>
              <td>
                {nov ? (
                  <span className="cmtag chg">
                    {nov} override{nov === 1 ? '' : 's'}
                  </span>
                ) : null}
                {nlk ? (
                  <span className="cmtag lock">
                    <Ic n="lock" s={10} />
                    {nlk} locked
                  </span>
                ) : null}
              </td>
              <td>
                <button
                  type="button"
                  className="btn2"
                  onClick={() => setOpen(open === aid ? null : aid)}
                >
                  {open === aid ? 'Close' : 'Review'}
                </button>
              </td>
            </tr>
            {open === aid ? <AlertEdit s={s} co={co} aid={aid} toast={p.toast} /> : null}
          </Fragment>
        );
      })}
    </>
  );
}

function AlertEdit({
  s,
  co,
  aid,
  toast,
}: {
  s: State;
  co: Company;
  aid: number;
  toast: (m: string) => void;
}) {
  const A = alertDef(s, aid);
  const keys = coKeys(s, aid);
  const raw = (k: string, f: Field | null) => {
    const v = res(s, co, aid, k).v;
    if (k === 'tk' || k === 'on' || (f && f.c === 'tog')) return v ? '1' : '0';
    return v == null ? '' : String(v);
  };
  const [vals, setVals] = useState<Record<string, string>>(() =>
    Object.fromEntries(keys.map(([k, , f]) => [k, raw(k, f)])),
  );
  const [lk, setLk] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(keys.map(([k]) => [k, !!(co.lk[aid] && co.lk[aid][k])])),
  );
  const [avail, setAvail] = useState(!co.dis[aid]);
  const [why, setWhy] = useState('');
  const [err, setErr] = useState('');
  const set = (k: string, v: string) => setVals({ ...vals, [k]: v });

  const save = () => {
    const chg: [string, string, any, any][] = [];
    for (const [k, l, f] of keys) {
      if (!canPartner(s, co, aid, k)) continue;
      const ff = f || (k === 'sev' ? { c: 'sel' } : { c: 'tog' });
      const v = k === 'tk' || k === 'on' ? vals[k] === '1' : parseVal(ff, vals[k]!);
      const r = res(s, co, aid, k);
      if (f && (f.c === 'num' || f.c === 'dur')) {
        const mf = s.CM.pub.al[aid].f[f.k];
        if (v === '') return setErr(l + ': enter a value.');
        if ((mf.min != null && v < mf.min) || (mf.max != null && v > mf.max))
          return setErr(
            `${l}: allowed range ${mf.min != null ? mf.min : '–'} to ${mf.max != null ? mf.max : '–'}.`,
          );
      }
      if (JSON.stringify(v) !== JSON.stringify(r.v)) chg.push([k, l, v, r.v]);
    }
    const lkc = keys
      .filter(
        ([k]) => masterPol(s, aid, k) === 'company' && lk[k] !== !!(co.lk[aid] && co.lk[aid][k]),
      )
      .map(([k]): [string, boolean] => [k, !!lk[k]]);
    const disC = !avail !== !!co.dis[aid];
    if (!chg.length && !lkc.length && !disC) return setErr('Nothing changed.');
    const w = why.trim();
    if (!w) return setErr('Add a reason for the change.');
    update((st) => {
      const c = coById(st, co.id)!;
      chg.forEach(([k, l, v, o]) => {
        c.ov[aid] = c.ov[aid] || {};
        c.ov[aid][k] = { v, by: 'Partner (platform staff)', at: fmtNow(), why: w };
        auditLine(st, c.n, `${A.n} · ${l}: ${o} → ${v} · ${w}`);
      });
      lkc.forEach(([k, on]) => {
        c.lk[aid] = c.lk[aid] || {};
        if (on) c.lk[aid][k] = 1;
        else delete c.lk[aid][k];
        auditLine(
          st,
          c.n,
          `${A.n} · ${k.replace(/^f:/, '')}${on ? ' locked' : ' unlocked'} for Company Admin · ${w}`,
        );
      });
      if (disC) {
        if (avail) delete c.dis[aid];
        else c.dis[aid] = 1;
        auditLine(
          st,
          c.n,
          A.n +
            (avail ? ' made available' : ' made unavailable (configuration suspended)') +
            ' · ' +
            w,
        );
      }
    });
    setErr('');
    setWhy('');
    toast('Saved for ' + co.n);
  };

  const reset = (k: string) => {
    update((st) => {
      const c = coById(st, co.id)!;
      if (c.ov[aid]) {
        delete c.ov[aid][k];
        if (!Object.keys(c.ov[aid]).length) delete c.ov[aid];
      }
      auditLine(st, c.n, alertDef(st, aid).n + ' · ' + k.replace(/^f:/, '') + ' reset to default');
    });
    setVals({ ...vals, [k]: raw(k, keys.find((x) => x[0] === k)![2]) });
    toast('Reset to default');
  };

  return (
    <tr className="cmedit">
      <td colSpan={7}>
        <div className="sec cmin-sec">
          <h4>
            <span
              style={{ display: 'contents' }}
              dangerouslySetInnerHTML={{ __html: tileAt(CAT.tiles[A.n]!, 22) }}
            />
            {A.n} for {co.n}
            <span className="sp" />
            <label className="cmck">
              <input type="checkbox" checked={avail} onChange={(e) => setAvail(e.target.checked)} />
              Available to this company
            </label>
          </h4>
          <div className="gridwrap cmtw">
            <table className="cmtbl">
              <thead>
                <tr>
                  <th>Value</th>
                  <th>Default for this company</th>
                  <th>Company override</th>
                  <th>Company Admin access</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {keys.map(([k, l, f]) => {
                  const r = res(s, co, aid, k);
                  const base =
                    co.ov[aid] && co.ov[aid][k]
                      ? res(
                          s,
                          {
                            ...co,
                            ov: { ...co.ov, [aid]: { ...co.ov[aid], [k]: undefined } },
                          } as Company,
                          aid,
                          k,
                        )
                      : r;
                  const can = canPartner(s, co, aid, k);
                  const mp = masterPol(s, aid, k);
                  const fmt = (v: any) =>
                    k === 'sev'
                      ? String(v)
                      : k === 'tk'
                        ? v
                          ? 'Yes'
                          : 'No'
                        : k === 'on'
                          ? v
                            ? 'On when added'
                            : 'Off when added'
                          : fmtVal(v, f);
                  const ff = f || (k === 'sev' ? { k, l, c: 'sel', o: SEVS } : { k, l, c: 'tog' });
                  let ctl;
                  if (k === 'tk' || k === 'on')
                    ctl = (
                      <select
                        className="cmin"
                        value={vals[k]}
                        disabled={!can}
                        onChange={(e) => set(k, e.target.value)}
                      >
                        <option value="1">{k === 'tk' ? 'Yes' : 'On when added'}</option>
                        <option value="0">{k === 'tk' ? 'No' : 'Off when added'}</option>
                      </select>
                    );
                  else if (ff.c === 'sel')
                    ctl = (
                      <select
                        className="cmin"
                        value={vals[k]}
                        disabled={!can}
                        onChange={(e) => set(k, e.target.value)}
                      >
                        {(ff.o || []).map((o: string) => (
                          <option key={o}>{o}</option>
                        ))}
                      </select>
                    );
                  else if (ff.c === 'tog')
                    ctl = (
                      <select
                        className="cmin"
                        value={vals[k]}
                        disabled={!can}
                        onChange={(e) => set(k, e.target.value)}
                      >
                        <option value="1">Enabled</option>
                        <option value="0">Disabled</option>
                      </select>
                    );
                  else if (ff.c === 'time')
                    ctl = (
                      <input
                        className="cmin"
                        type="time"
                        value={vals[k]}
                        disabled={!can}
                        onChange={(e) => set(k, e.target.value)}
                      />
                    );
                  else
                    ctl = (
                      <input
                        className="cmin"
                        type="number"
                        aria-label={l}
                        style={{ width: 90 }}
                        value={vals[k]}
                        disabled={!can}
                        onChange={(e) => set(k, e.target.value)}
                      />
                    );
                  return (
                    <tr key={k}>
                      <td className="key">{l}</td>
                      <td>
                        {fmt(base.v)} <span className="cmsrc">{base.src}</span>
                      </td>
                      <td>
                        {ctl}
                        {r.src === 'Partner' ? (
                          <div className="cmsrc">
                            Set by {r.o.by} · {r.o.at}
                            {r.o.why ? ' · ' + r.o.why : ''}
                          </div>
                        ) : null}
                      </td>
                      <td>
                        {mp === 'lock' ? (
                          <span className="cmtag lock">
                            <Ic n="lock" s={10} />
                            Platform only
                          </span>
                        ) : mp === 'super' ? (
                          <span className="cmtag lock">
                            <Ic n="lock" s={10} />
                            Partner only
                          </span>
                        ) : (
                          <label className="cmck">
                            <input
                              type="checkbox"
                              checked={!!lk[k]}
                              onChange={(e) => setLk({ ...lk, [k]: e.target.checked })}
                            />
                            Lock for Company Admin
                          </label>
                        )}
                      </td>
                      <td>
                        {r.src === 'Partner' ? (
                          <button type="button" className="aclink" onClick={() => reset(k)}>
                            Reset to default
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="cmsaverow">
            <label className="cmf" style={{ flex: 1 }}>
              <span>Reason for the change (required, kept in the audit log)</span>
              <input
                className="cmin"
                data-cmreason=""
                placeholder="e.g. Contract SLA for this customer"
                style={{ width: '100%' }}
                value={why}
                onChange={(e) => setWhy(e.target.value)}
              />
            </label>
            <button type="button" className="cta" onClick={save}>
              <Ic n="check" s={14} />
              Save for {co.n}
            </button>
          </div>
          <div className="err">{err}</div>
        </div>
      </td>
    </tr>
  );
}

// MVTS - Configuration (28) › Customers › company › Operations / Notifications (the design's cdOpsView).
// Company settings, grouped by section; values the company has not set show the platform default.
/* eslint-disable @typescript-eslint/no-explicit-any -- the design's demo records are loosely shaped */
import { useEffect, useRef, useState } from 'react';
import { useSaveBatch } from '@iotify/data';
import {
  CAT,
  coById,
  sDef,
  sOwn,
  sVal,
  solName,
  tzLabel,
  tzOf,
  update,
  type Company,
  type SetDef,
  type State,
} from './data/store';
import { audit, realIdOf } from './data/store';
import { sApply, sDefs, sEd, sFmt } from './data/company';
import { Combo, Ic, fmtT } from './ui';

export function SettingsTab(p: {
  s: State;
  co: Company;
  gs: string[];
  hideD?: boolean;
  intro?: string;
  toast: (m: string) => void;
}) {
  const { s, co, gs } = p;
  const defs = sDefs(co, gs).filter((D) => !(p.hideD && D.hideD));
  const secs = [...new Set(defs.map((D) => D.sec))];
  const edCo = sEd(co);
  const edOf = (D: SetDef) => edCo && !!D;
  const ed = defs.some(edOf);
  const rev: any[] = gs.includes('ops') ? s.CM.srev[co.id] || [] : [];
  const ntr = gs.includes('ops') && s.CM.ntrev[co.id];
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [why, setWhy] = useState('');
  const [err, setErr] = useState('');
  const [gen, setGen] = useState(0); // remounts the inputs after Cancel or Save
  // Bug #58 (dev/jameel, 12 Dec 2026): the No Transmission threshold is also saved in the database for the
  // customer's real company (gps.rule_settings, source 'core.company', settings.no_transmission_min), so the
  // Customer portal's GPS Vehicle Tracking uses it for the No transmit status and the No Transmission alert.
  // Reset removes the row (the customer app then uses the platform default). Other settings stay in this browser.
  const db = useSaveBatch();
  const syncNoTransmission = (minutes: number | null) => {
    const id = realIdOf(co);
    if (id == null) return;
    const key = { source_table: 'core.company', source_id: String(id) };
    db.mutateAsync(
      minutes == null
        ? { deletes: [{ table: 'rule_settings', keys: [key] }] }
        : {
            upserts: [
              {
                table: 'rule_settings',
                rows: [{ ...key, company_id: id, settings: { no_transmission_min: minutes } }],
              },
            ],
          },
    ).catch((e: unknown) =>
      p.toast('No Transmission threshold not saved for the Customer portal: ' + (e instanceof Error ? e.message : String(e))),
    );
  };
  // Leave without saving? (the design's CP.dirty guard): unsaved values ask before the page is left
  // through the side menu, the tabs, the company picker, the module picker or the workspace buttons.
  const dirty = Object.keys(draft).length > 0 || why.trim() !== '';
  const [leave, setLeave] = useState<HTMLElement | null>(null);
  const leaving = useRef(false);
  useEffect(() => {
    if (!dirty) return;
    const LEAVE =
      'aside a, aside button, nav a, nav button, [data-mvts28] .tabs .tab, [data-mvts28] .cdctx button, [data-mvts28] .mpopt, [data-leave]';
    const onClick = (e: MouseEvent) => {
      const b = (e.target as HTMLElement).closest?.(LEAVE) as HTMLElement | null;
      if (!b || leaving.current || b.closest('.cpleave')) return;
      e.preventDefault();
      e.stopPropagation();
      setLeave(b);
    };
    const onUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    document.addEventListener('click', onClick, true);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [dirty]);

  if (!defs.length)
    return <div className="note">No settings apply to this company&apos;s solutions.</div>;

  const editCo = (fn: (st: State, c: Company) => void) =>
    update((st) => fn(st, coById(st, co.id)!));
  const cur = (D: SetDef) => {
    const v = sVal(s, co, D.k);
    return v == null ? '' : String(v);
  };
  const valOf = (D: SetDef) => (D.k in draft ? draft[D.k]! : cur(D));
  const solN = (D: SetDef) =>
    D.sol === '*'
      ? 'All solutions'
      : D.sol
          .filter((x) => co.sol.includes(x))
          .map((x) => solName(s, x))
          .join(', ');
  const src = (o: any) =>
    !o ? (
      <span className="cdsrc def">Platform default</span>
    ) : o.role === 'ca' ? (
      <span className="cdsrc ca">Set by customer</span>
    ) : o.role === 'system' ? (
      <span className="cdsrc sys">Migrated</span>
    ) : (
      <span className="cdsrc own">Set by you</span>
    );
  const setD = (k: string, v: string) => setDraft({ ...draft, [k]: v });

  const ctl = (D: SetDef) => {
    const o = sOwn(s, co, D.k);
    const cls = 'cmin' + (o ? '' : ' inh');
    if (D.t === 'tz')
      return edOf(D) ? (
        <Combo
          opts={CAT.tzs.map((z): [string, string] => [z, tzLabel(z)])}
          value={valOf(D)}
          placeholder={tzLabel(tzOf(s, co)) + (o ? '' : ' · country default')}
          onChange={(v) => setD(D.k, v)}
        />
      ) : (
        <input className={cls} value={tzLabel(tzOf(s, co))} disabled aria-label={D.n} readOnly />
      );
    if (D.t === 'sel')
      return (
        <select
          className={cls}
          value={valOf(D)}
          disabled={!edOf(D)}
          onChange={(e) => setD(D.k, e.target.value)}
        >
          {(D.o || []).map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      );
    return (
      <input
        className={cls}
        type={D.t === 'num' ? 'number' : D.t === 'time' ? 'time' : 'text'}
        min={D.t === 'num' ? D.min : undefined}
        max={D.t === 'num' ? D.max : undefined}
        step={D.t === 'num' ? 1 : undefined}
        value={valOf(D)}
        disabled={!edOf(D)}
        aria-label={D.n}
        onChange={(e) => setD(D.k, e.target.value)}
      />
    );
  };

  const reset = (k: string) => {
    const D = sDef(s, k)!;
    if (D.st && !why.trim() && sOwn(s, co, k)) return setErr('Add a reason to reset ' + D.n + '.');
    editCo((st, c) => sApply(st, c, k, null, why.trim() || 'Reset to the platform default'));
    if (k === 'nt') syncNoTransmission(null);
    setDraft({});
    setGen(gen + 1);
    p.toast(D.n + ' now follows the platform default');
  };

  const save = () => {
    const w = why.trim();
    const chg: [SetDef, any][] = [];
    for (const D of defs) {
      if (!edOf(D) || !(D.k in draft)) continue;
      let v: any = draft[D.k]!.trim();
      if (D.t === 'tz' && v && !CAT.tzs.includes(v))
        return setErr('Choose a time zone from the list.');
      const c = sVal(s, co, D.k);
      if (String(v) === String(c == null ? '' : c)) continue;
      if (D.t === 'num' && v !== '') {
        if (!/^-?\d+$/.test(v)) return setErr(D.n + ' must be a whole number.');
        v = +v;
        if (v < D.min! || v > D.max!)
          return setErr(`${D.n} must be between ${D.min} and ${D.max}${D.u ? ' ' + D.u : ''}.`);
      }
      if (D.t === 'num' && v === '' && sDef(s, D.k)!.d !== '')
        return setErr(D.n + ' needs a value. Use Reset to go back to the platform default.');
      chg.push([D, v]);
    }
    if (!chg.length) return setErr('Nothing changed.');
    if (chg.some(([D]) => D.st) && !w)
      return setErr('Add a reason: this changes how statuses or connectivity are calculated.');
    editCo((st, c) => {
      chg.forEach(([D, v]) => sApply(st, c, D.k, v, w));
      if (chg.some(([D]) => D.k === 'nt')) delete st.CM.ntrev[c.id];
    });
    const nt = chg.find(([D]) => D.k === 'nt');
    if (nt) syncNoTransmission(nt[1] === '' ? null : Number(nt[1]));
    setDraft({});
    setWhy('');
    setErr('');
    setGen(gen + 1);
    p.toast(chg.length + ' setting' + (chg.length === 1 ? '' : 's') + ' saved for ' + co.n);
  };

  const hist = (s.CM.setv || [])
    .filter((h: any) => h.co === co.id && defs.some((D) => D.k === h.k))
    .slice(0, 8);

  return (
    <div key={gen} style={{ display: 'contents' }}>
      {leave ? (
        <div className="cpleave">
          <div className="cpleavd" role="dialog" aria-modal="true" aria-labelledby="cplt">
            <b id="cplt">Leave without saving?</b>
            <p>You have changes on this page that are not saved. If you leave, they are lost.</p>
            <div className="acts2">
              <span className="sp" />
              <button type="button" className="btn2" autoFocus onClick={() => setLeave(null)}>
                Keep editing
              </button>
              <button
                type="button"
                className="cta"
                onClick={() => {
                  const b = leave;
                  setLeave(null);
                  setDraft({});
                  setWhy('');
                  leaving.current = true;
                  setTimeout(() => {
                    if (b.isConnected) b.click();
                    leaving.current = false;
                  });
                }}
              >
                Discard changes
              </button>
            </div>
          </div>
        </div>
      ) : null}
      {rev.map((r) => {
        const D = sDef(s, r.k)!;
        return (
          <div className="note warn" key={r.k}>
            <Ic n="info" s={14} />
            <span>
              Platform default for <b>{D.n}</b> changed from {sFmt(D, r.from)} to {sFmt(D, r.to)}.
              This company keeps {sFmt(D, sVal(s, co, r.k))}.
            </span>
            <span className="sp" />
            <>
              <button
                type="button"
                className="btn2"
                onClick={() =>
                  editCo((st, c) => {
                    st.CM.srev[c.id] = (st.CM.srev[c.id] || []).filter((x: any) => x.k !== r.k);
                    audit(
                      st,
                      c.n,
                      'Company settings',
                      'Kept the company value after a platform default change',
                    );
                  })
                }
              >
                Keep company value
              </button>
              <button type="button" className="btn2" onClick={() => reset(r.k)}>
                Follow the default
              </button>
            </>
          </div>
        );
      })}
      {ntr ? (
        <div className="note warn">
          <Ic n="info" s={14} />
          <span>
            Review: this company&apos;s No Transmission alert rule used its own timeout of {ntr.v}{' '}
            min ({ntr.veh} vehicle
            {ntr.veh === 1 ? '' : 's'}). Alerts now follow the company threshold of{' '}
            {sFmt(sDef(s, 'nt')!, sVal(s, co, 'nt'))}.
          </span>
          <span className="sp" />
          <button
            type="button"
            className="btn2"
            onClick={() =>
              editCo((st, c) => {
                sApply(st, c, 'nt', +ntr.v, 'Use the timeout the alert rule had');
                delete st.CM.ntrev[c.id];
              })
            }
          >
            Use {ntr.v} min
          </button>
          <button
            type="button"
            className="btn2"
            onClick={() =>
              editCo((st, c) => {
                delete st.CM.ntrev[c.id];
                audit(st, c.n, 'Company settings', 'Reviewed the No Transmission alert timeout');
              })
            }
          >
            Keep
          </button>
        </div>
      ) : null}
      {p.intro ? (
        <div className="note">
          <Ic n="info" s={14} />
          <span>{p.intro}</span>
        </div>
      ) : null}
      {secs.map((sec) => {
        const ds = defs.filter((D) => D.sec === sec);
        return (
          <div className="card cdset" key={sec}>
            <div className="chead">
              <h3>{sec}</h3>
              <span className="sp" />
              <small>{solN(ds[0]!)}</small>
            </div>
            {ds.map((D) => {
              const o = sOwn(s, co, D.k);
              return (
                <div className="cdsr" key={D.k}>
                  <div className="cdsl">
                    <b>{D.n}</b>
                    <small>{D.h}</small>
                    <span className="cdsmeta">
                      {src(o)}
                      {o ? (
                        <small className="hint">
                          Changed by {o.by}, {fmtT(o.at)}
                        </small>
                      ) : null}
                      {D.st ? (
                        <span className="cdsrc st">Provider only</span>
                      ) : D.ca ? (
                        <span className="cdsrc">Customer can change</span>
                      ) : null}
                      {D.t === 'num' && D.min != null ? (
                        <small className="hint">
                          Allowed {D.min} to {D.max}
                          {D.u ? ' ' + D.u : ''}; default {sFmt(D, sDef(s, D.k)!.d)}
                        </small>
                      ) : null}
                    </span>
                  </div>
                  <div className="cdsc">
                    {ctl(D)}
                    {D.u && D.t === 'num' ? <span className="hint">{D.u}</span> : null}
                    {o && edOf(D) ? (
                      <button
                        type="button"
                        className="btn2"
                        title="Remove the company value and use the platform default"
                        onClick={() => reset(D.k)}
                      >
                        Reset
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        );
      })}
      {ed ? (
        <div className="cdsfoot">
          <input
            className="cmin"
            data-cds7why=""
            placeholder="Reason (required for status and connectivity changes)"
            aria-label="Reason"
            value={why}
            onChange={(e) => setWhy(e.target.value)}
          />
          <div className="err">{err}</div>
          <span className="sp" />
          <button
            type="button"
            className="btn2"
            onClick={() => {
              setDraft({});
              setErr('');
              setGen(gen + 1);
            }}
          >
            Cancel
          </button>
          <button type="button" className="cta" onClick={save}>
            <Ic n="check" s={14} />
            Save changes
          </button>
        </div>
      ) : null}
      {hist.length ? (
        <div className="card">
          <div className="chead">
            <h3>Change history</h3>
          </div>
          <div className="gridwrap cmtw">
            <table className="cmtbl">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Setting</th>
                  <th>From</th>
                  <th>To</th>
                  <th>By</th>
                  <th>Reason</th>
                  {ed ? <th /> : null}
                </tr>
              </thead>
              <tbody>
                {hist.map((h: any, i: number) => {
                  const D = sDef(s, h.k)!;
                  return (
                    <tr key={i}>
                      <td>{fmtT(h.at)}</td>
                      <td>{D.n}</td>
                      <td>{sFmt(D, h.from)}</td>
                      <td>{sFmt(D, h.to)}</td>
                      <td>{h.by}</td>
                      <td>{h.why || '—'}</td>
                      {ed && edOf(D) ? (
                        <td>
                          <button
                            type="button"
                            className="btn2"
                            onClick={() => {
                              editCo((st, c) =>
                                sApply(st, c, h.k, h.from, 'Restored an earlier value'),
                              );
                              p.toast('Restored');
                            }}
                          >
                            Restore {sFmt(D, h.from)}
                          </button>
                        </td>
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}

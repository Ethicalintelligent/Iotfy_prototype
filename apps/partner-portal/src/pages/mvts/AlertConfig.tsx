// MVTS - Configuration (28) › company context › Alert Configuration (the design's acListView,
// acRender, acCfgView, acTabsBar and their handlers), as React.
// List: one row per vehicle and configured alert, a filter box per column, View / Edit / remove.
// Form ("Add Alert" / "Configure Alert"): alerts by group (several can be selected; each keeps
// its own unsaved draft and is submitted on its own), vehicles by group (shared by the selected
// alerts) and the selected alert's Settings, Escalation and Review.
/* eslint-disable @typescript-eslint/no-explicit-any -- the design's demo records are loosely shaped */
import { useEffect, useMemo, useRef, useState } from 'react';
import { CAT, coById, fmtNow, solName, update, type Company, type State } from './data/store';
import { auditLine } from './data/alerts';
import {
  AC_CH,
  AC_DN,
  AC_DNF,
  AC_GC,
  AC_SEVS,
  AC_TILL,
  AC_UNIT,
  buildCat,
  capOf,
  clone,
  defCh,
  fmtD,
  fmtYmd,
  fresh,
  gridData,
  igL,
  ivOf,
  lockTxt,
  look,
  needRc,
  pal,
  glyph,
  person,
  pool,
  priOf,
  schedW,
  sevOf,
  slotsOf,
  sortSl,
  srcTxt,
  strip,
  syncSE,
  t12,
  tillCheck,
  tillEnd,
  tkOn,
  validate,
  whenOf,
} from './data/alertcfg';
import { AlertEscalation, AlertReview } from './AlertEscalation';
import { Ic, Kpis, PhSelect } from './ui';
import { BarPick, useCa, useGoMod } from './ManagePick';
import { BrandChip, caBanners } from './CustomerManage';
import { brandOf } from './data/customer';

type Store = { cfg: Record<string, any>; sv: Record<string, any>; ext: any[] };
const emptyStore = (): Store => ({ cfg: {}, sv: {}, ext: [] });

/** The design's coloured alert tile (acTile). */
export function Tile({ n, s = 20 }: { n: string; s?: number }) {
  const l = look(n);
  const p = pal(l[0]);
  return (
    <span
      className="actile"
      style={{ width: s, height: s, background: p[0], boxShadow: `inset 0 0 0 1.5px ${p[1]}` }}
    >
      <svg
        viewBox="0 0 24 24"
        width={Math.round(s / 2)}
        height={Math.round(s / 2)}
        fill="none"
        stroke="#fff"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        style={{ color: '#fff', filter: 'none' }}
        dangerouslySetInnerHTML={{ __html: glyph(l[1]) }}
      />
    </span>
  );
}

export function AlertConfig({
  s,
  co,
  toast,
}: {
  s: State;
  co: Company;
  toast: (m: string) => void;
}) {
  const AL = useMemo(() => buildCat(s, co), [s, co]);
  const ca = useCa();
  const store: Store = s.acStore[co.id] || emptyStore();
  const [q, setQ] = useState('');
  const [gf, setGf] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<{ id: number; view: string; add: boolean } | null>(null);
  const svIds = Object.keys(store.sv);
  const veh = new Set(svIds.flatMap((k) => (store.cfg[k] || {}).veh || []));
  const all = gridData(AL, store);
  const ql = q.toLowerCase();
  const rows = all.filter(
    (r: any) =>
      (!ql || Object.values(r).join(' ').toLowerCase().includes(ql)) &&
      AC_GC.every(([k]) => !gf[k] || String(r[k]).toLowerCase().includes(gf[k]!.toLowerCase())),
  );
  const ro = ['Suspended', 'Deactivated'].includes(co.status);
  const remove = (id: number, plate: string) => {
    if (ro) return toast('This company is read-only');
    const A = AL.find((a) => a.id === id);
    update((st) => {
      const S = (st.acStore[co.id] = st.acStore[co.id] || emptyStore());
      const c = S.cfg[id];
      if (!c) return;
      c.veh = c.veh.filter((x: string) => x !== plate);
      if (!c.veh.length) {
        delete S.cfg[id];
        delete S.sv[id];
      }
    });
    toast(`${A ? A.n : 'Alert'} removed from ${plate}`);
  };
  return (
    <>
      <div className="bar">
        <BarPick />
        <label className="search">
          <Ic n="search" s={15} />
          <input
            placeholder="Search plate or alert..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <button
          type="button"
          className="cta"
          onClick={() =>
            ro
              ? toast('This company is read-only')
              : setOpen({
                  id: (AL.find((x) => !store.sv[x.id]) || AL[0]).id,
                  view: 'cfg',
                  add: true,
                })
          }
        >
          <Ic n="plus" s={15} />
          Add Alert
        </button>
      </div>
      {ca ? <CoNote s={s} co={co} n={AL.length} /> : null}
      <Kpis
        list={[
          ['Alerts available', AL.length, '#025EFE', 'bell'],
          ['Configured', svIds.length, '#009863', 'check'],
          ['Escalation on', svIds.filter((k) => store.sv[k].on).length, '#F76C09', 'layers'],
          ['Vehicles covered', veh.size, '#005965', 'truck'],
          [
            'Critical alerts',
            AL.filter(
              (a) =>
                (store.sv[a.id] && store.cfg[a.id] ? sevOf(a, store.cfg[a.id]) : a.s) ===
                'Critical',
            ).length,
            '#C3161A',
            'ban',
          ],
        ]}
      />
      <div className="card" style={{ flex: 1 }}>
        <div className="gridwrap">
          <div className="groupbar">
            <Ic n="layers" s={14} />
            Drag a column header here to group rows
          </div>
          <table className="acgt">
            <thead>
              <tr>
                {AC_GC.map(([k, l]) => (
                  <th key={k}>{l}</th>
                ))}
                <th>Actions</th>
              </tr>
              <tr className="acfrow">
                {AC_GC.map(([k, l]) => (
                  <th key={k}>
                    <input
                      className="in"
                      aria-label={'Filter ' + l}
                      value={gf[k] || ''}
                      onChange={(e) => setGf({ ...gf, [k]: e.target.value })}
                    />
                  </th>
                ))}
                <th />
              </tr>
            </thead>
            <tbody id="acbody">
              {rows.length ? (
                rows.map((r: any, i: number) => (
                  <tr key={r.id + r.plate + i}>
                    <td className="key" style={{ textAlign: 'left' }}>
                      {r.plate}
                    </td>
                    <td style={{ textAlign: 'left' }}>
                      <span className="pill neu">{r.name}</span>
                    </td>
                    <td>{r.iv}</td>
                    <td>{r.till}</td>
                    <td>{r.sub}</td>
                    <td title={r.sched}>{r.st}</td>
                    <td title={r.sched}>{r.en}</td>
                    <td>{r.mode}</td>
                    <td>
                      <div className="acts" style={{ justifyContent: 'center' }}>
                        <button
                          type="button"
                          aria-label="View"
                          title="View"
                          onClick={() => setOpen({ id: r.id, view: 'rev', add: false })}
                        >
                          <Ic n="eye" s={15} />
                        </button>
                        <button
                          type="button"
                          aria-label="Edit"
                          title="Edit"
                          onClick={() =>
                            ro
                              ? toast('This company is read-only')
                              : setOpen({ id: r.id, view: 'cfg', add: false })
                          }
                        >
                          <Ic n="edit" s={15} />
                        </button>
                        <button
                          type="button"
                          className="del"
                          aria-label="Delete"
                          title="Remove this vehicle from the alert"
                          onClick={() => remove(r.id, r.plate)}
                        >
                          <Ic n="trash" s={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={AC_GC.length + 1}
                    style={{ textAlign: 'center', color: 'var(--muted)', padding: 30 }}
                  >
                    {all.length
                      ? 'No alert matches these filters'
                      : 'No alerts configured yet. Use Add Alert to set one up.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="pager">
          <span>
            Page <b>1</b> of <b>1</b> · {all.length} total
          </span>
          <span className="sp" />
          <button type="button" className="pg on">
            1
          </button>
        </div>
      </div>
      {open ? (
        <AlertForm
          s={s}
          co={co}
          AL={AL}
          store={store}
          init={open}
          toast={toast}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </>
  );
}

/* ---------------------------------- the form ---------------------------------- */
/** Inside the customer's application: who provides the defaults (the design's cmCoNote and cdCaBanners). */
function CoNote({ s, co, n }: { s: State; co: Company; n: number }) {
  const b = brandOf(s, co);
  const warn = caBanners(s, co, b);
  return (
    <>
      <div className="note cmconote">
        <BrandChip b={b} />
        <span>
          <b>{co.n}</b> · {co.sol.map((k) => solName(s, k)).join(', ')} · {n} alerts available.
          Values marked <span className="cmtag def">Default</span> come from {b.name} and follow its
          updates until you change them.
        </span>
        <span className="sp" />
        <small className="hint">Support: {b.email}</small>
      </div>
      {warn.map((x) => (
        <div className="note warn cmupd" key={x}>
          <Ic n="info" s={14} />
          <span>{x}</span>
        </div>
      ))}
    </>
  );
}

function AlertForm(p: {
  s: State;
  co: Company;
  AL: any[];
  store: Store;
  init: { id: number; view: string; add: boolean };
  toast: (m: string) => void;
  onClose: () => void;
}) {
  const { s, co, AL, store, toast } = p;
  const ca = useCa();
  const goMod = useGoMod();
  const A_ = (id: number) => AL.find((a) => a.id === id);
  const [sel, setSel] = useState<number[]>([p.init.id]);
  const [cur, setCur] = useState(p.init.id);
  const [drafts, setDrafts] = useState<Record<number, any>>({});
  const [view, setView] = useState(p.init.view);
  const [aq, setAq] = useState('');
  const [vq, setVq] = useState('');
  const [fold, setFold] = useState<Record<string, boolean>>({});
  const [dayOpen, setDayOpen] = useState<Record<number, boolean>>({});
  const [tr, setTr] = useState<Record<number, boolean>>({});
  const [st, setSt] = useState<Record<number, string>>({});
  const [errs, setErrs] = useState<Record<number, string>>({});
  const [saving, setSaving] = useState<number | false>(false);
  const [desCf, setDesCf] = useState<number | 'all' | null>(null);
  const [rsCf, setRsCf] = useState(false);
  const [xo, setXo] = useState('');
  const [xf, setXf] = useState<any>({ n: '', e: '', m: '', o: '' });
  const [xmsg, setXmsg] = useState('');
  const [closing, setClosing] = useState(false);
  const tabsRef = useRef<HTMLDivElement>(null);
  const ext = store.ext || [];

  const saved = (id: number) => store.cfg[id] || fresh(A_(id));
  const draft = (id: number) => drafts[id] || clone(saved(id));
  const A = A_(cur);
  const c = draft(cur);
  /** Changes the current alert's draft (the design re-renders after each change). */
  const edit = (fn: (x: any) => void, id = cur) =>
    setDrafts((d) => {
      const x = clone(d[id] || saved(id));
      fn(x);
      return { ...d, [id]: x };
    });
  const dirty = (id: number) => !!drafts[id] && strip(drafts[id]) !== strip(saved(id));
  const done = (id: number) => st[id] === 'ok' && !dirty(id);
  const bad = (id: number) => {
    const x = draft(id);
    return validate(A_(id), { ...x, veh: x.veh.length ? x.veh : ['_'] }, ext, !!tr[id]).cant;
  };
  const vehSets = () => {
    const ls = sel.map((id) => draft(id).veh as string[]);
    const any = new Set(ls.flat());
    const all = new Set([...any].filter((x) => ls.every((l) => l.includes(x))));
    return { any, all };
  };
  const groups = () => {
    const g: Record<string, string[]> = {};
    ((s.rows[co.id] || {}).vehicle || []).forEach((r) => (g[r[0]!] = g[r[0]!] || []).push(r[1]!));
    return g;
  };
  const V = validate(A, c, ext, !!tr[cur]);
  const n = sel.length;
  const nv = vehSets().any.size;
  const allSel = n === AL.length;

  const close = () => {
    setClosing(true);
    setTimeout(p.onClose, 200);
  };
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* fuel thresholds start from the first vehicle's tank (the design's acFuelFill) */
  const FUELMAP: Record<number, [string, (d: any) => any, string?]> = {
    22: ['min_fill', (d) => d.fill],
    23: ['drop_amount', (d) => d.drain],
    24: ['threshold', (d) => d.max, 'L'],
    25: ['threshold', (d) => d.min, '%'],
  };
  const fuelDef = (plate: string) => {
    const v = ((((s.forms[co.id] || {}).vehicle || {})[plate] || {}).v || {}) as any;
    const cap = +(v.f_fuel_tank_capacity || parseFloat((s.fuel[plate] || [])[1] || '') || 0);
    return {
      min: 15,
      drain: cap ? Math.round(cap * 0.08) : 10,
      fill: cap ? Math.round(cap * 0.1) : 10,
      max: (cap ? Math.round(cap * 0.95) : 0) || '',
    };
  };
  const fuelFill = (x: any, force: boolean) => {
    const m = FUELMAP[A.id];
    if (!m || !x.veh.length) return;
    if (!force && x.v[m[0]] !== '' && x.v[m[0]] != null) return;
    x.v[m[0]] = m[1](fuelDef(x.veh[0]));
    if (m[2]) x.v[m[0] + '_u'] = m[2];
    x._fuelFrom = x.veh[0];
    if (x.set) x.set[m[0]] = 1;
  };
  {
    const m = FUELMAP[A.id];
    if (m && c.veh.length && (c.v[m[0]] === '' || c.v[m[0]] == null)) fuelFill(c, false);
  }

  /* ---------- selection ---------- */
  const deselect = (ids: number[]) => {
    setDrafts((d) => {
      const o = { ...d };
      ids.forEach((id) => delete o[id]);
      return o;
    });
    let ns = sel;
    let nc = cur;
    ids.forEach((id) => {
      if (id === nc) {
        const rest = ns.filter((x) => x !== id);
        const k = ns.indexOf(id);
        nc = rest.length ? (rest[k] != null ? rest[k]! : rest[rest.length - 1]!) : nc;
      }
      ns = ns.filter((x) => x !== id);
    });
    setSel(ns.length ? ns : [cur]);
    setCur(ns.length ? nc : cur);
    setDesCf(null);
  };
  const clickPill = (id: number) => {
    setXo('');
    setRsCf(false);
    const on = sel.includes(id);
    if (!on) {
      const vs = [...vehSets().all];
      setSel([...sel, id]);
      setDrafts((d) => {
        const x = clone(d[id] || saved(id));
        x.veh = [...new Set([...x.veh, ...vs])];
        return { ...d, [id]: x };
      });
      setCur(id);
      setView('cfg');
      setDesCf(null);
    } else if (cur !== id) setCur(id);
    else if (sel.length > 1) {
      if (saving === id) return toast(A.n + ' is being saved');
      if (dirty(id)) setDesCf(id);
      else deselect([id]);
    }
  };
  const selectAll = () => {
    const vs = [...vehSets().all];
    if (allSel) {
      const others = sel.filter((id) => id !== cur);
      if (others.some(dirty)) return setDesCf('all');
      return deselect(others);
    }
    const ns = sel.concat(AL.map((a) => a.id).filter((id) => !sel.includes(id)));
    setSel(ns);
    setDrafts((d) => {
      const o = { ...d };
      ns.forEach((id) => {
        const x = clone(o[id] || saved(id));
        x.veh = [...new Set([...x.veh, ...vs])];
        o[id] = x;
      });
      return o;
    });
  };
  const setVeh = (plates: string[], on: boolean) =>
    setDrafts((d) => {
      const o = { ...d };
      sel.forEach((id) => {
        const x = clone(o[id] || saved(id));
        x.veh = on
          ? [...new Set([...x.veh, ...plates])]
          : x.veh.filter((pl: string) => !plates.includes(pl));
        if (!x.veh.length) x._fuelFrom = '';
        o[id] = x;
      });
      return o;
    });

  /* ---------- submit (one alert per request; the design waits ~300 ms like a server) ---------- */
  const submit = () => {
    if (saving) return;
    const id = cur;
    setDesCf(null);
    setRsCf(false);
    setTr({ ...tr, [id]: true });
    setErrs({ ...errs, [id]: '' });
    const v = validate(A, c, ext, true);
    if (v.cant) {
      setSt({ ...st, [id]: 'err' });
      setView(v.sch.n || v.nf || tillCheck(c, true) || v.vehErr ? 'cfg' : 'rev');
      toast('Fix the highlighted items in ' + A.n);
      return;
    }
    setSaving(id);
    setTimeout(() => {
      const x = clone(c);
      if (x.sev || x.esc.pri) x.esc.pri = priOf(A, x);
      if (/^One /.test(x.com.till || '') && !x.com.tillAt) x.com.tillAt = Date.now();
      if (x.com.sched) Object.values(x.com.sched).forEach((l: any) => sortSl(l));
      const when = (() => {
        const d = new Date();
        return (
          String(d.getDate()).padStart(2, '0') +
          ' ' +
          d.toLocaleString('en-GB', { month: 'short' }) +
          ' ' +
          d.getFullYear()
        );
      })();
      update((stt) => {
        const S = (stt.acStore[co.id] = stt.acStore[co.id] || emptyStore());
        S.cfg[id] = x;
        S.sv[id] = {
          on: x.esc.on && x.esc.lv.some((L: any) => L.en),
          n: x.esc.lv.filter((L: any) => L.en).length,
          mod: when,
          ver: ((S.sv[id] || {}).ver || 0) + 1,
        };
        const cc = coById(stt, co.id)!;
        x.prov = x.prov || { by: 'Partner (platform staff)', at: Date.now() };
        auditLine(stt, cc.n, A.n + ' saved in company context · ' + fmtNow());
      });
      setDrafts((d) => {
        const o = { ...d };
        delete o[id];
        return o;
      });
      setSaving(false);
      setSt((o) => ({ ...o, [id]: 'ok' }));
      const nvh = c.veh.length;
      if (sel.length === 1) {
        p.onClose();
        toast(`${A.n} saved for ${nvh} vehicle${nvh === 1 ? '' : 's'}`);
        return;
      }
      const k = sel.indexOf(id);
      let nx: number | null = null;
      for (let qq = 1; qq <= sel.length; qq++) {
        const y = sel[(k + qq) % sel.length]!;
        if (y !== id && !(st[y] === 'ok' && !dirty(y))) {
          nx = y;
          break;
        }
      }
      if (nx != null) {
        setCur(nx);
        setView('cfg');
        toast(`${A.n} saved · next: ${A_(nx).n}`);
      } else toast('All selected alerts have been configured successfully.');
    }, 300);
  };

  /* ---------- the right column: Settings ---------- */
  const field = (f: any) => {
    const v = c.v[f.k];
    const err = V.fe[f.k];
    const dis = !!f.lock;
    const setF = (k: string, val: any) =>
      edit((x) => {
        if (x.set && !/_u$/.test(k)) x.set[k] = 1;
        x.v[k] = val;
        if (FUELMAP[A.id] && k === FUELMAP[A.id]![0]) x._fuelFrom = x.veh[0];
      });
    let ctl: React.ReactNode;
    if (f.c === 'num' || f.c === 'dur')
      ctl = (
        <>
          <input
            className="in"
            type="number"
            data-num=""
            aria-label={f.l}
            placeholder={f.ph || 'Value'}
            value={v == null ? '' : v}
            disabled={dis}
            onChange={(e) => setF(f.k, e.target.value === '' ? '' : +e.target.value)}
          />
          {f.u === 'L or %' ? (
            <select
              className="in acunit"
              aria-label="Unit"
              value={c.v[f.k + '_u'] || 'L'}
              disabled={dis}
              onChange={(e) => setF(f.k + '_u', e.target.value)}
            >
              {['L', '%'].map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
          ) : (
            <span className="acu">{AC_UNIT[f.u] || f.u || ''}</span>
          )}
        </>
      );
    else if (f.c === 'sel')
      ctl = (
        <select
          className="in"
          aria-label={f.l}
          value={v}
          disabled={dis}
          onChange={(e) => setF(f.k, e.target.value)}
        >
          {f.o.map((o: string) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      );
    else if (f.c === 'multi')
      ctl = f.o.map((o: string) => (
        <button
          type="button"
          key={o}
          className={'acday' + ((v || []).includes(o) ? ' on' : '')}
          disabled={dis}
          onClick={() =>
            setF(
              f.k,
              (v || []).includes(o) ? (v || []).filter((x: string) => x !== o) : [...(v || []), o],
            )
          }
        >
          {o}
        </button>
      ));
    else if (f.c === 'info')
      ctl = (
        <span
          className="acro"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            minHeight: 32,
            padding: '0 12px',
            borderRadius: 8,
            background: '#F2F4F6',
            color: '#011D32',
            fontWeight: 600,
          }}
        >
          {v || f.d}
        </span>
      );
    else if (f.c === 'tog') {
      const on = v == null ? f.d : v;
      ctl = (
        <>
          <button
            type="button"
            className={'switch' + (on ? ' on' : '')}
            aria-label={f.l}
            aria-pressed={on ? 'true' : 'false'}
            disabled={dis}
            onClick={() => setF(f.k, !on)}
          />
          <span className="acu">{on ? 'Enabled' : 'Disabled'}</span>
        </>
      );
    } else if (f.c === 'time')
      ctl = (
        <input
          className="in actime"
          type="time"
          aria-label={f.l}
          value={v || f.d || ''}
          disabled={dis}
          onChange={(e) => setF(f.k, e.target.value)}
        />
      );
    else if (f.c === 'date')
      ctl = (
        <input
          className="in"
          type="date"
          aria-label={f.l}
          value={v || ''}
          style={{ width: 150 }}
          disabled={dis}
          onChange={(e) => setF(f.k, e.target.value)}
        />
      );
    const reset = () =>
      edit((x) => {
        x.v[f.k] = clone(f.d);
        if (!x.set) {
          x.set = {};
          A.f.forEach((y: any) => y.k !== f.k && (x.set[y.k] = 1));
        } else delete x.set[f.k];
      });
    const tag = f.src ? (
      f.lock ? (
        <span className="cmtag lock" title={f.src}>
          <Ic n="lock" s={10} />
          {lockTxt(f.lockBy)}
        </span>
      ) : !c.set ? (
        <>
          <span className="cmtag" title="Kept unchanged when the alert master was introduced">
            Company value
          </span>
          {JSON.stringify(c.v[f.k]) !== JSON.stringify(f.d) && f.c !== 'tog' ? (
            <button type="button" className="aclink" onClick={reset}>
              Use default ({String(f.d)})
            </button>
          ) : null}
        </>
      ) : c.set[f.k] ? (
        <>
          <span className="cmtag chg">Changed</span>
          <button type="button" className="aclink" onClick={reset}>
            Reset to default
          </button>
        </>
      ) : (
        <span className="cmtag def">Default · {srcTxt(f.src)}</span>
      )
    ) : null;
    return (
      <div className={'acrow' + (err ? ' err' : '')} key={f.k}>
        <div>
          <b>
            {f.l}
            {f.m ? (
              <>
                {' '}
                <span className="req">*</span>
              </>
            ) : null}
          </b>
          {f.h ? <i>{f.h}</i> : null}
          {err ? <em>{err}</em> : null}
        </div>
        <div className="acc">
          {ctl}
          {tag}
        </div>
      </div>
    );
  };
  const row = (l: string, h: string, ctl: React.ReactNode) => (
    <div className="acrow" key={l}>
      <div>
        <b>{l}</b>
        {h ? <i>{h}</i> : null}
      </div>
      <div className="acc">{ctl}</div>
    </div>
  );
  const tillCtl = () => {
    const t = c.com.till || 'Forever';
    const optsT = AC_TILL.concat(AC_TILL.includes(t) ? [] : [t]);
    const err = V.tillErr;
    let note: React.ReactNode = null;
    if (t === 'One Week' || t === 'One Month')
      note = (
        <span className="actilln">
          Active until <b>{fmtD(tillEnd(c)!, true)}</b>
          {c.com.tillAt ? '' : ' (counted from when you save)'}
        </span>
      );
    else if (t !== 'Forever' && t !== 'Custom Date Range')
      note = <span className="actilln">Saved earlier as {t} from the last change</span>;
    return (
      <div className="actill">
        <select
          className="in"
          aria-label="Effective till"
          value={t}
          onChange={(e) =>
            edit((x) => {
              x.com.till = e.target.value;
              if (/^One /.test(e.target.value)) x.com.tillAt = Date.now();
            })
          }
        >
          {optsT.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
        {note}
        {t === 'Custom Date Range' ? (
          <>
            <div className="actillr">
              <label>
                <span>Start Date</span>
                <input
                  className="in"
                  type="date"
                  aria-label="Effective start date"
                  value={c.com.tillS || ''}
                  aria-invalid={err ? 'true' : undefined}
                  onChange={(e) => edit((x) => (x.com.tillS = e.target.value))}
                />
              </label>
              <label>
                <span>End Date</span>
                <input
                  className="in"
                  type="date"
                  aria-label="Effective end date"
                  min={c.com.tillS || ''}
                  value={c.com.tillE || ''}
                  aria-invalid={err ? 'true' : undefined}
                  onChange={(e) => edit((x) => (x.com.tillE = e.target.value))}
                />
              </label>
            </div>
            {c.com.tillS && c.com.tillE && !err ? (
              <span className="actilln">
                Active{' '}
                <b>
                  {fmtYmd(c.com.tillS)} – {fmtYmd(c.com.tillE)}
                </b>
              </span>
            ) : null}
            {err ? <em className="acdwe">{err}</em> : null}
          </>
        ) : null}
      </div>
    );
  };
  const period = () => {
    if (A.always)
      return (
        <div className="acwhen-safe" role="note">
          <Ic n="info" s={14} />
          <span>
            <b>Always notifies immediately</b> · safety alert. A notification schedule is not
            available for this alert.
          </span>
        </div>
      );
    const e: any = V.sch ? V.sch.err : {};
    const sl = slotsOf(c);
    const toggleDay = (k: number) =>
      edit((x) => {
        x.com.days[k] = x.com.days[k] ? 0 : 1;
        if (x.com.days[k] && A.id !== 4) {
          const sc = schedW(x);
          if (!(sc[k] || []).length) sc[k] = [{ s: '00:00', e: '23:59' }];
          setDayOpen((o) => ({ ...o, [k]: true }));
        }
        syncSE(x);
      });
    const chips = (
      <>
        <div className="acdaybox">
          {c.com.days.some(Boolean) ? (
            c.com.days.map((dd: number, k: number) =>
              dd ? (
                <button
                  type="button"
                  key={k}
                  className="acdchip"
                  aria-label={'Remove ' + AC_DNF[k]}
                  onClick={() => toggleDay(k)}
                >
                  × {AC_DNF[k]}
                </button>
              ) : null,
            )
          ) : (
            <span className="hint">No days selected</span>
          )}
        </div>
        {c.com.days.some((x: number) => !x) ? (
          <div className="acdadd">
            {c.com.days.map((dd: number, k: number) =>
              dd ? null : (
                <button
                  type="button"
                  key={k}
                  className="acdadd1"
                  aria-label={'Add ' + AC_DNF[k]}
                  onClick={() => toggleDay(k)}
                >
                  + {AC_DN[k]}
                </button>
              ),
            )}
          </div>
        ) : null}
        {e.none ? <em className="acdwe">{e.none}</em> : null}
      </>
    );
    if (A.id === 4) return <div className="acper">{chips}</div>;
    const w = whenOf(c);
    const crit = sevOf(A, c) === 'Critical';
    const seg = (
      <div className="acwhen" role="radiogroup" aria-label="When to notify">
        {(
          [
            ['always', 'Always'],
            ['schedule', 'Only during a schedule'],
          ] as const
        ).map(([k, t]) => (
          <button
            type="button"
            role="radio"
            key={k}
            aria-checked={w === k}
            className={'acwhenb' + (w === k ? ' on' : '')}
            onClick={() =>
              edit((x) => {
                x.com.when = k;
                if (k === 'schedule') {
                  schedW(x);
                  syncSE(x);
                }
              })
            }
          >
            {t}
          </button>
        ))}
      </div>
    );
    if (w === 'always')
      return (
        <div className="acper">
          {seg}
          <span className="actilln">Notifications are sent whenever the alert occurs.</span>
        </div>
      );
    const quiet = (m: string) => !tr[cur] && /required/.test(m);
    return (
      <div className="acper">
        {seg}
        {crit ? (
          <div className="acwhen-note">
            <Ic n="info" s={13} />
            <span>
              This alert is <b>Critical</b>, so it still notifies immediately. The schedule below is
              kept and applies again if severity is lowered.
            </span>
          </div>
        ) : null}
        {chips}
        <div className="acdwl">
          {c.com.days.map((dd: number, k: number) => {
            if (!dd) return null;
            const l = sl[k] || [];
            const er = e[k];
            const shown = er && (er.day || er.slots.some((m: string) => m && !quiet(m)));
            const opn = dayOpen[k] || (tr[cur] && er);
            const sum =
              sortSl(l.filter((x) => x.s && x.e).map((x) => ({ ...x })))
                .map((x: any) => t12(x.s) + ' – ' + t12(x.e))
                .join(', ') || 'No time slot set';
            return (
              <div className={'acdw' + (opn ? ' open' : '') + (shown ? ' bad' : '')} key={k}>
                <button
                  type="button"
                  className="acdwh"
                  aria-expanded={opn ? 'true' : 'false'}
                  aria-label={`${AC_DNF[k]}, ${l.length} time slot${l.length === 1 ? '' : 's'}${shown ? ', needs attention' : ''}`}
                  onClick={() => setDayOpen({ ...dayOpen, [k]: !dayOpen[k] })}
                >
                  <span className="acdwn">{AC_DNF[k]}</span>
                  <span className="acdwc">
                    {l.length} time slot{l.length === 1 ? '' : 's'}
                  </span>
                  <span className="acdws" title={sum}>
                    {sum}
                  </span>
                  {shown ? (
                    <span className="acdwx" aria-hidden="true">
                      !
                    </span>
                  ) : null}
                  <span className="acdwv">
                    <Ic n="chev" s={12} />
                  </span>
                </button>
                {opn ? (
                  <div className="acdwb">
                    {l.map((x, qq) => {
                      const m = er && er.slots[qq];
                      const sh = m && !quiet(m);
                      return (
                        <div className={'acslot' + (sh ? ' err' : '')} key={qq}>
                          {(['s', 'e'] as const).map((f, fi) => (
                            <span key={f} style={{ display: 'contents' }}>
                              {fi ? <span className="acu">to</span> : null}
                              <input
                                className="in actime"
                                type="time"
                                aria-label={`${AC_DNF[k]} slot ${qq + 1} ${f === 's' ? 'start' : 'end'} time`}
                                value={x[f] || ''}
                                onChange={(ev) =>
                                  edit((y) => {
                                    const sc = schedW(y);
                                    const ll = sc[k] || (sc[k] = []);
                                    if (ll[qq]) ll[qq][f] = ev.target.value;
                                    syncSE(y);
                                  })
                                }
                              />
                            </span>
                          ))}
                          <button
                            type="button"
                            className="acslx"
                            aria-label={`Delete ${AC_DNF[k]} slot ${qq + 1}`}
                            title="Delete time slot"
                            onClick={() =>
                              edit((y) => {
                                (schedW(y)[k] || []).splice(qq, 1);
                                syncSE(y);
                              })
                            }
                          >
                            <Ic n="trash" s={14} />
                          </button>
                          {sh ? <em>{m}</em> : null}
                        </div>
                      );
                    })}
                    {er && er.day ? (
                      <em className="acdwe">
                        {er.day}{' '}
                        <button type="button" className="acdwrm" onClick={() => toggleDay(k)}>
                          Remove {AC_DNF[k]}
                        </button>
                      </em>
                    ) : null}
                    <button
                      type="button"
                      className="acsladd"
                      onClick={() => {
                        edit((y) => {
                          const sc = schedW(y);
                          (sc[k] = sc[k] || []).push({ s: '', e: '' });
                        });
                        setDayOpen({ ...dayOpen, [k]: true });
                      }}
                    >
                      + Add Time Slot
                    </button>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    );
  };
  const used = new Set(c.rc.map((r: any) => r.id));
  const saveExt = () => {
    const x = xf;
    const mm = x.m.replace(/[\s-]/g, '');
    const okE = /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(x.e);
    const okM = /^\+[1-9]\d{7,14}$/.test(mm);
    const dup = pool(ext).some(
      (q2) =>
        q2.id !== x.id &&
        ((x.e && q2.e && q2.e.toLowerCase() === x.e.toLowerCase()) ||
          (mm && q2.m && q2.m.replace(/[\s-]/g, '') === mm)),
    );
    const msg = !x.n
      ? 'Name is required.'
      : !x.e && !x.m
        ? 'Enter an email or a mobile number.'
        : x.e && !okE
          ? 'Enter a valid email address.'
          : x.m && !okM
            ? 'Mobile must start with the country code, e.g. +919840012345.'
            : dup
              ? 'This contact already exists (same email or mobile).'
              : '';
    setXmsg(msg);
    if (msg) return;
    let newId = '';
    update((stt) => {
      const S = (stt.acStore[co.id] = stt.acStore[co.id] || emptyStore());
      if (x.id)
        S.ext = S.ext.map((y: any) =>
          y.id === x.id
            ? {
                ...y,
                n: x.n,
                e: x.e,
                m: mm,
                o: x.o,
                r: x.o || 'External',
                v: y.e === x.e && y.m === mm ? y.v : false,
              }
            : y,
        );
      else {
        newId = 'x' + (1 + Math.max(0, ...S.ext.map((y: any) => +y.id.slice(1) || 0)));
        S.ext.push({
          id: newId,
          n: x.n,
          r: x.o || 'External',
          o: x.o,
          k: 'external',
          e: x.e,
          m: mm,
          a: 1,
          v: false,
        });
      }
    });
    if (!x.id)
      edit((y) =>
        y.rc.push({
          id: newId || 'x' + (ext.length + 1),
          ch: defCh({ k: 'external', e: x.e, m: mm }),
        }),
      );
    setXo('');
    toast(x.id ? 'Contact updated' : `${x.n} added as an external contact`);
  };
  const setExt = (fn: (l: any[]) => any[]) =>
    update((stt) => {
      const S = (stt.acStore[co.id] = stt.acStore[co.id] || emptyStore());
      S.ext = fn(S.ext);
    });
  const escS = c.esc.on ? (
    <span className="pill ok">{c.esc.lv.filter((L: any) => L.en).length} levels · On</span>
  ) : (
    <span className="pill neu">Off</span>
  );
  const fm = FUELMAP[A.id];
  const cfgView = (
    <div className="accfg acdet">
      <div className="achd">
        <Tile n={A.n} s={26} />
        <b>{A.n}</b>
        <span className="acsubw">
          <button
            type="button"
            className={'switch' + (c.com.sub ? ' on' : '')}
            aria-pressed={c.com.sub ? 'true' : 'false'}
            aria-label={A.n + ' alert on or off'}
            title={
              c.com.sub
                ? 'Alert is active · click to turn off'
                : 'Alert is inactive · click to turn on'
            }
            onClick={() => edit((x) => (x.com.sub = !x.com.sub))}
          />
          <span className="acsubl">{c.com.sub ? 'On' : 'Off'}</span>
        </span>
        <label className={'acsev acsev-' + sevOf(A, c)}>
          <span>Severity:</span>
          <select
            aria-label="Severity"
            value={sevOf(A, c)}
            disabled={A.sevLock}
            title={A.sevLock ? lockTxt(A.sevBy) : undefined}
            onChange={(e) => edit((x) => (x.sev = e.target.value))}
          >
            {AC_SEVS.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </label>
        <span className="pill neu">{A.cl}</span>
      </div>
      {A.desc ? (
        <div className="acdesc" title={A.desc}>
          {A.desc}
        </div>
      ) : null}
      {fm ? (
        <div className="acnote">
          <Ic n="fuel" s={14} />
          <span style={{ flex: 1 }}>
            {c.veh.length ? (
              <>
                Suggested from the tank size and fuel history of <b>{c._fuelFrom || c.veh[0]}</b>
                {c.veh.length > 1 ? ' (first selected vehicle)' : ''}. Change the value to set your
                own.
              </>
            ) : (
              'Pick a vehicle and a suggested threshold fills in.'
            )}
          </span>
          {c.veh.length ? (
            <button
              type="button"
              className="aclink"
              onClick={() => {
                edit((x) => fuelFill(x, true));
                toast('Threshold reset to the suggested value');
              }}
            >
              Use suggested value
            </button>
          ) : null}
        </div>
      ) : null}
      {A.f.map(field)}
      {A.noig
        ? null
        : row(
            igL(A)[0]!,
            'Ignore repeat triggers within this window.',
            <>
              <input
                className="in"
                type="number"
                min={0}
                aria-label={igL(A)[0]}
                value={c.com.ig}
                onChange={(e) =>
                  edit((x) => (x.com.ig = e.target.value === '' ? '' : +e.target.value))
                }
              />
              <span className="acu">{igL(A)[1]}</span>
            </>,
          )}
      {A.noiv
        ? null
        : row(
            'Interval',
            'The system checks every X minutes to see if the condition still holds and triggers alerts accordingly.',
            <>
              <input
                className="in"
                type="number"
                min={1}
                aria-label="Interval"
                value={ivOf(c)}
                onChange={(e) =>
                  edit((x) => (x.com.iv = e.target.value === '' ? '' : +e.target.value))
                }
              />
              <select
                className="in"
                aria-label="Interval unit"
                value={c.com.ivu || 'Minutes'}
                onChange={(e) => edit((x) => (x.com.ivu = e.target.value))}
              >
                {['Minutes', 'Hours'].map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            </>,
          )}
      {row('Effective till', 'How long should this alert remain active.', tillCtl())}
      {row(
        'Notification period',
        A.always
          ? 'Safety alerts always notify immediately.'
          : A.id === 4
            ? 'Days on which this alert is active.'
            : 'Always, or only during the days and time slots you set. The alert is always recorded; only notifications wait.',
        period(),
      )}
      {row(
        'Notification mode',
        'How you want to be notified.',
        <div className="checks">
          {(A.bz ? ['pu', 'em', 'sm', 'bz'] : ['pu', 'em', 'sm']).map((k) => (
            <label key={k}>
              <input
                type="checkbox"
                checked={!!c.com.mode[k]}
                disabled={A.cap && A.cap.ch && !A.cap.ch[k]}
                title={
                  A.cap && A.cap.ch && !A.cap.ch[k] ? 'Not available for this alert' : undefined
                }
                onChange={(e) => edit((x) => (x.com.mode[k] = e.target.checked ? 1 : 0))}
              />
              {AC_CH[k]}
            </label>
          ))}
        </div>,
      )}
      {A.cap && A.cap.tkSup === false
        ? null
        : row(
            'Ticket Management',
            A.tkLock
              ? 'Whether each incident opens a ticket in Ticket Management. Set for this alert by ' +
                  (A.tkBy === 'lock' ? 'the platform.' : 'your provider.')
              : 'Open a ticket in Ticket Management for each incident.',
            <>
              <button
                type="button"
                className={'switch' + (tkOn(A, c) ? ' on' : '')}
                aria-pressed={tkOn(A, c)}
                aria-label="Ticket Management"
                disabled={A.tkLock}
                onClick={() => !A.tkLock && edit((x) => (x.tk = !tkOn(A, x)))}
              />
              <span className="acu">{tkOn(A, c) ? 'Yes' : 'No'}</span>
              {A.tkLock ? (
                <span className="cmtag lock">
                  <Ic n="lock" s={10} />
                  {lockTxt(A.tkBy)}
                </span>
              ) : c.tk != null && !!c.tk !== !!(A.tk && A.tk.v) ? (
                <>
                  <span className="cmtag chg">Changed</span>
                  <button type="button" className="aclink" onClick={() => edit((x) => delete x.tk)}>
                    Reset to default
                  </button>
                </>
              ) : (
                <span className="cmtag def">Default · {srcTxt(A.tk && A.tk.src)}</span>
              )}
            </>,
          )}
      {needRc(c) ? (
        <section className="sec acrcin">
          <h4>
            <Ic n="users" s={16} />
            Initial notification recipients ({c.rc.length})
            <span className="hint" style={{ marginLeft: 'auto', fontWeight: 500 }}>
              Who gets the first alert, and by which channel. Contact details come from the
              directory.
            </span>
          </h4>
          {c.rc.map((r: any, j: number) => {
            const pp = person(ext, r.id);
            const cp: any = capOf(pp);
            return (
              <div className="acrr" key={r.id + j}>
                <div className="acwho">
                  <b>{pp.n}</b> <span className="pill neu">{pp.k}</span>
                  {pp.k === 'external' && !pp.v ? (
                    <>
                      {' '}
                      <span className="pill warn">unverified</span>
                    </>
                  ) : null}
                  <small>
                    {pp.r || '—'} · {pp.e || 'no email'} · {pp.m || 'no mobile'}
                  </small>
                </div>
                <div className="checks">
                  {['pu', 'em', 'sm'].map((k) => (
                    <label className={cp[k] ? '' : 'off'} key={k}>
                      <input
                        type="checkbox"
                        checked={!!r.ch[k]}
                        disabled={!cp[k]}
                        onChange={(e) => edit((x) => (x.rc[j].ch[k] = e.target.checked ? 1 : 0))}
                      />
                      {AC_CH[k]}
                    </label>
                  ))}
                </div>
                <button
                  type="button"
                  className="acx"
                  aria-label={'Remove ' + pp.n}
                  onClick={() => edit((x) => x.rc.splice(j, 1))}
                >
                  <Ic n="close" s={13} />
                </button>
              </div>
            );
          })}
          {V.recErr.map((e2: string) => (
            <div className="acerr" key={e2}>
              {e2}
            </div>
          ))}
          <div className="acadd">
            <PhSelect
              className="in"
              value=""
              onChange={(v) => v && edit((x) => x.rc.push({ id: v, ch: defCh(person(ext, v)) }))}
              empty="Add from directory…"
              ariaLabel="Add from directory"
              style={{ width: 280 }}
              opts={pool(ext)
                .filter((q2) => q2.a && !used.has(q2.id))
                .map((q2): [string, string] => [q2.id, q2.n + ' · ' + (q2.r || q2.k)])}
            />
            <button
              type="button"
              className="acb"
              onClick={() => {
                setXo('new');
                setXf({ n: '', e: '', m: '', o: '' });
                setXmsg('');
              }}
            >
              + New external contact
            </button>
          </div>
          {xo ? (
            <div className="acxf">
              {(
                [
                  ['n', 'Name *', 'Name'],
                  ['e', 'Email', 'Email'],
                  ['m', 'Mobile with country code, +91…', 'Mobile'],
                  ['o', 'Organisation', 'Organisation'],
                ] as const
              ).map(([k, ph, al]) => (
                <input
                  key={k}
                  className="in"
                  placeholder={ph}
                  aria-label={al}
                  value={xf[k]}
                  onChange={(e) => setXf({ ...xf, [k]: e.target.value })}
                />
              ))}
              <div className="acxb">
                <span className="hint" style={{ flex: 1 }}>
                  {xmsg ? (
                    <span style={{ color: 'var(--danger)' }}>{xmsg}</span>
                  ) : (
                    'External contacts get email or SMS only. They are marked unverified until reachability is confirmed.'
                  )}
                </span>
                <button type="button" className="acb" onClick={() => setXo('')}>
                  Cancel
                </button>
                <button type="button" className="addrow" onClick={saveExt}>
                  {xf.id ? 'Save changes' : 'Add contact'}
                </button>
              </div>
            </div>
          ) : null}
          {ext.length ? (
            <>
              <div className="ack">External contacts ({ext.length})</div>
              {ext.map((x: any) => (
                <div className="acrr" key={x.id}>
                  <div className="acwho">
                    <b>{x.n}</b>{' '}
                    <span className={'pill ' + (x.v ? 'ok' : 'warn')}>
                      {x.v ? 'verified' : 'unverified'}
                    </span>
                    <small>
                      {x.r} · {x.e || 'no email'} · {x.m || 'no mobile'}
                    </small>
                  </div>
                  <button
                    type="button"
                    className="acb"
                    onClick={() =>
                      setExt((l) => l.map((y) => (y.id === x.id ? { ...y, v: !y.v } : y)))
                    }
                  >
                    {x.v ? 'Unverify' : 'Mark verified'}
                  </button>
                  <button
                    type="button"
                    className="acb"
                    onClick={() => {
                      setXo('edit');
                      setXf({ id: x.id, n: x.n, e: x.e, m: x.m, o: x.o || '' });
                      setXmsg('');
                    }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="acx"
                    aria-label={'Delete ' + x.n}
                    onClick={() => {
                      setExt((l) => l.filter((y) => y.id !== x.id));
                      setDrafts((d) => {
                        const o: any = {};
                        Object.entries(d).forEach(([k, y]: [string, any]) => {
                          const z = clone(y);
                          z.rc = z.rc.filter((r: any) => r.id !== x.id);
                          z.esc.lv.forEach(
                            (L: any) => (L.rc = L.rc.filter((r: string) => r !== x.id)),
                          );
                          o[k] = z;
                        });
                        return o;
                      });
                    }}
                  >
                    <Ic n="trash" s={13} />
                  </button>
                </div>
              ))}
            </>
          ) : null}
        </section>
      ) : null}
      {A.cap && A.cap.esc === false
        ? row(
            'Escalation',
            'Who is notified next if this alert is not handled.',
            <span className="hint">Not available for this alert</span>,
          )
        : row(
            'Escalation',
            'Who is notified next if this alert is not handled.',
            <>
              {escS}
              <button
                type="button"
                className="acb go"
                onClick={() => {
                  edit((x) => (x._escShow = true));
                  setView('esc');
                }}
              >
                {c._escShow || c.esc.on ? 'Open escalation →' : 'Configure escalation →'}
              </button>
            </>,
          )}
    </div>
  );

  /* ---------- tabs bar for several selected alerts, confirmations, messages ---------- */
  const tabsBar = (
    <>
      {n > 1 ? (
        <div className="acatbar">
          <div className="acathd">
            <span>
              Selected Alerts: <b>{n}</b> · Submitted <b>{sel.filter(done).length}</b> of {n}
            </span>
            {n > 6 ? (
              <label className="acatjump">
                <span className="sr">Jump to alert</span>
                <select
                  aria-label="Jump to alert"
                  value={cur}
                  onChange={(e) => (setCur(+e.target.value), setRsCf(false))}
                >
                  {sel.map((id) => (
                    <option value={id} key={id}>
                      {A_(id).n}
                      {st[id] === 'err' || bad(id)
                        ? ' (!)'
                        : done(id)
                          ? ' ✓'
                          : dirty(id)
                            ? ' •'
                            : ''}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
          </div>
          <div className="acatrow">
            <button
              type="button"
              className="acatsc"
              aria-label="Scroll alert tabs left"
              onClick={() =>
                tabsRef.current?.scrollBy({
                  left: -Math.max(160, (tabsRef.current?.clientWidth || 0) * 0.7),
                  behavior: 'smooth',
                })
              }
            >
              <Ic n="chev" s={13} />
            </button>
            <div
              className="acats"
              role="tablist"
              aria-label="Selected alerts"
              id="acats"
              ref={tabsRef}
            >
              {sel.map((id) => {
                const a = A_(id);
                const on = id === cur;
                const dy = dirty(id);
                const ok = st[id] === 'ok' && !dy;
                const bd = st[id] === 'err' || bad(id);
                const sv = saving === id;
                const l = look(a.n);
                return (
                  <button
                    type="button"
                    role="tab"
                    key={id}
                    className={'acatab' + (on ? ' on' : '') + (bd ? ' acinv' : '')}
                    aria-selected={on}
                    title={`${a.n} · ${sv ? 'Saving…' : ok ? 'Submitted' : bd ? 'Needs attention' : dy ? 'Unsaved changes' : 'Not submitted'}`}
                    onClick={() => (setCur(id), setRsCf(false))}
                  >
                    <span
                      className="acatd"
                      style={{ background: pal(l[0])[0] }}
                      aria-hidden="true"
                    />
                    <span className="acatn">{a.n}</span>
                    {sv ? (
                      <span className="acspin sm" aria-label="saving" />
                    ) : bd ? (
                      <span className="acatw" aria-label="needs attention">
                        !
                      </span>
                    ) : ok ? (
                      <span className="acatok" aria-label="submitted">
                        ✓
                      </span>
                    ) : dy ? (
                      <span className="acatm" aria-label="unsaved changes" />
                    ) : null}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              className="acatsc r"
              aria-label="Scroll alert tabs right"
              onClick={() =>
                tabsRef.current?.scrollBy({
                  left: Math.max(160, (tabsRef.current?.clientWidth || 0) * 0.7),
                  behavior: 'smooth',
                })
              }
            >
              <Ic n="chev" s={13} />
            </button>
          </div>
        </div>
      ) : null}
      {desCf != null ? (
        <div className="acconf" role="alertdialog" aria-label="Discard unsaved changes">
          {(() => {
            const ids = desCf === 'all' ? sel.filter((id) => id !== cur && dirty(id)) : [desCf];
            return (
              <span>
                <b>{ids.map((id) => A_(id).n).join(', ')}</b> {ids.length === 1 ? 'has' : 'have'}{' '}
                unsaved changes. Deselect and discard {ids.length === 1 ? 'them' : 'these changes'}?
              </span>
            );
          })()}
          <button
            type="button"
            className="acconfok"
            onClick={() => deselect(desCf === 'all' ? sel.filter((id) => id !== cur) : [desCf])}
          >
            Discard &amp; deselect
          </button>
          <button type="button" className="acconfno" onClick={() => setDesCf(null)}>
            Keep
          </button>
        </div>
      ) : null}
      {rsCf ? (
        <div className="acconf" role="alertdialog" aria-label="Reset alert">
          <span>
            Reset <b>{A.n}</b> to its last saved settings? Other selected alerts keep their changes.
          </span>
          <button
            type="button"
            className="acconfok"
            onClick={() => {
              const v = c.veh.slice();
              setDrafts((d) => {
                const o = { ...d };
                const x = clone(saved(cur));
                x.veh = v;
                o[cur] = x;
                return o;
              });
              setRsCf(false);
              if (st[cur] === 'err') setSt((o) => ({ ...o, [cur]: '' }));
              setErrs({ ...errs, [cur]: '' });
              setTr({ ...tr, [cur]: false });
              toast(A.n + ' reset');
            }}
          >
            Reset
          </button>
          <button type="button" className="acconfno" onClick={() => setRsCf(false)}>
            Cancel
          </button>
        </div>
      ) : null}
      {errs[cur] ? (
        <div className="acvbar" role="alert">
          <Ic n="info" s={14} />
          <span>
            Could not save <b>{A.n}</b>: {errs[cur]} Fix anything needed and submit again.
          </span>
        </div>
      ) : tr[cur] && V.cant ? (
        <div className="acvbar" role="alert">
          <Ic n="info" s={14} />
          <span>
            Fix the highlighted fields in <b>{A.n}</b> before submitting.
          </span>
        </div>
      ) : null}
      {sel.length > 1 && sel.every(done) ? (
        <div className="acdone" role="status">
          <Ic n="check" s={15} />
          <span>All selected alerts have been configured successfully.</span>
          <button type="button" className="acdonebtn" onClick={close}>
            Done
          </button>
        </div>
      ) : null}
    </>
  );

  const VS = vehSets();
  const right =
    view === 'esc' ? (
      <AlertEscalation A={A} c={c} V={V} ext={ext} edit={edit} goTo={setView} />
    ) : view === 'rev' ? (
      <AlertReview A={A} c={c} V={V} ext={ext} goTo={setView} />
    ) : (
      cfgView
    );
  const tabs = [
    ['cfg', 'Settings'],
    ...(A.cap && A.cap.esc === false ? [] : [['esc', 'Escalation']]),
    ['rev', 'Review'],
  ];
  return (
    <>
      <div className={'acscrim acfade' + (closing ? ' acfadeout' : '')} onClick={close} />
      <section
        className={'acmodal' + (closing ? ' acout' : ' acin')}
        role="dialog"
        aria-modal="true"
        aria-label={p.init.add ? 'Add Alert' : 'Configure Alert'}
      >
        <div className="acmh">
          <span className="acmicon">
            <Ic n={p.init.add ? 'plus' : 'bell'} s={20} />
          </span>
          <div className="acmt">
            <h2>{p.init.add ? 'Add Alert' : 'Configure Alert'}</h2>
            <small className="acsub">
              {n} alert name{n === 1 ? '' : 's'} · {nv} vehicle{nv === 1 ? '' : 's'} selected
            </small>
          </div>
          <span className="sp" />
          <button type="button" className="acmx" aria-label="Close" onClick={close}>
            <Ic n="close" s={15} />
          </button>
        </div>
        <div className="acmb">
          <div className="acmcol">
            <h4>
              <Ic n="bell" s={16} />
              Alerts
            </h4>
            <label className="search">
              <Ic n="search" s={14} />
              <input
                placeholder="Search Alert Name"
                aria-label="Search alert name"
                value={aq}
                onChange={(e) => setAq(e.target.value)}
              />
            </label>
            <div className="acselrow">
              <button
                type="button"
                className={'acselbox' + (allSel ? ' on' : ' mix')}
                aria-label={allSel ? 'Clear all alerts' : 'Select all alerts'}
                onClick={selectAll}
              >
                <span className="acbx">{allSel ? '✓' : '–'}</span>
                {n} / {AL.length}
              </button>
              <button type="button" className="aclink" onClick={selectAll}>
                {allSel ? 'Clear All' : 'Select All'}
              </button>
            </div>
            <div className="acplist" id="acalist">
              {(() => {
                const out = CAT.sect.map(([g, ids]) => {
                  const l = ids
                    .map(A_)
                    .filter((a) => a && a.n.toLowerCase().includes(aq.toLowerCase()));
                  return l.length ? (
                    <div className="acpg" key={g}>
                      <div className="acpgh">{g}</div>
                      {l.map((a) => {
                        const lk = look(a.n);
                        const pp = pal(lk[0]);
                        const on = sel.includes(a.id);
                        const f = a.id === cur;
                        return (
                          <button
                            type="button"
                            key={a.id}
                            className={'acpill' + (on ? ' on' : '') + (f ? ' focus' : '')}
                            aria-pressed={on}
                            title={
                              on
                                ? f
                                  ? 'Click again to deselect'
                                  : 'Selected · click to edit'
                                : 'Click to select'
                            }
                            style={{
                              background: pp[0],
                              boxShadow: `inset 0 0 0 1.5px ${pp[1]}${f ? ',0 0 0 2px #fff,0 0 0 3.5px #011D32' : ''}`,
                            }}
                            onClick={() => clickPill(a.id)}
                          >
                            <svg
                              viewBox="0 0 24 24"
                              width={15}
                              height={15}
                              fill="none"
                              stroke="#fff"
                              strokeWidth={2.2}
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                              dangerouslySetInnerHTML={{ __html: glyph(lk[1]) }}
                            />
                            <span>{a.n}</span>
                            {on ? (
                              <i className="acpchk" aria-hidden="true">
                                <svg
                                  viewBox="0 0 24 24"
                                  width={11}
                                  height={11}
                                  fill="none"
                                  stroke="#009863"
                                  strokeWidth={3.4}
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                >
                                  <path d="M20 6 9 17l-5-5" />
                                </svg>
                              </i>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  ) : null;
                });
                return out.some(Boolean) ? (
                  out
                ) : (
                  <div className="hint" style={{ padding: 8 }}>
                    No alert matches
                  </div>
                );
              })()}
              {ca ? (
                <div className="cmreqlink">
                  <button type="button" className="aclink" onClick={() => goMod?.('requests')}>
                    Can&apos;t find the alert you need? Request it
                  </button>
                </div>
              ) : null}
            </div>
          </div>
          <div className="acmcol">
            <h4>
              <Ic n="truck" s={16} />
              Vehicles
            </h4>
            <p className="acmdesc">The selected alerts apply to every vehicle checked here.</p>
            <label className="search">
              <Ic n="search" s={14} />
              <input
                placeholder="Search Plate Number or Name"
                aria-label="Search plate number or name"
                value={vq}
                onChange={(e) => setVq(e.target.value)}
              />
            </label>
            <div className="acmcount" id="acvc">
              {nv} vehicle{nv === 1 ? '' : 's'} selected
            </div>
            <div className="list acvtree" id="acvlist">
              {(() => {
                const ql = vq.toLowerCase();
                const out = Object.entries(groups()).map(([g, l]) => {
                  const ls = l.filter((x) => !ql || (g + ' ' + x).toLowerCase().includes(ql));
                  if (!ls.length) return null;
                  const nn = l.filter((x) => VS.all.has(x)).length;
                  const na = l.filter((x) => VS.any.has(x)).length;
                  const all = nn === l.length;
                  const opn = !fold[g] || !!ql;
                  return (
                    <div className="acvg" key={g}>
                      <div className="grp acvgh">
                        <button
                          type="button"
                          className="acfold"
                          aria-expanded={opn}
                          aria-label={(opn ? 'Collapse ' : 'Expand ') + g}
                          style={{ transform: `rotate(${opn ? 90 : 0}deg)` }}
                          onClick={() => setFold({ ...fold, [g]: !fold[g] })}
                        >
                          <Ic n="chev" s={13} />
                        </button>
                        <label>
                          <input
                            type="checkbox"
                            checked={all}
                            ref={(el) => {
                              if (el) el.indeterminate = na > 0 && !all;
                            }}
                            onChange={(e) => setVeh(l, e.target.checked)}
                          />
                          {g}
                        </label>
                        <small>
                          {na}/{l.length}
                        </small>
                      </div>
                      {opn
                        ? ls.map((x) => (
                            <label className="acvi" key={x}>
                              <input
                                type="checkbox"
                                checked={VS.all.has(x)}
                                title={
                                  VS.any.has(x) && !VS.all.has(x)
                                    ? 'Used by some of the selected alerts'
                                    : undefined
                                }
                                ref={(el) => {
                                  if (el) el.indeterminate = VS.any.has(x) && !VS.all.has(x);
                                }}
                                onChange={(e) => setVeh([x], e.target.checked)}
                              />
                              {x}
                            </label>
                          ))
                        : null}
                    </div>
                  );
                });
                return out.some(Boolean) ? (
                  out
                ) : (
                  <div className="hint" style={{ padding: 8 }}>
                    No vehicle matches
                  </div>
                );
              })()}
            </div>
            {V.vehErr && tr[cur] ? <div className="acerr">{V.vehErr}</div> : null}
          </div>
          <div className="acmcol acmright">
            {tabsBar}
            <div className="acrtabs">
              <span className="acrlab">
                {n > 1 ? A.n + ' · ' + (sel.indexOf(A.id) + 1) + ' of ' + n : ''}
              </span>
              <nav className="actabs" aria-label="Alert sections">
                {tabs.map(([k, t]) => (
                  <button
                    type="button"
                    key={k}
                    className={'actab' + (k === view ? ' on' : '')}
                    aria-pressed={k === view}
                    onClick={() => {
                      if (k === 'esc') edit((x) => (x._escShow = true));
                      setView(k!);
                    }}
                  >
                    {t}
                  </button>
                ))}
              </nav>
            </div>
            <div className="acrbody" id="acright">
              {right}
            </div>
          </div>
        </div>
        <div className="acmf">
          <button
            type="button"
            className="reset"
            disabled={!!saving}
            onClick={() => (dirty(cur) ? setRsCf(true) : toast('No unsaved changes in ' + A.n))}
          >
            Reset{n > 1 ? ' ' + A.n : ''}
          </button>
          {saving ? (
            <button type="button" className="save" disabled aria-busy="true">
              <span className="acspin" aria-hidden="true" />
              Submitting {A_(saving).n}…
            </button>
          ) : (
            <button type="button" className="save" onClick={submit}>
              {n > 1 ? 'Submit ' + A.n : 'Submit'}
            </button>
          )}
        </div>
      </section>
    </>
  );
}

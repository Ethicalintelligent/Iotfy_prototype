// MVTS - Configuration (28) › company context › Geozones and Geozone mapping (the design's
// geoConfigView / geoConfigForm and geoAssocView / geoAssocForm, with their save logic), as React.
// As in the design, the Shape / Type / Status filters and the panel's search boxes are display
// only, and the mapping counters (120 vehicles …) are the design's fixed demo figures.
import { Fragment, useEffect, useState } from 'react';
import {
  audit,
  brandName,
  coById,
  notify,
  update,
  type Company,
  type ModDef,
  type State,
} from './data/store';
import { GEOFENCES, MapBox } from './Panel';
import { Ic, Kpis } from './ui';
import { BarPick } from './ManagePick';

const PILL: Record<string, string> = {
  Active: 'ok',
  Inactive: 'neu',
  Preferred: 'ok',
  Restricted: 'bad',
};
const FILTERS = (
  <>
    <select className="fsel" aria-label="Shape">
      <option>All Shapes</option>
      <option>Circle</option>
      <option>Free Form</option>
      <option>Road Map</option>
      <option>Landmark</option>
    </select>
    <select className="fsel" aria-label="Type">
      <option>All Types</option>
      <option>Preferred</option>
      <option>Restricted</option>
    </select>
    <select className="fsel" aria-label="Status">
      <option>All Status</option>
      <option>Active</option>
      <option>Inactive</option>
    </select>
  </>
);
const readOnly = (co: Company) => ['Suspended', 'Deactivated'].includes(co.status);

/* the design's drawer (openPanel) for the two geo forms */
function Drawer(p: {
  title: string;
  wide?: boolean;
  save: string;
  onSave: () => void;
  onReset: () => void;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && p.onClose();
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [p]);
  return (
    <>
      <div className="scrim" onClick={p.onClose} />
      <aside className={'panel' + (p.wide ? ' wide' : '')} role="dialog" aria-label={p.title}>
        <div className="ph">
          <span className="plus">
            <Ic n="plus" s={18} />
          </span>
          <h2>{p.title}</h2>
          <span className="sp" />
          <button type="button" className="x" aria-label="Close" onClick={p.onClose}>
            <Ic n="close" s={15} />
          </button>
        </div>
        <form
          className="pb"
          id="pform"
          style={p.wide ? { display: 'flex' } : undefined}
          onSubmit={(e) => e.preventDefault()}
        >
          {p.children}
        </form>
        <div className="pf">
          <button type="button" className="reset" onClick={p.onReset}>
            Reset
          </button>
          <button type="button" className="save" onClick={p.onSave}>
            {p.save}
          </button>
        </div>
      </aside>
    </>
  );
}

/* ---------------------------------- Geozones ---------------------------------- */
export function GeoConfig({
  s,
  co,
  m,
  toast,
}: {
  s: State;
  co: Company;
  m: ModDef;
  toast: (msg: string) => void;
}) {
  const R: string[][] = (s.rows[co.id] || {}).geoconfig || [];
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const [add, setAdd] = useState(false);
  const z = R[sel < R.length ? sel : 0] || [];
  return (
    <>
      <div className="bar">
        <BarPick />
        <label className="search">
          <Ic n="search" s={15} />
          <input
            placeholder="Search geofences..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <button
          type="button"
          className="cta"
          onClick={() => (readOnly(co) ? toast('This company is read-only') : setAdd(true))}
        >
          <Ic n="plus" s={15} />
          {m.add}
        </button>
      </div>
      <Kpis
        list={[
          ['Total Geofences', R.length, '#025EFE', 'fence'],
          ['Active Zones', R.filter((r) => r[6] === 'Active').length, '#009863', 'check'],
          ['Inactive Zones', R.filter((r) => r[6] !== 'Active').length, '#8B97A8', 'ban'],
          ['Restricted Zones', R.filter((r) => r[2] === 'Restricted').length, '#C3161A', 'ban'],
          ['Preferred Zones', R.filter((r) => r[2] === 'Preferred').length, '#005965', 'pin'],
        ]}
      />
      <div className="split geo">
        <div className="card">
          <div className="chead">
            <h3>Geofences</h3>
            <span className="sp" />
            <small>{R.length} total</small>
          </div>
          <div className="chead" style={{ paddingTop: 0 }}>
            {FILTERS}
          </div>
          <div className="zlist">
            {R.map((r, i) =>
              r.join(' ').toLowerCase().includes(q.toLowerCase()) ? (
                <button
                  type="button"
                  key={r[0]! + i}
                  className={'zone' + (i === sel ? ' on' : '')}
                  onClick={() => setSel(i)}
                >
                  <span style={{ color: r[1] === 'Circle' ? '#07839A' : '#C9A20A' }}>
                    <Ic n={r[1] === 'Circle' ? 'target' : 'fence'} s={26} />
                  </span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <b>{r[0]}</b>
                    <small>Shape: {r[1]}</small>
                    <span className="meta">
                      <span
                        style={{ color: r[2] === 'Restricted' ? 'var(--danger)' : 'var(--g1)' }}
                      >
                        {r[2]}
                      </span>
                      <span style={{ color: 'var(--info)' }}>
                        <Ic n="truck" s={13} /> {r[3]}
                      </span>
                      <span
                        className={'pill ' + (PILL[r[6]!] || '')}
                        style={{ marginLeft: 'auto' }}
                      >
                        {r[6]}
                      </span>
                    </span>
                  </span>
                </button>
              ) : null,
            )}
          </div>
        </div>
        <div className="card">
          <div className="chead">
            <h3>{z[0] || ''}</h3>
            <span className="sp" />
            <small>
              Speed Limit: <b>{z[4] || '—'}</b> · Height Limit: <b>{z[5] || '—'}</b>
            </small>
          </div>
          <MapBox zones={z[0] ? [z[0]] : []} />
        </div>
      </div>
      {add ? <ZoneForm co={co} m={m} toast={toast} onClose={() => setAdd(false)} /> : null}
    </>
  );
}

function ZoneForm({
  co,
  m,
  toast,
  onClose,
}: {
  co: Company;
  m: ModDef;
  toast: (msg: string) => void;
  onClose: () => void;
}) {
  const blank = {
    name: '',
    shape: 'Circle',
    spd: '',
    ht: '',
    zt: 'Preferred',
    rad: 300,
    on: true,
    placed: false,
    intv: [['', '']] as [string, string][],
  };
  const [f, setF] = useState(blank);
  const set = (patch: Partial<typeof blank>) => setF({ ...f, ...patch });
  const save = () => {
    if (!f.name.trim()) return toast('Fill in Geozone Name');
    const row = [
      f.name.trim(),
      f.shape,
      f.zt,
      '0',
      f.spd ? f.spd + ' km/h' : '—',
      f.ht ? f.ht + ' m' : '—',
      f.on ? 'Active' : 'Inactive',
    ];
    update((st) => {
      const c = coById(st, co.id)!;
      (st.rows[co.id]!.geoconfig = st.rows[co.id]!.geoconfig || []).unshift(row);
      c.prov = c.prov || {};
      c.prov['geoconfig|' + row[0]] = {
        at: Date.now(),
        by: 'Partner (platform staff)',
        act: 'Added',
      };
      audit(st, c.n, m.label + 's', 'Added ' + m.label.toLowerCase() + ' ' + row[0]);
    });
    onClose();
    toast(`${m.label} added`);
  };
  return (
    <Drawer
      title={m.add + ' · ' + co.n}
      save={m.add!}
      onSave={save}
      onReset={() => (setF(blank), toast('Form reset'))}
      onClose={onClose}
    >
      <section className="sec">
        <h4>
          <Ic n="info" s={16} />
          Zone Details
        </h4>
        <div className="zoneform">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
            <div className="f">
              <label htmlFor="f_gz">
                Geozone Name <span className="req">*</span>
              </label>
              <input
                className="in"
                id="f_gz"
                autoFocus
                value={f.name}
                onChange={(e) => set({ name: e.target.value })}
              />
            </div>
            {/* clicking the map places the circle (the design draws its demo zone) */}
            <div
              id="zoneMap"
              onClick={(e) =>
                !(e.target as HTMLElement).closest('.mapctl') && set({ placed: true })
              }
            >
              <MapBox
                zones={f.placed ? ['Guindy Service Hub'] : []}
                note={['Click on the map', 'to place the circle center']}
              />
            </div>
            <div style={{ display: 'flex', gap: 20, alignItems: 'flex-end' }}>
              <div className="f" style={{ flex: 1 }}>
                <label htmlFor="f_rad">Zone Radius</label>
                <input
                  type="range"
                  id="f_rad"
                  min={50}
                  max={2000}
                  step={50}
                  value={f.rad}
                  style={{ accentColor: 'var(--g1)' }}
                  onChange={(e) => set({ rad: +e.target.value })}
                />
                <span id="radv" style={{ fontSize: 11 }}>
                  {f.rad} m
                </span>
              </div>
              <div className="f">
                <span className="lbl">Active</span>
                <button
                  type="button"
                  className={'switch' + (f.on ? ' on' : '')}
                  aria-label="Active"
                  onClick={() => set({ on: !f.on })}
                />
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="f">
              <label htmlFor="f_shape">Geozone Shape</label>
              <select id="f_shape" value={f.shape} onChange={(e) => set({ shape: e.target.value })}>
                {['Circle', 'Free Form', 'Road Map', 'Landmark'].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </div>
            <div className="f">
              <label htmlFor="f_spd">Speed Limit</label>
              <input
                className="in"
                id="f_spd"
                placeholder="Optional"
                value={f.spd}
                onChange={(e) => set({ spd: e.target.value })}
              />
            </div>
            <div className="f">
              <label htmlFor="f_ht">Height Limit</label>
              <input
                className="in"
                id="f_ht"
                placeholder="Optional"
                value={f.ht}
                onChange={(e) => set({ ht: e.target.value })}
              />
            </div>
            <div className="f">
              <label htmlFor="f_zt">Geozone Type</label>
              <select id="f_zt" value={f.zt} onChange={(e) => set({ zt: e.target.value })}>
                <option>Preferred</option>
                <option>Restricted</option>
              </select>
            </div>
            <div className="f" style={{ flex: 1 }}>
              <span className="lbl">Preferred Time Intervals</span>
              <div className="intervals" id="intv">
                {f.intv.map((iv, i) => (
                  <div className="intv" key={i}>
                    {[0, 1].map((k) => (
                      <input
                        key={k}
                        className="in"
                        type="time"
                        aria-label={k ? 'To' : 'From'}
                        value={iv[k]}
                        onChange={(e) =>
                          set({
                            intv: f.intv.map((x, j) =>
                              j === i
                                ? ((k ? [x[0], e.target.value] : [e.target.value, x[1]]) as [
                                    string,
                                    string,
                                  ])
                                : x,
                            ),
                          })
                        }
                      />
                    ))}
                    <button
                      type="button"
                      className="rmrow"
                      style={{ width: 26, height: 26 }}
                      aria-label="Remove interval"
                      onClick={() => set({ intv: f.intv.filter((_, j) => j !== i) })}
                    >
                      <Ic n="trash" s={12} />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="mini"
                  onClick={() => set({ intv: [...f.intv, ['', '']] })}
                >
                  + Add Interval
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </Drawer>
  );
}

/* ------------------------------- Geozone mapping ------------------------------- */
const ASSOC_GROUPS: Record<string, string[]> = {
  'South Fleet': ['TN 09 BX 4412', 'TN 07 AC 9087', 'TN 22 GH 5518', 'KL 08 TU 1140'],
  'North Fleet': ['AP 39 KL 2290', 'TN 18 VW 6602'],
  'West Fleet': ['KA 05 MJ 1123', 'KA 41 PQ 3306'],
  'Service Fleet': ['TN 11 CD 7741', 'TN 02 RS 8874'],
};

export function GeoAssoc({
  s,
  co,
  m,
  toast,
}: {
  s: State;
  co: Company;
  m: ModDef;
  toast: (msg: string) => void;
}) {
  const R: string[][] = (s.rows[co.id] || {}).geoassoc || [];
  const [q, setQ] = useState('');
  const [add, setAdd] = useState(false);
  const [del, setDel] = useState<number | null>(null);
  const [delIn, setDelIn] = useState('');
  const [delErr, setDelErr] = useState('');
  const shown = R.map((r, i) => [r, i] as const).filter(
    ([r]) => !q || r.join(' ').toLowerCase().includes(q.toLowerCase()),
  );
  const yn = (v: string) =>
    v === 'y' ? (
      <span className="yn y">
        <Ic n="check" s={11} />
      </span>
    ) : (
      <span className="yn n">
        <Ic n="minus" s={11} />
      </span>
    );
  const doDel = () => {
    if (delIn.trim().toLowerCase() !== co.n.toLowerCase())
      return setDelErr('Type ' + co.n + ' exactly.');
    const k = R[del!]![0]!;
    update((st) => {
      const c = coById(st, co.id)!;
      const list = st.rows[co.id]!.geoassoc!;
      const i = list.findIndex((r) => r[0] === k);
      if (i >= 0) list.splice(i, 1);
      audit(
        st,
        c.n,
        m.label + 's',
        'Deleted ' + m.label.toLowerCase() + ' ' + k,
        'Present',
        'Deleted',
      );
      notify(
        st,
        c,
        brandName(st, c) + ' deleted ' + m.label.toLowerCase() + ' ' + k + '. Its history is kept.',
      );
    });
    setDel(null);
    toast('Deleted ' + k + ' from ' + co.n);
  };
  return (
    <>
      <div className="bar" style={{ justifyContent: 'flex-end' }}>
        <BarPick />
        <label className="search">
          <Ic n="search" s={15} />
          <input
            placeholder="Search plate or geozone..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <button
          type="button"
          className="cta"
          onClick={() => (readOnly(co) ? toast('This company is read-only') : setAdd(true))}
        >
          <Ic n="plus" s={15} />
          {m.add}
        </button>
      </div>
      <Kpis
        list={[
          ['Total Vehicles', 120, '#025EFE', 'truck'],
          ['Mapped Vehicles', 96, '#009863', 'link'],
          ['Unmapped Vehicles', 24, '#F76C09', 'link'],
          ['Preferred Zone Associations', 172, '#6D5DF5', 'fence'],
          ['Restricted Zone Associations', 76, '#C3161A', 'ban'],
        ]}
      />
      <div className="split">
        <div className="card" style={{ flex: 1 }}>
          <div className="gridwrap">
            <div className="groupbar">
              <Ic n="layers" s={14} />
              Drag a column header here to group rows
            </div>
            <table>
              <thead>
                <tr>
                  {m.grid.map((c) => (
                    <th key={c}>{c}</th>
                  ))}
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {shown.length ? (
                  shown.map(([r, i]) => (
                    <tr key={i}>
                      {r.map((v, j) => (
                        <td key={j} className={j === 0 ? 'key' : ''}>
                          {/^(Speed|Height|Time|On Enter|On Leave)$/.test(m.grid[j]!) ? (
                            yn(v)
                          ) : m.grid[j] === 'Zone Type' ? (
                            <span className={'pill ' + (PILL[v] || 'neu')}>{v}</span>
                          ) : (
                            v
                          )}
                        </td>
                      ))}
                      <td>
                        <div className="acts">
                          <button type="button" aria-label="View">
                            <Ic n="eye" s={15} />
                          </button>
                          <button
                            type="button"
                            aria-label="Edit"
                            onClick={() =>
                              readOnly(co) ? toast('This company is read-only') : setAdd(true)
                            }
                          >
                            <Ic n="edit" s={15} />
                          </button>
                          <button
                            type="button"
                            className="del"
                            aria-label="Delete"
                            onClick={() => {
                              if (readOnly(co)) return toast('This company is read-only');
                              setDel(i);
                              setDelIn('');
                              setDelErr('');
                            }}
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
                      colSpan={m.grid.length + 1}
                      style={{ textAlign: 'center', color: 'var(--muted)', padding: 30 }}
                    >
                      No {m.label.toLowerCase()} matches “{q}”
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="pager">
            <span>
              Page <b>1</b> of <b>1</b> · {R.length} total
            </span>
            <span className="sp" />
            <button type="button" className="pg on">
              1
            </button>
          </div>
        </div>
        <div className="card">
          <div className="chead">
            <h3>Selected Geofences</h3>
            <span className="sp" />
            <small>2 geofences plotted</small>
          </div>
          <MapBox zones={['Guindy Service Hub', 'Harbour Restricted']} />
        </div>
      </div>
      {add ? <AssocForm co={co} m={m} toast={toast} onClose={() => setAdd(false)} /> : null}
      {del != null ? (
        <>
          <div className="scrim" onClick={() => setDel(null)} />
          <div className="cdmodal" role="dialog" aria-label="Delete geo association">
            <h3>
              <Ic n="trash" s={16} />
              Delete geo association {R[del]![0]} · {co.n}
            </h3>
            <p>History, trips, alerts and tickets are kept. {co.n}&apos;s admins are notified.</p>
            <label className="cmf">
              <span>Type the company name to confirm</span>
              <input
                className="cmin"
                placeholder={co.n}
                value={delIn}
                autoFocus
                onChange={(e) => setDelIn(e.target.value)}
              />
            </label>
            <div className="err">{delErr}</div>
            <div className="acts2">
              <span className="sp" />
              <button type="button" className="btn2" onClick={() => setDel(null)}>
                Cancel
              </button>
              <button type="button" className="cta del" onClick={doDel}>
                Delete
              </button>
            </div>
          </div>
        </>
      ) : null}
    </>
  );
}

function AssocForm({
  co,
  m,
  toast,
  onClose,
}: {
  co: Company;
  m: ModDef;
  toast: (msg: string) => void;
  onClose: () => void;
}) {
  const [gz, setGz] = useState<string[]>([]);
  const [vh, setVh] = useState<string[]>([]);
  const [cfg, setCfg] = useState({
    valid: 'Forever',
    days: [true, true, true, true, true, false, false],
    alerts: [false, false, false, true, true],
    notif: [true, false, false],
  });
  const reset = () => {
    setGz([]);
    setVh([]);
    setCfg({
      valid: 'Forever',
      days: [true, true, true, true, true, false, false],
      alerts: [false, false, false, true, true],
      notif: [true, false, false],
    });
    toast('Form reset');
  };
  const save = () => {
    if (!gz.length || !vh.length) return toast('Pick at least one geofence and one vehicle');
    update((st) => {
      const c = coById(st, co.id)!;
      const list = (st.rows[co.id]!.geoassoc = st.rows[co.id]!.geoassoc || []);
      vh.forEach((p) =>
        gz.forEach((z) =>
          list.unshift([
            p,
            z,
            'n',
            'n',
            'n',
            'y',
            'y',
            z.includes('Restricted') ? 'Restricted' : 'Preferred',
          ]),
        ),
      );
      audit(
        st,
        c.n,
        m.label + 's',
        `Associated ${vh.length} vehicle(s) with ${gz.length} geofence(s)`,
      );
    });
    onClose();
    toast(`Associated ${vh.length} vehicle(s) with ${gz.length} geofence(s)`);
  };
  const checks = (labels: string[], key: 'days' | 'alerts' | 'notif') => (
    <div className="checks">
      {labels.map((d, i) => (
        <label key={d}>
          <input
            type="checkbox"
            checked={cfg[key][i]}
            onChange={(e) =>
              setCfg({ ...cfg, [key]: cfg[key].map((x, j) => (j === i ? e.target.checked : x)) })
            }
          />
          {d}
        </label>
      ))}
    </div>
  );
  return (
    <Drawer
      title={m.add + ' · ' + co.n}
      wide
      save="Add Geo Association"
      onSave={save}
      onReset={reset}
      onClose={onClose}
    >
      <div className="assoc">
        <div className="acol">
          <h4>
            <Ic n="fence" s={15} />
            Geofences<small id="gzc">{gz.length} selected</small>
          </h4>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{FILTERS}</div>
          <label className="search" style={{ background: 'var(--sub)', height: 32 }}>
            <Ic n="search" s={14} />
            <input placeholder="Search zone..." />
          </label>
          <div className="list">
            {Object.values(GEOFENCES)
              .flat()
              .map((z) => (
                <label key={z}>
                  <input
                    type="checkbox"
                    data-gz={z}
                    checked={gz.includes(z)}
                    onChange={(e) =>
                      setGz(e.target.checked ? [...gz, z] : gz.filter((x) => x !== z))
                    }
                  />
                  {z}
                </label>
              ))}
          </div>
        </div>
        <div className="acol">
          <h4>
            <Ic n="truck" s={15} />
            Vehicles<small id="vhc">{vh.length} selected</small>
          </h4>
          <label className="search" style={{ background: 'var(--sub)', height: 32 }}>
            <Ic n="search" s={14} />
            <input placeholder="Search plate or group..." />
          </label>
          <div className="list">
            {Object.entries(ASSOC_GROUPS).map(([g, l]) => (
              <Fragment key={g}>
                <label className="grp">
                  <input
                    type="checkbox"
                    data-grp={g}
                    checked={l.every((x) => vh.includes(x))}
                    onChange={(e) =>
                      setVh(
                        e.target.checked
                          ? [...new Set([...vh, ...l])]
                          : vh.filter((x) => !l.includes(x)),
                      )
                    }
                  />
                  {g}
                </label>
                {l.map((pl) => (
                  <label style={{ paddingLeft: 24 }} key={pl}>
                    <input
                      type="checkbox"
                      data-vh={g}
                      checked={vh.includes(pl)}
                      onChange={(e) =>
                        setVh(e.target.checked ? [...vh, pl] : vh.filter((x) => x !== pl))
                      }
                    />
                    {pl}
                  </label>
                ))}
              </Fragment>
            ))}
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minHeight: 0 }}>
          <div className="acol" style={{ flex: 1 }}>
            <h4>
              <Ic n="layers" s={15} />
              Selected Geofences<small id="gzp">{gz.length} geofences plotted</small>
            </h4>
            <div id="assocMap" style={{ flex: 1, display: 'flex' }}>
              <MapBox zones={gz} note={['No geofence selected', 'Pick zones to plot them']} />
            </div>
          </div>
          <div className="acol">
            <h4>
              <Ic n="sliders" s={15} />
              Configuration
            </h4>
            <div className="cfg">
              <span className="lbl">Valid For</span>
              <div className="f">
                <select
                  aria-label="Valid For"
                  value={cfg.valid}
                  onChange={(e) => setCfg({ ...cfg, valid: e.target.value })}
                >
                  {['Forever', 'Next 7 Days', 'Next 30 Days', 'Next 90 Days', 'Custom Range'].map(
                    (x) => (
                      <option key={x}>{x}</option>
                    ),
                  )}
                </select>
              </div>
              <span className="lbl">Days</span>
              {checks(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], 'days')}
              <span className="lbl">Alert</span>
              {checks(
                ['Speed Violation', 'Height Violation', 'Time Violation', 'On Enter', 'On Leave'],
                'alerts',
              )}
              <span className="lbl">Notifications</span>
              {checks(['Push', 'SMS', 'Email'], 'notif')}
            </div>
          </div>
        </div>
      </div>
    </Drawer>
  );
}

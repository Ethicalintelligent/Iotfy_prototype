// MVTS - Configuration (28) › Partner portal › company context ("Manage company"), as React.
// The Partner manages one customer company's records: Vehicles, Devices, SIMs, Operators, Users,
// Geozones, Geozone mapping and Alert Configuration (the design's CD_CTXMODS), under the
// company banner (cdCtxBar). The IoTIFY side menu shows these menus while a company is open
// (App.tsx), as the design swaps its own side menu.
// Since 15 Dec 2026 (developer's request) the company menu is **Manage** and **Reports**, the same
// as in the company's own login: the customer's real GPS Vehicle Tracking screens for the paired
// real company (CompanyApp.tsx). The design's own module screens below (ModBody: demo grids, Add /
// Edit panel, Geozones, Geozone mapping, Alert Configuration) are no longer opened from the menu.
/* eslint-disable @typescript-eslint/no-explicit-any -- the design's demo records are loosely shaped */
import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@iotify/auth';
import {
  CAT,
  COMPANY_STATUS_TONE,
  LIMITS,
  audit,
  brandName,
  coById,
  devices,
  notify,
  operatorTag,
  realLoaded,
  plan,
  scope,
  solName,
  update,
  useMvts,
  planWarn,
  realIdOf,
  type Company,
  type ModDef,
  type State,
} from './data/store';
import { UsageCell } from './SubscriptionsScreen';
import { Panel } from './Panel';
import { GeoAssoc, GeoConfig } from './Geo';
import { AlertConfig } from './AlertConfig';
import { CompanyApp, MODULE_OF } from './CompanyApp';
import { Ic, MvtsRoot, fmtT, useToast } from './ui';
import { CtxPick, noteRecent } from './CtxPick';

/** The company-context menus: key, label and the design's icon. */
// Manage (one page with the "Manage module" picker) and Reports, as in the company's login
// (developer's request, 15 Dec 2026). Older links (/mvts-co/<id>/vehicle, …/sim, …) open Manage on
// that module (MODULE_OF in CompanyApp.tsx).
export const CTX_MODS: [string, string, string][] = [
  ['manage', 'Manage', 'sliders'],
  ['reports', 'Reports', 'reports'],
];
/** The company menu key for a company-context address part ('sim' → 'manage'). */
export const ctxMenuOf = (mod: string) => (mod === 'reports' ? 'reports' : 'manage');
const MOD_LAB: Record<string, string> = {
  vehicle: 'Vehicle',
  device: 'Device',
  sim: 'SIM',
  operator: 'Operator',
  user: 'User',
};
const PILL: Record<string, string> = {
  Paused: 'neu',
  Active: 'ok',
  Maintenance: 'warn',
  Inactive: 'neu',
  Preferred: 'ok',
  Restricted: 'bad',
};
const COLORS = ['#025EFE', '#0E7C66', '#B25E09', '#7A3FD1', '#C2185B', '#00838F'];
export const coColor = (co: Company) => COLORS[(+String(co.id).replace(/\D/g, '') || 0) % 6];
export const initials = (n: string) =>
  n
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
const keyOf = (mod: string, row: string[]) => String(row[mod === 'vehicle' ? 1 : 0]);
const FUEL_KEYS = [
  'f_type_of_fuel',
  'f_fuel_tank_capacity',
  'f_fuel_sensor_id',
  'f_fuel_sensor_calibration_status',
];
const FUEL_KEY = 'iotify-mvts28-fuelcols';

export default function CompanyContext() {
  const s = useMvts();
  const { cid, mod = 'manage' } = useParams();
  const auth = useAuth();
  const navigate = useNavigate();
  const [toast, showToast] = useToast();
  const co = scope(s).find((c) => c.id === cid && c.status !== 'Draft');
  // "Now managing …" when a company is opened, as in the design
  const shown = useRef('');
  useEffect(() => {
    if (co && shown.current !== co.id) {
      shown.current = co.id;
      noteRecent(co.id);
      showToast('Now managing ' + co.n);
    }
  }, [co, showToast]);
  if (!co)
    return (
      <MvtsRoot>
        <div className="note">This company is not available.</div>
      </MvtsRoot>
    );
  const ro = ['Suspended', 'Deactivated'].includes(co.status);
  const p = plan(s, co);
  const w = planWarn(s, co);

  const realId = realIdOf(co);
  // An older link to a module (/mvts-co/<id>/sim …): open Manage on that module.
  if (MODULE_OF[mod]) {
    if (realId != null)
      try {
        sessionStorage.setItem(`iotify.manage.module.${realId}`, MODULE_OF[mod]!);
      } catch {
        /* storage off: Manage opens on Vehicle */
      }
    return <Navigate to={'/mvts-co/' + co.id + '/manage'} replace />;
  }
  const body =
    realId == null ? (
      <MvtsRoot>
        <div className="note">
          {co.n} has no account in the database yet, so its Manage and Reports cannot be shown.
          Activate it in Customers to create it.
        </div>
      </MvtsRoot>
    ) : (
      <CompanyApp
        screen={mod === 'reports' ? 'reports' : 'manage'}
        companyId={realId}
        companyName={co.n}
        readOnly={ro || !!auth.support}
      />
    );

  return (
    <>
      <MvtsRoot toast={toast} workClass={ro ? 'cmro' : ''} top={<CtxPick />}>
        <div className="cdctxbar" style={{ ['--cc' as any]: coColor(co) }}>
          <span className="cdctxchip lg" style={{ background: coColor(co) }}>
            {initials(co.n)}
          </span>
          <div className="cdctxt">
            <b>{co.n}</b>
            <small>
              {co.code || ''} · {co.city || co.cty} · {co.sol.map((k) => solName(s, k)).join(', ')}
            </small>
          </div>
          <span className={'pill ' + COMPANY_STATUS_TONE[co.status]}>{co.status}</span>
          <span className="cdctxu">
            {p ? p.n : 'No plan'} ·{' '}
            {LIMITS.map(([k, l], i) => (
              <span key={k}>
                {i ? ' · ' : ''}
                {l} <UsageCell s={s} co={co} k={k} />
              </span>
            ))}
          </span>
          <span className="sp" />
          <button
            type="button"
            className="btn2"
            onClick={() => navigate('/mvts-customers/' + co.id + '?tab=ops')}
          >
            <Ic n="sliders" s={13} />
            Company settings
          </button>
          <button
            type="button"
            className="btn2"
            onClick={() => {
              navigate('/mvts-dashboard');
            }}
          >
            <Ic n="building" s={13} />
            All companies
          </button>
        </div>
        {ro ? (
          <div className="note bad">
            {co.n} is {co.status.toLowerCase()}: read-only. Reactivate it to make changes.
          </div>
        ) : null}
        {w.length ? <div className="note warn">Plan usage: {w.join(' · ')}</div> : null}
      </MvtsRoot>
      {body}
    </>
  );
}

/** One Manage module of a company (grids, Geozones, Geozone mapping, Alert Configuration). */
export function ModBody(p: {
  s: State;
  co: Company;
  mod: string;
  ro: boolean;
  toast: (m: string) => void;
}) {
  const { s, co, mod, ro, toast } = p;
  const m = CAT.mods.find((x) => x.id === mod);
  if (m && ['vehicle', 'device', 'sim', 'operator', 'user'].includes(mod))
    return <ModGrid key={mod} s={s} co={co} m={m} ro={ro} toast={toast} />;
  if (m && mod === 'geoconfig') return <GeoConfig s={s} co={co} m={m} toast={toast} />;
  if (m && mod === 'geoassoc') return <GeoAssoc s={s} co={co} m={m} toast={toast} />;
  if (mod === 'alertconfig') return <AlertConfig s={s} co={co} toast={toast} />;
  return null;
}

/* ---------------------------------- grid ---------------------------------- */
function ModGrid(p: { s: State; co: Company; m: ModDef; ro: boolean; toast: (m: string) => void }) {
  const { s, co, m, ro, toast } = p;
  const mod = m.id;
  // Customers › Manage Company (developer's request, IT-0084): no Add Device / Add SIM here. Devices
  // reach a customer through the Platform Admin → Partner → Customer assignment (Fleet and devices › Devices);
  // existing device and SIM records, Edit and mapping stay. Vehicles can still be added.
  const noAdd = mod === 'device' || mod === 'sim';
  // Devices are the company's real devices from Neon (bug sheet #10 / #11, 12 Dec 2026): read-only
  // here; the customer manages them in its own app, the partner assigns them in Fleet and devices › Devices.
  const realDev = mod === 'device' && realLoaded();
  const rows: string[][] = realDev
    ? devices(s, [co.id]).map((d) => [
        d.imei,
        d.plate || 'In Stock',
        d.make || '—',
        d.model || '—',
        '—',
        d.warranty || '—',
        d.sim || 'Unpaired',
        d.status,
      ])
    : (s.rows[co.id] || {})[mod] || [];
  const realNote = () =>
    toast(
      'Devices come from the database: the customer manages them, you assign them in Fleet and devices › Devices',
    );
  const [q, setQ] = useState('');
  const [del, setDel] = useState<string | null>(null);
  const [delIn, setDelIn] = useState('');
  const [delErr, setDelErr] = useState('');
  const [colsOpen, setColsOpen] = useState(false);
  const [panel, setPanel] = useState<{ edit: number | null } | null>(null);
  const [fuelCols, setFuelCols] = useState<string[]>(() => {
    try {
      const v = JSON.parse(localStorage.getItem(FUEL_KEY) || 'null');
      if (Array.isArray(v)) return v;
    } catch {
      /* ignore */
    }
    return CAT.fuelCols.slice();
  });
  useEffect(() => {
    if (!colsOpen) return;
    const off = () => setColsOpen(false);
    const t = setTimeout(() => document.addEventListener('click', off, { once: true }));
    return () => {
      clearTimeout(t);
      document.removeEventListener('click', off);
    };
  }, [colsOpen]);

  const fcs =
    mod === 'vehicle'
      ? CAT.fuelCols.map((c, i) => [c, i] as const).filter(([c]) => fuelCols.includes(c))
      : [];
  const keyCol = mod === 'vehicle' ? 1 : 0;
  const shownRows = rows
    .map((r, i) => [r, i] as const)
    .filter(
      ([r]) =>
        !q ||
        // P-0079: vehicles are found by plate and the operator's Tag ID, not by the call sign (column 2)
        (mod === 'vehicle'
          ? r.filter((_, j) => j !== 2).join(' ') + ' ' + operatorTag(s, co.id, r)
          : r.join(' ')
        )
          .toLowerCase()
          .includes(q.toLowerCase()),
    );
  const prov = (row: string[]) => {
    const x = co.prov && co.prov[mod + '|' + keyOf(mod, row)];
    return x ? (
      <>
        {' '}
        <span className="cmprov" title={`${x.act} by ${x.by}, ${fmtT(x.at)}`}>
          By you
        </span>
      </>
    ) : null;
  };
  const fuelCell = (plate: string, ci: number) => {
    const saved = (((s.forms[co.id] || {}).vehicle || {})[plate] || { v: {} }).v[FUEL_KEYS[ci]!];
    let v: string = saved || (s.fuel[plate] || [])[ci] || '—';
    if (ci === 1 && saved && /^\d+(\.\d+)?$/.test(saved)) v = saved + ' L';
    if (ci === 3 && v !== '—')
      return (
        <span
          className={'pill ' + (v === 'Calibrated' ? 'ok' : v === 'In Progress' ? 'warn' : 'bad')}
        >
          {v}
        </span>
      );
    return v;
  };
  const cell = (c: string, v: string, i: number) => {
    // P-0079: the call sign is no longer shown in the list: the assigned operator's Tag ID takes its column
    if (mod === 'vehicle' && c === 'Call Sign') return operatorTag(s, co.id, rows[i]!) || '—';
    if (c === 'Status' || c === 'Zone Type' || c === 'Subscription')
      return <span className={'pill ' + (PILL[v] || 'neu')}>{v}</span>;
    if (c === 'Suspend')
      return (
        <button
          type="button"
          className={'switch' + (v === 'on' ? ' on' : '')}
          aria-label="Suspend"
          onClick={() => {
            const name = rows[i]![0];
            update((st) => {
              const r = st.rows[co.id]!.user![i]!;
              r[8] = r[8] === 'on' ? 'off' : 'on';
            });
            toast(v === 'on' ? `Reactivated ${name}` : `Suspended ${name}`);
          }}
        />
      );
    return v;
  };
  const askDel = (i: number) => {
    if (realDev) return realNote();
    if (ro) return toast('This company is read-only');
    setDel(keyOf(mod, rows[i]!));
    setDelIn('');
    setDelErr('');
  };
  const doDel = () => {
    if (delIn.trim().toLowerCase() !== co.n.toLowerCase())
      return setDelErr('Type ' + co.n + ' exactly.');
    const k = del!;
    update((st) => {
      const c = coById(st, co.id)!;
      const list = st.rows[co.id]![mod]!;
      const i = list.findIndex((r) => keyOf(mod, r) === k);
      if (i < 0) return;
      list.splice(i, 1);
      if (st.forms[co.id] && st.forms[co.id]![mod]) delete st.forms[co.id]![mod]![k];
      audit(
        st,
        c.n,
        MOD_LAB[mod] + 's',
        'Deleted ' + MOD_LAB[mod]!.toLowerCase() + ' ' + k,
        'Present',
        'Deleted',
      );
      notify(
        st,
        c,
        brandName(st, c) +
          ' deleted ' +
          MOD_LAB[mod]!.toLowerCase() +
          ' ' +
          k +
          '. Its history is kept.',
      );
      if (c.prov) delete c.prov[mod + '|' + k];
    });
    setDel(null);
    toast('Deleted ' + k + ' from ' + co.n);
  };
  const add = () => {
    if (ro) return toast('This company is read-only');
    const lk = ({ vehicle: 'veh', device: 'dev', sim: 'sim' } as Record<string, string>)[mod];
    if (lk) {
      const pl = plan(s, co);
      const lim = pl && pl.lim && pl.lim[lk] != null && pl.lim[lk] !== '' ? +pl.lim[lk] : null;
      const u = rows.length;
      if (lim != null && u >= lim)
        return toast(
          `Plan limit reached (${u} of ${lim} ${lk === 'sim' ? 'SIMs' : LIMITS.find((x) => x[0] === lk)![1].toLowerCase()}). Change the plan to add more.`,
        );
    }
    setPanel({ edit: null });
  };

  return (
    <>
      <div className="bar">
        <label className="search">
          <Ic n="search" s={15} />
          <input
            placeholder={`Search ${m.label.toLowerCase()}...`}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <button type="button" className="tool">
          <Ic n="freeze" s={15} />
          Freeze Columns
        </button>
        <span style={{ position: 'relative', display: 'inline-flex' }}>
          <button
            type="button"
            className="tool"
            aria-haspopup={mod === 'vehicle' ? 'true' : undefined}
            onClick={(e) => {
              if (mod !== 'vehicle') return;
              e.stopPropagation();
              setColsOpen(!colsOpen);
            }}
          >
            <Ic n="cols" s={15} />
            Columns
          </button>
          {colsOpen ? (
            <div
              className="fcolpop"
              role="dialog"
              aria-label="Fuel columns"
              onClick={(e) => e.stopPropagation()}
              style={{
                position: 'absolute',
                zIndex: 30,
                top: 40,
                left: 0,
                background: '#fff',
                borderRadius: 10,
                boxShadow: '0 8px 24px rgba(1,29,50,.16),inset 0 0 0 1px #E3E6EA',
                padding: '10px 12px',
                display: 'flex',
                flexDirection: 'column',
                gap: 7,
                fontSize: 11,
                minWidth: 200,
              }}
            >
              <b
                style={{
                  fontSize: 10,
                  color: '#6B7685',
                  textTransform: 'uppercase',
                  letterSpacing: '.04em',
                }}
              >
                Fuel columns
              </b>
              {CAT.fuelCols.map((c) => (
                <label
                  key={c}
                  style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer' }}
                >
                  <input
                    type="checkbox"
                    checked={fuelCols.includes(c)}
                    onChange={(e) => {
                      const next = CAT.fuelCols.filter((n) =>
                        n === c ? e.target.checked : fuelCols.includes(n),
                      );
                      setFuelCols(next);
                      try {
                        localStorage.setItem(FUEL_KEY, JSON.stringify(next));
                      } catch {
                        /* ignore */
                      }
                    }}
                  />
                  {c}
                </label>
              ))}
            </div>
          ) : null}
        </span>
        <button type="button" className="tool" aria-label="Download">
          <Ic n="download" s={15} />
        </button>
        {noAdd ? null : (
          <button type="button" className="tool" aria-label="Bulk upload">
            <Ic n="upload" s={15} />
          </button>
        )}
        {m.add && !noAdd ? (
          <button type="button" className="cta" onClick={add}>
            <Ic n="plus" s={15} />
            {m.add}
          </button>
        ) : null}
      </div>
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
                  <th key={c}>{mod === 'vehicle' && c === 'Call Sign' ? 'Operator tag ID' : c}</th>
                ))}
                {fcs.map(([c]) => (
                  <th className="fuelth" key={c}>
                    {c}
                  </th>
                ))}
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {shownRows.length ? (
                shownRows.map(([r, i]) => (
                  <tr key={keyOf(mod, r) + i}>
                    {r.map((v, j) => (
                      <td key={j} className={j === keyCol ? 'key' : ''}>
                        {cell(m.grid[j]!, v, i)}
                        {j === keyCol ? prov(r) : null}
                      </td>
                    ))}
                    {fcs.map(([c, ci]) => (
                      <td key={c}>{fuelCell(r[1]!, ci)}</td>
                    ))}
                    <td>
                      <div className="acts">
                        <button type="button" aria-label="View">
                          <Ic n="eye" s={15} />
                        </button>
                        {realDev ? null : (
                          <>
                            <button
                              type="button"
                              aria-label="Edit"
                              onClick={() =>
                                realDev
                                  ? realNote()
                                  : ro
                                    ? toast('This company is read-only')
                                    : setPanel({ edit: i })
                              }
                            >
                              <Ic n="edit" s={15} />
                            </button>
                            <button
                              type="button"
                              className="del"
                              aria-label="Delete"
                              onClick={() => askDel(i)}
                            >
                              <Ic n="trash" s={15} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={m.grid.length + 1 + fcs.length}
                    style={{ textAlign: 'center', color: 'var(--muted)', padding: 30 }}
                  >
                    {q
                      ? `No ${m.label.toLowerCase()} matches “${q}”`
                      : `No ${m.label.toLowerCase()} yet`}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="pager">
          <span>
            Page <b>1</b> of <b>1</b> · {rows.length} total
          </span>
          <span className="sp" />
          <button type="button" className="pg on">
            1
          </button>
        </div>
      </div>
      {panel ? (
        <Panel s={s} co={co} m={m} edit={panel.edit} onClose={() => setPanel(null)} toast={toast} />
      ) : null}
      {del ? (
        <>
          <div className="scrim" onClick={() => setDel(null)} />
          <div
            className="cdmodal"
            role="dialog"
            aria-label={'Delete ' + MOD_LAB[mod]!.toLowerCase()}
          >
            <h3>
              <Ic n="trash" s={16} />
              Delete {MOD_LAB[mod]!.toLowerCase()} {del} · {co.n}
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

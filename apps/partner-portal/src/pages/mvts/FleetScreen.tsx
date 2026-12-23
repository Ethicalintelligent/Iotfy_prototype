// MVTS - Configuration (28) › Partner portal › Fleet (the design's cdFleetView + cdMonView), as React.
// One cross-company list of vehicles, devices and SIMs. Read-only; rows open inside the company.
// Devices are the partner's real devices from Neon (Device inventory's rows; bug sheet #10 / #11,
// 12 Dec 2026); vehicles and SIMs are still the design's demo data.
/* eslint-disable @typescript-eslint/no-explicit-any -- the design's demo records are loosely shaped */
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  coById,
  demoDevices,
  nt,
  operatorTag,
  partnerDevices,
  realOnlyCos,
  scope,
  useMvts,
  vehicles,
  type Device,
  type State,
} from './data/store';
import { Ic, Kpis, MvtsRoot, PhSelect, downloadCsv, fmtT, useToast } from './ui';
import { CtxPick } from './CtxPick';

type Tab = 'veh' | 'dev' | 'sim';
type MonTab = 'dev' | 'nt' | 'df';
interface Ff {
  q: string;
  co: string;
  st: string;
}
interface Mf {
  co: string;
  sol: string;
  make: string;
  st: string;
  conn: string;
}

export default function FleetScreen() {
  const s = useMvts();
  // Opened from a Dashboard tile: ?tab=veh|dev|sim&st=<status>&co=<company>&mon=dev|nt|df
  const [params] = useSearchParams();
  const p0 = (k: string) => params.get(k) || '';
  const [tab, setTab] = useState<Tab>(
    (['veh', 'dev', 'sim'].includes(p0('tab')) ? p0('tab') : 'veh') as Tab,
  );
  const [ff, setFf] = useState<Ff>({ q: '', co: p0('co'), st: p0('st') });
  const [mon, setMon] = useState<MonTab>(
    (['dev', 'nt', 'df'].includes(p0('mon')) ? p0('mon') : 'dev') as MonTab,
  );
  const [mf, setMf] = useState<Mf>({ co: p0('co'), sol: '', make: '', st: '', conn: '' });
  const [devSel, setDevSel] = useState<string | null>(null);
  const [toast, showToast] = useToast();
  const navigate = useNavigate();

  const cos = scope(s).filter((c) => c.status !== 'Draft');
  const devs = partnerDevices(s);
  // The demo vehicles keep their demo devices (their IMEIs) for their reporting status.
  const vrows = vehicles(s, cos, demoDevices(s));
  const srows = cos.flatMap((c) =>
    ((s.rows[c.id] || {}).sim || []).map((r) => ({
      c,
      r,
      st: r[7] === 'Active' ? 'Active' : 'Inactive',
    })),
  );
  const tabs: [Tab, string, number][] = [
    ['veh', 'Vehicles', vrows.length],
    ['dev', 'Devices', devs.length],
    ['sim', 'SIMs', srows.length],
  ];

  const head = (
    <>
      <div className="note">
        <Ic n="info" s={14} />
        <span>All your companies in one list. Open a row to manage it inside its company.</span>
      </div>
      <div className="tabs">
        {tabs.map(([k, l, n]) => (
          <button
            type="button"
            key={k}
            className={'tab' + (k === tab ? ' on' : '')}
            onClick={() => {
              setTab(k);
              setFf({ q: '', co: '', st: '' });
            }}
          >
            {l} <small>{n}</small>
          </button>
        ))}
      </div>
    </>
  );

  if (tab === 'dev')
    return (
      <MvtsRoot toast={toast} top={<CtxPick />}>
        {head}
        <Monitor
          s={s}
          tab={mon}
          setTab={setMon}
          f={mf}
          setF={setMf}
          devSel={devSel}
          setDevSel={setDevSel}
          onExport={() => {
            const n = downloadCsv(
              'devices',
              [
                'Company',
                'IMEI',
                'Name',
                'Make',
                'Model',
                'Solution',
                'Vehicle',
                'Status',
                'Connectivity',
              ],
              devs.map((x) => [
                coById(s, x.co)?.n || x.coName || '',
                x.imei,
                x.name,
                x.make,
                x.model,
                (s.CM.pub.sol[x.sol] || {}).n || '',
                x.plate,
                x.status,
                nt(s, x),
              ]),
            );
            showToast('Exported ' + n + ' rows');
          }}
        />
      </MvtsRoot>
    );

  const set = (k: keyof Ff) => (v: string) => setFf({ ...ff, [k]: v });
  const q = ff.q.trim().toLowerCase();
  const keep = (x: { c: { id: string; n: string }; r: string[]; st: string }) =>
    (!ff.co || x.c.id === ff.co) &&
    (!ff.st || x.st === ff.st) &&
    // P-0045: vehicles are found by plate and the operator's Tag ID, not by the call sign (column 2)
    (!q ||
      (tab === 'veh'
        ? x.c.n + ' ' + x.r.filter((_, j) => j !== 2).join(' ') + ' ' + operatorTag(s, x.c.id, x.r)
        : x.c.n + ' ' + x.r.join(' ')
      )
        .toLowerCase()
        .includes(q));
  const flt = (
    <div className="cdfilt">
      <input
        className="cmin"
        placeholder="Search"
        aria-label="Search"
        value={ff.q}
        onChange={(e) => set('q')(e.target.value)}
      />
      <PhSelect
        value={ff.co}
        onChange={set('co')}
        empty="All companies"
        opts={cos.map((c) => [c.id, c.n])}
      />
      <PhSelect
        value={ff.st}
        onChange={set('st')}
        empty="All statuses"
        opts={(tab === 'veh'
          ? ['Reporting', 'No Transmission', 'Never connected', 'No device']
          : ['Active', 'Inactive']
        ).map((x) => [x, x])}
      />
    </div>
  );

  if (tab === 'veh') {
    const list = vrows.filter(keep);
    return (
      <MvtsRoot toast={toast} top={<CtxPick />}>
        {head}
        {flt}
        <div className="card">
          <div className="gridwrap cmtw">
            <table className="cmtbl">
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Plate number</th>
                  <th>Operator tag ID</th>
                  <th>Group</th>
                  <th>Make and model</th>
                  <th>Device IMEI</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {list.length ? (
                  list.map((x, i) => (
                    <tr key={x.c.id + i}>
                      <td>{x.c.n}</td>
                      <td className="key">{x.r[1]}</td>
                      <td>{operatorTag(s, x.c.id, x.r) || '—'}</td>
                      <td>{x.r[0]}</td>
                      <td>{x.r[5] + ' ' + x.r[6]}</td>
                      <td>{x.r[8]}</td>
                      <td>
                        <span
                          className={
                            'pill ' +
                            (x.st === 'Reporting'
                              ? 'ok'
                              : x.st === 'No Transmission'
                                ? 'bad'
                                : 'neu')
                          }
                        >
                          {x.st}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn2"
                          onClick={() => navigate('/mvts-co/' + x.c.id + '/vehicle')}
                        >
                          Open in company
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={8} className="hint">
                      No vehicles
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </MvtsRoot>
    );
  }

  const list = srows.filter(keep);
  return (
    <MvtsRoot toast={toast} top={<CtxPick />}>
      {head}
      {flt}
      <div className="card">
        <div className="gridwrap cmtw">
          <table className="cmtbl">
            <thead>
              <tr>
                <th>Company</th>
                <th>SIM number</th>
                <th>Paired device</th>
                <th>Provider</th>
                <th>Plan</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.length ? (
                list.map((x, i) => (
                  <tr key={x.c.id + i}>
                    <td>{x.c.n}</td>
                    <td className="key">{x.r[0]}</td>
                    <td>{x.r[1]}</td>
                    <td>{x.r[3]}</td>
                    <td>{x.r[4]}</td>
                    <td>
                      <span className={'pill ' + (x.st === 'Active' ? 'ok' : 'neu')}>{x.st}</span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn2"
                        onClick={() => navigate('/mvts-co/' + x.c.id + '/sim')}
                      >
                        Open in company
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="hint">
                    No SIMs
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </MvtsRoot>
  );
}

/** Devices tab: Devices / Not transmitting / Delivery failures (the design's cdMonView). */
function Monitor(p: {
  s: State;
  tab: MonTab;
  setTab: (t: MonTab) => void;
  f: Mf;
  setF: (f: Mf) => void;
  devSel: string | null;
  setDevSel: (id: string | null) => void;
  onExport: () => void;
}) {
  const { s, f } = p;
  const cos = scope(s).filter((c) => c.status !== 'Draft');
  const ids = cos.map((c) => c.id);
  const all = partnerDevices(s);
  const coOpts: [string, string][] = [
    ...cos.map((c): [string, string] => [c.id, c.n]),
    ...realOnlyCos(s).map((c): [string, string] => [c.id, c.n]),
  ];
  const tabs = (
    <div className="tabs">
      {(
        [
          ['dev', 'Devices'],
          ['nt', 'Not transmitting'],
          ['df', 'Delivery failures'],
        ] as const
      ).map(([k, l]) => (
        <button
          type="button"
          key={k}
          className={'tab' + (k === p.tab ? ' on' : '')}
          onClick={() => p.setTab(k)}
        >
          {l}
        </button>
      ))}
    </div>
  );

  if (p.tab === 'df') {
    const jobs = s.jobs
      .filter((j) => ['Failed', 'Expired'].includes(j.status || '') && ids.includes(j.co || 'c1'))
      .slice()
      .reverse() as any[];
    return (
      <>
        {tabs}
        <div className="card">
          <div className="chead">
            <h3>Notification delivery failures</h3>
            <span className="sp" />
            <small>E-mail and SMS that could not be delivered</small>
          </div>
          <div className="gridwrap cmtw">
            <table className="cmtbl">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Company</th>
                  <th>Alert</th>
                  <th>Channel</th>
                  <th>Recipient</th>
                  <th>Status</th>
                  <th>Reason</th>
                </tr>
              </thead>
              <tbody>
                {jobs.length ? (
                  jobs.map((j, i) => (
                    <tr key={i}>
                      <td>{fmtT(j.triggeredAt)}</td>
                      <td>{coById(s, j.co || 'c1')?.n || ''}</td>
                      <td>{'Alert ' + j.alertId}</td>
                      <td>{j.ch}</td>
                      <td>{j.rc}</td>
                      <td>
                        <span className="pill bad">{j.status}</span>
                      </td>
                      <td>{j.reason || ''}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="hint">
                      No delivery failures
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </>
    );
  }

  let list = all;
  if (p.tab === 'nt') list = list.filter((d) => ['Not transmitting', 'Never'].includes(nt(s, d)));
  if (f.co) list = list.filter((d) => d.co === f.co);
  if (f.sol) list = list.filter((d) => d.sol === f.sol);
  if (f.make) list = list.filter((d) => d.make === f.make);
  if (f.st) list = list.filter((d) => d.status === f.st);
  if (f.conn) list = list.filter((d) => nt(s, d) === f.conn);
  const cnt = (k: string) => all.filter((d) => nt(s, d) === k).length;
  const set = (k: keyof Mf) => (v: string) => p.setF({ ...f, [k]: v });

  return (
    <>
      {tabs}
      <Kpis
        list={[
          ['Devices', all.length, '#025EFE', 'cpu'],
          ['Online', cnt('Online'), '#009863', 'check'],
          ['Not transmitting over 24 h', cnt('Not transmitting'), '#D92D20', 'ban'],
          ['Never connected', cnt('Never'), '#6B7785', 'info'],
        ]}
      />
      <div className="card">
        <div className="chead">
          <h3>{p.tab === 'nt' ? 'Devices not transmitting' : 'Devices across customers'}</h3>
          <span className="sp" />
          <PhSelect value={f.co} onChange={set('co')} empty="All companies" opts={coOpts} />
          <PhSelect
            value={f.sol}
            onChange={set('sol')}
            empty="All solutions"
            opts={Object.entries(s.CM.pub.sol).map(([k, x]: [string, any]) => [k, x.n])}
          />
          <PhSelect
            value={f.make}
            onChange={set('make')}
            empty="All device types"
            opts={[...new Set(all.map((d) => d.make).filter(Boolean))].map((m) => [m, m])}
          />
          <PhSelect
            value={f.st}
            onChange={set('st')}
            empty="Any status"
            opts={[
              ['Active', 'Active'],
              ['Inactive', 'Inactive'],
            ]}
          />
          {p.tab === 'dev' ? (
            <PhSelect
              value={f.conn}
              onChange={set('conn')}
              empty="Any connectivity"
              opts={[
                ['Online', 'Online'],
                ['Recent', 'Under 24 h'],
                ['Not transmitting', 'Over 24 h'],
                ['Never', 'Never'],
              ]}
            />
          ) : null}
          <button type="button" className="btn2" onClick={p.onExport}>
            <Ic n="download" s={13} />
            Export
          </button>
        </div>
        <div style={{ padding: '0 12px 12px' }}>
          <DevTable s={s} list={list} sel={p.devSel} setSel={p.setDevSel} />
        </div>
        <div className="hint" style={{ padding: '0 12px 12px' }}>
          Read-only. Your devices with customers, from the database: allocated by the Platform Admin
          and assigned in Device inventory, or added by the customer. Not transmitting = no data for
          more than 24 hours.
        </div>
      </div>
    </>
  );
}

function DevTable(p: {
  s: State;
  list: Device[];
  sel: string | null;
  setSel: (id: string | null) => void;
}) {
  const { s } = p;
  return (
    <div className="gridwrap cmtw" style={{ padding: 0 }}>
      <table className="cmtbl">
        <thead>
          <tr>
            <th>Company</th>
            <th>IMEI</th>
            <th>Name</th>
            <th>Make and model</th>
            <th>Solution</th>
            <th>Vehicle</th>
            <th>Status</th>
            <th>Connectivity</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {p.list.length ? (
            p.list.flatMap((d) => {
              const c = nt(s, d);
              const open = p.sel === d.id;
              const row = (
                <tr className={open ? 'cmon' : ''} key={d.id}>
                  <td>{coById(s, d.co)?.n || d.coName || d.co}</td>
                  <td className="key">{d.imei}</td>
                  <td>{d.name}</td>
                  <td>
                    {d.make} {d.model}
                  </td>
                  <td>{(s.CM.pub.sol[d.sol] || {}).n || '—'}</td>
                  <td>{d.plate || 'Not mapped'}</td>
                  <td>
                    <span className={'pill ' + (d.status === 'Active' ? 'ok' : 'neu')}>
                      {d.status}
                    </span>
                  </td>
                  <td>
                    <span
                      className={
                        'pill ' + (c === 'Online' ? 'ok' : c === 'Recent' ? 'warn' : 'bad')
                      }
                    >
                      {c}
                    </span>
                    <div className="hint">{d.last ? fmtT(d.last) : 'No data received'}</div>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn2"
                      onClick={() => p.setSel(open ? null : d.id)}
                    >
                      {open ? 'Close' : 'View'}
                    </button>
                  </td>
                </tr>
              );
              return open
                ? [
                    row,
                    <tr className="cmedit" key={d.id + '-detail'}>
                      <td colSpan={9}>
                        <DevDetail s={s} d={d} />
                      </td>
                    </tr>,
                  ]
                : [row];
            })
          ) : (
            <tr>
              <td colSpan={9} className="hint">
                No devices
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

/** Read-only device detail (same screen the customer uses). */
function DevDetail({ s, d }: { s: State; d: Device }) {
  const navigate = useNavigate();
  const co = coById(s, d.co);
  const f = (k: keyof Device, l: string) => (
    <label className="cmf">
      <span>{l}</span>
      <input className="cmin" value={String(d[k] || '')} disabled readOnly />
    </label>
  );
  return (
    <div className="sec cmin-sec">
      <h4>
        <Ic n="cpu" s={16} />
        {d.name} · {d.imei}
        <span className="sp" />
        {co && co.status !== 'Draft' ? (
          <button
            type="button"
            className="btn2"
            onClick={() => navigate('/mvts-co/' + d.co + '/device')}
          >
            Manage in {co.n}
          </button>
        ) : null}
        <small className="hint">Read-only · same detail screen the customer uses</small>
      </h4>
      <div className="cmform">
        {f('name', 'Device name')}
        <label className="cmf">
          <span>IMEI</span>
          <input className="cmin" value={d.imei} disabled readOnly />
        </label>
        {f('make', 'Manufacturer')}
        {f('model', 'Model')}
        {f('plate', 'Vehicle (Plate No)')}
        {f('sim', 'SIM card number')}
        <label className="cmf">
          <span>Status</span>
          <select className="cmin" value={d.status} disabled>
            {['Active', 'Inactive'].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <div className="cmf">
          <span>Warranty expiry</span>
          <b>{d.warranty || '—'}</b>
        </div>
        <div className="cmf">
          <span>Last message</span>
          <b>{d.last ? fmtT(d.last) : 'Never'}</b>
        </div>
      </div>
    </div>
  );
}

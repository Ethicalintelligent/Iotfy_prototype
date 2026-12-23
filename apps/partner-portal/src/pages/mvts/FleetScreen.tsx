// Partner Portal › Fleet and devices (the design's cdFleetView + cdMonView, as React). One menu for
// vehicles, devices and SIM cards of all the partner's customers (14 Dec 2026, developer's request:
// Device inventory and Fleet were merged so a device is listed once). Devices: DevicesTab.tsx (real
// devices from Neon, assign from stock) and SimsTab.tsx (real SIM cards); vehicles and delivery failures:
// the design's demo data.
/* eslint-disable @typescript-eslint/no-explicit-any -- the design's demo records are loosely shaped */
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@iotify/auth';
import { coById, demoDevices, operatorTag, scope, useMvts, vehicles } from './data/store';
import { IconBtn, MvtsRoot, PhSelect, fmtT, useToast } from './ui';
import { CtxPick } from './CtxPick';
import { DevicesTab } from './DevicesTab';
import { SimsTab, useSimRows } from './SimsTab';
import { useInventory } from '../devices/inventory';

type Tab = 'veh' | 'dev' | 'pc' | 'sim' | 'df';
interface Ff {
  q: string;
  co: string;
  st: string;
}

export default function FleetScreen() {
  const s = useMvts();
  // Opened from a Dashboard tile or the old Device inventory link:
  // ?tab=veh|dev|pc|sim|df&st=<status>&co=<company>&mon=nt (devices not transmitting) | df (delivery failures)
  // (pc = Devices per customer, its own tab since 15 Dec 2026)
  const [params] = useSearchParams();
  const p0 = (k: string) => params.get(k) || '';
  const [tab, setTab] = useState<Tab>(
    p0('mon') === 'df'
      ? 'df'
      : ((['veh', 'dev', 'pc', 'sim', 'df'].includes(p0('tab')) ? p0('tab') : 'veh') as Tab),
  );
  // the customer the Devices tab opens on (from the URL, or a row of Devices per customer)
  const [devCo, setDevCo] = useState(p0('co'));
  const [ff, setFf] = useState<Ff>({ q: '', co: p0('co'), st: p0('st') });
  const auth = useAuth();
  const inv = useInventory(auth.account ?? '');
  const sims = useSimRows(s, auth.account ?? '');
  const [toast, showToast] = useToast();
  const navigate = useNavigate();

  const cos = scope(s).filter((c) => c.status !== 'Draft');
  // The demo vehicles keep their demo devices (their IMEIs) for their reporting status.
  const vrows = vehicles(s, cos, demoDevices(s));
  const ids = cos.map((c) => c.id);
  const jobs = s.jobs
    .filter((j) => ['Failed', 'Expired'].includes(j.status || '') && ids.includes(j.co || 'c1'))
    .slice()
    .reverse() as any[];
  const tabs: [Tab, string, number][] = [
    ['veh', 'Vehicles', vrows.length],
    ['dev', 'Devices', inv.units.length],
    [
      'pc',
      'Devices per customer',
      new Set(inv.units.filter((u) => u.d.company_id != null).map((u) => u.d.company_id)).size,
    ],
    ['sim', 'SIM cards', sims.rows.length],
    ['df', 'Delivery failures', jobs.length],
  ];

  const head = (
    <>
      <div className="tabs">
        {tabs.map(([k, l, n]) => (
          <button
            type="button"
            key={k}
            className={'tab' + (k === tab ? ' on' : '')}
            onClick={() => {
              setTab(k);
              setFf({ q: '', co: '', st: '' });
              setDevCo('');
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
        <DevicesTab
          key={devCo}
          s={s}
          tile0={p0('mon') === 'nt' ? 'nt' : ''}
          co0={devCo}
          toast={showToast}
        />
      </MvtsRoot>
    );

  if (tab === 'pc')
    return (
      <MvtsRoot toast={toast} top={<CtxPick />}>
        {head}
        <DevicesTab
          s={s}
          mode="customers"
          onCustomer={(c) => {
            setDevCo(c);
            setTab('dev');
          }}
          toast={showToast}
        />
      </MvtsRoot>
    );

  if (tab === 'df')
    return (
      <MvtsRoot toast={toast} top={<CtxPick />}>
        {head}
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
      </MvtsRoot>
    );

  const set = (k: keyof Ff) => (v: string) => setFf({ ...ff, [k]: v });
  const q = ff.q.trim().toLowerCase();
  const keep = (x: { c: { id: string; n: string }; r: string[]; st: string }) =>
    (!ff.co || x.c.id === ff.co) &&
    (!ff.st || x.st === ff.st) &&
    // P-0079: vehicles are found by plate and the operator's Tag ID, not by the call sign (column 2)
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
                  <th>Action</th>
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
                        <div className="acts">
                          <IconBtn
                            n="building"
                            label={'Open in ' + x.c.n}
                            onClick={() => navigate('/mvts-co/' + x.c.id + '/vehicle')}
                          />
                        </div>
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

  // SIM cards: the real SIM cards from the database (14 Dec 2026)
  return (
    <MvtsRoot toast={toast} top={<CtxPick />}>
      {head}
      <SimsTab s={s} co0={p0('co')} toast={showToast} />
    </MvtsRoot>
  );
}

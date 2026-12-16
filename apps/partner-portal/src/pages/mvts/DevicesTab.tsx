// Partner Portal › Fleet and devices › Devices (14 Dec 2026, developer's request: Device inventory and
// Fleet › Devices were one list twice; now one tab). Every device the Platform Admin gave the partner,
// from the database: in stock, with customers and installed. Status tiles filter the list; Assign,
// Reassign and Return to stock come from Device inventory (`../devices/inventory.tsx`, same rules and
// activity log); connectivity, View and Export come from Fleet (the design's cdMonView).
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Note } from '@iotify/ui';
import { useAuth } from '@iotify/auth';
import { AssignModal, ReturnModal, useInventory, type Unit } from '../devices/inventory';
import { coById, nt, partnerDevices, type Device, type State } from './data/store';
import { IconBtn, Ic, PhSelect, downloadCsv, fmtT } from './ui';

/** Status tiles: all, assignment (stock / customers / installed / faulty) and connectivity. */
type TileKey = '' | 'stock' | 'cust' | 'own' | 'inst' | 'off' | 'online' | 'nt';
/** Who owns the unit (core change request 025), as shown in the grid */
const OWNER_LABEL = { PARTNER: ['Partner', 'info'], CUSTOMER: ["Customer's own", 'neu'] } as const;
const CONN_LABEL: Record<string, string> = {
  Online: 'Online',
  Recent: 'Under 24 h',
  'Not transmitting': 'Not transmitting',
  Never: 'Never reported',
};
const ASSIGN_LABEL: Record<Unit['assign'], [string, string]> = {
  'In partner stock': ['In your stock', 'warn'],
  'With customer': ['With customer', 'info'],
  Installed: ['Installed', 'ok'],
  Faulty: ['Faulty', 'bad'],
  Inactive: ['Inactive', 'neu'],
};

/** rows shown at first; Show more adds the next page */
const PAGE = 25;

interface Row {
  u: Unit;
  /** the design company (or 'r' + real id) the device is with; '' = in stock */
  co: string;
  coName: string;
  dev?: Device;
  conn: string;
}

export function DevicesTab(p: {
  s: State;
  /** first tile (from the Dashboard: 'nt' = not transmitting) */
  tile0?: string;
  co0?: string;
  /** 'customers': only the Devices per customer list (its own Fleet and devices tab, 15 Dec 2026) */
  mode?: 'list' | 'customers';
  /** Devices per customer: open the Devices tab for that customer */
  onCustomer?: (co: string) => void;
  toast: (m: string) => void;
}) {
  const { s } = p;
  const auth = useAuth();
  const dealer = auth.account ?? '';
  const readOnly = !!auth.support;
  const inv = useInventory(dealer);
  const [tile, setTile] = useState<TileKey>((p.tile0 as TileKey) || '');
  const [co, setCo] = useState(p.co0 || '');
  const [sol, setSol] = useState('');
  const [make, setMake] = useState('');
  const [owner, setOwner] = useState('');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<number[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  const [assign, setAssign] = useState<{ ids: number[]; re?: boolean } | null>(null);
  const [back, setBack] = useState<Unit | null>(null);
  const [limit, setLimit] = useState(PAGE);

  if (!dealer) return <Note>Sign in as a partner to see its devices.</Note>;
  if (inv.error) return <Note tone="red">{inv.error.message}</Note>;
  if (!inv.ready) return <div className="hint">Loading devices from the database…</div>;

  // The same device as the other MVTS screens see it (design company, solution, SIM, plate).
  const devById = new Map(partnerDevices(s).map((d) => [d.id, d]));
  const rows: Row[] = inv.units.map((u) => {
    const dev = devById.get('d' + u.d.id);
    const c = dev?.co ?? (u.d.company_id != null ? 'r' + u.d.company_id : '');
    return {
      u,
      dev,
      co: c,
      coName: (c && coById(s, c)?.n) || u.company?.name || '',
      conn: nt(s, dev ?? ({ co: c, last: u.last } as Device)),
    };
  });
  const isOff = (r: Row) => r.u.assign === 'Faulty' || r.u.assign === 'Inactive';
  const TILE: Record<TileKey, (r: Row) => boolean> = {
    '': () => true,
    stock: (r) => r.u.assign === 'In partner stock',
    cust: (r) => r.u.d.company_id != null,
    inst: (r) => r.u.assign === 'Installed',
    off: isOff,
    own: (r) => r.u.owner === 'CUSTOMER',
    online: (r) => r.conn === 'Online',
    nt: (r) => r.conn === 'Not transmitting' || (r.conn === 'Never' && !!r.co),
  };
  const tiles: [TileKey, string, string, string][] = [
    ['', 'All devices', 'cpu', 't-all'],
    ['stock', 'In your stock', 'inbox', 't-warn'],
    ['cust', 'With customers', 'building', 't-info'],
    ['own', "Customers' own", 'user', 't-neu'],
    ['inst', 'Installed on vehicles', 'truck', 't-ok'],
    ['online', 'Online', 'check', 't-ok'],
    ['nt', 'Not transmitting', 'ban', 't-bad'],
    ['off', 'Faulty or inactive', 'lock', 't-neu'],
  ];

  const qq = q.trim().toLowerCase();
  const list = rows
    .filter(TILE[tile])
    .filter((r) => !co || (co === 'stock' ? !r.co : r.co === co))
    .filter((r) => !sol || r.dev?.sol === sol)
    .filter((r) => !make || (r.dev?.make || r.u.model) === make)
    .filter((r) => !owner || r.u.owner === owner)
    .filter(
      (r) =>
        !qq ||
        [r.u.name, r.u.d.imei, r.u.model, r.dev?.make, r.coName, r.u.vehicle, r.u.d.serial_no]
          .join(' ')
          .toLowerCase()
          .includes(qq),
    );
  const coOpts: [string, string][] = [
    ['stock', 'Your stock (not with a customer)'],
    ...[...new Map(rows.filter((r) => r.co).map((r) => [r.co, r.coName]))].sort((a, b) =>
      a[1].localeCompare(b[1]),
    ),
  ];
  const selRows = rows.filter((r) => sel.includes(r.u.d.id!));
  const selStock = selRows.filter((r) => r.u.assign === 'In partner stock');
  const allIds = list.map((r) => r.u.d.id!);
  const allOn = allIds.length > 0 && allIds.every((id) => sel.includes(id));

  const exportCsv = () => {
    const n = downloadCsv(
      'devices',
      [
        'Device',
        'IMEI',
        'Make',
        'Model',
        'Customer',
        'Vehicle',
        'Solution',
        'Status',
        'Connectivity',
        'Last report',
        'Owned by',
      ],
      list.map((r) => [
        r.u.name,
        r.u.d.imei ?? '',
        r.dev?.make ?? '',
        r.u.model,
        r.coName || 'Your stock',
        r.u.vehicle,
        (r.dev && (s.CM.pub.sol[r.dev.sol] || {}).n) || '',
        ASSIGN_LABEL[r.u.assign][0],
        CONN_LABEL[r.conn] ?? r.conn,
        r.u.last ? fmtT(r.u.last) : 'Never',
        OWNER_LABEL[r.u.owner][0],
      ]),
    );
    p.toast('Exported ' + n + ' rows');
  };

  // Devices per customer (Device inventory's customer-wise distribution); a row filters the list.
  const dist = [...new Map(rows.filter((r) => r.co).map((r) => [r.co, r.coName]))]
    .map(([id, n]) => {
      const l = rows.filter((r) => r.co === id);
      return {
        id,
        n,
        total: l.length,
        inst: l.filter((r) => r.u.assign === 'Installed').length,
        online: l.filter((r) => r.conn === 'Online').length,
        nt: l.filter(TILE.nt).length,
      };
    })
    .sort((a, b) => b.total - a.total);

  if (p.mode === 'customers')
    return (
      <>
        <div className="card">
          <div className="chead">
            <h3>Devices per customer</h3>
            <span className="sp" />
            <small>{dist.length} customers with devices</small>
          </div>
          <div className="gridwrap cmtw">
            <table className="cmtbl">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Devices</th>
                  <th>Installed</th>
                  <th>Online</th>
                  <th>Not transmitting</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {dist.length ? (
                  dist.map((x) => (
                    <tr key={x.id}>
                      <td>{x.n}</td>
                      <td>{x.total}</td>
                      <td>{x.inst}</td>
                      <td>{x.online}</td>
                      <td>{x.nt}</td>
                      <td>
                        <div className="acts">
                          <IconBtn
                            n="eye"
                            label={'Show ' + x.n + "'s devices"}
                            onClick={() => p.onCustomer?.(x.id)}
                          />
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="hint">
                      No device is with a customer yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
        <div className="hint">
          Every customer that holds devices, with how many are installed, online and not
          transmitting. The eye opens the Devices tab for that customer.
        </div>
      </>
    );

  return (
    <>
      {inv.logMissing ? (
        <div className="note">
          <Ic n="info" s={14} />
          <span>
            This database has no partner activity log yet (core.partner_activity, migration 017).
            Assignments are saved without a log entry until the admin applies it.
          </span>
        </div>
      ) : null}
      <div className="gv-sum">
        {tiles.map(([k, l, ic, tone]) => (
          <button
            type="button"
            key={l}
            className={'gv-tile' + (tile === k ? ' on' : '')}
            onClick={() => setTile(k)}
          >
            <i className={tone}>
              <Ic n={ic} s={18} />
            </i>
            <span>
              <small>{l}</small>
              <b>{rows.filter(TILE[k]).length}</b>
            </span>
          </button>
        ))}
      </div>
      <div className="gv-bar">
        <label className="gv-search">
          <Ic n="search" s={14} />
          <input
            placeholder="Search device, IMEI, customer, vehicle…"
            aria-label="Search devices"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <PhSelect value={co} onChange={setCo} empty="All customers" opts={coOpts} />
        <PhSelect
          value={sol}
          onChange={setSol}
          empty="All solutions"
          opts={Object.entries(s.CM.pub.sol).map(([k, x]) => [k, (x as { n: string }).n])}
        />
        <PhSelect
          value={make}
          onChange={setMake}
          empty="All device types"
          opts={[...new Set(rows.map((r) => r.dev?.make || r.u.model).filter(Boolean))]
            .sort()
            .map((m) => [m, m])}
        />
        <PhSelect
          value={owner}
          onChange={setOwner}
          empty="All owners"
          opts={[
            ['PARTNER', 'Partner devices'],
            ['CUSTOMER', "Customers' own devices"],
          ]}
        />
        <span className="sp" />
        <button type="button" className="btn2" onClick={exportCsv}>
          <Ic n="download" s={13} />
          Export
        </button>
        {readOnly ? null : sel.length ? (
          <>
            <span className="pill info">{sel.length} selected</span>
            <button type="button" className="btn2" onClick={() => setSel([])}>
              Clear
            </button>
            <button
              type="button"
              className="cta"
              disabled={!selStock.length}
              onClick={() => setAssign({ ids: selStock.map((r) => r.u.d.id!) })}
            >
              <Ic n="plus" s={14} />
              Assign {selStock.length} to a customer
            </button>
          </>
        ) : (
          <button type="button" className="cta" onClick={() => setAssign({ ids: [] })}>
            <Ic n="plus" s={14} />
            Assign devices
          </button>
        )}
      </div>
      {sel.length && selStock.length < sel.length ? (
        <div className="note">
          <Ic n="info" s={14} />
          <span>
            {sel.length - selStock.length} of the selected devices are already with a customer: only
            devices in your stock can be assigned.
          </span>
        </div>
      ) : null}

      <div className="card">
        <div className="gridwrap cmtw">
          <table className="cmtbl">
            <thead>
              <tr>
                {readOnly ? null : (
                  <th style={{ width: 36 }}>
                    <input
                      type="checkbox"
                      aria-label="Select all devices in the list"
                      checked={allOn}
                      onChange={() =>
                        setSel(
                          allOn
                            ? sel.filter((id) => !allIds.includes(id))
                            : [...new Set([...sel, ...allIds])],
                        )
                      }
                    />
                  </th>
                )}
                <th>Device</th>
                <th>IMEI</th>
                <th>Make and model</th>
                <th>Customer</th>
                <th>Owned by</th>
                <th>Vehicle</th>
                <th>Status</th>
                <th>Connectivity</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {list.length ? (
                list.slice(0, limit).flatMap((r) => {
                  const id = r.u.d.id!;
                  const [al, at] = ASSIGN_LABEL[r.u.assign];
                  const isOpen = open === id;
                  const row = (
                    <tr key={id} className={isOpen ? 'cmon' : ''}>
                      {readOnly ? null : (
                        <td>
                          <input
                            type="checkbox"
                            aria-label={'Select ' + r.u.d.imei}
                            checked={sel.includes(id)}
                            onChange={() =>
                              setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id])
                            }
                          />
                        </td>
                      )}
                      <td>{r.u.name}</td>
                      <td className="key">{r.u.d.imei}</td>
                      <td>{[r.dev?.make, r.u.model].filter(Boolean).join(' ')}</td>
                      <td>{r.coName || <span className="hint">Your stock</span>}</td>
                      <td>
                        <span className={'pill ' + OWNER_LABEL[r.u.owner][1]}>
                          {OWNER_LABEL[r.u.owner][0]}
                        </span>
                      </td>
                      <td>{r.u.vehicle || <span className="hint">—</span>}</td>
                      <td>
                        <span className={'pill ' + at}>{al}</span>
                      </td>
                      <td>
                        {r.co || r.u.last ? (
                          <>
                            <span
                              className={
                                'pill ' +
                                (r.conn === 'Online'
                                  ? 'ok'
                                  : r.conn === 'Recent'
                                    ? 'warn'
                                    : r.conn === 'Never'
                                      ? 'neu'
                                      : 'bad')
                              }
                            >
                              {CONN_LABEL[r.conn] ?? r.conn}
                            </span>
                            {r.u.last ? <div className="hint">{fmtT(r.u.last)}</div> : null}
                          </>
                        ) : (
                          <span className="hint">—</span>
                        )}
                      </td>
                      <td>
                        <div className="acts">
                          <IconBtn
                            n="eye"
                            label={isOpen ? 'Close details' : 'View'}
                            on={isOpen}
                            onClick={() => setOpen(isOpen ? null : id)}
                          />
                          {readOnly ? null : r.u.assign === 'In partner stock' ? (
                            <IconBtn
                              n="link"
                              label="Assign to a customer"
                              onClick={() => setAssign({ ids: [id] })}
                            />
                          ) : r.u.assign === 'With customer' && r.u.owner === 'PARTNER' ? (
                            <>
                              <IconBtn
                                n="refresh"
                                label="Reassign to another customer"
                                onClick={() => setAssign({ ids: [id], re: true })}
                              />
                              <IconBtn
                                n="inbox"
                                label="Return to stock"
                                onClick={() => setBack(r.u)}
                              />
                            </>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                  return isOpen
                    ? [
                        row,
                        <tr className="cmedit" key={id + '-detail'}>
                          <td colSpan={readOnly ? 9 : 10}>
                            <Detail s={s} r={r} />
                          </td>
                        </tr>,
                      ]
                    : [row];
                })
              ) : (
                <tr>
                  <td colSpan={readOnly ? 9 : 10} className="hint">
                    {rows.length
                      ? 'No device matches these filters.'
                      : 'The Platform Admin has not given your account any device yet.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {list.length > limit ? (
          <div style={{ padding: '10px 16px 0', display: 'flex', gap: 8, alignItems: 'center' }}>
            <button type="button" className="btn2" onClick={() => setLimit(limit + PAGE)}>
              Show more ({list.length - limit} more)
            </button>
            <button type="button" className="btn2" onClick={() => setLimit(list.length)}>
              Show all {list.length}
            </button>
          </div>
        ) : null}
        <div className="hint" style={{ padding: '8px 16px 12px' }}>
          Devices the Platform Admin gave your account, and devices your customers added (Owned by:
          Partner or Customer's own, as the customer chose in its device form). Assign devices from
          your stock to a customer; a customer's own device stays with the customer, and a device
          fitted on a vehicle is removed by the customer first. Not transmitting = no data for more
          than 24 hours.
        </div>
      </div>

      {assign ? (
        <AssignModal
          dealer={dealer}
          units={inv.units}
          companies={inv.companies}
          start={assign.ids}
          reassign={!!assign.re}
          logOk={!inv.logMissing}
          onClose={() => setAssign(null)}
          onDone={(n, name) => {
            setAssign(null);
            setSel([]);
            p.toast(`${n} device${n === 1 ? '' : 's'} assigned to ${name}`);
          }}
          refetch={inv.refetch}
        />
      ) : null}
      {back ? (
        <ReturnModal
          dealer={dealer}
          list={[back]}
          logOk={!inv.logMissing}
          onClose={() => setBack(null)}
          onDone={() => {
            p.toast('Returned to your stock: ' + back.d.imei);
            setBack(null);
          }}
          refetch={inv.refetch}
        />
      ) : null}
    </>
  );
}

/** Read-only device detail (same fields as the customer's device screen). */
function Detail({ s, r }: { s: State; r: Row }) {
  const navigate = useNavigate();
  const co = r.co ? coById(s, r.co) : undefined;
  const fld = (l: string, v: string | null | undefined) => (
    <label className="cmf">
      <span>{l}</span>
      <input className="cmin" value={v || ''} disabled readOnly />
    </label>
  );
  return (
    <div className="sec cmin-sec">
      <h4>
        <Ic n="cpu" s={16} />
        {r.u.name} · {r.u.d.imei}
        <span className="sp" />
        {co && co.status !== 'Draft' ? (
          <button
            type="button"
            className="btn2"
            onClick={() => navigate('/mvts-co/' + co.id + '/device')}
          >
            Manage in {co.n}
          </button>
        ) : null}
        <small className="hint">Read-only</small>
      </h4>
      <div className="cmform">
        {fld('Device name', r.u.name)}
        {fld('IMEI', r.u.d.imei)}
        {fld('Serial number', r.u.d.serial_no)}
        {fld('Manufacturer', r.dev?.make)}
        {fld('Model', r.u.model)}
        {fld('Customer', r.coName || 'Your stock')}
        {fld('Owned by', OWNER_LABEL[r.u.owner][0])}
        {fld('Vehicle (Plate No)', r.u.vehicle)}
        {fld('SIM card number', r.dev?.sim)}
        {fld('Solution', r.dev ? (s.CM.pub.sol[r.dev.sol] || {}).n : '')}
        <div className="cmf">
          <span>Warranty expiry</span>
          <b>{r.u.d.warranty_expiry || '—'}</b>
        </div>
        <div className="cmf">
          <span>Last message</span>
          <b>{r.u.last ? fmtT(r.u.last) : 'Never'}</b>
        </div>
      </div>
    </div>
  );
}

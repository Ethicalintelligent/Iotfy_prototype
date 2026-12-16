// Partner Portal › Fleet and devices › SIM cards (14 Dec 2026, developer's request): the real SIM
// cards from the database instead of the design's demo SIMs. Every SIM the Platform Admin gave the
// partner (owner_dealer_id) and every SIM its customers hold, also the ones a customer added itself.
// "Owned by" (core change request 025): Partner or Customer's own, as the customer chose in its SIM
// form (GPS Vehicle Tracking › Manage › SIM Card). Read-only.
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Note } from '@iotify/ui';
import { useAuth } from '@iotify/auth';
import { useCompany, useDevice, useSimCard, type SimCardRow } from '@iotify/data';
import { coById, realIdOf, scope, type State } from './data/store';
import { IconBtn, Ic, PhSelect, downloadCsv } from './ui';

type TileKey = '' | 'stock' | 'cust' | 'own' | 'paired' | 'free';
const OWNER_LABEL = { PARTNER: ['Partner', 'info'], CUSTOMER: ["Customer's own", 'neu'] } as const;
const PAGE = 25;

interface Row {
  x: SimCardRow;
  owner: 'PARTNER' | 'CUSTOMER';
  /** the design company (or 'r' + real id) the SIM is with; '' = in the partner's stock */
  co: string;
  coName: string;
  device: string;
  active: boolean;
}

/** The partner's SIM cards (real database); also counted for the tab label. */
export function useSimRows(s: State, dealer: string) {
  const on = { enabled: !!dealer };
  const own = useSimCard({ owner_dealer_id: dealer }, on);
  const companies = useCompany({ dealer_id: dealer }, on);
  const companyIds = (companies.data ?? []).map((c) => c.id!);
  const onCo = { enabled: companyIds.length > 0 };
  const coSims = useSimCard({ company_id: companyIds }, onCo);
  const devs = useDevice({ company_id: companyIds }, onCo);
  const stockDevs = useDevice({ owner_dealer_id: dealer }, on);
  const rows = useMemo<Row[]>(() => {
    const pair = new Map<number, string>();
    for (const c of scope(s)) {
      const r = realIdOf(c);
      if (r != null) pair.set(r, c.id);
    }
    const coName = new Map((companies.data ?? []).map((c) => [c.id, c.name ?? 'Company ' + c.id]));
    const imeiOf = new Map<number, string>();
    for (const d of [...(stockDevs.data ?? []), ...(devs.data ?? [])])
      if (d.sim_card_id != null) imeiOf.set(d.sim_card_id, d.imei);
    const all = new Map<number, SimCardRow>();
    for (const x of [...(own.data ?? []), ...(coSims.data ?? [])]) all.set(x.id!, x);
    return [...all.values()]
      .sort((a, b) => (b.id ?? 0) - (a.id ?? 0))
      .map((x) => {
        const design = x.company_id != null ? pair.get(x.company_id) : undefined;
        const co = design ?? (x.company_id != null ? 'r' + x.company_id : '');
        return {
          x,
          owner: x.ownership === 'CUSTOMER' ? 'CUSTOMER' : 'PARTNER',
          co,
          coName:
            (design && coById(s, design)?.n) ||
            (x.company_id != null ? coName.get(x.company_id) || 'Company ' + x.company_id : ''),
          device: imeiOf.get(x.id!) ?? '',
          active: x.active !== false && x.status !== 'INACTIVE' && x.status !== 'SUSPENDED',
        } satisfies Row;
      });
  }, [s, own.data, coSims.data, devs.data, stockDevs.data, companies.data]);
  return {
    rows,
    ready: !!(own.data && companies.data),
    error: [own, companies, coSims].find((x) => x.error)?.error,
  };
}

export function SimsTab(p: { s: State; co0?: string; toast: (m: string) => void }) {
  const { s } = p;
  const auth = useAuth();
  const dealer = auth.account ?? '';
  const { rows, ready, error } = useSimRows(s, dealer);
  const navigate = useNavigate();
  const [tile, setTile] = useState<TileKey>('');
  const [co, setCo] = useState(p.co0 || '');
  const [owner, setOwner] = useState('');
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(PAGE);

  if (!dealer) return <Note>Sign in as a partner to see its SIM cards.</Note>;
  if (error) return <Note tone="red">{error.message}</Note>;
  if (!ready) return <div className="hint">Loading SIM cards from the database…</div>;

  const TILE: Record<TileKey, (r: Row) => boolean> = {
    '': () => true,
    stock: (r) => !r.co,
    cust: (r) => !!r.co,
    own: (r) => r.owner === 'CUSTOMER',
    paired: (r) => !!r.device,
    free: (r) => !r.device,
  };
  const tiles: [TileKey, string, string, string][] = [
    ['', 'All SIM cards', 'sim', 't-all'],
    ['stock', 'In your stock', 'inbox', 't-warn'],
    ['cust', 'With customers', 'building', 't-info'],
    ['own', "Customers' own", 'user', 't-neu'],
    ['paired', 'In a device', 'cpu', 't-ok'],
    ['free', 'Not in a device', 'minus', 't-neu'],
  ];
  const qq = q.trim().toLowerCase();
  const list = rows
    .filter(TILE[tile])
    .filter((r) => !co || (co === 'stock' ? !r.co : r.co === co))
    .filter((r) => !owner || r.owner === owner)
    .filter(
      (r) =>
        !qq ||
        [r.x.msisdn, r.x.iccid, r.x.provider, r.x.plan, r.coName, r.device]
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
  const exportCsv = () => {
    const n = downloadCsv(
      'sim-cards',
      ['SIM number', 'ICCID', 'Customer', 'Owned by', 'Device', 'Provider', 'Plan', 'Status'],
      list.map((r) => [
        r.x.msisdn ?? '',
        r.x.iccid,
        r.coName || 'Your stock',
        OWNER_LABEL[r.owner][0],
        r.device,
        r.x.provider ?? '',
        r.x.plan ?? '',
        r.active ? 'Active' : 'Inactive',
      ]),
    );
    p.toast('Exported ' + n + ' rows');
  };

  return (
    <>
      <div className="gv-sum">
        {tiles.map(([k, l, ic, tone]) => (
          <button
            type="button"
            key={l}
            className={'gv-tile' + (tile === k ? ' on' : '')}
            onClick={() => {
              setTile(k);
              setLimit(PAGE);
            }}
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
            placeholder="Search SIM number, ICCID, customer, device…"
            aria-label="Search SIM cards"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <PhSelect value={co} onChange={setCo} empty="All customers" opts={coOpts} />
        <PhSelect
          value={owner}
          onChange={setOwner}
          empty="All owners"
          opts={[
            ['PARTNER', 'Partner SIM cards'],
            ['CUSTOMER', "Customers' own SIM cards"],
          ]}
        />
        <span className="sp" />
        <button type="button" className="btn2" onClick={exportCsv}>
          <Ic n="download" s={13} />
          Export
        </button>
      </div>
      <div className="card">
        <div className="gridwrap cmtw">
          <table className="cmtbl">
            <thead>
              <tr>
                <th>SIM number</th>
                <th>ICCID</th>
                <th>Customer</th>
                <th>Owned by</th>
                <th>Device (IMEI)</th>
                <th>Provider</th>
                <th>Plan</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {list.length ? (
                list.slice(0, limit).map((r) => {
                  const design = r.co && coById(s, r.co);
                  return (
                    <tr key={r.x.id}>
                      <td className="key">{r.x.msisdn || '—'}</td>
                      <td>{r.x.iccid}</td>
                      <td>{r.coName || <span className="hint">Your stock</span>}</td>
                      <td>
                        <span className={'pill ' + OWNER_LABEL[r.owner][1]}>
                          {OWNER_LABEL[r.owner][0]}
                        </span>
                      </td>
                      <td>{r.device || <span className="hint">Not in a device</span>}</td>
                      <td>{r.x.provider || '—'}</td>
                      <td>{r.x.plan || '—'}</td>
                      <td>
                        <span className={'pill ' + (r.active ? 'ok' : 'neu')}>
                          {r.active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        {design && design.status !== 'Draft' ? (
                          <div className="acts">
                            <IconBtn
                              n="building"
                              label={'Open in ' + design.n}
                              onClick={() => navigate('/mvts-co/' + design.id + '/sim')}
                            />
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={9} className="hint">
                    {rows.length ? 'No SIM card matches these filters.' : 'No SIM cards yet.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {list.length > limit ? (
          <div style={{ padding: '10px 16px 0', display: 'flex', gap: 8 }}>
            <button type="button" className="btn2" onClick={() => setLimit(limit + PAGE)}>
              Show more ({list.length - limit} more)
            </button>
            <button type="button" className="btn2" onClick={() => setLimit(list.length)}>
              Show all {list.length}
            </button>
          </div>
        ) : null}
        <div className="hint" style={{ padding: '8px 16px 12px' }}>
          SIM cards the Platform Admin gave your account, and SIM cards your customers added (Owned
          by: Partner or Customer&apos;s own, as the customer chose in its SIM form). Read-only.
        </div>
      </div>
    </>
  );
}

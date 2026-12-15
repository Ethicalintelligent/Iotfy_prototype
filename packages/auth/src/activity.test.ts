import { describe, expect, it } from 'vitest';
import type { Batch, TableName } from '@iotify/data';
import { activityEventRow, activityRows, deviceText, withActivity, type ActivityContext } from './activity';

const CACHE: Record<string, Record<string, unknown>[]> = {
  tracked_asset: [{ id: 7, company_id: 1, name: 'Truck 7', code: 'KSA 1303', status: 'ACTIVE', group_id: 2, asset_info: { fuel: { tank: 80 } } }],
  asset_group: [
    { id: 2, name: 'North' },
    { id: 3, name: 'South' },
  ],
  vehicle_details: [{ asset_id: 7, make: 'Volvo', color: 'White' }],
  app_user: [{ id: 5, name: 'Sara', email: 'sara@example.test', mobile: '500', password_hash: 'old' }],
};
let n = 0;
const ctx = (over: Partial<ActivityContext['scope']> = {}): ActivityContext => ({
  scope: {
    companyId: '1',
    module: 'Manage',
    sections: [
      ['tracked_asset', 'Vehicle'],
      ['device', 'Device'],
    ],
    ...over,
  },
  cached: (t: TableName) => CACHE[t] ?? [],
  userId: 9,
  userName: 'Company A admin',
  device: 'Chrome 131 · Windows',
  newId: () => `UA-${++n}`,
});

describe('activityRows', () => {
  it('logs a new record once, not its detail rows', () => {
    const rows = activityRows(
      {
        upserts: [
          { table: 'tracked_asset', rows: [{ id: 8, name: 'Van', code: 'KSA 2000' }] },
          { table: 'vehicle_details', rows: [{ asset_id: 8, make: 'Ford' }] },
        ],
      } as Batch,
      ctx(),
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      action: 'RECORD_ADDED',
      section: 'Vehicle',
      record_name: 'KSA 2000',
      new_value: 'KSA 2000',
      company_id: 1,
      user_id: 9,
      user_name: 'Company A admin',
      device: 'Chrome 131 · Windows',
    });
  });

  it('logs each changed field with old and new value, names for ids, nothing for unchanged fields', () => {
    const rows = activityRows(
      {
        updates: [
          { table: 'tracked_asset', rows: [{ id: 7, name: 'Truck 7', status: 'INACTIVE', group_id: 3, asset_info: { fuel: { tank: 90 } } }] },
          { table: 'vehicle_details', rows: [{ asset_id: 7, make: 'Volvo', color: 'Red' }] },
        ],
      } as Batch,
      ctx({ labels: { 'tracked_asset.group_id': 'Group' } }),
    );
    expect(rows.map((r) => [r.field, r.old_value, r.new_value, r.record_name])).toEqual([
      ['Status', 'ACTIVE', 'INACTIVE', 'KSA 1303'],
      ['Group', 'North', 'South', 'KSA 1303'],
      ['Asset info › Fuel', '{"tank":80}', '{"tank":90}', 'KSA 1303'],
      ['Color', 'White', 'Red', 'KSA 1303'],
    ]);
    expect(rows.every((r) => r.action === 'RECORD_EDITED')).toBe(true);
  });

  it('logs nothing when nothing changed', () => {
    const batch = { updates: [{ table: 'tracked_asset', rows: [{ id: 7, status: 'ACTIVE', group_id: '2' }] }] } as unknown as Batch;
    expect(activityRows(batch, ctx())).toEqual([]);
    expect(withActivity(batch, ctx())).toBe(batch);
  });

  it('logs a delete with the record name', () => {
    const rows = activityRows({ deletes: [{ table: 'tracked_asset', keys: [{ id: 7 }] }] } as Batch, ctx());
    expect(rows).toEqual([expect.objectContaining({ action: 'RECORD_DELETED', old_value: 'KSA 1303', record_id: '7' })]);
  });

  it('logs a password change without its values', () => {
    const rows = activityRows(
      { updates: [{ table: 'app_user', rows: [{ id: 5, name: 'Sara', password_hash: 'new' }] }] } as Batch,
      ctx({ module: 'Profile', sections: [['app_user', 'My profile']], editAction: 'PROFILE_CHANGED' }),
    );
    expect(rows).toEqual([
      expect.objectContaining({ action: 'PASSWORD_CHANGED', field: 'Password', old_value: null, new_value: null }),
    ]);
  });

  it('sums up a bulk upload in one row', () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ id: 100 + i, code: `P${i}` }));
    const rows = activityRows({ upserts: [{ table: 'tracked_asset', rows: many }] } as Batch, ctx());
    expect(rows).toEqual([expect.objectContaining({ action: 'RECORDS_IMPORTED', new_value: '12 Vehicle records' })]);
  });

  it('adds the log to the same batch', () => {
    const out = withActivity({ deletes: [{ table: 'tracked_asset', keys: [{ id: 7 }] }] } as Batch, ctx());
    expect(out.upserts?.[0]?.table).toBe('user_activity');
    expect(out.deletes).toHaveLength(1);
  });
});

describe('deviceText', () => {
  it('names the browser and system', () => {
    expect(
      deviceText(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      ),
    ).toBe('Chrome 131 · Windows');
    expect(
      deviceText(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
      ),
    ).toBe('Edge 131 · Windows');
  });
});

describe('activityEventRow (views and sign-outs, bug sheet Report #11, #13)', () => {
  const who = { companyId: '7', userId: 12, userName: 'Khalid', device: 'Edge 131 · Windows' };
  it('makes one row for the company with what was viewed', () => {
    const row = activityEventRow(
      { module: 'Manage', section: 'Device', action: 'RECORD_VIEWED', recordTable: 'device', recordId: '5', recordName: '8612', newValue: '8612' },
      who,
      () => 'UA-1',
    );
    expect(row).toMatchObject({
      id: 'UA-1',
      company_id: 7,
      module: 'Manage',
      section: 'Device',
      action: 'RECORD_VIEWED',
      record_table: 'device',
      record_id: '5',
      record_name: '8612',
      field: null,
      old_value: null,
      new_value: '8612',
      user_id: 12,
      user_name: 'Khalid',
      device: 'Edge 131 · Windows',
    });
  });
  it('logs nothing without a company', () => {
    expect(activityEventRow({ module: 'Auth', action: 'LOGOUT' }, { ...who, companyId: null })).toBeNull();
    expect(activityEventRow({ module: 'Auth', action: 'LOGOUT' }, { ...who, companyId: '' })).toBeNull();
  });
});

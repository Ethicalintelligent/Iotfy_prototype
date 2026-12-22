import { describe, expect, it } from 'vitest';
import type { UserActivityRow } from '@iotify/data';
import { vehiclePriceRows } from './priceLog';

const row = (over: Partial<UserActivityRow>): UserActivityRow => ({
  id: Math.random().toString(36),
  module: 'Manage',
  section: 'Vehicle',
  action: 'RECORD_EDITED',
  record_name: '1527 RSJ',
  field: 'Fuel price',
  old_value: '1.66',
  new_value: '1.8',
  user_id: 7,
  user_name: 'Khalid Al-Otaibi',
  created_at: '2026-12-22T08:00:00.000Z',
  ...over,
});
const people = [{ id: '7', email: 'khalid@example.com', role: 'Company Admin' }];
const start = Date.parse('2026-12-22T00:00:00.000Z');
const end = Date.parse('2026-12-23T00:00:00.000Z');

describe('vehiclePriceRows (P-0045)', () => {
  it('turns a recorded vehicle price edit into a report row', () => {
    const [r] = vehiclePriceRows([row({})], people, start, end, {});
    expect(r).toMatchObject({
      action: 'Edited',
      vehicle: '1527 RSJ',
      region: '',
      oldRate: 1.66,
      newRate: 1.8,
      byName: 'Khalid Al-Otaibi',
      byEmail: 'khalid@example.com',
      byRole: 'Company Admin',
      source: 'Vehicle form',
    });
  });

  it('a price set where there was none is Added, a cleared price is Deleted', () => {
    const rows = vehiclePriceRows(
      [row({ old_value: null, new_value: '2' }), row({ old_value: '2', new_value: null })],
      people,
      start,
      end,
      {},
    );
    expect(rows.map((r) => r.action)).toEqual(['Added', 'Deleted']);
  });

  it('leaves out other fields, other modules, the same price and changes outside the period', () => {
    const rows = vehiclePriceRows(
      [
        row({ field: 'Fuel tank capacity (L)' }),
        row({ module: 'Profile' }),
        row({ old_value: '1.70', new_value: '1.7' }),
        row({ created_at: '2026-12-21T23:59:00.000Z' }),
      ],
      people,
      start,
      end,
      {},
    );
    expect(rows).toEqual([]);
  });

  it('follows the Action and Changed in conditions', () => {
    const acts = [row({}), row({ old_value: null, new_value: '2' })];
    expect(vehiclePriceRows(acts, people, start, end, { action: 'Added' })).toHaveLength(1);
    expect(vehiclePriceRows(acts, people, start, end, { source: 'Fuel Pricing' })).toHaveLength(0);
    expect(vehiclePriceRows(acts, people, start, end, { source: 'Vehicle form' })).toHaveLength(2);
  });
});

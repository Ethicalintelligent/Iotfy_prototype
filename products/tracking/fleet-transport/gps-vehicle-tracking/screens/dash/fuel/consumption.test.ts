import { describe, expect, it } from 'vitest';
import { CONS_LIMIT, consPctOf, minKmplOf } from './model';

// Fuel High Consumption threshold (18 Dec 2026, prompt P-0025): Mileage less the vehicle's %.
describe('minKmplOf', () => {
  it("the developer's example: 10 km/L and 10 % → 9 km/L", () => {
    const min = minKmplOf(10, 10);
    expect(min).toBeCloseTo(9);
    expect(8 < min).toBe(true); // 8 km/L → High Fuel Consumption
    expect(9.5 < min).toBe(false); // 9.5 km/L → normal
    expect(9 < min).toBe(false); // exactly 9 km/L → normal
  });
  it('is worked out from each vehicle’s own Mileage', () => {
    expect(minKmplOf(4.5, 10)).toBeCloseTo(4.05);
    expect(minKmplOf(12, 25)).toBeCloseTo(9);
  });
  it('uses the default % when the vehicle has none or an invalid one', () => {
    expect(minKmplOf(10)).toBeCloseTo(10 * (1 - CONS_LIMIT / 100));
    expect(minKmplOf(10, 150)).toBeCloseTo(10 * (1 - CONS_LIMIT / 100));
    expect(minKmplOf(10, 0)).toBeCloseTo(10);
  });
});

describe('consPctOf', () => {
  it('reads the saved % (0–100), else nothing', () => {
    expect(consPctOf({ consumptionLimit: '10' })).toBe(10);
    expect(consPctOf({ consumptionLimit: 0 })).toBe(0);
    expect(consPctOf({ consumptionLimit: '' })).toBeUndefined();
    expect(consPctOf({ consumptionLimit: '101' })).toBeUndefined();
    expect(consPctOf({ minMileage: '9' })).toBeUndefined();
    expect(consPctOf(null)).toBeUndefined();
  });
});

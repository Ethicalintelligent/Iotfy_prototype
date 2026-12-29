import { describe, expect, it } from 'vitest';
import { FUEL_TYPE, fuelCost, rateStart, regionOf, type FuelRate } from './fuel';

// 29 Dec 2026 (the developer's request): reports price each day with the price in force on that day.
describe('fuelCost on a given day', () => {
  const v = { id: '1', plate: 'KSA 1001', ownRate: null };
  const region = regionOf(v);
  const rates: FuelRate[] = [
    { region, fuel: FUEL_TYPE, rate: 1.5, from: '2026-12-01', time: '00:00' },
    { region, fuel: FUEL_TYPE, rate: 1.8, from: '2026-12-20', time: '00:00' },
  ];
  const day = (iso: string) => rateStart({ from: iso, time: '12:00' });

  it('uses the price that had started on that day', () => {
    expect(fuelCost(v, FUEL_TYPE, rates, true, day('2026-12-10')).rate).toBe(1.5);
    expect(fuelCost(v, FUEL_TYPE, rates, true, day('2026-12-21')).rate).toBe(1.8);
  });

  it('never uses a price from the future', () => {
    const later = [...rates, { region, fuel: FUEL_TYPE, rate: 9, from: '2999-01-01', time: '00:00' }];
    expect(fuelCost(v, FUEL_TYPE, later, true, day('2999-06-01')).rate).not.toBe(9);
  });

  it("keeps the vehicle's own price on every day", () => {
    expect(fuelCost({ ...v, ownRate: 2.25 }, FUEL_TYPE, rates, false, day('2026-12-10')).rate).toBe(2.25);
  });
});

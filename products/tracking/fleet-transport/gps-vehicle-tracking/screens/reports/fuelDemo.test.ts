// Fuel bug sheet (25 Dec 2026, dev/irfan): the Fuel Reports' demo day balances, uses the vehicle's own
// thresholds and lists every fuel event type with the alerts' names.
import { describe, expect, it } from 'vitest';
import type { ReportVehicle } from './demo';
import { EVENT_WORDS, fuelDay, runFuelReport } from './fuelDemo';

const DAY = 864e5;
const start = new Date(2026, 10, 1).getTime();
const vehicles: ReportVehicle[] = Array.from({ length: 60 }, (_, i) => ({
  id: String(1000 + i),
  name: `KSA ${1000 + i}`,
  groupId: null,
  group: null,
  vehicleType: i % 2 ? 'Heavy Truck' : 'Car',
}));
const days = Array.from({ length: 20 }, (_, i) => start + i * DAY);

describe('fuel report demo day', () => {
  it('row 12: Begin level + Refuelled − Fuel used − Theft = End level, never below 0 L or above the tank', () => {
    let checked = 0;
    for (const v of vehicles)
      for (const d of days) {
        const f = fuelDay(v, d);
        if (!f.hasSensor || f.noData) continue;
        checked++;
        expect(Math.abs(f.beginL + f.refuel - f.consumed - f.theft - f.endL)).toBeLessThan(0.051);
        expect(f.beginL).toBeLessThanOrEqual(f.capacity);
        expect(f.endL).toBeGreaterThanOrEqual(0);
        for (const p of f.series) {
          expect(p).toBeGreaterThanOrEqual(0);
          expect(p).toBeLessThanOrEqual(100);
        }
        for (const e of f.events) {
          expect(e.beforeL).toBeGreaterThanOrEqual(0);
          expect(e.afterL).toBeLessThanOrEqual(f.capacity);
        }
      }
    expect(checked).toBeGreaterThan(500);
  });

  it('row 12: the Fuel Summary row balances with the litres it shows', () => {
    for (const d of days.slice(0, 5))
      for (const r of runFuelReport('VEHICLE_FUEL', vehicles, d, d + DAY)) {
        if (r.noData) continue;
        // P-0198: Fuel consumed shown already holds the theft (driving + idle + high consumption + theft)
        expect(Math.abs(r.beginL + r.refuel - r.consumed - r.endL)).toBeLessThan(0.051);
      }
  });

  it('row 12: a theft is one event, counted once, at the time the drop started', () => {
    for (const v of vehicles)
      for (const d of days) {
        const f = fuelDay(v, d);
        const thefts = f.events.filter((e) => e.kind === 'theft');
        expect(thefts.length).toBeLessThanOrEqual(1);
        if (thefts[0]) {
          expect(thefts[0].litres).toBe(f.theft);
          expect(Number.isInteger(thefts[0].t)).toBe(true);
        }
      }
  });

  it('row 12: a drop under the vehicle’s Fuel decrease threshold is no theft', () => {
    for (const v of vehicles.slice(0, 20))
      for (const d of days) expect(fuelDay({ ...v, theftThresholdL: 500 }, d).theft).toBe(0);
  });

  it('row 6: the drain level is at or below the vehicle’s Minimum fuel level, shown in L and % of its tank', () => {
    let drains = 0;
    for (const v of vehicles)
      for (const minL of [0, 1, 6]) {
        const rows = runFuelReport('FUEL_DRAIN', [{ ...v, drainMinL: minL }], start, start + 20 * DAY);
        for (const r of rows) {
          drains++;
          expect(r.thresholdL).toBe(minL);
          expect(r.litres).toBeLessThanOrEqual(minL);
        }
      }
    expect(drains).toBeGreaterThan(0);
  });

  it('row 5: every theft row has the alert’s severity (High) and the status "Stopped"', () => {
    const rows = runFuelReport('FUEL_THEFT', vehicles, start, start + 20 * DAY);
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) {
      expect(r.severity).toBe('High');
      expect(r.vehicleStatus).toBe('Stopped');
    }
  });

  it('rows 8 and 9: every event type with the alerts’ names; drain rows carry the litres in the tank', () => {
    const rows = runFuelReport('FUEL_EVENTS', vehicles, start, start + 20 * DAY);
    const seen = new Set(rows.map((r) => r.event));
    for (const w of Object.values(EVENT_WORDS)) expect(seen.has(w)).toBe(true);
    for (const r of rows.filter((x) => x.event === 'Fuel Drain')) {
      expect(r.litres).not.toBeNull();
      expect(r.litres).toBe(r.afterL);
    }
  });

  it('row 9: the Fuel Min / Max Threshold events follow the vehicle’s Alert Configuration rules', () => {
    const v = vehicles.find((x) => runFuelReport('FUEL_EVENTS', [x], start, start + 20 * DAY).length > 3)!;
    const minRows = (min: number) =>
      runFuelReport('FUEL_EVENTS', [{ ...v, fuelMin: { value: min, unit: '%' } }], start, start + 20 * DAY, {
        fuelEvent: 'Fuel Min Threshold',
      });
    for (const r of minRows(40)) expect(r.after).toBeLessThanOrEqual(40);
    expect(minRows(40).length).toBeGreaterThanOrEqual(minRows(5).length);
  });
});

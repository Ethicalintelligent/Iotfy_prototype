import { describe, expect, it } from 'vitest';
import { detectFuelFills, fillConfirmWait, type FillStatus, type FuelReading } from './fuelFill';

const MIN = 60_000;
/** Readings one minute apart: [litres, status] from minute 0. */
const run = (rows: [number, FillStatus][]): FuelReading[] =>
  rows.map(([litres, status], i) => ({ t: i * MIN, litres, status }));

describe('detectFuelFills', () => {
  it('follows a gradual rise while stopped and confirms after the wait', () => {
    const r = run([
      [40, 'stopped'],
      [55, 'stopped'],
      [70, 'stopped'],
      [85, 'stopped'], // last rise, minute 3
      [85, 'stopped'],
      [85, 'stopped'],
      [85, 'stopped'],
      [85, 'stopped'],
      [85.2, 'stopped'], // minute 8 = 3 + 5: confirmed
      [85, 'stopped'],
    ]);
    expect(detectFuelFills(r, 5)).toEqual([
      { start: 0, end: 3 * MIN, confirmedAt: 8 * MIN, before: 40, after: 85.2, litres: 45.2 },
    ]);
  });

  it('works while idle too', () => {
    const r = run([
      [20, 'idle'],
      [50, 'idle'],
      [50, 'idle'],
      [50, 'idle'],
    ]);
    expect(detectFuelFills(r, 2)).toHaveLength(1);
    expect(detectFuelFills(r, 2)[0]!.confirmedAt).toBe(3 * MIN);
  });

  it('is not confirmed before the wait is over', () => {
    const r = run([
      [20, 'stopped'],
      [50, 'stopped'],
      [50, 'stopped'],
    ]);
    expect(detectFuelFills(r, 5)).toEqual([]);
  });

  it('a rise during the wait continues the same fill and restarts the wait', () => {
    const r = run([
      [20, 'stopped'],
      [40, 'stopped'], // minute 1
      [40, 'stopped'],
      [60, 'stopped'], // minute 3: rising again
      [60, 'stopped'],
      [60, 'stopped'], // minute 5 = 3 + 2
    ]);
    expect(detectFuelFills(r, 2)).toEqual([
      { start: 0, end: 3 * MIN, confirmedAt: 5 * MIN, before: 20, after: 60, litres: 40 },
    ]);
  });

  it('ignores rises while running', () => {
    const r = run([
      [20, 'running'],
      [50, 'running'],
      [50, 'stopped'],
      [50, 'stopped'],
      [50, 'stopped'],
    ]);
    expect(detectFuelFills(r, 1)).toEqual([]);
  });

  it('is confirmed when the vehicle starts running before the wait is over', () => {
    const r = run([
      [20, 'stopped'],
      [50, 'stopped'],
      [50.3, 'stopped'],
      [49, 'running'], // minute 3: confirmed now with the last stopped level (50.3)
      [48, 'running'],
    ]);
    expect(detectFuelFills(r, 5)).toEqual([
      { start: 0, end: 1 * MIN, confirmedAt: 3 * MIN, before: 20, after: 50.3, litres: 30.3 },
    ]);
  });

  it('is confirmed when the vehicle starts running while the level is still rising', () => {
    const r = run([
      [20, 'idle'],
      [35, 'idle'],
      [50, 'idle'],
      [50, 'running'],
    ]);
    expect(detectFuelFills(r, 5)).toEqual([
      { start: 0, end: 2 * MIN, confirmedAt: 3 * MIN, before: 20, after: 50, litres: 30 },
    ]);
  });

  it('ignores sensor jitter', () => {
    const r = run([
      [30, 'stopped'],
      [30.4, 'stopped'],
      [30, 'stopped'],
      [30.3, 'stopped'],
    ]);
    expect(detectFuelFills(r, 0)).toEqual([]);
  });

  it('a wait of 0 confirms at the first reading after the level stops rising', () => {
    const r = run([
      [30, 'stopped'],
      [60, 'stopped'],
      [60, 'stopped'],
    ]);
    expect(detectFuelFills(r, 0)[0]!.confirmedAt).toBe(2 * MIN);
  });

  it('ignores rises while overspeeding or towed', () => {
    for (const s of ['overspeed', 'towed'] as const) {
      const r = run([
        [20, s],
        [50, s],
        [50, 'stopped'],
        [50, 'stopped'],
      ]);
      expect(detectFuelFills(r, 1)).toEqual([]);
    }
  });

  it('finds two fills in a day', () => {
    const r = run([
      [20, 'stopped'],
      [60, 'stopped'],
      [60, 'stopped'],
      [55, 'running'],
      [40, 'running'],
      [40, 'idle'],
      [70, 'idle'],
      [70, 'idle'],
    ]);
    expect(detectFuelFills(r, 1).map((f) => f.litres)).toEqual([40, 30]);
  });
});

describe('fillConfirmWait', () => {
  it('uses the vehicle value, else 5', () => {
    expect(fillConfirmWait('10')).toBe(10);
    expect(fillConfirmWait('0')).toBe(0);
    expect(fillConfirmWait('')).toBe(5);
    expect(fillConfirmWait(undefined)).toBe(5);
    expect(fillConfirmWait('-1')).toBe(5);
  });
});

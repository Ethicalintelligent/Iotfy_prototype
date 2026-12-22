import { describe, expect, it } from 'vitest';
import type { FillStatus, FuelReading } from './fuelFill';
import {
  DEFAULT_THEFT_THRESHOLD_L,
  detectFuelThefts,
  theftSettleOf,
  theftThresholdOf,
} from './fuelTheft';

const MIN = 60_000;
/** Readings one minute apart: [litres, status] from minute 0. */
const run = (rows: [number, FillStatus][]): FuelReading[] =>
  rows.map(([litres, status], i) => ({ t: i * MIN, litres, status }));
const flat = (litres: number, status: FillStatus, n: number): [number, FillStatus][] =>
  Array.from({ length: n }, () => [litres, status]);

// Most cases below use a 1 L threshold so small drops count; the threshold has its own tests at the end.
const T = 1;

describe('detectFuelThefts', () => {
  it("the developer's example: first reading ignored, baseline 98 L, one theft of 3 L", () => {
    const r = run([
      [120, 'running'],
      [100, 'idle'], // first reading after Running: ignored
      [98, 'idle'], // baseline
      [98, 'idle'],
      [97, 'idle'], // 1 L
      [95, 'idle'], // 3 L in total, minute 5
      ...flat(95, 'idle', 5), // stable at minute 10
    ]);
    expect(detectFuelThefts(r, T)).toEqual([
      { baselineAt: 2 * MIN, start: 4 * MIN, end: 5 * MIN, confirmedAt: 10 * MIN, before: 98, after: 95, litres: 3 },
    ]);
  });

  it('a 5 L drop in steps is one event with the total, not one per step', () => {
    const r = run([
      [80, 'stopped'],
      [79, 'stopped'], // baseline
      [78, 'stopped'],
      [77, 'stopped'],
      [76, 'stopped'],
      [75, 'stopped'],
      [74, 'stopped'],
      ...flat(74, 'stopped', 6),
    ]);
    const out = detectFuelThefts(r, T);
    expect(out).toHaveLength(1);
    expect(out[0]!.litres).toBe(5);
  });

  it('never while running', () => {
    const r = run([
      [80, 'running'],
      [70, 'running'],
      [60, 'running'],
    ]);
    expect(detectFuelThefts(r, T)).toEqual([]);
  });

  it('the first reading after stopping does not count as the baseline', () => {
    // 100 → 98 is the tank settling, not theft.
    const r = run([[110, 'running'], [100, 'stopped'], [98, 'stopped'], ...flat(98, 'stopped', 8)]);
    expect(detectFuelThefts(r, T)).toEqual([]);
  });

  it('is confirmed with the lowest level when the vehicle starts running during the drop', () => {
    const r = run([
      [90, 'stopped'],
      [90, 'stopped'], // baseline
      [86, 'stopped'],
      [83, 'stopped'],
      [82, 'running'], // minute 4: confirmed now, 7 L
    ]);
    expect(detectFuelThefts(r, T)).toEqual([
      { baselineAt: MIN, start: 2 * MIN, end: 3 * MIN, confirmedAt: 4 * MIN, before: 90, after: 83, litres: 7 },
    ]);
  });

  it('resets the baseline on a new running-to-stop transition', () => {
    const r = run([
      [90, 'stopped'],
      [90, 'stopped'], // baseline 90
      [88, 'running'],
      [80, 'running'],
      [79, 'stopped'], // ignored
      [78, 'stopped'], // new baseline 78
      ...flat(78, 'stopped', 8),
    ]);
    expect(detectFuelThefts(r, T)).toEqual([]);
  });

  it('a later drop in the same stop is a new event from the stable level (no duplicates)', () => {
    const r = run([
      [60, 'stopped'],
      [60, 'stopped'], // baseline 60
      [56, 'stopped'], // minute 2
      ...flat(56, 'stopped', 5), // stable at minute 7: 4 L, baseline 56
      [52, 'stopped'],
      ...flat(52, 'stopped', 5),
    ]);
    expect(detectFuelThefts(r, T).map((x) => [x.before, x.after, x.litres])).toEqual([
      [60, 56, 4],
      [56, 52, 4],
    ]);
  });

  it('Overspeed and Towed are not watched, and coming from them starts a new baseline', () => {
    const r = run([
      [90, 'overspeed'],
      [80, 'overspeed'], // falling while overspeeding: not theft
      [79, 'idle'], // first reading after Overspeed: ignored
      [77, 'idle'], // baseline 77
      [77, 'idle'],
      [74, 'idle'], // 3 L down
      ...flat(74, 'idle', 5),
      [74, 'towed'],
      [70, 'towed'], // falling while towed: not theft
      [69, 'stopped'], // first reading after Towed: ignored
      [68, 'stopped'], // baseline 68
      ...flat(68, 'stopped', 6),
    ]);
    expect(detectFuelThefts(r, T).map((x) => [x.before, x.after, x.litres])).toEqual([[77, 74, 3]]);
  });

  it('a theft being followed is confirmed when the vehicle starts overspeeding or is towed', () => {
    const drop: [number, FillStatus][] = [
      [60, 'stopped'],
      [60, 'stopped'],
      [56, 'stopped'],
    ];
    expect(detectFuelThefts(run([...drop, [55, 'overspeed']]), T)[0]!.litres).toBe(4);
    expect(detectFuelThefts(run([...drop, [55, 'towed']]), T)[0]!.litres).toBe(4);
  });

  it('idle readings are watched like stopped ones', () => {
    const r = run([
      [70, 'idle'],
      [70, 'idle'],
      [66, 'idle'],
      ...flat(66, 'idle', 6),
    ]);
    expect(detectFuelThefts(r, T)[0]!.litres).toBe(4);
  });

  it('ignores sensor jitter and a fill during the stop moves the baseline up', () => {
    const r = run([
      [40, 'stopped'],
      [40, 'stopped'], // baseline 40
      [39.7, 'stopped'], // jitter
      [70, 'stopped'], // filled: baseline 70
      [70, 'stopped'],
      [70.2, 'stopped'],
      ...flat(70, 'stopped', 6),
    ]);
    expect(detectFuelThefts(r, T)).toEqual([]);
  });

  it('not confirmed while the level is still falling or not yet stable', () => {
    const r = run([
      [50, 'stopped'],
      [50, 'stopped'],
      [46, 'stopped'],
      [46, 'stopped'],
    ]);
    expect(detectFuelThefts(r, T)).toEqual([]);
  });

  it('Fuel decrease threshold: a total drop under it is not a theft, at or over it is', () => {
    const drop = (to: number) => run([[60, 'stopped'], [60, 'stopped'], [to, 'stopped'], ...flat(to, 'stopped', 6)]);
    expect(detectFuelThefts(drop(56), 5)).toEqual([]); // 4 L < 5 L
    expect(detectFuelThefts(drop(55), 5)[0]!.litres).toBe(5); // exactly 5 L
    expect(detectFuelThefts(drop(52), 5)[0]!.litres).toBe(8);
  });

  it('the threshold is checked on the total drop, not on each step', () => {
    const r = run([[60, 'stopped'], [60, 'stopped'], [58, 'stopped'], [56, 'stopped'], [54, 'stopped'], ...flat(54, 'stopped', 6)]);
    expect(detectFuelThefts(r, 5).map((x) => x.litres)).toEqual([6]);
  });

  it('a small drop that stabilises moves the baseline down, so two small drops never add up', () => {
    const r = run([
      [60, 'stopped'],
      [60, 'stopped'], // baseline 60
      [57, 'stopped'],
      ...flat(57, 'stopped', 5), // 3 L, stable: no theft, baseline 57
      [54, 'stopped'],
      ...flat(54, 'stopped', 5), // 3 L again: no theft
    ]);
    expect(detectFuelThefts(r, 5)).toEqual([]);
  });

  it('confirmed early by Running, it still needs the threshold', () => {
    const r = run([[60, 'stopped'], [60, 'stopped'], [57, 'stopped'], [57, 'running']]);
    expect(detectFuelThefts(r, 5)).toEqual([]);
    expect(detectFuelThefts(r, 3)[0]!.litres).toBe(3);
  });

  it('defaults to 5 L', () => {
    expect(DEFAULT_THEFT_THRESHOLD_L).toBe(5);
    const r = run([[60, 'stopped'], [60, 'stopped'], [56, 'stopped'], ...flat(56, 'stopped', 6)]);
    expect(detectFuelThefts(r)).toEqual([]);
  });
});

describe('theftThresholdOf', () => {
  it('uses the saved value, else 5 L', () => {
    expect(theftThresholdOf('8')).toBe(8);
    expect(theftThresholdOf(2.5)).toBe(2.5);
    expect(theftThresholdOf('0')).toBe(0);
    expect(theftThresholdOf('')).toBe(5);
    expect(theftThresholdOf(undefined)).toBe(5);
    expect(theftThresholdOf('abc')).toBe(5);
    expect(theftThresholdOf('-3')).toBe(5);
  });
});

describe('theftSettleOf (P-0046)', () => {
  it('reads the vehicle Theft settle time, empty or invalid = 5 min', () => {
    expect(theftSettleOf('10')).toBe(10);
    expect(theftSettleOf('0')).toBe(0);
    expect(theftSettleOf('')).toBe(5);
    expect(theftSettleOf(null)).toBe(5);
    expect(theftSettleOf('-1')).toBe(5);
  });
});

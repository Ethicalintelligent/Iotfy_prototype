import { describe, expect, it } from 'vitest';
import { EVENTS_PER_SECOND, stepEvents } from './playback';

// Events 30 s apart while driving, then a 5-minute gap while parked.
const times = [0, 30e3, 60e3, 90e3, 390e3, 420e3];

describe('event-by-event playback', () => {
  it('1x moves EVENTS_PER_SECOND events per second, whatever the time between them', () => {
    expect(EVENTS_PER_SECOND).toBe(2);
    expect(stepEvents(times, 0, 1, 1)).toBe(60e3); // 2 events: 0 → 30 s → 60 s
    expect(stepEvents(times, 60e3, 1, 1)).toBe(390e3); // 2 events, across the 5-minute gap
  });
  it('2x, 4x and 8x are exactly 2, 4 and 8 times 1x', () => {
    expect(stepEvents(times, 0, 0.25, 2)).toBe(stepEvents(times, 0, 0.5, 1));
    expect(stepEvents(times, 0, 0.25, 4)).toBe(stepEvents(times, 0, 1, 1));
    expect(stepEvents(times, 0, 0.125, 8)).toBe(stepEvents(times, 0, 1, 1));
  });
  it('glides between two events and starts mid-way correctly', () => {
    expect(stepEvents(times, 0, 0.25, 1)).toBe(15e3); // half an event
    expect(stepEvents(times, 240e3, 0.25, 1)).toBe(390e3); // halfway in the gap → next event
  });
  it('ends after the last event; no events means the end at once', () => {
    expect(stepEvents(times, 420e3, 1, 1)).toBe(Number.POSITIVE_INFINITY);
    expect(stepEvents(times, 400e3, 10, 1)).toBe(420e3);
    expect(stepEvents([], 0, 1, 1)).toBe(Number.POSITIVE_INFINITY);
  });
  it('P-0047: a negative step at the start stays at the first event (never NaN)', () => {
    expect(stepEvents(times, 0, -0.01, 8)).toBe(0);
    expect(Number.isNaN(stepEvents(times, 0, -1, 1))).toBe(false);
  });
});

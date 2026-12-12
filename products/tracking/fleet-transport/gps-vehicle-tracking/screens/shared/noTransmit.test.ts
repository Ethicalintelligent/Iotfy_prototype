import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_NO_TRANSMIT_MIN,
  noTransmitMs,
  noTransmitText,
  parseNoTransmitMinutes,
  setNoTransmitMinutes,
} from './noTransmit';
import { liveGridStatus } from '../grid/demo';
import type { DemoRecord } from '../grid/model';

afterEach(() => setNoTransmitMinutes(null));

describe('No Transmission threshold (bug #58)', () => {
  it('reads the stored minutes within the Partner Portal range', () => {
    expect(parseNoTransmitMinutes({ no_transmission_min: 90 })).toBe(90);
    expect(parseNoTransmitMinutes({ no_transmission_min: '120' })).toBe(120);
    expect(parseNoTransmitMinutes({ no_transmission_min: 5 })).toBe(15);
    expect(parseNoTransmitMinutes({ no_transmission_min: 99999 })).toBe(2880);
    expect(parseNoTransmitMinutes({})).toBeNull();
    expect(parseNoTransmitMinutes(null)).toBeNull();
  });

  it('uses the platform default when nothing is stored', () => {
    setNoTransmitMinutes(null);
    expect(noTransmitMs()).toBe(DEFAULT_NO_TRANSMIT_MIN * 60_000);
    expect(noTransmitText()).toBe('24 h');
    expect(noTransmitText(45)).toBe('45 min');
  });

  it('makes a vehicle No Transmit only after the threshold', () => {
    const now = Date.parse('2026-12-12T12:00:00Z');
    const rec = (status: DemoRecord['status'], engine = 'On') => ({ status, engine }) as DemoRecord;
    const hoursAgo = (h: number) => now - h * 3_600_000;
    setNoTransmitMinutes(1440);
    expect(liveGridStatus(rec('No Transmit'), hoursAgo(35), now)).toBe('No Transmit');
    expect(liveGridStatus(rec('Running'), hoursAgo(30), now)).toBe('No Transmit');
    setNoTransmitMinutes(2880);
    expect(liveGridStatus(rec('No Transmit', 'On'), hoursAgo(35), now)).toBe('Idle');
    expect(liveGridStatus(rec('No Transmit', 'Off'), hoursAgo(35), now)).toBe('Stopped');
    expect(liveGridStatus(rec('Yet to Transmit'), null, now)).toBe('Yet to Transmit');
  });
});

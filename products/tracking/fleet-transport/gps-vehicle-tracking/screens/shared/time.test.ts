import { describe, expect, it } from 'vitest';
import { clockSec, dateRangeText, fmtDate, fmtDateRange, fmtIsoDate, fmtLocalDate } from './time';

describe('one date look (9 Dec 2026)', () => {
  it('writes "3 Dec 2026": no leading zero, short month, four-digit year', () => {
    expect(fmtIsoDate('2026-12-03')).toBe('3 Dec 2026');
    expect(fmtIsoDate('2026-09-21T08:00:00')).toBe('21 Sep 2026');
    expect(fmtLocalDate(new Date(2026, 11, 3))).toBe('3 Dec 2026');
    expect(fmtIsoDate('')).toBe('—');
  });
  it("uses the computer's own clock for moments (no hours added or taken off)", () => {
    // 00:30 and 23:30 on 3 Dec on this computer's clock both read 3 Dec, whatever its zone
    expect(fmtDate(new Date(2026, 11, 3, 0, 30))).toBe('3 Dec 2026');
    expect(fmtDate(new Date(2026, 11, 3, 23, 30))).toBe('3 Dec 2026');
    expect(clockSec(new Date(2026, 11, 3, 10, 5, 7).getTime())).toBe('10:05:07');
    expect(fmtDate(null)).toBe('—');
    expect(fmtDate(NaN)).toBe('—');
  });
  it('writes ranges "3 Dec 2026 – 5 Dec 2026"', () => {
    expect(dateRangeText('3 Dec 2026', '5 Dec 2026')).toBe('3 Dec 2026 – 5 Dec 2026');
    expect(fmtDateRange(Date.UTC(2026, 11, 3, 9), Date.UTC(2026, 11, 5, 9))).toBe(
      '3 Dec 2026 – 5 Dec 2026',
    );
  });
});

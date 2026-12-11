import { describe, expect, it } from 'vitest';
import { dateRangeText, fmtDate, fmtDateRange, fmtIsoDate, fmtLocalDate } from './time';

describe('one date look (9 Dec 2026)', () => {
  it('writes "3 Dec 2026": no leading zero, short month, four-digit year', () => {
    expect(fmtIsoDate('2026-12-03')).toBe('3 Dec 2026');
    expect(fmtIsoDate('2026-09-21T08:00:00')).toBe('21 Sep 2026');
    expect(fmtLocalDate(new Date(2026, 11, 3))).toBe('3 Dec 2026');
    expect(fmtIsoDate('')).toBe('—');
  });
  it('uses the company zone (Asia/Riyadh) for moments', () => {
    // 22:30 UTC on 2 Dec is 01:30 on 3 Dec in Riyadh
    expect(fmtDate(Date.UTC(2026, 11, 2, 22, 30))).toBe('3 Dec 2026');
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

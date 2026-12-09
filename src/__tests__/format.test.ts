import { describe, expect, it } from 'vitest';
import {
  formatDisplayDate,
  formatINR,
  formatTime12h,
  parseTimeToMinutes,
} from '../lib/format';

describe('format utilities', () => {
  it('formats INR amounts with Indian grouping and handles non-finite inputs safely', () => {
    expect(formatINR(150000)).toBe('₹1,50,000');
    expect(formatINR(1250.6)).toBe('₹1,251');
    expect(formatINR(0)).toBe('₹0');
    expect(formatINR(Number.NaN)).toBe('₹0');
    expect(formatINR(Number.POSITIVE_INFINITY)).toBe('₹0');
    expect(formatINR(Number.NEGATIVE_INFINITY)).toBe('₹0');
  });

  it('formats valid ISO dates and falls back to raw input for invalid dates', () => {
    const formatted = formatDisplayDate('2026-08-15');
    expect(formatted).toContain('2026');
    expect(formatted).toContain('15');
    expect(formatDisplayDate('not-a-date')).toBe('not-a-date');
  });

  it('parses valid 24h HH:MM times to minutes and rejects malformed strings', () => {
    expect(parseTimeToMinutes('00:00')).toBe(0);
    expect(parseTimeToMinutes('09:30')).toBe(570);
    expect(parseTimeToMinutes('23:59')).toBe(1439);
    expect(parseTimeToMinutes(' 14:05 ')).toBe(845);

    expect(parseTimeToMinutes('24:00')).toBeNull();
    expect(parseTimeToMinutes('9:30')).toBeNull();
    expect(parseTimeToMinutes('12:60')).toBeNull();
    expect(parseTimeToMinutes('invalid')).toBeNull();
  });

  it('formats 24h times into 12h AM/PM strings and preserves invalid input', () => {
    expect(formatTime12h('00:00')).toBe('12:00 AM');
    expect(formatTime12h('09:15')).toBe('9:15 AM');
    expect(formatTime12h('12:00')).toBe('12:00 PM');
    expect(formatTime12h('19:45')).toBe('7:45 PM');
    expect(formatTime12h('bad-time')).toBe('bad-time');
  });

  it('formats negative INR deltas cleanly for budget variance displays', () => {
    expect(formatINR(-2500)).toBe('-₹2,500');
  });
});

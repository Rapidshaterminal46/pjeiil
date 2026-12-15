// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import { describe, expect, it } from 'vitest';
import { formatCurrency, formatPercentage, formatTimestamp } from './formatters';

describe('formatters', () => {
  it('formats decimal percentages with signs', () => {
    expect(formatPercentage(0.182)).toBe('+18.2%');
    expect(formatPercentage(-0.064)).toBe('-6.4%');
  });

  it('handles currency and nullable values', () => {
    expect(formatCurrency(1000)).toContain('1,000');
    expect(formatCurrency(null)).toBe('—');
  });

  it('keeps valid UTC timestamps displayable and rejects invalid values', () => {
    expect(formatTimestamp('2026-08-21T10:00:00.000Z')).not.toBe('—');
    expect(formatTimestamp('invalid')).toBe('—');
  });
});

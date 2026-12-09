import { describe, expect, it } from 'vitest';
import { formatMoneyLike, paymentPeriodCopyDates, safeInt } from './paymentsFormat';

describe('localized membership amounts', () => {
  it('retains existing whole-unit payment formatting with an optional explicit UI locale', () => {
    expect(formatMoneyLike(safeInt(12345), 'cs')).toBe('12\u00a0345');
    expect(formatMoneyLike(safeInt(12345), 'en')).toBe('12,345');
    expect(formatMoneyLike(safeInt(0), 'cs')).toBe('0');
    expect(formatMoneyLike(safeInt(undefined), 'en')).toBe('—');
    expect(formatMoneyLike(safeInt(Number.NaN), 'cs')).toBe('—');
  });
});

describe('payment period clipboard dates', () => {
  it('copies compact day/month/year dates without locale grouping spaces', () => {
    expect(paymentPeriodCopyDates('2026-12-20T00:00:00Z', '2027-12-20T00:00:00Z', 'Europe/Prague')).toEqual({
      from: '20.12.2026',
      to: '20.12.2027',
    });
    expect(paymentPeriodCopyDates('2026-01-02T00:00:00Z', '2026-02-03T00:00:00Z', 'Europe/Prague')).toEqual({
      from: '02.01.2026',
      to: '03.02.2026',
    });
  });
  it('uses the same signed-in account zone as the visible period', () => {
    expect(paymentPeriodCopyDates('2026-02-01T00:00:00Z', '2026-03-01T00:00:00Z', 'America/Los_Angeles')).toEqual({
      from: '31.01.2026',
      to: '28.02.2026',
    });
  });
  it('does not offer partial or invalid periods', () => {
    expect(paymentPeriodCopyDates(null, '2026-12-20', 'UTC')).toBeNull();
    expect(paymentPeriodCopyDates('2026-12-20', undefined, 'UTC')).toBeNull();
    expect(paymentPeriodCopyDates('invalid', '2026-12-20', 'UTC')).toBeNull();
  });
});

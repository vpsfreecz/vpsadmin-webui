import { isValidTimeZone, SAFE_TIME_ZONE } from './timeZones';

export function safeInt(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.floor(value);
  if (typeof value === 'string') {
    const n = Number(value);
    if (Number.isFinite(n)) return Math.floor(n);
  }
  return undefined;
}

export function formatMoneyLike(amount: number | null | undefined, language?: 'cs' | 'en'): string {
  if (amount == null) return '—';
  return new Intl.NumberFormat(language === 'cs' ? 'cs-CZ' : language, { maximumFractionDigits: 0 }).format(amount);
}

/** Compact dates for copying an existing payment period in the displayed account zone. */
export function paymentPeriodCopyDates(
  from: string | null | undefined,
  to: string | null | undefined,
  timeZone: string
): { from: string; to: string } | null {
  if (!from || !to) return null;
  const dates = [new Date(from), new Date(to)];
  if (dates.some((date) => Number.isNaN(date.getTime()))) return null;
  const formatter = new Intl.DateTimeFormat('cs-CZ', {
    timeZone: isValidTimeZone(timeZone) ? timeZone : SAFE_TIME_ZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const compact = (date: Date) => {
    const parts = formatter.formatToParts(date);
    const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((value) => value.type === type)!.value;
    return `${part('day')}.${part('month')}.${part('year')}`;
  };
  return { from: compact(dates[0]!), to: compact(dates[1]!) };
}

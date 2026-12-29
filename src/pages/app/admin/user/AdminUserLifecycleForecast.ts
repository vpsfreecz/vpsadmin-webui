import { isValidTimeZone } from '../../../../lib/timeZones';

const DAY = 86_400_000;

export type UserLifecycleForecast = {
  nextState: 'suspended' | 'soft_delete' | 'hard_delete';
  eligibleAt: string;
  expectedAt: string | null;
  graceDays: 0 | 14 | 30;
};

function instant(value: unknown): number | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : null;
}

function calendarParts(time: number, zone: string): [number, number, number, number, number, number] {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(time);
  const part = (key: Intl.DateTimeFormatPartTypes): number => Number(parts.find((value) => value.type === key)?.value);
  return [part('year'), part('month'), part('day'), part('hour'), part('minute'), part('second')];
}

function clockTime(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  zone: string
): number | null {
  const wall = Date.UTC(year, month - 1, day, hour, minute);
  let candidate = wall;
  // Resolve the server's wall clock across UTC offsets and daylight-saving changes.
  for (let i = 0; i < 4; i += 1) {
    const [y, m, d, h, min, s] = calendarParts(candidate, zone);
    const adjustment = wall - Date.UTC(y, m - 1, d, h, min, s);
    if (adjustment === 0) return candidate;
    candidate += adjustment;
  }
  return null; // A nonexistent server-local time must not become a fabricated date.
}

function scheduledAfter(after: number, zone: string, suspension: boolean): number | null {
  if (!isValidTimeZone(zone)) return null;
  const [year, month, day] = calendarParts(after, zone);
  for (let offset = 0; offset < 9; offset += 1) {
    const date = new Date(Date.UTC(year, month - 1, day + offset));
    const weekday = date.getUTCDay();
    if (suspension && (weekday < 2 || weekday > 5)) continue;
    const run = clockTime(
      date.getUTCFullYear(),
      date.getUTCMonth() + 1,
      date.getUTCDate(),
      9,
      suspension ? 15 : 20,
      zone
    );
    if (run !== null && run > after) return run;
  }
  return null;
}

/**
 * Estimate from the locked API's default rake tasks, not a live scheduler receipt.
 * Selection depends on state/expiry/creation, never change_reason/remind_after_date.
 * The next state's expiration is assigned at execution; do not forecast that chain.
 */
export function forecastUserLifecycle(
  state: string,
  expiration: unknown,
  createdAt: unknown,
  serverTimeZone: string,
  now = Date.now()
): UserLifecycleForecast | null {
  const expiry = instant(expiration);
  if (expiry === null || !Number.isFinite(now)) return null;
  if (state === 'soft_delete') {
    // The default hard-delete service has no enabled timer.
    return { nextState: 'hard_delete', eligibleAt: new Date(expiry).toISOString(), expectedAt: null, graceDays: 0 };
  }
  if (state === 'suspended') {
    const run = scheduledAfter(Math.max(expiry, now - 1), serverTimeZone, false);
    return {
      nextState: 'soft_delete',
      eligibleAt: new Date(expiry).toISOString(),
      expectedAt: run === null ? null : new Date(run).toISOString(),
      graceDays: 0,
    };
  }
  if (state !== 'active') return null;
  const created = instant(createdAt);
  // Explicit null follows the API's legacy-user relaxation; missing/invalid is unknown.
  if (createdAt !== null && created === null) return null;
  const normalDeadline = expiry + 14 * DAY;
  let run = scheduledAfter(Math.max(normalDeadline, now - 1), serverTimeZone, true);
  if (run === null) return null;
  // Age is checked when the job runs (180 fixed days, not six calendar months).
  const relaxed = (created === null || created < run - 180 * DAY) && run < expiry + 30 * DAY;
  if (relaxed) run = scheduledAfter(Math.max(expiry + 30 * DAY - 1, now - 1), serverTimeZone, true);
  if (run === null) return null;
  const graceDays = created === null || created < run - 180 * DAY ? 30 : 14;
  return {
    nextState: 'suspended',
    eligibleAt: new Date(expiry + graceDays * DAY).toISOString(),
    expectedAt: new Date(run).toISOString(),
    graceDays,
  };
}

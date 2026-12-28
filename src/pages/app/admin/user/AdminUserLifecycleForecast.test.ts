import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { forecastUserLifecycle } from './AdminUserLifecycleForecast';

const zone = 'Europe/Prague';
const expiry = '2026-11-30T00:00:00Z';
const created = '2020-10-15T11:40:16Z';

describe('default user lifecycle schedule', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-01T00:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());
  it('applies the 30-day fixed-second grace before the first eligible Tuesday–Friday run', () => {
    expect(forecastUserLifecycle('active', expiry, created, zone)).toEqual({
      nextState: 'suspended',
      eligibleAt: '2026-12-30T00:00:00.000Z',
      expectedAt: '2026-12-30T08:15:00.000Z',
      graceDays: 30,
    });
  });
  it('uses 14 days for recent members and skips Saturday through Monday', () => {
    expect(forecastUserLifecycle('active', expiry, '2026-11-20T00:00:00Z', zone)).toMatchObject({
      eligibleAt: '2026-12-14T00:00:00.000Z',
      expectedAt: '2026-12-15T08:15:00.000Z',
      graceDays: 14,
    });
  });
  it('uses the account age at execution, including crossing 180 days while waiting', () => {
    const firstRun = Date.parse('2026-12-15T08:15:00Z');
    const creation = new Date(firstRun - 180 * 86400000 - 1).toISOString();
    expect(forecastUserLifecycle('active', expiry, creation, zone)?.graceDays).toBe(30);
  });
  it('keeps the strict 180-day boundary from the API', () => {
    const firstRun = Date.parse('2026-12-15T08:15:00Z');
    const creation = new Date(firstRun - 180 * 86400000).toISOString();
    expect(forecastUserLifecycle('active', expiry, creation, zone)?.graceDays).toBe(14);
  });
  it('keeps the normal grace for a member still young at its first eligible job', () => {
    expect(forecastUserLifecycle('active', expiry, '2026-11-20T00:00:00Z', zone)?.expectedAt).toBe(
      '2026-12-15T08:15:00.000Z'
    );
  });
  it('rechecks age at the next future run after an earlier run was missed', () => {
    const result = forecastUserLifecycle(
      'active',
      '2026-12-10T00:00:00Z',
      '2026-06-28T00:00:00Z',
      zone,
      Date.parse('2026-12-28T12:00:00Z')
    );
    expect(result).toMatchObject({
      graceDays: 30,
      eligibleAt: '2027-01-09T00:00:00.000Z',
      expectedAt: '2027-01-12T08:15:00.000Z',
    });
  });
  it('keeps overdue eligibility separate from the next future daily job', () => {
    expect(forecastUserLifecycle('suspended', expiry, created, zone, Date.parse('2026-12-28T10:00:00Z'))).toMatchObject(
      { eligibleAt: '2026-11-30T00:00:00.000Z', expectedAt: '2026-12-29T08:20:00.000Z' }
    );
  });
  it('treats explicitly null creation as legacy, while missing or invalid creation is unknown', () => {
    expect(forecastUserLifecycle('active', expiry, null, zone)?.graceDays).toBe(30);
    expect(forecastUserLifecycle('active', expiry, undefined, zone)).toBeNull();
    expect(forecastUserLifecycle('active', expiry, 'invalid', zone)).toBeNull();
  });
  it('does not select an expiration exactly equal to a normal job cutoff', () => {
    expect(forecastUserLifecycle('active', '2026-12-01T08:15:00Z', '2026-11-20T00:00:00Z', zone)?.expectedAt).toBe(
      '2026-12-16T08:15:00.000Z'
    );
    expect(forecastUserLifecycle('suspended', '2026-12-15T08:20:00Z', created, zone)?.expectedAt).toBe(
      '2026-12-16T08:20:00.000Z'
    );
  });
  it('allows the exact 30-day relaxation boundary if it is later than the normal grace', () => {
    expect(forecastUserLifecycle('active', '2026-11-30T08:15:00Z', created, zone)?.expectedAt).toBe(
      '2026-12-30T08:15:00.000Z'
    );
  });
  it('progresses any suspended user by its configured expiration, without adding 21 more days', () => {
    expect(forecastUserLifecycle('suspended', expiry, created, zone)).toEqual({
      nextState: 'soft_delete',
      eligibleAt: '2026-11-30T00:00:00.000Z',
      expectedAt: '2026-11-30T08:20:00.000Z',
      graceDays: 0,
    });
  });
  it.each([
    ['2027-03-28T01:00:00Z', '2027-03-28T07:20:00.000Z'],
    ['2027-10-31T01:00:00Z', '2027-10-31T08:20:00.000Z'],
  ])('uses the server clock across DST: %s', (expiration, expected) => {
    expect(forecastUserLifecycle('suspended', expiration, created, zone)?.expectedAt).toBe(expected);
  });
  it('uses the configured server zone rather than the browser or member zone', () => {
    expect(forecastUserLifecycle('suspended', expiry, created, 'America/Chicago')?.expectedAt).toBe(
      '2026-11-30T15:20:00.000Z'
    );
  });
  it('does not promise a hard-delete execution time or invent later expiration dates', () => {
    expect(forecastUserLifecycle('soft_delete', expiry, created, zone)).toEqual({
      nextState: 'hard_delete',
      eligibleAt: '2026-11-30T00:00:00.000Z',
      expectedAt: null,
      graceDays: 0,
    });
  });
  it.each(['hard_delete', 'deleted', 'unexpected'])('has no prediction beyond %s', (state) => {
    expect(forecastUserLifecycle(state, expiry, created, zone)).toBeNull();
  });
  it.each([null, '', undefined, 'not a date'])('does not fabricate a date from %s', (expiration) => {
    expect(forecastUserLifecycle('suspended', expiration, created, zone)).toBeNull();
  });
  it('fails closed for an invalid server time zone', () => {
    expect(forecastUserLifecycle('active', expiry, created, 'Bad/Zone')).toBeNull();
  });
});

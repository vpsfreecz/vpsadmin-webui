import { describe, expect, it } from 'vitest';
import type { UserClusterResource } from '../../../lib/api/clusterResources';
import { omitUnavailableResources, resourceAvailable, VPS_RESOURCE_FIELDS } from './VpsResourceAvailability';

const quota = (value: number, free = value, environment = 1): UserClusterResource => ({
  id: 1, cluster_resource: { id: 1, name: 'swap' }, environment: { id: environment }, value, free,
});

describe('PHP owner/environment resource visibility', () => {
  it('hides a zero allocation, even if inconsistent free capacity is returned', () => {
    expect(resourceAvailable('swap', [quota(0, 100)], 1, false)).toBe(false);
  });
  it('keeps an allocated resource visible when fully consumed', () => {
    expect(resourceAvailable('swap', [quota(1024, 0)], 1, false)).toBe(true);
  });
  it('does not use a positive allocation from another environment', () => {
    expect(resourceAvailable('swap', [quota(1024, 1024, 2), quota(0)], 1, false)).toBe(false);
  });
  it('fails closed until the owner and environment allocation is verified', () => {
    expect(resourceAvailable('swap', undefined, 1, false)).toBe(false);
    expect(resourceAvailable('swap', [], 1, false)).toBe(false);
    expect(resourceAvailable('swap', [quota(1024)], undefined, false)).toBe(false);
  });
  it('retains all administrator fields without requiring a member allocation', () => {
    for (const name of VPS_RESOURCE_FIELDS) expect(resourceAvailable(name, [quota(0)], undefined, true)).toBe(true);
  });
  it('omits unavailable preset/default fields without mutating the reviewed source', () => {
    const original = { mode: 'user', cpu: 2, swap: 4096, hostname: 'example.test' };
    expect(omitUnavailableResources(original, name => name !== 'swap')).toEqual({ mode: 'user', cpu: 2, hostname: 'example.test' });
    expect(original.swap).toBe(4096);
  });
});

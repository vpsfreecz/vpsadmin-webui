import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchUserClusterResources } from '../../../lib/api/clusterResources';
import { useVpsResourceAvailability } from './useVpsResourceAvailability';

const viewer = vi.hoisted(() => ({ role: 'user' }));
vi.mock('../../../app/auth', () => ({ useAuth: () => viewer }));
vi.mock('../../../lib/api/clusterResources', () => ({ fetchUserClusterResources: vi.fn() }));
const response = (value: number, environment = 1) => ({
  data: [{ id: 1, cluster_resource: { id: 1, name: 'swap' }, environment: { id: environment }, value, free: 0 }],
  meta: {}, httpStatus: 200, envelope: { status: true },
});

describe('allocation query ownership and error recovery', () => {
  beforeEach(() => { viewer.role = 'user'; vi.clearAllMocks(); });
  function setup() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    return { client, wrapper };
  }
  it('does not reuse owner A allocation while B is pending', async () => {
    vi.mocked(fetchUserClusterResources).mockResolvedValueOnce(response(1024)).mockReturnValueOnce(new Promise(() => {}));
    const { wrapper } = setup();
    const { result, rerender } = renderHook(({ owner }) => useVpsResourceAvailability(owner, 1), { wrapper, initialProps: { owner: 42 } });
    await waitFor(() => expect(result.current.available('swap')).toBe(true));
    rerender({ owner: 43 });
    expect(result.current.available('swap')).toBe(false);
    expect(result.current.ready).toBe(false);
    await waitFor(() => expect(fetchUserClusterResources).toHaveBeenLastCalledWith(43, { environmentId: 1, limit: 100 }));
  });
  it('does not keep editing from cached data after a failed refetch', async () => {
    vi.mocked(fetchUserClusterResources).mockResolvedValueOnce(response(1024)).mockRejectedValueOnce(new Error('Fixture read failure')).mockResolvedValueOnce(response(1024));
    const { client, wrapper } = setup();
    const { result } = renderHook(() => useVpsResourceAvailability(42, 1), { wrapper });
    await waitFor(() => expect(result.current.available('swap')).toBe(true));
    await act(async () => { await client.invalidateQueries({ queryKey: ['user_cluster_resources'] }); });
    await waitFor(() => expect(result.current.error).toBe(true));
    expect(result.current.available('swap')).toBe(false);
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.available('swap')).toBe(true));
  });
  it('keeps administrator controls without issuing a quota read', () => {
    viewer.role = 'admin';
    const { wrapper } = setup();
    const { result } = renderHook(() => useVpsResourceAvailability(undefined, undefined), { wrapper });
    expect(result.current.ready).toBe(true);
    expect(result.current.available('swap')).toBe(true);
    expect(fetchUserClusterResources).not.toHaveBeenCalled();
  });
  it('does not send an undefined owner/environment on retry', () => {
    const { wrapper } = setup();
    const { result } = renderHook(() => useVpsResourceAvailability(undefined, undefined), { wrapper });
    act(() => result.current.retry());
    expect(fetchUserClusterResources).not.toHaveBeenCalled();
  });
});

import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { fetchNetworks } from '../../lib/api/networks';
import { filterNetworkLookupOptions, NetworkLookupInput } from './NetworkLookupInput';

vi.mock('../../lib/api/networks', () => ({
  fetchNetwork: vi.fn(),
  fetchNetworks: vi.fn(),
}));

const networks = [
  { id: 101, label: 'Public Prague', address: '192.0.2.0', prefix: 24, ip_version: 4 },
  { id: 102, label: 'Private Brno', address: '2001:db8::', prefix: 64, ip_version: 6 },
  { id: 210, label: 'Export', address: '198.51.100.0', prefix: 24, ip_version: 4 },
];

describe('NetworkLookupInput', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  test.each([
    ['public', 101],
    ['PRAGUE', 101],
    ['192.0.2.0/24', 101],
    ['2001:db8', 102],
    ['#210', 210],
  ])('matches %s locally without pretending the API supports text search', (needle, id) => {
    expect(filterNetworkLookupOptions(networks, needle).map((network) => network.id)).toEqual([id]);
  });

  test('caps the locally-filtered menu', () => {
    const many = Array.from({ length: 40 }, (_, index) => ({ id: index + 1, label: `Shared ${index}` }));
    expect(filterNetworkLookupOptions(many, 'shared')).toHaveLength(25);
  });

  test('filters family before the result cap and excludes unknown family', () => {
    const mixed = [...Array.from({ length: 30 }, (_, id) => ({ id, ip_version: 6 })), ...networks, { id: 999 }];
    expect(filterNetworkLookupOptions(mixed, '', 25, 4).map((network) => network.id)).toEqual([101, 210]);
    expect(filterNetworkLookupOptions(networks, '2001', 25, 4)).toEqual([]);
    expect(filterNetworkLookupOptions(networks, '', 25, 6).map((network) => network.id)).toEqual([102]);
    expect(filterNetworkLookupOptions(mixed, '', 100)).toHaveLength(34);
  });

  test('isolates cached and late results after changing family and location', async () => {
    let release: ((value: Awaited<ReturnType<typeof fetchNetworks>>) => void) | undefined;
    vi.mocked(fetchNetworks).mockImplementationOnce(() => new Promise((resolve) => { release = resolve; }))
      .mockResolvedValue({ httpStatus: 200, meta: {}, data: networks, envelope: { status: true, response: {} } });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const view = (ipVersion: 4 | 6, locationId = 1) => (
      <QueryClientProvider client={queryClient}><NetworkLookupInput value={null} onChange={vi.fn()} ipVersion={ipVersion} locationId={locationId} testId="family" ariaLabel="Family" /></QueryClientProvider>
    );
    const { rerender } = render(view(4));
    fireEvent.focus(screen.getByRole('textbox', { name: 'Family' }));
    await waitFor(() => expect(release).toBeDefined());
    rerender(view(6));
    expect(await screen.findByTestId('family.opt.102')).toBeInTheDocument();
    release?.({ httpStatus: 200, meta: {}, data: networks, envelope: { status: true, response: {} } });
    await waitFor(() => expect(queryClient.getQueryData(['networks', 'lookup', { purpose: null, locationId: 1, ipVersion: 4 }])).toEqual(networks));
    expect(screen.queryByTestId('family.opt.101')).not.toBeInTheDocument();
    rerender(view(4));
    expect(await screen.findByTestId('family.opt.101')).toBeInTheDocument();
    expect(screen.queryByTestId('family.opt.102')).not.toBeInTheDocument();
    rerender(view(4, 2));
    await waitFor(() => expect(fetchNetworks).toHaveBeenLastCalledWith({ limit: 250, purpose: undefined, locationId: 2 }));
  });

  test('retains the menu after rapid blur and refocus', async () => {
    vi.mocked(fetchNetworks).mockResolvedValue({ httpStatus: 200, meta: {}, data: networks, envelope: { status: true, response: {} } });
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={queryClient}><NetworkLookupInput value={null} onChange={vi.fn()} testId="rapid" /></QueryClientProvider>);
    const input = screen.getByTestId('rapid');
    fireEvent.focus(input);
    expect(await screen.findByTestId('rapid.opt.101')).toBeInTheDocument();
    fireEvent.blur(input);
    fireEvent.focus(input);
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 150)); });
    expect(screen.getByTestId('rapid.opt.101')).toBeInTheDocument();
  });

  test('loads a bounded exact scope, filters it locally, and selects a match', async () => {
    vi.mocked(fetchNetworks).mockResolvedValue({ httpStatus: 200, meta: {},
      data: networks,
      envelope: { status: true, response: {} },
    });
    const onChange = vi.fn();
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={queryClient}>
        <NetworkLookupInput
          value={null}
          onChange={onChange}
          purpose="vps"
          locationId={1}
          ariaLabel="Network"
          testId="network"
          noResultsLabel="No results"
        />
      </QueryClientProvider>
    );

    const input = screen.getByRole('textbox', { name: 'Network' });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'prague' } });

    await waitFor(() =>
      expect(fetchNetworks).toHaveBeenCalledWith({ limit: 250, purpose: 'vps', locationId: 1 })
    );
    await waitFor(() => expect(screen.queryByTestId('network.opt.102')).not.toBeInTheDocument());
    expect(screen.getByTestId('network.opt.101')).toHaveTextContent('Public Prague');

    fireEvent.mouseDown(screen.getByTestId('network.opt.101'));
    fireEvent.click(screen.getByTestId('network.opt.101'));
    expect(onChange).toHaveBeenCalledWith(101);
    expect(fetchNetworks).toHaveBeenCalledTimes(1);
  });
});

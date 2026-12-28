// i18n-ignore-file
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { VpsStorageSubdatasetsCard } from './VpsStorageSubdatasetsCard';
import { fetchDatasets } from '../../../lib/api/datasets';
vi.mock('../../../lib/api/datasets', () => ({ fetchDatasets: vi.fn() }));
vi.mock('../../../app/i18n', () => ({ useI18n: () => ({ t: (key: string) => key }) }));
const child = { id: 2, name: 'root/disk-img', referenced: 60344, refquota: 117760, avail: 1536, vps: null };
function mount(rootId = 1) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<MemoryRouter><QueryClientProvider client={client}><VpsStorageSubdatasetsCard rootId={rootId} basePath="/app" /></QueryClientProvider></MemoryRouter>);
}
beforeEach(() => { vi.mocked(fetchDatasets).mockReset(); sessionStorage.clear(); });
describe('VPS hypervisor subtree inventory', () => {
  it('keeps null-VPS descendants and their own limits, with scoped detail links', async () => {
    vi.mocked(fetchDatasets).mockResolvedValue({ data: [{ id: 1, name: 'root' }, child] } as Awaited<ReturnType<typeof fetchDatasets>>);
    mount();
    const link = await screen.findByRole('link', { name: 'root/disk-img #2' });
    expect(link).toHaveAttribute('href', '/app/datasets/2');
    expect(screen.queryByTestId('vps.storage.subdatasets.row.1')).not.toBeInTheDocument();
    expect(screen.getByTestId('vps.storage.subdatasets.row.2')).toHaveTextContent('115 GiB');
    expect(fetchDatasets).toHaveBeenCalledExactlyOnceWith({ subtree: 1, role: 'hypervisor', limit: 50, fromId: undefined });
  });
  it('uses the last raw row as its cursor and keeps pagination bounded', async () => {
    const first = Array.from({ length: 50 }, (_, i) => ({ ...child, id: i + 1, name: `root/child-${i + 1}` }));
    vi.mocked(fetchDatasets).mockImplementation(async options => ({ data: options?.fromId ? [{ ...child, id: 51 }] : first }) as Awaited<ReturnType<typeof fetchDatasets>>);
    mount(); await screen.findByTestId('vps.storage.subdatasets.row.50');
    fireEvent.click(screen.getByTestId('vps.storage.subdatasets.pagination.next'));
    await screen.findByTestId('vps.storage.subdatasets.row.51');
    expect(fetchDatasets).toHaveBeenLastCalledWith({ subtree: 1, role: 'hypervisor', limit: 50, fromId: 50 });
    expect(screen.getByTestId('vps.storage.subdatasets.pagination.next')).toBeDisabled();
  });
  it('shows failure and explicit retry rather than a false empty inventory', async () => {
    vi.mocked(fetchDatasets).mockRejectedValueOnce(new Error('Fixture unavailable')).mockResolvedValue({ data: [child] } as Awaited<ReturnType<typeof fetchDatasets>>);
    mount(); await screen.findByText('Fixture unavailable');
    expect(screen.queryByTestId('vps.storage.subdatasets.empty')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('vps.storage.subdatasets.retry'));
    await screen.findByTestId('vps.storage.subdatasets.row.2');
  });
  it('never sends an unscoped query for a missing root', async () => {
    mount(0); await waitFor(() => expect(fetchDatasets).not.toHaveBeenCalled());
  });
});

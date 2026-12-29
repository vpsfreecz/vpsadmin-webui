import React, { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchNodes } from '../../../lib/api/nodes';
import { searchUsers } from '../../../lib/api/users';
import type { Vps } from '../../../lib/api/vps';
import { VpsCloneCard } from './VpsCloneCard';
import { buildVpsClonePayload, defaultCloneForm } from './VpsCloneModel';

vi.mock('../../../lib/api/nodes', () => ({ fetchNodes: vi.fn() }));
vi.mock('../../../lib/api/users', () => ({ searchUsers: vi.fn() }));
vi.mock('../../../app/i18n', () => ({ useI18n: () => ({ t: (key: string) => key }) }));
const source = {
  id: 123,
  hostname: 'source.example',
  user: { id: 7, login: 'original-owner' },
  node: { id: 1, domain_name: 'node1.example', location: { id: 2, label: 'Praha' } },
} as Vps;
const locations = [
  { id: 2, label: 'Praha' },
  { id: 5, label: 'Brno' },
];
const nodes = [
  { id: 1, domain_name: 'node1.example', location: { id: 2 } },
  { id: 3, domain_name: 'node3.example', location: { id: 2 } },
  { id: 5, domain_name: 'node5.example', location: { id: 5 } },
];
const submit = vi.fn();
function Form({ admin = true }: { admin?: boolean }) {
  const [form, setForm] = useState(() => defaultCloneForm(source, { ownerId: 7, nodeId: 1, locationId: 2 }));
  const location = locations.find((item) => String(item.id) === form.location);
  return (
    <VpsCloneCard
      isAdminMode={admin}
      sourceVps={source}
      form={form}
      onChange={setForm}
      locations={locations}
      selectedLocation={location}
      locationsLoading={false}
      targetReady={Boolean(form.user && form.node)}
      pending={false}
      gate={{ allowed: true }}
      onOpenTasks={vi.fn()}
      onSubmit={() => submit(buildVpsClonePayload(form, { isAdminMode: admin, location }))}
    />
  );
}
function setup(admin = true) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <Form admin={admin} />
      </MemoryRouter>
    </QueryClientProvider>
  );
  return userEvent.setup();
}

describe('clone form', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(fetchNodes).mockImplementation(
      async (opts) =>
        ({
          data: nodes.filter((node) => node.location.id === opts?.location && node.id > (opts?.fromId ?? 0)),
        }) as never
    );
    vi.mocked(searchUsers).mockResolvedValue({ data: [{ id: 8, login: 'new-owner', level: 1 }] } as never);
  });

  it('selects named targets, edits the full hostname and posts the chosen values', async () => {
    const user = setup();
    const node = await screen.findByTestId('vps.lifecycle.clone.node');
    await waitFor(() => expect(node).toHaveValue('1'));
    expect(screen.getByTestId('vps.lifecycle.clone.user')).toHaveValue('original-owner');
    await user.clear(screen.getByTestId('vps.lifecycle.clone.user'));
    await user.type(screen.getByTestId('vps.lifecycle.clone.user'), 'new-owner');
    await user.click(await screen.findByRole('option', { name: /new-owner/ }));
    expect(screen.getByTestId('vps.lifecycle.clone.user')).toHaveValue('new-owner');
    await user.selectOptions(node, '3');
    const hostname = screen.getByTestId('vps.lifecycle.clone.hostname');
    await user.clear(hostname);
    await user.type(hostname, 'stage.example');
    expect(hostname).toHaveFocus();
    expect(hostname).toHaveValue('stage.example');
    await user.click(screen.getByTestId('vps.lifecycle.clone.confirm'));
    await user.click(screen.getByTestId('vps.lifecycle.clone.submit'));
    expect(submit).toHaveBeenCalledWith({
      user: 8,
      node: 3,
      hostname: 'stage.example',
      dataset_plans: true,
      resources: true,
      features: true,
      stop: true,
    });
  });

  it('clears the old node and confirmation on location change, then offers only matching nodes', async () => {
    const user = setup();
    await waitFor(() => expect(screen.getByTestId('vps.lifecycle.clone.confirm')).toBeEnabled());
    await user.click(screen.getByTestId('vps.lifecycle.clone.confirm'));
    await user.selectOptions(screen.getByTestId('vps.lifecycle.clone.location'), '5');
    const node = screen.getByTestId('vps.lifecycle.clone.node');
    await waitFor(() => expect(node).toBeEnabled());
    expect(node).toHaveValue('');
    expect(screen.queryByRole('option', { name: 'node1.example' })).not.toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'node5.example' })).toBeInTheDocument();
    expect(screen.getByTestId('vps.lifecycle.clone.confirm')).not.toBeChecked();
    expect(screen.getByTestId('vps.lifecycle.clone.submit')).toBeDisabled();
    await user.selectOptions(node, '5');
    await user.click(screen.getByTestId('vps.lifecycle.clone.confirm'));
    await user.type(screen.getByTestId('vps.lifecycle.clone.hostname'), '-edited');
    expect(screen.getByTestId('vps.lifecycle.clone.confirm')).not.toBeChecked();
    expect(screen.getByTestId('vps.lifecycle.clone.submit')).toBeDisabled();
  });

  it('blocks submission after an inventory failure and supports retry', async () => {
    vi.mocked(fetchNodes).mockRejectedValueOnce(new Error('offline'));
    const user = setup();
    await screen.findByText('vps.lifecycle.clone.nodes_error');
    expect(screen.getByTestId('vps.lifecycle.clone.confirm')).toBeDisabled();
    expect(screen.getByTestId('vps.lifecycle.clone.submit')).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'common.retry' }));
    await waitFor(() => expect(screen.getByTestId('vps.lifecycle.clone.confirm')).toBeEnabled());
    expect(submit).not.toHaveBeenCalled();
  });

  it('keeps member placement automatic without querying administrative nodes', async () => {
    setup(false);
    expect(screen.queryByTestId('vps.lifecycle.clone.node')).not.toBeInTheDocument();
    expect(screen.queryByTestId('vps.lifecycle.clone.user')).not.toBeInTheDocument();
    expect(fetchNodes).not.toHaveBeenCalled();
    expect(screen.getByTestId('vps.lifecycle.clone.hostname')).toHaveValue('source.example-clone');
  });
});

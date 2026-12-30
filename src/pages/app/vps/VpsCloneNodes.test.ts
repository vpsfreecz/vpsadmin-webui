import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchNodes } from '../../../lib/api/nodes';
import { fetchCloneNodes } from './VpsCloneNodes';

vi.mock('../../../lib/api/nodes', () => ({ fetchNodes: vi.fn() }));
const node = (id: number, location = 7) => ({ id, domain_name: `node${id}.example`, location: { id: location } });

describe('clone node inventory', () => {
  beforeEach(() => vi.resetAllMocks());

  it('reads past a short capped page and restricts every request to the selected location', async () => {
    vi.mocked(fetchNodes)
      .mockResolvedValueOnce({ data: [node(2)] } as never)
      .mockResolvedValueOnce({ data: [node(9)] } as never)
      .mockResolvedValueOnce({ data: [] } as never);
    expect(await fetchCloneNodes(7)).toEqual([node(2), node(9)]);
    expect(vi.mocked(fetchNodes).mock.calls.map(([opts]) => opts)).toEqual(
      [0, 2, 9].map((fromId) => ({
        location: 7,
        type: 'node',
        state: 'active',
        hypervisorType: 'vpsadminos',
        includes: 'location__environment',
        limit: 100,
        fromId,
      }))
    );
  });

  it('rejects repeated pages instead of displaying incomplete choices', async () => {
    vi.mocked(fetchNodes).mockResolvedValue({ data: [node(2)] } as never);
    await expect(fetchCloneNodes(7)).rejects.toThrow('inventory');
    expect(fetchNodes).toHaveBeenCalledTimes(2);
  });

  it('rejects a node from a different location', async () => {
    vi.mocked(fetchNodes).mockResolvedValueOnce({ data: [node(2, 8)] } as never);
    await expect(fetchCloneNodes(7)).rejects.toThrow('inventory');
  });

  it('keeps empty and failed inventories distinct', async () => {
    vi.mocked(fetchNodes).mockResolvedValueOnce({ data: [] } as never);
    expect(await fetchCloneNodes(7)).toEqual([]);
    vi.mocked(fetchNodes).mockRejectedValueOnce(new Error('offline'));
    await expect(fetchCloneNodes(7)).rejects.toThrow('offline');
  });
});

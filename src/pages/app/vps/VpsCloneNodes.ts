import { fetchNodes, type Node } from '../../../lib/api/nodes';
import { resourceId } from './VpsLifecycleModel';

/** Load every page for the chosen location; never offer a partial inventory. */
export async function fetchCloneNodes(locationId: number): Promise<Node[]> {
  const nodes: Node[] = [];
  let fromId = 0;
  for (;;) {
    const page = await fetchNodes({
      location: locationId,
      type: 'node',
      state: 'active',
      hypervisorType: 'vpsadminos',
      includes: 'location__environment',
      limit: 100,
      fromId,
    });
    if (!page.data.length) return nodes;
    for (const node of page.data) {
      if (!Number.isSafeInteger(node.id) || node.id <= fromId || resourceId(node.location) !== locationId) {
        throw new Error('Clone node inventory did not match its location or ID cursor');
      }
      fromId = node.id;
      nodes.push(node);
    }
  }
}

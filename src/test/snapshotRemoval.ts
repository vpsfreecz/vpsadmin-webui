import type { SnapshotRemovalPreview } from '../lib/api/datasetSnapshotRemovalManifest';

export function snapshotRemovalDescription() {
  return { resources: { dataset: { actions: {
    preview_snapshot_removal: {
      method: 'POST', blocking: false,
      input: { parameters: { recursive: { type: 'Boolean' }, disable_plans: { type: 'Boolean' } } },
      output: { layout: 'hash_list' as const, namespace: 'snapshots', parameters: {
        id: { type: 'Integer' }, dataset_id: { type: 'Integer' }, dataset_name: { type: 'String' },
        created_at: { type: 'Datetime', nullable: true }, label: { type: 'String', nullable: true },
      } },
      meta: { global: { output: { parameters: { manifest_digest: { type: 'String' }, plans_to_disable: { type: 'Integer' } } } } },
    },
    remove_snapshots: {
      method: 'POST', blocking: true,
      input: { parameters: { recursive: { type: 'Boolean' }, disable_plans: { type: 'Boolean' }, manifest_digest: { type: 'String', required: true } } },
    },
  } } } };
}

/** Complete synthetic typed list. It does not certify storage or empty-dataset identity. */
export function snapshotRemovalFixture(options = { recursive: false, disable_plans: true }, count = 2): SnapshotRemovalPreview {
  const snapshots: SnapshotRemovalPreview['snapshots'] = Array.from({ length: count }, (_, i) => ({
    id: i + 1, dataset_id: options.recursive && i === count - 1 ? 43 : 42,
    dataset_name: options.recursive && i === count - 1 ? 'synthetic/root/data' : 'synthetic/root',
    label: i === 0 ? 'Review snapshot' : null, created_at: '2026-11-26T12:00:00Z',
  }));
  return { dataset_id: 42, options: { ...options }, snapshots,
    manifest_digest: `v3:${'a'.repeat(64)}`, plans_to_disable: options.disable_plans ? (options.recursive ? 2 : 1) : 0 };
}

export function snapshotRemovalWireFixture(options = { recursive: false, disable_plans: true }, count = 2) {
  const preview = snapshotRemovalFixture(options, count);
  return { snapshots: preview.snapshots, _meta: { manifest_digest: preview.manifest_digest, plans_to_disable: preview.plans_to_disable } };
}

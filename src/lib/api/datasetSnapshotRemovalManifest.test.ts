import { describe, expect, it } from 'vitest';
import { snapshotRemovalFixture, snapshotRemovalWireFixture } from '../../test/snapshotRemoval';
import { parseSnapshotRemovalPreview } from './datasetSnapshotRemovalManifest';
import previousPreview from '../../test/fixtures/snapshot-removal-preview.json';
import serializedPreview from '../../test/fixtures/snapshot-removal-preview-v3.json';
import serializedEmptyPlans from '../../test/fixtures/snapshot-removal-empty-plans-v3.json';

const options = { recursive: false, disable_plans: true };
const request = { dataset_id: 42, options };

describe('typed snapshot list and ordinary global metadata boundary', () => {
  it('accepts the actual Rack-serialized typed list with its captured request scope', () => {
    const parsed = parseSnapshotRemovalPreview(serializedPreview.response.snapshots, serializedPreview.response._meta,
      { dataset_id: 25, options });
    expect(parsed).toMatchObject({ dataset_id: 25, options, snapshots: serializedPreview.response.snapshots,
      manifest_digest: serializedPreview.response._meta.manifest_digest, plans_to_disable: 0 });
    expect(parsed.snapshots[0]?.label).toBe('<review & retain>');
  });
  it('retains the actual empty list with its nonzero plan effect and captured root', () => {
    expect(parseSnapshotRemovalPreview(serializedEmptyPlans.response.snapshots, serializedEmptyPlans.response._meta,
      { dataset_id: 1, options })).toEqual({ dataset_id: 1, options, snapshots: [],
      manifest_digest: serializedEmptyPlans.response._meta.manifest_digest, plans_to_disable: 1 });
  });
  it('rejects the old v2 Custom wrapper instead of treating it as a typed list', () => {
    expect(() => parseSnapshotRemovalPreview(previousPreview.response.dataset, previousPreview.response._meta, request)).toThrow();
  });
  it('retains the complete ordered list and repeated dates as distinct logical identities', () => {
    const recursive = { recursive: true, disable_plans: false };
    const wire = snapshotRemovalWireFixture(recursive, 125);
    expect(parseSnapshotRemovalPreview(wire.snapshots, wire._meta, { dataset_id: 42, options: recursive })).toEqual(snapshotRemovalFixture(recursive, 125));
    expect(wire.snapshots[124]).toMatchObject({ id: 125, dataset_id: 43, dataset_name: 'synthetic/root/data' });
  });
  it('keeps ordinary extra metadata outside the application preview without rejecting it', () => {
    const wire = snapshotRemovalWireFixture();
    expect(parseSnapshotRemovalPreview(wire.snapshots, { ...wire._meta, future: false }, request)).toEqual(snapshotRemovalFixture());
  });
  it('accepts explicit nullable values without inventing timestamps or labels', () => {
    const wire = snapshotRemovalWireFixture();
    wire.snapshots[0]!.created_at = null; wire.snapshots[0]!.label = null;
    const parsed = parseSnapshotRemovalPreview(wire.snapshots, wire._meta, request);
    expect(parsed.snapshots[0]).toMatchObject({ created_at: null, label: null });
  });
  it('captures request options by value and permits empty lists with a nonzero plan effect', () => {
    const wire = snapshotRemovalWireFixture(undefined, 0), captured = { dataset_id: 42, options: { ...options } };
    const parsed = parseSnapshotRemovalPreview(wire.snapshots, wire._meta, captured);
    captured.options.disable_plans = false;
    expect(parsed).toMatchObject({ dataset_id: 42, snapshots: [], plans_to_disable: 1, options });
  });
  it.each([0, 1, 2, 4, 5, 11])('uses the entire returned list of %i rows without a separate count', count => {
    const wire = snapshotRemovalWireFixture(undefined, count);
    expect(parseSnapshotRemovalPreview(wire.snapshots, wire._meta, request).snapshots).toHaveLength(count);
  });
  it.each([
    ['missing list', undefined, snapshotRemovalWireFixture()._meta],
    ['non-list', {}, snapshotRemovalWireFixture()._meta],
    ['missing metadata', [], undefined],
    ['missing digest', [], { plans_to_disable: 1 }],
    ['old digest', [], { manifest_digest: `v2:${'a'.repeat(64)}`, plans_to_disable: 1 }],
    ['unknown digest', [], { manifest_digest: `v4:${'a'.repeat(64)}`, plans_to_disable: 1 }],
    ['bad digest', [], { manifest_digest: 'v3:not-a-digest', plans_to_disable: 1 }],
    ['missing plan count', [], { manifest_digest: `v3:${'a'.repeat(64)}` }],
    ['negative plan count', [], { manifest_digest: `v3:${'a'.repeat(64)}`, plans_to_disable: -1 }],
    ['unsafe plan count', [], { manifest_digest: `v3:${'a'.repeat(64)}`, plans_to_disable: Number.MAX_SAFE_INTEGER + 1 }],
  ])('rejects %s', (_name, rows, meta) => {
    expect(() => parseSnapshotRemovalPreview(rows, meta, request)).toThrow();
  });
  it('rejects a plan removal effect when the captured request retains plans', () => {
    const wire = snapshotRemovalWireFixture();
    expect(() => parseSnapshotRemovalPreview(wire.snapshots, wire._meta, { dataset_id: 42, options: { ...options, disable_plans: false } })).toThrow();
  });
  it.each([
    ['duplicate snapshot', { id: 1 }], ['invalid ID', { id: 0 }], ['unsafe ID', { id: Number.MAX_SAFE_INTEGER + 1 }],
    ['different nonrecursive dataset', { dataset_id: 43 }], ['invalid dataset ID', { dataset_id: 0 }],
    ['wrong name type', { dataset_name: 42 }], ['inconsistent dataset name', { dataset_name: 'other-name' }],
    ['invalid timestamp', { created_at: 'yesterday' }], ['invalid calendar date', { created_at: '2026-02-31T12:00:00Z' }],
    ['non-UTC timestamp', { created_at: '2026-11-26T12:00:00+01:00' }], ['invalid label', { label: false }],
    ['private topology', { trees: [] }], ['raw name', { name: 'raw-snapshot-name' }],
  ])('rejects %s without dropping or deduplicating rows', (_name, corrupt) => {
    const wire = snapshotRemovalWireFixture();
    expect(() => parseSnapshotRemovalPreview([wire.snapshots[0], { ...wire.snapshots[1], ...corrupt }], wire._meta, request)).toThrow();
  });
  it.each(['id', 'dataset_id', 'dataset_name', 'created_at', 'label'])('requires the %s row field, even when nullable', key => {
    const wire = snapshotRemovalWireFixture();
    const partial = Object.fromEntries(Object.entries(wire.snapshots[0]!).filter(([name]) => name !== key));
    expect(() => parseSnapshotRemovalPreview([partial], wire._meta, request)).toThrow();
  });
  it('requires dataset/id ordering without inferring recursive ancestry', () => {
    const wire = snapshotRemovalWireFixture({ recursive: true, disable_plans: true });
    expect(() => parseSnapshotRemovalPreview([...wire.snapshots].reverse(), wire._meta, { dataset_id: 42, options: { recursive: true, disable_plans: true } })).toThrow();
  });
});

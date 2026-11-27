import type { Dataset__PreviewSnapshotRemovalInput, Dataset__PreviewSnapshotRemovalOutput, Dataset__PreviewSnapshotRemovalGlobalOutput } from 'vpsadmin-typescript-client';

export type SnapshotRemovalOptions = Required<Dataset__PreviewSnapshotRemovalInput>;
type GeneratedRow = Required<Dataset__PreviewSnapshotRemovalOutput[number]>;
type GeneratedMeta = Required<Dataset__PreviewSnapshotRemovalGlobalOutput>;
/** Required application fields narrowed from the generated typed list. */
export type SnapshotRemovalSnapshot = {
  id: NonNullable<GeneratedRow['id']>;
  dataset_id: NonNullable<GeneratedRow['dataset_id']>;
  dataset_name: NonNullable<GeneratedRow['dataset_name']>;
  created_at: GeneratedRow['created_at'];
  label: GeneratedRow['label'];
};

/** Request context is captured locally, never reconstructed from returned rows. */
export interface SnapshotRemovalPreview {
  dataset_id: number;
  options: SnapshotRemovalOptions;
  snapshots: SnapshotRemovalSnapshot[];
  manifest_digest: NonNullable<GeneratedMeta['manifest_digest']>;
  plans_to_disable: NonNullable<GeneratedMeta['plans_to_disable']>;
}

type Row = Record<string, unknown>;
const record = (v: unknown): v is Row => v !== null && typeof v === 'object' && !Array.isArray(v);
const integer = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const id = (v: unknown): v is number => integer(v) && v > 0;
function requireValid(condition: unknown): asserts condition {
  if (!condition) throw new Error('Invalid snapshot removal preview');
}
function snapshot(value: unknown): value is SnapshotRemovalSnapshot {
  const keys = ['id', 'dataset_id', 'dataset_name', 'created_at', 'label'];
  if (!record(value) || Object.keys(value).length !== keys.length || !keys.every(key => Object.hasOwn(value, key))) return false;
  const time = value['created_at'];
  return id(value['id']) && id(value['dataset_id']) && typeof value['dataset_name'] === 'string'
    && (value['label'] === null || typeof value['label'] === 'string')
    && (time === null || (typeof time === 'string'
      && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(time)
      && Number.isFinite(Date.parse(time)) && new Date(time).toISOString().slice(0, 19) === time.slice(0, 19)));
}

/** Validate list and ordinary global metadata without deriving private deletion scope. */
export function parseSnapshotRemovalPreview(
  data: unknown, meta: unknown, request: { dataset_id: number; options: SnapshotRemovalOptions },
): SnapshotRemovalPreview {
  requireValid(id(request.dataset_id) && typeof request.options.recursive === 'boolean' && typeof request.options.disable_plans === 'boolean');
  requireValid(Array.isArray(data) && data.every(snapshot));
  requireValid(record(meta) && typeof meta['manifest_digest'] === 'string' && /^v3:[a-f0-9]{64}$/.test(meta['manifest_digest'])
    && integer(meta['plans_to_disable']) && (request.options.disable_plans || meta['plans_to_disable'] === 0));
  requireValid(new Set(data.map(row => row.id)).size === data.length);
  const names = new Map<number, string>();
  for (const row of data) {
    requireValid(!names.has(row.dataset_id) || names.get(row.dataset_id) === row.dataset_name);
    names.set(row.dataset_id, row.dataset_name);
  }
  requireValid(data.every((row, i, rows) => {
    const previous = rows[i - 1];
    return (request.options.recursive || row.dataset_id === request.dataset_id)
      && (!previous || previous.dataset_id < row.dataset_id || (previous.dataset_id === row.dataset_id && previous.id < row.id));
  }));
  return { dataset_id: request.dataset_id, options: { ...request.options }, snapshots: data,
    manifest_digest: meta['manifest_digest'], plans_to_disable: meta['plans_to_disable'] };
}

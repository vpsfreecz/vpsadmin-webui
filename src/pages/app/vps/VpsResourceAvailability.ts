import type { UserClusterResource } from '../../../lib/api/clusterResources';

export const VPS_RESOURCE_FIELDS = ['cpu', 'memory', 'swap', 'diskspace'] as const;
export type VpsResourceField = typeof VPS_RESOURCE_FIELDS[number];

// PHP vps.forms.php and page_adminvps.php use the owner's total allocation
// in this environment, not remaining free capacity or the VPS's current size.
export function resourceAvailable(
  name: VpsResourceField,
  resources: readonly UserClusterResource[] | undefined,
  environmentId: number | undefined,
  isAdmin: boolean,
): boolean {
  if (isAdmin) return true;
  const row = resources?.find(item => item.cluster_resource?.name === name && item.environment?.id === environmentId);
  return environmentId !== undefined && typeof row?.value === 'number' && row.value > 0;
}

export function omitUnavailableResources<T extends object>(payload: T, available: (name: VpsResourceField) => boolean): T {
  const result = { ...payload };
  for (const name of VPS_RESOURCE_FIELDS) {
    if (!available(name)) Reflect.deleteProperty(result, name);
  }
  return result;
}

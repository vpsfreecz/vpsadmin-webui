export type CapacityUnit = 'MiB' | 'GiB';

export function capacityInMiB(raw: string, unit: CapacityUnit): string {
  const text = raw.trim().replace(',', '.');
  if (!text) return '';
  const value = Number(text) * (unit === 'GiB' ? 1024 : 1);
  // Retain fractional MiB for validation; never silently round or truncate.
  return Number.isFinite(value) && Math.abs(value) <= Number.MAX_SAFE_INTEGER ? String(value) : 'NaN';
}

export function capacityForDisplay(mib: string, unit: CapacityUnit): string {
  if (!mib.trim()) return '';
  const value = Number(mib);
  return Number.isFinite(value) ? String(value / (unit === 'GiB' ? 1024 : 1)) : mib;
}

export function isWholeMiB(value: string): boolean {
  return Boolean(value.trim()) && Number.isSafeInteger(Number(value));
}

export function isCapacityResource(name: unknown): boolean {
  return typeof name === 'string' && ['memory', 'swap', 'diskspace'].includes(name.toLowerCase());
}

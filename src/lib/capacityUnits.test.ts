import { describe, expect, it } from 'vitest';
import { capacityForDisplay, capacityInMiB, isCapacityResource, isWholeMiB } from './capacityUnits';

describe('capacity input units', () => {
  it.each([
    ['4', '4096'],
    ['1.5', '1536'],
    ['1,5', '1536'],
    ['0', '0'],
    ['0.0009765625', '1'],
    ['', ''],
  ])('converts %s GiB to exact API MiB %s', (input, expected) => {
    expect(capacityInMiB(input, 'GiB')).toBe(expected);
  });
  it.each([0, 1, 1023, 1537, 128001, 10485760, Number.MAX_SAFE_INTEGER])(
    'round-trips %d MiB without rounding',
    (value) => {
      const raw = String(value);
      expect(capacityInMiB(capacityForDisplay(raw, 'GiB'), 'GiB')).toBe(raw);
    }
  );
  it('retains a fractional MiB for rejection rather than truncating to an integer', () => {
    expect(capacityInMiB('0.1', 'GiB')).toBe('102.4');
    expect(isWholeMiB(capacityInMiB('0.1', 'GiB'))).toBe(false);
    expect(isWholeMiB('')).toBe(false);
    expect(isWholeMiB('0')).toBe(true);
  });
  it('rejects non-finite and unsafe sizes before numeric parent validation', () => {
    for (const raw of ['Infinity', '1e100', 'bad', '9007199254740992']) {
      expect(capacityInMiB(raw, 'MiB')).toBe('NaN');
      expect(isWholeMiB(capacityInMiB(raw, 'MiB'))).toBe(false);
    }
  });
  it('selects only the API capacity resource names, preserving other resource semantics', () => {
    for (const name of ['memory', 'swap', 'diskspace']) expect(isCapacityResource(name)).toBe(true);
    for (const name of ['cpu', 'ipv4', 'ipv6', undefined, 'Memory quota']) expect(isCapacityResource(name)).toBe(false);
  });
});

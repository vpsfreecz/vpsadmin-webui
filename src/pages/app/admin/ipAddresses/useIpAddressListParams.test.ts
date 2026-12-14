import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

import {
  hasIpAddressRelationFilter,
  useIpAddressListParams,
  resolveAssignedToInterfaceFilter,
} from './useIpAddressListParams';

describe('resolveAssignedToInterfaceFilter', () => {
  it('keeps the free-address default without an explicit or relation filter', () => {
    expect(resolveAssignedToInterfaceFilter(undefined, false, false)).toBe(false);
  });

  it.each([
    ['vps', { vpsId: 1 }],
    ['user', { userId: 1 }],
    ['network interface', { ifaceId: 1 }],
  ] as const)('shows any occupancy for a %s relation filter', (_label, filters) => {
    expect(hasIpAddressRelationFilter(filters)).toBe(true);
    expect(resolveAssignedToInterfaceFilter(undefined, false, true)).toBeUndefined();
  });

  it('honours an explicit occupancy selection over a relation filter', () => {
    expect(resolveAssignedToInterfaceFilter(true, false, true)).toBe(true);
    expect(resolveAssignedToInterfaceFilter(false, true, true)).toBe(false);
  });

  it('supports an explicit any-occupancy URL', () => {
    expect(resolveAssignedToInterfaceFilter(undefined, true, false)).toBeUndefined();
  });
});


describe('admin IP filter URL transitions', () => {
  it('applies both free/unowned conditions atomically without losing the network scope', () => {
    const { result } = renderHook(() => useIpAddressListParams(), {
      wrapper: ({ children }) => React.createElement(MemoryRouter, { initialEntries: ['/admin/ip-addresses?location=8&version=4&network=41&user=7&vps=42&network_interface=13&occupancy=any&q=old&page=2'] }, children),
    });
    act(() => result.current.setFreeUnownedFilter());
    expect(Object.fromEntries(result.current.searchParams)).toEqual({ location: '8', version: '4', network: '41', unowned: '1', assigned_to_interface: '0' });
    expect(result.current.unowned).toBe(true);
    expect(result.current.assignedToInterface).toBe(false);
    act(() => result.current.setResolvedUserFilter(9));
    expect(result.current.userId).toBe(9);
    expect(result.current.unowned).toBe(false);
    act(() => result.current.clearUrlFilters());
    expect(result.current.filtersActive).toBe(false);
    expect(result.current.searchParams.has('unowned')).toBe(false);
  });

  it('clears dependent subnet only when location or family actually changes', () => {
    const { result } = renderHook(() => useIpAddressListParams(), {
      wrapper: ({ children }) => React.createElement(MemoryRouter, { initialEntries: ['/?location=8&version=4&network=41'] }, children),
    });
    act(() => result.current.setTextParam('version', '4'));
    expect(result.current.networkId).toBe(41);
    act(() => result.current.setTextParam('version', '6'));
    expect(result.current.networkId).toBeUndefined();
    act(() => result.current.setIntParam('network', 61));
    act(() => result.current.setIntParam('location', 9));
    expect(result.current.networkId).toBeUndefined();
    expect(result.current.versionNum).toBe(6);
  });
});

import { describe, expect, it } from 'vitest';
import { loadPreferredWorkspace, savePreferredWorkspace, workspaceStorageKey } from './workspacePreference';

function storage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  };
}
describe('remembered workspace', () => {
  it('remembers explicit My/All choices per account and API without leaking to another login', () => {
    const local = storage();
    savePreferredWorkspace(local, 'https://api.example.test', 10, 'admin');
    expect(loadPreferredWorkspace(local, 'https://api.example.test/', 10)).toBe('admin');
    expect(loadPreferredWorkspace(local, 'https://api.example.test', 11)).toBe('user');
    expect(loadPreferredWorkspace(local, 'https://other.example.test', 10)).toBe('user');
    savePreferredWorkspace(local, 'https://api.example.test', 10, 'user');
    expect(loadPreferredWorkspace(local, 'https://api.example.test', 10)).toBe('user');
  });
  it('ignores anonymous/invalid identities, unknown values and blocked storage', () => {
    const local = storage();
    expect(workspaceStorageKey('https://api.example.test', undefined)).toBeNull();
    expect(workspaceStorageKey('https://api.example.test', -1)).toBeNull();
    expect(loadPreferredWorkspace(local, 'https://api.example.test', undefined)).toBe('user');
    local.setItem(workspaceStorageKey('https://api.example.test', 10)!, 'unexpected');
    expect(loadPreferredWorkspace(local, 'https://api.example.test', 10)).toBe('user');
    const blocked = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(loadPreferredWorkspace(blocked, 'https://api.example.test', 10)).toBe('user');
    expect(() => savePreferredWorkspace(blocked, 'https://api.example.test', 10, 'admin')).not.toThrow();
  });
});

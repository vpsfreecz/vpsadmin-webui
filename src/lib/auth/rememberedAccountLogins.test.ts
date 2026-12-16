import { describe, expect, it } from 'vitest';
import {
  ACCOUNT_LOGIN_LIMIT,
  ACCOUNT_LOGIN_TTL_MS,
  accountLoginStorageKey,
  forgetAccountLogin,
  readAccountLogins,
  rememberAccountLogin,
} from './rememberedAccountLogins';

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
}
const now = 1_900_000_000_000;
const key = accountLoginStorageKey('https://api.example.test');

describe('remembered account logins', () => {
  it('stores only bounded login names and timestamps, deduplicating recent use', () => {
    const storage = memoryStorage();
    for (let i = 0; i < ACCOUNT_LOGIN_LIMIT + 2; i++) rememberAccountLogin(storage, key, 'user' + i, now + i);
    const rows = rememberAccountLogin(storage, key, 'user2', now + 20);
    expect(rows).toHaveLength(ACCOUNT_LOGIN_LIMIT);
    expect(rows[0]?.login).toBe('user2');
    expect(rows.filter((row) => row.login === 'user2')).toHaveLength(1);
    expect(JSON.parse(storage.getItem(key)!)[0]).toEqual({ login: 'user2', lastUsedAt: now + 20 });
    expect(accountLoginStorageKey('https://api.example.test/')).toBe(key);
    expect(accountLoginStorageKey('https://another-api.example.test')).not.toBe(key);
  });
  it('expires names after seven days and ignores future, malformed or oversized data', () => {
    const storage = memoryStorage();
    storage.setItem(
      key,
      JSON.stringify([
        { login: 'current', lastUsedAt: now - 1, accessToken: 'must-not-survive-normalization' },
        { login: 'expired', lastUsedAt: now - ACCOUNT_LOGIN_TTL_MS },
        { login: 'future', lastUsedAt: now + 1 },
        { login: 'invalid\nname', lastUsedAt: now - 1 },
        null,
        'user',
      ])
    );
    expect(readAccountLogins(storage, key, now)).toEqual([{ login: 'current', lastUsedAt: now - 1 }]);
    storage.setItem(key, 'not json');
    expect(readAccountLogins(storage, key, now)).toEqual([]);
    storage.setItem(key, ' '.repeat(16_385));
    expect(readAccountLogins(storage, key, now)).toEqual([]);
  });
  it('supports forgetting one account and remains usable without browser storage', () => {
    const storage = memoryStorage();
    rememberAccountLogin(storage, key, 'one');
    rememberAccountLogin(storage, key, 'two');
    expect(forgetAccountLogin(storage, key, 'one').map((row) => row.login)).toEqual(['two']);
    const blocked = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(readAccountLogins(blocked, key)).toEqual([]);
    expect(rememberAccountLogin(blocked, key, 'usable')[0]?.login).toBe('usable');
  });
});

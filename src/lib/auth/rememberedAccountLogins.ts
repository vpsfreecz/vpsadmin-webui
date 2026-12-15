export interface AccountLoginStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface RememberedAccountLogin {
  login: string;
  lastUsedAt: number;
}

export const ACCOUNT_LOGIN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const ACCOUNT_LOGIN_LIMIT = 8;

export function accountLoginStorageKey(apiUrl: string): string {
  return 'vpsadmin.accountLogins.v1:' + encodeURIComponent(apiUrl.replace(/\/+$/, ''));
}

function validLogin(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 128 &&
    value.trim() === value &&
    !/[\u0000-\u001f\u007f]/.test(value)
  );
}

export function readAccountLogins(
  storage: AccountLoginStorage | undefined,
  key: string,
  now = Date.now()
): RememberedAccountLogin[] {
  try {
    const raw = storage?.getItem(key);
    if (!raw || raw.length > 16_384) return [];
    const rows: unknown = JSON.parse(raw);
    if (!Array.isArray(rows)) return [];
    const found = new Map<string, RememberedAccountLogin>();
    for (const row of rows) {
      if (
        !row ||
        typeof row !== 'object' ||
        !validLogin(row.login) ||
        typeof row.lastUsedAt !== 'number' ||
        !Number.isFinite(row.lastUsedAt) ||
        row.lastUsedAt > now ||
        now - row.lastUsedAt >= ACCOUNT_LOGIN_TTL_MS
      )
        continue;
      const previous = found.get(row.login);
      if (!previous || previous.lastUsedAt < row.lastUsedAt) {
        found.set(row.login, { login: row.login, lastUsedAt: row.lastUsedAt });
      }
    }
    return [...found.values()].sort((a, b) => b.lastUsedAt - a.lastUsedAt).slice(0, ACCOUNT_LOGIN_LIMIT);
  } catch {
    return [];
  }
}

export function rememberAccountLogin(
  storage: AccountLoginStorage | undefined,
  key: string,
  login: string,
  now = Date.now()
): RememberedAccountLogin[] {
  const rows = readAccountLogins(storage, key, now).filter((row) => row.login !== login);
  if (validLogin(login)) rows.unshift({ login, lastUsedAt: now });
  const result = rows.slice(0, ACCOUNT_LOGIN_LIMIT);
  try {
    storage?.setItem(key, JSON.stringify(result));
  } catch {
    /* Optional browser history. */
  }
  return result;
}

export function forgetAccountLogin(
  storage: AccountLoginStorage | undefined,
  key: string,
  login: string
): RememberedAccountLogin[] {
  const rows = readAccountLogins(storage, key).filter((row) => row.login !== login);
  try {
    storage?.setItem(key, JSON.stringify(rows));
  } catch {
    /* Keep the menu usable without storage. */
  }
  return rows;
}

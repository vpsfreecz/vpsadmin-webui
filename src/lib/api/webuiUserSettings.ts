import { getRuntimeConfig } from '../../app/config';
import { parseLegacyTheme, parseUiThemePreference, type UiThemePreference } from '../../app/uiSettingsModel';
import { staticTForDocument } from '../staticI18n';
import { HaveApiError, ClientInputError } from './apiErrors';
import { narrowApiResult } from './apiOutput';
import { getApi } from './sdk';

const UI_NAMESPACE = 'ui';
const UI_SETTINGS_KEY = 'settings';
const ACCOUNT_THEME_KEY = 'theme';
const USER_SETTINGS_LIMIT = 64;

interface SettingsRequest {
  signal?: AbortSignal;
  scope?: { sessionGeneration: number; userId: number };
}

function verifyOwner(user: { id?: unknown } | null | undefined, expected: SettingsRequest['scope']): void {
  const id = user?.id;
  if (expected && id !== undefined && id !== expected.userId) throw new TypeError('Unexpected settings owner');
}

function invalidSettingsInput(): ClientInputError {
  return new ClientInputError(
    staticTForDocument(typeof document === 'undefined' ? undefined : document, 'common.validation_error')
  );
}

function requireAggregateKey(namespace: string, key: string): void {
  if (namespace === UI_NAMESPACE && key === ACCOUNT_THEME_KEY) throw invalidSettingsInput();
}

function requireCanonicalSettingsPath(): void {
  const configured = getRuntimeConfig().uiSettings.server.path;
  if (typeof configured !== 'string' || configured.replace(/\/+$/, '') !== '/webui_user_settings') {
    throw new ClientInputError(
      staticTForDocument(typeof document === 'undefined' ? undefined : document, 'errors.settings_path_unsupported')
    );
  }
}

function parseStoredValue(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

async function readSettings(params: { namespace: string; key?: string; limit?: number }, { signal, scope }: SettingsRequest = {}) {
  requireCanonicalSettingsPath();
  signal?.throwIfAborted();
  const api = await getApi(scope?.sessionGeneration);
  signal?.throwIfAborted();
  const result = await api.webui_user_setting.index({ params, ...(signal ? { signal } : {}) });
  signal?.throwIfAborted();
  return narrowApiResult(
    result,
    (data) => {
      if (!Array.isArray(data)) throw new TypeError('Expected settings collection');
      for (const row of data) {
        if (
          !row ||
          typeof row !== 'object' ||
          Array.isArray(row) ||
          typeof row.namespace !== 'string' ||
          typeof row.key !== 'string'
        )
          throw new TypeError('Expected setting identity');
        verifyOwner(row.user, scope);
      }
      return data;
    },
    'UI settings'
  ).data;
}

export async function fetchWebuiUserSetting(namespace: string, key: string, opts?: SettingsRequest): Promise<unknown | undefined> {
  try {
    const settings = await readSettings({ namespace, key }, opts);
    return parseStoredValue(settings.find((row) => row.namespace === namespace && row.key === key)?.value);
  } catch (error) {
    if (error instanceof HaveApiError && error.httpStatus === 404) return undefined;
    throw error;
  }
}

async function writeSetting(namespace: string, key: string, value: string, { signal, scope }: SettingsRequest = {}) {
  requireCanonicalSettingsPath();
  signal?.throwIfAborted();
  const api = await getApi(scope?.sessionGeneration);
  signal?.throwIfAborted();
  const result = await api.webui_user_setting.set({ path: { namespace, key }, params: { value }, ...(signal ? { signal } : {}) });
  signal?.throwIfAborted();
  return narrowApiResult(result, (row) => {
    verifyOwner(row?.user, scope);
    return row;
  }, 'UI settings');
}

export async function saveWebuiUserSetting(namespace: string, key: string, value: unknown, opts?: SettingsRequest): Promise<void> {
  requireAggregateKey(namespace, key);
  let serialized: string | undefined;
  try {
    serialized = JSON.stringify(value);
  } catch {
    throw invalidSettingsInput();
  }
  if (serialized === undefined) throw invalidSettingsInput();
  await writeSetting(namespace, key, serialized, opts);
}

async function readUiPreferences(opts: SettingsRequest) {
  // The account quota bounds the namespace to one page. An Index failure is
  // distinct from a successful read in which the current user has no rows.
  const rows = await readSettings({ namespace: UI_NAMESPACE, limit: USER_SETTINGS_LIMIT }, opts);
  const legacy = parseStoredValue(rows.find((row) => row.namespace === UI_NAMESPACE && row.key === UI_SETTINGS_KEY)?.value);
  const theme = rows.find((row) => row.namespace === UI_NAMESPACE && row.key === ACCOUNT_THEME_KEY);
  const raw = theme?.value;
  const canonicalTheme = raw === 'auto' ? 'system' : raw === 'light' || raw === 'dark' ? raw : undefined;
  const accountTheme: UiThemePreference = (theme ? canonicalTheme : parseLegacyTheme(legacy)) ?? 'system';
  return { legacy, accountTheme, canonicalTheme };
}

export async function fetchWebuiPreferences(
  namespace: string,
  key: string,
  opts: SettingsRequest & { signal: AbortSignal; includeAccountTheme: boolean },
): Promise<{ value: unknown; accountTheme: UiThemePreference | null }> {
  requireAggregateKey(namespace, key);
  if (!opts.includeAccountTheme) {
    return { value: await fetchWebuiUserSetting(namespace, key, opts), accountTheme: null };
  }

  const { legacy, accountTheme } = await readUiPreferences(opts);
  const value = namespace === UI_NAMESPACE && key === UI_SETTINGS_KEY
    ? legacy
    : await fetchWebuiUserSetting(namespace, key, opts);
  return { value, accountTheme };
}

export async function fetchWebuiAccountTheme(opts: SettingsRequest) {
  const { accountTheme, canonicalTheme } = await readUiPreferences(opts);
  return { accountTheme, canonicalTheme };
}

export async function saveWebuiAccountTheme(theme: UiThemePreference, opts: SettingsRequest): Promise<void> {
  if (!parseUiThemePreference(theme)) throw invalidSettingsInput();
  const value = theme === 'system' ? 'auto' : theme;
  const result = await writeSetting(UI_NAMESPACE, ACCOUNT_THEME_KEY, value, opts);
  narrowApiResult(result, (row) => {
    if (row?.namespace !== UI_NAMESPACE || row.key !== ACCOUNT_THEME_KEY || row.value !== value) {
      throw new TypeError('Unexpected account theme receipt');
    }
    return row;
  }, 'account theme');
}

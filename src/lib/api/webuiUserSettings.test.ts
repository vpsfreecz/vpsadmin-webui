import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiWire, installHaveApiXhr } from '../../test/haveapiXhr';
import { authSessionGeneration } from '../auth/requestSession';
import { fetchWebuiPreferences, fetchWebuiUserSetting, saveWebuiAccountTheme, saveWebuiUserSetting } from './webuiUserSettings';

const preferencesOptions = () => ({ signal: new AbortController().signal, includeAccountTheme: true });

function fixture(path = '/webui_user_settings', response: unknown = { webui_user_setting: {} }) {
  window.vpsAdmin = {
    api: { url: 'https://settings.example.test/mounted', version: 'v7.0' },
    sessionToken: 'settings-fixture',
    description: { meta: { namespace: '_meta' } },
    webuiNext: { uiSettings: { server: { path } } },
  };
  const respond = vi.fn(
    async (..._args: Parameters<typeof fetch>) =>
      new Response(JSON.stringify({ status: true, response }), { status: 200 })
  );
  installHaveApiXhr(respond);
  return respond;
}
afterEach(() => {
  window.vpsAdmin = undefined;
});

describe('generated settings operations', () => {
  it('does not dispatch a settings read cancelled while the client initializes', async () => {
    const respond = fixture('/webui_user_settings', { webui_user_settings: [] });
    const controller = new AbortController();
    const pending = fetchWebuiUserSetting('ui', 'settings', { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    expect(respond).not.toHaveBeenCalled();
  });

  it('uses the mounted version base and encodes keyed segments once', async () => {
    const respond = fixture('/webui_user_settings/');
    await saveWebuiUserSetting('ui prefs', 'theme/key', { theme: 'dark' });
    const [url, init] = respond.mock.calls[0]!;
    expect(new URL(String(url)).pathname).toBe('/mounted/v7.0/webui_user_settings/ui%20prefs/theme%2Fkey');
    expect(init?.method).toBe('PUT');
    expect(JSON.parse(String(init?.body))).toEqual({ webui_user_setting: { value: '{"theme":"dark"}' } });
    expect(respond).toHaveBeenCalledTimes(1);
  });
  it('loads the exact configurable namespace/key and stored JSON value', async () => {
    const respond = fixture('/webui_user_settings', {
      webui_user_settings: [{ namespace: 'other', key: 'prefs', value: '{"theme":"dark"}' }],
    });
    await expect(fetchWebuiUserSetting('other', 'prefs')).resolves.toEqual({ theme: 'dark' });
    const url = new URL(String(respond.mock.calls[0]![0]));
    expect(url.searchParams.get('webui_user_setting[namespace]')).toBe('other');
    expect(url.searchParams.get('webui_user_setting[key]')).toBe('prefs');
  });
  it.each([
    '/other',
    '/prefix/webui_user_settings',
    '/webui_user_settings/suffix',
    '/v7.0/webui_user_settings',
    '/webui_user_settings?q=1',
    'https://elsewhere/webui_user_settings',
  ])('rejects unsupported config %s before discovery or dispatch', async (path) => {
    fixture(path);
    await expect(fetchWebuiUserSetting('ui', 'settings')).rejects.toMatchObject({
      phase: 'pre-dispatch',
      message: expect.stringContaining('/webui_user_settings'),
    });
    await expect(saveWebuiUserSetting('ui', 'settings', {})).rejects.toMatchObject({ phase: 'pre-dispatch' });
    expect(apiWire.respond).not.toHaveBeenCalled();
  });
  it('does not replay an authoritative save rejection', async () => {
    const respond = fixture();
    respond.mockImplementation(
      async () => new Response(JSON.stringify({ status: false, message: 'denied', response: {} }), { status: 403 })
    );
    await expect(saveWebuiUserSetting('ui', 'settings', {})).rejects.toThrow('denied');
    expect(respond).toHaveBeenCalledTimes(1);
  });
  it('rejects unrepresentable settings locally before send', async () => {
    const respond = fixture();
    const circular: Record<string, unknown> = {};
    circular['self'] = circular;
    await expect(saveWebuiUserSetting('ui', 'settings', circular)).rejects.toMatchObject({ phase: 'pre-dispatch' });
    await expect(saveWebuiUserSetting('ui', 'settings', undefined)).rejects.toMatchObject({ phase: 'pre-dispatch' });
    expect(respond).not.toHaveBeenCalled();
  });
  it('keeps malformed reads distinct from a missing setting', async () => {
    fixture('/webui_user_settings', { webui_user_settings: [{ namespace: 'ui', key: null }] });
    await expect(fetchWebuiUserSetting('ui', 'settings')).rejects.toMatchObject({
      phase: 'post-dispatch',
      result: { httpStatus: 200 },
    });
  });
});

describe('account appearance', () => {
  it('rejects a changed session after anonymous SDK discovery and before Set', async () => {
    const respond = fixture();
    window.vpsAdmin!.description = undefined;
    const scope = { sessionGeneration: authSessionGeneration(), userId: 17 };
    respond.mockImplementationOnce(async () => {
      window.vpsAdmin!.sessionToken = 'replacement';
      return new Response(JSON.stringify({ status: true, response: { meta: { namespace: '_meta' } } }), { status: 200 });
    });
    await expect(saveWebuiAccountTheme('dark', { scope })).rejects.toMatchObject({ phase: 'pre-dispatch' });
    expect(respond).toHaveBeenCalledOnce();
    expect(respond.mock.calls[0]?.[1]?.method).toBe('OPTIONS');
  });

  it.each([{ id: 17 }, { login: 'partial' }, undefined])('accepts a matching or omitted owner %j in Index and Set', async (user) => {
    const row = { namespace: 'ui', key: 'theme', value: 'dark', user };
    const respond = fixture('/webui_user_settings', { webui_user_settings: [row] });
    const scope = { sessionGeneration: authSessionGeneration(), userId: 17 };
    await expect(fetchWebuiPreferences('ui', 'settings', { ...preferencesOptions(), scope })).resolves.toMatchObject({ accountTheme: 'dark' });
    respond.mockImplementationOnce(async () => new Response(JSON.stringify({ status: true, response: {
      webui_user_setting: row,
    } }), { status: 200 }));
    await expect(saveWebuiAccountTheme('dark', { scope })).resolves.toBeUndefined();
  });

  it.each([18, '17', null])('rejects mismatched or invalid supplied owner ID %j in Index and Set', async (id) => {
    const row = { namespace: 'ui', key: 'theme', value: 'dark', user: { id } };
    const respond = fixture('/webui_user_settings', { webui_user_settings: [row] });
    const scope = { sessionGeneration: authSessionGeneration(), userId: 17 };
    await expect(fetchWebuiPreferences('ui', 'settings', { ...preferencesOptions(), scope })).rejects.toMatchObject({
      phase: 'post-dispatch', result: { httpStatus: 200 },
    });
    respond.mockImplementationOnce(async () => new Response(JSON.stringify({ status: true, response: {
      webui_user_setting: row,
    } }), { status: 200 }));
    await expect(saveWebuiAccountTheme('dark', { scope })).rejects.toMatchObject({ phase: 'post-dispatch', result: { httpStatus: 200 } });
    expect(respond).toHaveBeenCalledTimes(2);
  });

  it('uses one bounded namespace Index and reads the exact aggregate and canonical rows', async () => {
    const respond = fixture('/webui_user_settings', {
      webui_user_settings: [
        { namespace: 'other', key: 'theme', value: 'light' },
        { namespace: 'ui', key: 'other', value: 'dark' },
        { namespace: 'ui', key: 'settings', value: '{"theme":"light","language":"cs"}' },
        { namespace: 'ui', key: 'theme', value: 'auto' },
      ],
    });
    await expect(fetchWebuiPreferences('ui', 'settings', preferencesOptions())).resolves.toEqual({
      value: { theme: 'light', language: 'cs' }, accountTheme: 'system',
    });
    const url = new URL(String(respond.mock.calls[0]?.[0]));
    expect(url.searchParams.get('webui_user_setting[namespace]')).toBe('ui');
    expect(url.searchParams.get('webui_user_setting[limit]')).toBe('64');
    expect(url.searchParams.has('webui_user_setting[key]')).toBe(false);
    expect(respond).toHaveBeenCalledOnce();
  });

  it('keeps a custom aggregate lookup independent of the legacy theme fallback', async () => {
    const respond = fixture();
    respond.mockImplementationOnce(async () => new Response(JSON.stringify({ status: true, response: {
      webui_user_settings: [{ namespace: 'ui', key: 'settings', value: '{"theme":"dark"}' }],
    } }), { status: 200 }));
    respond.mockImplementationOnce(async () => new Response(JSON.stringify({ status: true, response: {
      webui_user_settings: [{ namespace: 'custom', key: 'prefs', value: { theme: 'light', language: 'cs' } }],
    } }), { status: 200 }));
    await expect(fetchWebuiPreferences('custom', 'prefs', preferencesOptions())).resolves.toEqual({
      value: { theme: 'light', language: 'cs' }, accountTheme: 'dark',
    });
    expect(respond).toHaveBeenCalledTimes(2);
    const custom = new URL(String(respond.mock.calls[1]?.[0]));
    expect(custom.searchParams.get('webui_user_setting[namespace]')).toBe('custom');
    expect(custom.searchParams.get('webui_user_setting[key]')).toBe('prefs');
  });

  it.each(['"dark"', 'system', 'dark ', 'Dark', undefined, null, [], { theme: 'dark' }])(
    'does not use legacy theme when a malformed canonical row is present (%j)', async (value) => {
      fixture('/webui_user_settings', { webui_user_settings: [
        { namespace: 'ui', key: 'settings', value: { theme: 'light' } },
        { namespace: 'ui', key: 'theme', value },
      ] });
      await expect(fetchWebuiPreferences('ui', 'settings', preferencesOptions())).resolves.toMatchObject({ accountTheme: 'system' });
    },
  );

  it.each([403, 404])('does not interpret HTTP %s as an empty account', async (status) => {
    const respond = fixture();
    respond.mockImplementation(async () => new Response(JSON.stringify({ status: false, message: 'unavailable', response: {} }), { status }));
    await expect(fetchWebuiPreferences('ui', 'settings', preferencesOptions())).rejects.toMatchObject({ httpStatus: status });
    expect(respond).toHaveBeenCalledOnce();
  });

  it('rejects a configured aggregate collision before any read or write', async () => {
    const respond = fixture();
    await expect(fetchWebuiPreferences('ui', 'theme', preferencesOptions())).rejects.toMatchObject({ phase: 'pre-dispatch' });
    await expect(saveWebuiUserSetting('ui', 'theme', {})).rejects.toMatchObject({ phase: 'pre-dispatch' });
    expect(respond).not.toHaveBeenCalled();
  });

  it('rejects non-preferences before dispatch', async () => {
    const respond = fixture();
    const invalid = 'auto' as Parameters<typeof saveWebuiAccountTheme>[0];
    await expect(saveWebuiAccountTheme(invalid, preferencesOptions())).rejects.toMatchObject({ phase: 'pre-dispatch' });
    expect(respond).not.toHaveBeenCalled();
  });

  it.each([['system', 'auto'], ['light', 'light'], ['dark', 'dark']] as const)(
    'sends the raw scalar for %s and accepts the matching receipt', async (theme, value) => {
      const respond = fixture('/webui_user_settings/', { webui_user_setting: { namespace: 'ui', key: 'theme', value } });
      await saveWebuiAccountTheme(theme, preferencesOptions());
      const [url, init] = respond.mock.calls[0]!;
      expect(new URL(String(url)).pathname).toBe('/mounted/v7.0/webui_user_settings/ui/theme');
      expect(init?.method).toBe('PUT');
      expect(JSON.parse(String(init?.body))).toEqual({ webui_user_setting: { value } });
      expect(respond).toHaveBeenCalledOnce();
    },
  );

  it.each([
    { namespace: 'ui', key: 'settings', value: 'light' },
    { namespace: 'ui', key: 'theme', value: 'dark' },
    { namespace: 'ui', key: 'theme', value: '"light"' },
  ])('rejects a mismatched account save receipt without replay (%j)', async (row) => {
    const respond = fixture('/webui_user_settings', { webui_user_setting: row });
    await expect(saveWebuiAccountTheme('light', preferencesOptions())).rejects.toMatchObject({
      phase: 'post-dispatch', result: { httpStatus: 200 },
    });
    expect(respond).toHaveBeenCalledOnce();
  });

  it('does not replay a rejected account save', async () => {
    const respond = fixture();
    respond.mockImplementation(async () => new Response(JSON.stringify({ status: false, message: 'denied', response: {} }), { status: 403 }));
    await expect(saveWebuiAccountTheme('dark', preferencesOptions())).rejects.toThrow('denied');
    expect(respond).toHaveBeenCalledOnce();
  });
});

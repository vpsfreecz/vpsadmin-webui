// i18n-ignore-file

import React, { useState } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const authState = vi.hoisted(() => ({
  status: 'authenticated' as string,
  id: 17 as number | undefined,
  impersonating: false,
  sessionGeneration: 0,
}));

const settingsApi = vi.hoisted(() => ({ fetch: vi.fn(), save: vi.fn(), fetchTheme: vi.fn(), saveTheme: vi.fn() }));

vi.mock('./auth', () => ({ useAuth: () => ({ status: authState.status, sessionGeneration: authState.sessionGeneration, user: authState.id ? { id: authState.id } : undefined }) }));
vi.mock('../lib/auth/impersonation', async (importOriginal) => ({
  ...await importOriginal<typeof import('../lib/auth/impersonation')>(),
  isImpersonating: () => authState.impersonating,
}));
vi.mock('../lib/api/webuiUserSettings', () => ({
  fetchWebuiPreferences: settingsApi.fetch,
  saveWebuiUserSetting: settingsApi.save,
  fetchWebuiAccountTheme: settingsApi.fetchTheme,
  saveWebuiAccountTheme: settingsApi.saveTheme,
}));

import { authSessionGeneration } from '../lib/auth/requestSession';
import { UiSettingsProvider, useUiSettings } from './uiSettings';
import { HELP_PLACEMENT_STORAGE_KEY, DEFAULT_SETTINGS, STORAGE_KEY, toUiSettingsJson, type UiThemePreference } from './uiSettingsModel';

function account(value?: unknown, accountTheme: UiThemePreference | null = 'system') {
  return { value, accountTheme };
}

function serverWindowConfig() {
  window.vpsAdmin = {
    api: {
      url: 'https://api.example.test',
      version: '7.0',
    },
    sessionToken: 'session-token',
    description: {
      authentication: {
        token: {
          http_header: 'X-Auth',
        },
      },
      meta: {
        namespace: '_meta',
      },
    },
    webuiNext: {
      uiSettings: {
        persistence: 'server',
        server: {
          path: '/webui_user_settings',
          namespace: 'ui',
          field: 'settings',
        },
      },
    },
  } as any;
}

function Probe() {
  const ui = useUiSettings();
  const [themeSaveResult, setThemeSaveResult] = useState('idle');
  const [resetResult, setResetResult] = useState('idle');

  function reset(includeTips = false) {
    ui.resetPreferences({ includeTips }).then(() => setResetResult('saved'), () => setResetResult('rejected'));
  }

  return (
    <div>
      <div data-testid="help-placement">{ui.helpPlacement}</div>
      <button type="button" onClick={() => ui.setHelpPlacement('bottom')}>
        bottom help
      </button>
      <div data-testid="theme">{ui.settings.theme}</div>
      <div data-testid="account-theme">{ui.accountTheme ?? 'unavailable'}</div>
      <div data-testid="theme-override">{ui.themeOverride ?? 'none'}</div>
      <div data-testid="saving-theme">{String(ui.savingAccountTheme)}</div>
      <div data-testid="theme-save-result">{themeSaveResult}</div>
      <div data-testid="reset-result">{resetResult}</div>
      <div data-testid="tip">{ui.settings.tips.sidebarTimeZone}</div>
      <div data-testid="status">{ui.sync.status}</div>
      <div data-testid="load-error">{ui.sync.lastLoadError || ''}</div>
      <div data-testid="save-error">{ui.sync.lastSaveError || ''}</div>
      <button type="button" onClick={() => ui.setTheme('dark')}>
        dark
      </button>
      <button type="button" onClick={() => ui.setTheme('system')}>auto</button>
      <button type="button" onClick={ui.clearThemeOverride}>follow account</button>
      <button type="button" onClick={() => {
        ui.saveAccountTheme('light').then(() => setThemeSaveResult('saved'), () => setThemeSaveResult('rejected'));
      }}>save account light</button>
      <button type="button" onClick={() => ui.setSettings({ ...ui.settings, dnsRecordIdsVisible: true })}>show DNS IDs</button>
      <button type="button" onClick={() => ui.setSidebarTimeZoneTipState('dismissed')}>
        dismiss tip
      </button>
      <button type="button" onClick={() => reset()}>
        reset keep tips
      </button>
      <button type="button" onClick={() => reset(true)}>
        reset tips
      </button>
      <button type="button" onClick={() => ui.retryLoad()}>
        retry
      </button>
    </div>
  );
}

function renderProvider() {
  return render(
    <UiSettingsProvider>
      <Probe />
    </UiSettingsProvider>
  );
}

beforeEach(() => {
  authState.status = 'authenticated';
  authState.id = 17;
  authState.impersonating = false;
  settingsApi.fetch.mockReset();
  settingsApi.save.mockReset();
  settingsApi.fetchTheme.mockReset();
  settingsApi.saveTheme.mockReset();
  window.localStorage.clear();
  document.cookie = 'vpsadmin_oauth_theme=; Path=/; Max-Age=0';
  serverWindowConfig();
  authState.sessionGeneration = authSessionGeneration();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.history.replaceState({}, '', '/');
  window.sessionStorage.clear();
  document.documentElement.removeAttribute('data-theme');
  window.localStorage.clear();
  window.vpsAdmin = undefined;
});

function waitForDebounce() {
  return act(async () => {
    await new Promise((resolve) => window.setTimeout(resolve, 550));
  });
}

describe('UiSettingsProvider', () => {
  it('persists help placement locally across remount and server loads without API writes', async () => {
    settingsApi.fetch.mockResolvedValue(account(DEFAULT_SETTINGS));
    settingsApi.save.mockResolvedValue(undefined);
    const first = renderProvider();
    await waitForDebounce();
    fireEvent.click(screen.getByText('bottom help'));
    await waitForDebounce();
    expect(screen.getByTestId('help-placement')).toHaveTextContent('bottom');
    expect(window.localStorage.getItem(HELP_PLACEMENT_STORAGE_KEY)).toBe('bottom');
    first.unmount();
    renderProvider();
    await waitForDebounce();
    expect(screen.getByTestId('help-placement')).toHaveTextContent('bottom');
    expect(settingsApi.save).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.click(screen.getByText('reset keep tips'));
    });
    expect(screen.getByTestId('help-placement')).toHaveTextContent('top');
    expect(settingsApi.save).toHaveBeenCalledOnce();
    expect(settingsApi.save.mock.calls[0]?.[2]).not.toHaveProperty('helpPlacement');
  });

  it('defaults to top for unknown stored help positions', async () => {
    window.localStorage.setItem(HELP_PLACEMENT_STORAGE_KEY, 'hidden');
    settingsApi.fetch.mockResolvedValue(account(DEFAULT_SETTINGS));
    settingsApi.save.mockResolvedValue(undefined);
    renderProvider();
    await waitForDebounce();
    expect(screen.getByTestId('help-placement')).toHaveTextContent('top');
  });

  it('keeps local settings available when server load fails', async () => {
    window.localStorage.setItem(STORAGE_KEY, toUiSettingsJson({ ...DEFAULT_SETTINGS, theme: 'dark' }));
    settingsApi.fetch.mockRejectedValueOnce(new Error('load failed'));
    renderProvider();
    expect(await screen.findByTestId('theme')).toHaveTextContent('dark');
    await waitFor(() => expect(screen.getByTestId('load-error')).toHaveTextContent('load failed'));
    expect(settingsApi.fetch).toHaveBeenCalledWith('ui', 'settings', { signal: expect.any(AbortSignal), includeAccountTheme: true, scope: expect.objectContaining({ userId: 17, sessionGeneration: authState.sessionGeneration }) });
  });

  it('keeps changed settings visible when a debounced server save fails', async () => {
    settingsApi.fetch.mockResolvedValueOnce(account(DEFAULT_SETTINGS));
    settingsApi.save.mockRejectedValueOnce(new Error('save failed'));
    renderProvider();
    await waitFor(() => expect(settingsApi.fetch).toHaveBeenCalledOnce());
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('idle'));
    fireEvent.click(screen.getByText('dark'));
    fireEvent.click(screen.getByText('dismiss tip'));
    expect(screen.getByTestId('theme')).toHaveTextContent('dark');
    await waitForDebounce();
    await waitFor(() => expect(screen.getByTestId('save-error')).toHaveTextContent('save failed'));
    expect(screen.getByTestId('theme')).toHaveTextContent('dark');
  });

  it('resets preferences and preserves dismissed tips unless included', async () => {
    settingsApi.fetch.mockResolvedValue(account({
      ...DEFAULT_SETTINGS, theme: 'dark', tips: { sidebarTimeZone: 'dismissed' },
    }, 'dark'));
    settingsApi.save.mockResolvedValue(undefined);
    renderProvider();
    await waitFor(() => expect(screen.getByTestId('theme')).toHaveTextContent('dark'));
    expect(screen.getByTestId('tip')).toHaveTextContent('dismissed');
    fireEvent.click(screen.getByText('auto'));
    expect(screen.getByTestId('theme')).toHaveTextContent('system');
    settingsApi.save.mockRejectedValueOnce(new Error('save failed'));
    fireEvent.click(screen.getByText('reset keep tips'));
    await waitFor(() => expect(screen.getByTestId('reset-result')).toHaveTextContent('rejected'));
    expect(screen.getByTestId('theme-override')).toHaveTextContent('system');
    fireEvent.click(screen.getByText('reset keep tips'));
    await waitFor(() => expect(screen.getByTestId('reset-result')).toHaveTextContent('saved'));
    expect(screen.getByTestId('theme')).toHaveTextContent('dark');
    expect(screen.getByTestId('theme-override')).toHaveTextContent('none');
    expect(screen.getByTestId('tip')).toHaveTextContent('dismissed');
    expect(settingsApi.save).toHaveBeenLastCalledWith('ui', 'settings', {
      ...DEFAULT_SETTINGS, theme: 'dark', tips: { sidebarTimeZone: 'dismissed' },
    }, { signal: expect.any(AbortSignal), scope: expect.objectContaining({ sessionGeneration: authState.sessionGeneration }) });
    expect(settingsApi.saveTheme).not.toHaveBeenCalled();
    await act(async () => { fireEvent.click(screen.getByText('reset tips')); });
    await waitFor(() => expect(screen.getByTestId('tip')).toHaveTextContent('visible'));
  });

  it('does not re-show the time zone tip after persisted dismissal and avoids duplicate rerender calls', async () => {
    settingsApi.fetch.mockResolvedValueOnce(account(DEFAULT_SETTINGS));
    settingsApi.save.mockResolvedValue(undefined);
    const { rerender } = render(<UiSettingsProvider><Probe /></UiSettingsProvider>);
    await waitFor(() => expect(settingsApi.fetch).toHaveBeenCalledOnce());
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('idle'));
    fireEvent.click(screen.getByText('dismiss tip'));
    await waitForDebounce();
    await waitFor(() => expect(screen.getByTestId('tip')).toHaveTextContent('dismissed'));
    rerender(<UiSettingsProvider><Probe /></UiSettingsProvider>);
    await waitForDebounce();
    expect(screen.getByTestId('tip')).toHaveTextContent('dismissed');
    expect(settingsApi.save).toHaveBeenCalledOnce();
  });

  it('does not call the settings API for authenticated public pages', async () => {
    render(<UiSettingsProvider serverSyncEnabled={false}><Probe /></UiSettingsProvider>);
    await waitForDebounce();
    expect(settingsApi.fetch).not.toHaveBeenCalled();
    expect(settingsApi.save).not.toHaveBeenCalled();
  });
});

it('aborts expired-session reads and ignores late account preferences with stale auth context', async () => {
  localStorage.setItem('vpsadmin.uiSettings.v1', JSON.stringify({ theme: 'light', language: 'en' }));
  let complete!: (value: unknown) => void;
  settingsApi.fetch.mockImplementation(() => new Promise(resolve => { complete = resolve; }));
  renderProvider();
  await waitFor(() => expect(settingsApi.fetch).toHaveBeenCalledOnce());
  const options = settingsApi.fetch.mock.calls[0]![2] as { signal: AbortSignal };
  act(() => { window.dispatchEvent(new Event('webui-next:session-expired')); });
  await act(async () => { complete(account({ ...DEFAULT_SETTINGS, theme: 'dark', language: 'cs' }, 'dark')); });
  expect(screen.getByTestId('theme')).toHaveTextContent('light');
  expect(options?.signal.aborted).toBe(true);
  expect(screen.getByTestId('status')).toHaveTextContent('idle');
  expect(screen.getByTestId('load-error')).toHaveTextContent('');
  fireEvent.click(screen.getByRole('button', { name: 'retry' }));
  await act(async () => {});
  expect(settingsApi.fetch).toHaveBeenCalledOnce();
});


it('shows Auto after an empty account load and never copies a quick edit to a missing aggregate', async () => {
  window.localStorage.setItem(STORAGE_KEY, toUiSettingsJson({ ...DEFAULT_SETTINGS, theme: 'dark' }));
  settingsApi.fetch.mockResolvedValue(account());
  renderProvider();
  await waitFor(() => expect(screen.getByTestId('account-theme')).toHaveTextContent('system'));
  expect(screen.getByTestId('theme')).toHaveTextContent('system');
  fireEvent.click(screen.getByText('dark'));
  await waitForDebounce();
  expect(settingsApi.save).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('show DNS IDs'));
  await waitForDebounce();
  expect(settingsApi.save).toHaveBeenCalledOnce();
  expect(settingsApi.save.mock.calls[0]?.[2]).toMatchObject({ dnsRecordIdsVisible: true });
  expect(settingsApi.save.mock.calls[0]?.[2]).not.toHaveProperty('theme');
  expect(settingsApi.saveTheme).not.toHaveBeenCalled();
});

it.each(['expiry', 'credential replacement'])('blocks queued and direct saves after %s with stale auth', async (change) => {
  settingsApi.fetch.mockResolvedValue(account(DEFAULT_SETTINGS));
  renderProvider();
  await waitFor(() => expect(screen.getByTestId('account-theme')).toHaveTextContent('system'));
  fireEvent.click(screen.getByText('show DNS IDs'));
  if (change === 'expiry') act(() => { window.dispatchEvent(new Event('webui-next:session-expired')); });
  else window.vpsAdmin!.sessionToken = 'replacement';
  fireEvent.click(screen.getByText('save account light'));
  fireEvent.click(screen.getByText('dismiss tip'));
  await waitForDebounce();
  expect(settingsApi.save).not.toHaveBeenCalled();
  expect(settingsApi.saveTheme).not.toHaveBeenCalled();
  expect(screen.getByTestId('account-theme')).toHaveTextContent('unavailable');
});

it('keeps a changed OAuth selection local and preserves the server legacy theme in unrelated saves', async () => {
  document.cookie = 'vpsadmin_oauth_theme=dark.light; Path=/';
  const saved = { ...DEFAULT_SETTINGS, theme: 'light', language: 'cs', tips: { sidebarTimeZone: 'dismissed' } };
  settingsApi.fetch.mockResolvedValue(account(saved, 'system'));
  renderProvider();
  expect(screen.getByTestId('theme')).toHaveTextContent('dark');
  await waitFor(() => expect(screen.getByTestId('account-theme')).toHaveTextContent('system'));
  expect(screen.getByTestId('tip')).toHaveTextContent('dismissed');
  expect(document.cookie).not.toContain('vpsadmin_oauth_theme=');
  expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY)!)).toMatchObject({ theme: 'dark', themeOverride: true });
  await waitForDebounce();
  expect(settingsApi.save).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('show DNS IDs'));
  await waitForDebounce();
  expect(settingsApi.save).toHaveBeenCalledExactlyOnceWith('ui', 'settings', { ...saved, dnsRecordIdsVisible: true }, { signal: expect.any(AbortSignal), scope: expect.objectContaining({ sessionGeneration: authState.sessionGeneration }) });
  expect(settingsApi.saveTheme).not.toHaveBeenCalled();
});

it.each(['light.light', 'dark.dark', 'auto.auto', 'malformed'])('lets the account win after unchanged or invalid login %s', async (payload) => {
  document.cookie = `vpsadmin_oauth_theme=${payload}; Path=/`;
  settingsApi.fetch.mockResolvedValue(account(undefined, 'light'));
  renderProvider();
  await waitFor(() => expect(screen.getByTestId('account-theme')).toHaveTextContent('light'));
  expect(screen.getByTestId('theme')).toHaveTextContent('light');
  expect(screen.getByTestId('theme-override')).toHaveTextContent('none');
  expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY)!)).not.toHaveProperty('themeOverride');
  expect(settingsApi.saveTheme).not.toHaveBeenCalled();
});

it('keeps a returned Auto override through retry with denied localStorage and sends no writes', async () => {
  document.cookie = 'vpsadmin_oauth_theme=auto.dark; Path=/';
  settingsApi.fetch.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(account(undefined, 'dark'));
  vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => { throw new Error('denied'); });
  renderProvider();
  await waitFor(() => expect(screen.getByTestId('load-error')).toHaveTextContent('offline'));
  expect(screen.getByTestId('theme')).toHaveTextContent('system');
  fireEvent.click(screen.getByText('retry'));
  await waitFor(() => expect(screen.getByTestId('account-theme')).toHaveTextContent('dark'));
  expect(screen.getByTestId('theme')).toHaveTextContent('system');
  expect(screen.getByTestId('theme-override')).toHaveTextContent('system');
  await waitForDebounce();
  expect(settingsApi.save).not.toHaveBeenCalled();
  expect(settingsApi.saveTheme).not.toHaveBeenCalled();
});

it('keeps a handoff in memory under StrictMode with local persistence only', () => {
  document.cookie = 'vpsadmin_oauth_theme=dark.auto; Path=/';
  render(<React.StrictMode><UiSettingsProvider serverSyncEnabled={false}><Probe /></UiSettingsProvider></React.StrictMode>);
  expect(screen.getByTestId('theme')).toHaveTextContent('dark');
  expect(settingsApi.fetch).not.toHaveBeenCalled();
  expect(document.cookie).not.toContain('vpsadmin_oauth_theme=');
});

it('drops an old principal and keeps a quick edit made while the new account loads', async () => {
  settingsApi.fetch.mockResolvedValueOnce(account(undefined, 'dark'));
  let resolveFirstRetry!: (value: ReturnType<typeof account>) => void;
  let resolveNewAccount!: (value: ReturnType<typeof account>) => void;
  settingsApi.fetch
    .mockImplementationOnce(() => new Promise((resolve) => { resolveFirstRetry = resolve; }))
    .mockImplementationOnce(() => new Promise((resolve) => { resolveNewAccount = resolve; }));
  const tree = () => <UiSettingsProvider><Probe /></UiSettingsProvider>;
  const { rerender } = render(tree());
  await waitFor(() => expect(screen.getByTestId('theme')).toHaveTextContent('dark'));
  fireEvent.click(screen.getByText('retry'));
  authState.id = 28;
  rerender(tree());
  expect(screen.getByTestId('account-theme')).toHaveTextContent('unavailable');
  expect(screen.getByTestId('theme')).toHaveTextContent('system');
  expect(settingsApi.fetch.mock.calls[1]?.[2].signal.aborted).toBe(true);
  fireEvent.click(screen.getByText('dark'));
  fireEvent.click(screen.getByText('show DNS IDs'));
  await act(async () => {
    resolveFirstRetry(account(undefined, 'dark'));
    resolveNewAccount(account({ ...DEFAULT_SETTINGS, theme: 'system', language: 'cs' }, 'light'));
  });
  expect(screen.getByTestId('account-theme')).toHaveTextContent('light');
  expect(screen.getByTestId('theme')).toHaveTextContent('dark');
  await waitForDebounce();
  expect(settingsApi.save).toHaveBeenCalledExactlyOnceWith('ui', 'settings', {
    ...DEFAULT_SETTINGS, theme: 'system', language: 'cs', dnsRecordIdsVisible: true,
  }, { signal: expect.any(AbortSignal), scope: expect.objectContaining({ sessionGeneration: authState.sessionGeneration }) });
  fireEvent.click(screen.getByText('follow account'));
  expect(screen.getByTestId('theme')).toHaveTextContent('light');
  expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY)!)).not.toHaveProperty('themeOverride');
  expect(settingsApi.saveTheme).not.toHaveBeenCalled();
});

it('confirms the saved choice independently of the local choice and rejects a concurrent save', async () => {
  settingsApi.fetch.mockResolvedValue(account(undefined, 'dark'));
  let confirm!: () => void;
  settingsApi.saveTheme.mockImplementationOnce(() => new Promise<void>((resolve) => { confirm = resolve; }));
  renderProvider();
  await waitFor(() => expect(screen.getByTestId('account-theme')).toHaveTextContent('dark'));
  fireEvent.click(screen.getByText('auto'));
  fireEvent.click(screen.getByText('save account light'));
  fireEvent.click(screen.getByText('save account light'));
  expect(screen.getByTestId('saving-theme')).toHaveTextContent('true');
  expect(screen.getByTestId('account-theme')).toHaveTextContent('dark');
  await act(async () => confirm());
  expect(screen.getByTestId('account-theme')).toHaveTextContent('light');
  expect(screen.getByTestId('theme')).toHaveTextContent('system');
  expect(settingsApi.saveTheme).toHaveBeenCalledExactlyOnceWith('light', { signal: expect.any(AbortSignal), scope: expect.objectContaining({ userId: 17, sessionGeneration: authState.sessionGeneration }) });
  fireEvent.click(screen.getByText('follow account'));
  expect(screen.getByTestId('theme')).toHaveTextContent('light');
  expect(settingsApi.save).not.toHaveBeenCalled();
});

it.each([
  ['light', 'saved'], [undefined, 'rejected'], ['dark', 'rejected'],
] as const)('uses only matching canonical readback to confirm an uncertain write (%s)', async (canonicalTheme, outcome) => {
  settingsApi.fetch.mockResolvedValue(account(undefined, 'dark'));
  settingsApi.saveTheme.mockRejectedValueOnce(new TypeError('network lost'));
  let confirm!: (value: { accountTheme: UiThemePreference; canonicalTheme?: UiThemePreference }) => void;
  settingsApi.fetchTheme.mockImplementationOnce(() => new Promise((resolve) => { confirm = resolve; }));
  renderProvider();
  await waitFor(() => expect(screen.getByTestId('account-theme')).toHaveTextContent('dark'));
  fireEvent.click(screen.getByText('save account light'));
  await waitFor(() => expect(settingsApi.fetchTheme).toHaveBeenCalledOnce());
  expect(screen.getByTestId('account-theme')).toHaveTextContent('dark');
  await act(async () => confirm({ accountTheme: canonicalTheme ?? 'light', canonicalTheme }));
  expect(screen.getByTestId('theme-save-result')).toHaveTextContent(outcome);
  expect(screen.getByTestId('account-theme')).toHaveTextContent(canonicalTheme ?? 'light');
  expect(settingsApi.saveTheme).toHaveBeenCalledOnce();
});

it('rejects an outstanding theme save from another principal even if its acknowledgement arrives', async () => {
  settingsApi.fetch.mockResolvedValueOnce(account(undefined, 'dark')).mockResolvedValueOnce(account(undefined, 'system'));
  let confirm!: () => void;
  settingsApi.saveTheme.mockImplementationOnce(() => new Promise<void>((resolve) => { confirm = resolve; }));
  const tree = () => <UiSettingsProvider><Probe /></UiSettingsProvider>;
  const { rerender } = render(tree());
  await waitFor(() => expect(screen.getByTestId('account-theme')).toHaveTextContent('dark'));
  fireEvent.click(screen.getByText('save account light'));
  authState.id = 29;
  rerender(tree());
  expect(settingsApi.saveTheme.mock.calls[0]?.[1].signal.aborted).toBe(true);
  await act(async () => confirm());
  expect(screen.getByTestId('theme-save-result')).toHaveTextContent('rejected');
  expect(screen.getByTestId('account-theme')).toHaveTextContent('system');
  expect(screen.getByTestId('saving-theme')).toHaveTextContent('false');
  expect(settingsApi.fetchTheme).not.toHaveBeenCalled();
});

it('preserves ordinary impersonated settings with no account theme and blocks unknown principals', async () => {
  authState.id = undefined;
  settingsApi.fetch.mockResolvedValue(account(DEFAULT_SETTINGS, null));
  const tree = () => <UiSettingsProvider><Probe /></UiSettingsProvider>;
  const { rerender } = render(tree());
  expect(settingsApi.fetch).not.toHaveBeenCalled();
  authState.id = 36;
  authState.impersonating = true;
  rerender(tree());
  await waitFor(() => expect(settingsApi.fetch).toHaveBeenCalledExactlyOnceWith('ui', 'settings', {
    signal: expect.any(AbortSignal), includeAccountTheme: false, scope: expect.objectContaining({ userId: 36, sessionGeneration: authState.sessionGeneration }),
  }));
  fireEvent.click(screen.getByText('save account light'));
  await waitFor(() => expect(screen.getByTestId('theme-save-result')).toHaveTextContent('rejected'));
  expect(screen.getByTestId('account-theme')).toHaveTextContent('unavailable');
  expect(settingsApi.saveTheme).not.toHaveBeenCalled();
});

it('clears a persisted browser override with guest Auto in local-only mode', () => {
  authState.status = 'anonymous';
  window.vpsAdmin!.webuiNext!.uiSettings!.persistence = 'local';
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ theme: 'dark', themeOverride: true }));
  renderProvider();
  expect(screen.getByTestId('theme')).toHaveTextContent('dark');
  fireEvent.click(screen.getByText('auto'));
  expect(screen.getByTestId('theme-override')).toHaveTextContent('none');
  expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY)!)).toMatchObject({ theme: 'system' });
  expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY)!)).not.toHaveProperty('themeOverride');
  expect(settingsApi.fetch).not.toHaveBeenCalled();
});

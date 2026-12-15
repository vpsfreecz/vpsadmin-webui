// i18n-ignore-file

import React, { useEffect, useState } from 'react';
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { completeOAuth2Login } from '../lib/auth/oauth2Client';
import { getRuntimeConfig } from './config';
import { ThemeProvider, useTheme } from './theme';
import { UiSettingsProvider, useUiSettings } from './uiSettings';
import { STORAGE_KEY } from './uiSettingsModel';

vi.mock('./auth', () => ({ useAuth: () => ({ status: 'authenticated', user: { id: 17 } }) }));

beforeEach(() => {
  window.vpsAdmin = { api: { url: 'https://api.example.test', version: '7.0' }, webuiNext: {} };
  window.localStorage.clear();
  document.cookie = 'vpsadmin_oauth_theme=; Path=/; Max-Age=0';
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

const LEGACY_STATE_KEY = 'vpsadmin_ui_next.oauth2.login_state';

function PreferenceProbe() {
  const { settings } = useUiSettings();
  return <span data-testid="theme">{settings.theme}</span>;
}

function ThemeProbe() {
  const theme = useTheme();
  return (
    <>
      <PreferenceProbe />
      <span data-testid="effective-theme">{theme.effective}</span>
    </>
  );
}

function LegacyExchangeProbe() {
  const [phase, setPhase] = useState('pending');
  useEffect(() => {
    completeOAuth2Login(getRuntimeConfig(), window.location.href).then(
      () => setPhase('complete'),
      () => setPhase('failed')
    );
  }, []);
  return <span data-testid="legacy-exchange">{phase}</span>;
}

function denyStorageAndSetSystemTheme(system: 'light' | 'dark') {
  vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
    throw new Error('denied');
  });
  let matches = system === 'dark';
  const listeners = new Set<() => void>();
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({
      get matches() {
        return matches;
      },
      addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
    }))
  );
  return (next: 'light' | 'dark') => {
    matches = next === 'dark';
    listeners.forEach((listener) => listener());
  };
}

function saveLegacyState(theme: string) {
  window.sessionStorage.setItem(
    LEGACY_STATE_KEY,
    JSON.stringify({
      createdAt: Date.now(),
      state: 'pending-state',
      codeVerifier: 'verifier',
      nextPath: '/app',
      flow: 'pkce',
      theme,
      themeReturn: true,
    })
  );
}

it.each(['light', 'dark'] as const)(
  'keeps initiating %s through React mount and deferred legacy exchange with denied storage',
  async (theme) => {
    const opposite = theme === 'dark' ? 'light' : 'dark';
    denyStorageAndSetSystemTheme(opposite);
    window.history.replaceState({}, '', `/oauth/callback?code=code&state=pending-state&theme=${opposite}`);
    saveLegacyState(theme);
    document.documentElement.setAttribute('data-theme', theme); // Head bootstrap's initial paint.
    let failExchange!: (error: Error) => void;
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise<Response>((_resolve, reject) => {
            failExchange = reject;
          })
      )
    );
    render(
      <UiSettingsProvider serverSyncEnabled={false}>
        <ThemeProvider>
          <ThemeProbe />
          <LegacyExchangeProbe />
        </ThemeProvider>
      </UiSettingsProvider>
    );
    expect(screen.getByTestId('legacy-exchange')).toHaveTextContent('pending');
    expect(screen.getByTestId('theme')).toHaveTextContent(theme);
    expect(screen.getByTestId('effective-theme')).toHaveTextContent(theme);
    expect(document.documentElement).toHaveAttribute('data-theme', theme);
    await act(async () => {
      failExchange(new Error('token exchange failed'));
    });
    expect(screen.getByTestId('legacy-exchange')).toHaveTextContent('failed');
    expect(document.documentElement).toHaveAttribute('data-theme', theme);
    expect(document.cookie).not.toContain('vpsadmin_oauth_theme=');
  }
);

it.each(['light', 'dark', 'auto'] as const)(
  'keeps direct basename login %s through the real theme provider',
  (theme) => {
    const opposite = theme === 'dark' ? 'light' : 'dark';
    const changeSystem = denyStorageAndSetSystemTheme(opposite);
    window.vpsAdmin!.webuiNext!.basePath = '/ui-next';
    window.history.replaceState({}, '', `/ui-next/oauth/login?theme=${theme}`);
    render(
      <UiSettingsProvider serverSyncEnabled={false}>
        <ThemeProvider>
          <ThemeProbe />
        </ThemeProvider>
      </UiSettingsProvider>
    );
    expect(screen.getByTestId('theme')).toHaveTextContent(theme === 'auto' ? 'system' : theme);
    expect(screen.getByTestId('effective-theme')).toHaveTextContent(theme === 'auto' ? opposite : theme);
    if (theme === 'auto') {
      expect(document.documentElement).not.toHaveAttribute('data-theme');
      act(() => changeSystem('light'));
      expect(screen.getByTestId('effective-theme')).toHaveTextContent('light');
    } else expect(document.documentElement).toHaveAttribute('data-theme', theme);
  }
);

it.each([
  ['/oauth/callback?theme=dark', undefined],
  ['/oauth/callback?theme=dark', 'invalid'],
  ['/other?theme=dark', 'dark'],
  ['/oauth/login?theme=dark&theme=light', undefined],
])('ignores unvalidated or unrelated preference at %s with pending %s', (path, pending) => {
  denyStorageAndSetSystemTheme('light');
  window.history.replaceState({}, '', path!);
  if (pending) saveLegacyState(pending);
  render(
    <UiSettingsProvider serverSyncEnabled={false}>
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>
    </UiSettingsProvider>
  );
  expect(screen.getByTestId('theme')).toHaveTextContent('system');
  expect(document.documentElement).not.toHaveAttribute('data-theme');
});

it('keeps entry and failed-callback appearances out of persistent browser preferences', () => {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ theme: 'dark', themeOverride: true }));
  window.history.replaceState({}, '', '/oauth/login?theme=light');
  const tree = () => (
    <UiSettingsProvider serverSyncEnabled={false}>
      <PreferenceProbe />
    </UiSettingsProvider>
  );
  const { unmount } = render(tree());
  expect(screen.getByTestId('theme')).toHaveTextContent('light');
  expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY)!)).toMatchObject({ theme: 'dark', themeOverride: true });
  unmount();
  saveLegacyState('system');
  window.history.replaceState({}, '', '/oauth/callback?error=denied&theme=light');
  render(tree());
  expect(screen.getByTestId('theme')).toHaveTextContent('system');
  expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY)!)).toMatchObject({ theme: 'dark', themeOverride: true });
});

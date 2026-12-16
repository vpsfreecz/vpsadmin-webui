// i18n-ignore-file
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AccountSwitcher, useAccountSwitcher } from './AccountSwitcher';
import {
  accountLoginStorageKey,
  readAccountLogins,
  rememberAccountLogin,
} from '../../lib/auth/rememberedAccountLogins';

const state = vi.hoisted(() => ({
  login: 'operator',
  kind: 'oauth2',
  mode: 'bff',
  apiUrl: 'https://api.example.test',
}));
vi.mock('../../app/config', () => ({
  getRuntimeConfig: () => ({
    apiUrl: state.apiUrl,
    auth: { kind: state.kind },
    logoutUrl: '/oauth/logout',
    routerBasename: '',
  }),
}));
vi.mock('../../app/runtimeMode', () => ({ selectedRuntimeMode: () => state.mode }));
const labels: Record<string, string> = {
  'user_menu.switch_account': 'Switch account',
  'user_menu.remembered_accounts': 'Other accounts',
  'user_menu.switch_to_account': 'Switch to {login}',
  'user_menu.forget_account': 'Forget account {login}',
};
function Probe() {
  const model = useAccountSwitcher(state.login);
  return (
    <AccountSwitcher
      model={model}
      t={(key, values) => (labels[key] ?? key).replace('{login}', String(values?.['login'] ?? ''))}
    />
  );
}
beforeEach(() => {
  localStorage.clear();
  state.login = 'operator';
  document.documentElement.removeAttribute('data-theme');
  state.kind = 'oauth2';
  state.mode = 'bff';
  state.apiUrl = 'https://api.example.test';
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
it('uses explicit POST actions for another account and an encoded remembered login, with a working forget control', () => {
  rememberAccountLogin(localStorage, accountLoginStorageKey(state.apiUrl), 'another.user');
  render(<Probe />);
  const generic = screen.getByRole('button', { name: 'Switch account' }).closest('form')!;
  expect(generic).toHaveAttribute('method', 'post');
  const action = new URL(generic.action);
  expect(action.pathname).toBe('/oauth/switch-user');
  expect(action.searchParams.get('next')).toBe('/app');
  expect(action.searchParams.has('user')).toBe(false);
  const known = screen.getByRole('button', { name: 'Switch to another.user' }).closest('form')!;
  expect(new URL(known.action).searchParams.get('user')).toBe('another.user');
  fireEvent.click(screen.getByRole('button', { name: 'Forget account another.user' }));
  expect(screen.queryByRole('button', { name: 'Switch to another.user' })).not.toBeInTheDocument();
  expect(readAccountLogins(localStorage, accountLoginStorageKey(state.apiUrl)).map((row) => row.login)).toEqual([
    'operator',
  ]);
});
it('does not expose switching or remember a borrowed identity during impersonation', () => {
  state.kind = 'token';
  state.login = 'borrowed';
  render(<Probe />);
  expect(screen.queryByTestId('shell.account-switcher')).not.toBeInTheDocument();
  expect(readAccountLogins(localStorage, accountLoginStorageKey(state.apiUrl))).toEqual([]);
});
it('keeps API histories separate and hides the unsupported legacy-build action', () => {
  rememberAccountLogin(localStorage, accountLoginStorageKey(state.apiUrl), 'first-api');
  const view = render(<Probe />);
  expect(screen.getByRole('button', { name: 'Switch to first-api' })).toBeVisible();
  state.apiUrl = 'https://other.example.test';
  view.rerender(<Probe />);
  expect(screen.queryByRole('button', { name: 'Switch to first-api' })).not.toBeInTheDocument();
  state.mode = 'legacy';
  view.rerender(<Probe />);
  expect(screen.queryByTestId('shell.account-switcher')).not.toBeInTheDocument();
});
it('leaves generic account switching usable when browser storage is blocked', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked');
  });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('blocked');
  });
  render(<Probe />);
  expect(screen.getByRole('button', { name: 'Switch account' })).toBeVisible();
});

it('passes the selected UI appearance to account switching, including automatic mode', () => {
  const view = render(<Probe />);
  for (const [theme, expected] of [
    ['light', 'light'],
    ['dark', 'dark'],
    ['system', 'auto'],
  ] as const) {
    if (theme === 'system') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', theme);
    view.rerender(<Probe />);
    const form = screen.getByRole('button', { name: 'Switch account' }).closest('form')!;
    expect(new URL(form.action).searchParams.get('theme')).toBe(expected);
  }
});

it('refreshes the native form hint when appearance changes after the menu was rendered', () => {
  document.documentElement.setAttribute('data-theme', 'light');
  render(<Probe />);
  const form = screen.getByRole('button', { name: 'Switch account' }).closest('form')!;
  expect(new URL(form.action).searchParams.get('theme')).toBe('light');
  document.documentElement.setAttribute('data-theme', 'dark');
  fireEvent.submit(form);
  expect(new URL(form.action).searchParams.get('theme')).toBe('dark');
});

it('never records the borrowed identity while a borrowed document tears down for operator return', () => {
  state.kind = 'token';
  state.login = 'borrowed';
  const view = render(<Probe />);
  expect(screen.queryByTestId('shell.account-switcher')).not.toBeInTheDocument();
  // Returning clears the borrowed token before the full document navigation.
  // A render can still hold the previous current-user response at that point.
  state.kind = 'oauth2';
  view.rerender(<Probe />);
  expect(screen.queryByTestId('shell.account-switcher')).not.toBeInTheDocument();
  expect(readAccountLogins(localStorage, accountLoginStorageKey(state.apiUrl))).toEqual([]);
});

// i18n-ignore-file

import React, { useLayoutEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { HaveApiError, notifySessionExpired } from '../lib/api/apiErrors';
import { fetchCurrentUser } from '../lib/api/users';
import { recoverBffSession, rememberBffSession } from '../lib/auth/bffSession';
import { startIdleSession } from '../lib/auth/idleSession';
import { bindBffImpersonationToSession } from '../lib/auth/impersonation';
import { authSessionGeneration } from '../lib/auth/requestSession';
import { consumeSessionExpiredNotice } from '../lib/auth/sessionExpiredNotice';
import { readStoredOAuthToken, writeStoredOAuthToken } from '../lib/auth/tokenStore';
import { hardReplace } from '../lib/browserNavigation';
import { AuthProvider, useAuth } from './auth';

vi.mock('../lib/api/users', () => ({ fetchCurrentUser: vi.fn() }));
vi.mock('../lib/auth/idleSession', async (importOriginal) => ({
  ...await importOriginal<typeof import('../lib/auth/idleSession')>(),
  startIdleSession: vi.fn(),
}));
vi.mock('../lib/browserNavigation', () => ({ hardReplace: vi.fn() }));
const runtime = vi.hoisted(() => ({ mode: 'legacy' as 'legacy' | 'bff' }));
vi.mock('./runtimeMode', () => ({ selectedRuntimeMode: () => runtime.mode }));

function Probe({ onLayout }: { onLayout?: () => void }) {
  const { status, user, sessionGeneration, sessionExpiresAt } = useAuth();
  useLayoutEffect(() => onLayout?.(), [onLayout, status, sessionGeneration]);
  return <div data-deadline={sessionExpiresAt}>{status === 'authenticated' ? `${user?.id}:${sessionGeneration}` : status}</div>;
}

function renderAuth(onLayout?: () => void) {
  const client = new QueryClient();
  const tree = () => (
    <QueryClientProvider client={client}><AuthProvider nextPath="/app"><Probe onLayout={onLayout} /></AuthProvider></QueryClientProvider>
  );
  const view = render(tree());
  return { client, rerender: () => view.rerender(tree()) };
}

function userReceipt(id: number, preferred_session_length?: number) {
  const data = { id, login: `fixture-${id}`, level: 1, preferred_session_length };
  return { data, meta: {}, httpStatus: 200, envelope: { status: true, response: data } };
}

beforeEach(() => {
  runtime.mode = 'legacy';
  window.vpsAdmin = {
    api: { url: 'https://auth-generation.example.test', version: 'v7.0' },
    webuiNext: { oauth2: { storage: 'local' } },
  };
  writeStoredOAuthToken('local', { accessToken: 'initial-fixture' });
  vi.mocked(fetchCurrentUser).mockReset();
  vi.mocked(hardReplace).mockClear();
  vi.mocked(startIdleSession).mockReset().mockImplementation(() => vi.fn());
});

afterEach(() => {
  bindBffImpersonationToSession(null);
  rememberBffSession('/session.json', null);
  window.vpsAdmin = undefined;
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('binds a cached user to one generation and loads the replacement through the existing query prefix', async () => {
  vi.mocked(fetchCurrentUser).mockResolvedValueOnce(userReceipt(17)).mockResolvedValue(userReceipt(28));
  const { client } = renderAuth();
  const first = await screen.findByText(/^17:/);
  const prior = first.textContent?.split(':')[1];
  const firstKey = client.getQueryCache().findAll({ queryKey: ['user', 'current'] })[0]?.queryKey;
  expect(firstKey).toEqual(['user', 'current', Number(prior)]);
  act(() => {
    writeStoredOAuthToken('local', { accessToken: 'replacement-fixture' });
    window.dispatchEvent(new StorageEvent('storage'));
  });
  const second = await screen.findByText(/^28:/);
  const current = second.textContent?.split(':')[1];
  expect(current).not.toBe(prior);
  expect(fetchCurrentUser).toHaveBeenLastCalledWith(Number(current), expect.any(AbortSignal));
  await act(async () => { await client.invalidateQueries({ queryKey: ['user', 'current'] }); });
  expect(fetchCurrentUser).toHaveBeenCalledTimes(3);
  expect(fetchCurrentUser).toHaveBeenLastCalledWith(Number(current), expect.any(AbortSignal));
});

it('retains the replacement credential when an old query fails before a storage notification', async () => {
  let rejectOld!: (reason: unknown) => void;
  vi.mocked(fetchCurrentUser).mockImplementationOnce(() => new Promise((_resolve, reject) => { rejectOld = reject; }))
    .mockResolvedValueOnce(userReceipt(28));
  renderAuth();
  await waitFor(() => expect(fetchCurrentUser).toHaveBeenCalledOnce());
  await act(async () => {
    writeStoredOAuthToken('local', { accessToken: 'replacement-fixture' });
    const stale = new HaveApiError({ status: false, message: 'Unauthorized' }, undefined, 401);
    notifySessionExpired(stale);
    rejectOld(stale);
  });
  expect(await screen.findByText(/^28:/)).toBeVisible();
  expect(readStoredOAuthToken('local')).toMatchObject({ accessToken: 'replacement-fixture' });
  expect(hardReplace).not.toHaveBeenCalled();
});

it('allows a same-account replacement to keep its credential when the old timer fires before cleanup', async () => {
  vi.mocked(fetchCurrentUser).mockResolvedValue(userReceipt(17, 60));
  const stop = vi.fn();
  vi.mocked(startIdleSession).mockReturnValueOnce(stop);
  let fireBeforeCleanup = false;
  const { client } = renderAuth(() => {
    if (!fireBeforeCleanup) return;
    fireBeforeCleanup = false;
    expect(stop).not.toHaveBeenCalled();
    vi.mocked(startIdleSession).mock.calls[0]![0].onExpire();
  });
  const prior = (await screen.findByText(/^17:/)).textContent;
  await waitFor(() => expect(startIdleSession).toHaveBeenCalledOnce());
  let replacement = 0;
  act(() => {
    writeStoredOAuthToken('local', { accessToken: 'replacement-fixture' });
    replacement = authSessionGeneration();
    client.setQueryData(['user', 'current', replacement], userReceipt(17, 60).data);
    fireBeforeCleanup = true;
    window.dispatchEvent(new StorageEvent('storage'));
  });
  expect(screen.getByText(`17:${replacement}`).textContent).not.toBe(prior);
  expect(fireBeforeCleanup).toBe(false);
  expect(stop).toHaveBeenCalledOnce();
  expect(startIdleSession).toHaveBeenCalledTimes(2);
  expect(readStoredOAuthToken('local')).toMatchObject({ accessToken: 'replacement-fixture' });
  expect(consumeSessionExpiredNotice()).toBeNull();
  expect(hardReplace).not.toHaveBeenCalled();
});

it.each(['active', 'elapsed', 'already absent'])(
  'runs idle notice and logout with an %s credential when there is no replacement', async (state) => {
    const expiresAt = Date.now() + 60_000;
    writeStoredOAuthToken('local', { accessToken: 'initial-fixture', expiresAt });
    vi.mocked(fetchCurrentUser).mockResolvedValue(userReceipt(17, 60));
    renderAuth();
    await screen.findByText(/^17:/);
    await waitFor(() => expect(startIdleSession).toHaveBeenCalledOnce());
    if (state !== 'active') vi.spyOn(Date, 'now').mockReturnValue(expiresAt);
    if (state === 'already absent') {
      authSessionGeneration();
      expect(readStoredOAuthToken('local')).toBeNull();
    }
    act(() => vi.mocked(startIdleSession).mock.calls[0]![0].onExpire());
    expect(readStoredOAuthToken('local')).toBeNull();
    expect(consumeSessionExpiredNotice()).toEqual({ pathname: window.location.pathname });
    expect(hardReplace).toHaveBeenCalledOnce();
    const target = new URL(vi.mocked(hardReplace).mock.calls[0]![0], window.location.origin);
    expect(target.pathname).toBe('/oauth/logout');
    expect(target.searchParams.get('next')).toBe('/');
  },
);

it('keeps the existing idle timer and deadline through same-key BFF renewal', async () => {
  runtime.mode = 'bff';
  const key = 'a'.repeat(64);
  window.vpsAdmin!.accessToken = 'initial-fixture';
  bindBffImpersonationToSession(key);
  rememberBffSession('/session.json', key, 'initial-fixture');
  vi.mocked(fetchCurrentUser).mockResolvedValue(userReceipt(17, 60));
  const { rerender } = renderAuth();
  const prior = (await screen.findByText(/^17:/)).textContent;
  await waitFor(() => expect(startIdleSession).toHaveBeenCalledOnce());
  const timer = vi.mocked(startIdleSession).mock.calls[0]![0];
  expect(timer.sessionKey).toBe(key);
  const deadline = Date.now() + 60_000;
  act(() => timer.onDeadline(deadline));
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ sessionKey: key, accessToken: 'rotated-fixture' }), {
    status: 200, headers: { 'Content-Type': 'application/json' },
  })));
  await expect(recoverBffSession('initial-fixture')).resolves.toBe(true);
  rerender();
  expect(screen.getByText(/^17:/).textContent).toBe(prior);
  expect(screen.getByText(/^17:/)).toHaveAttribute('data-deadline', String(deadline));
  expect(startIdleSession).toHaveBeenCalledOnce();
  expect(window.vpsAdmin?.accessToken).toBe('rotated-fixture');
  act(() => timer.onExpire());
  expect(window.vpsAdmin?.accessToken).toBeUndefined();
  expect(hardReplace).toHaveBeenCalledOnce();
});

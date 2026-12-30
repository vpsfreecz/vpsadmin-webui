import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';

import { getRuntimeConfig } from '../../app/config';
import { selectedRuntimeMode } from '../../app/runtimeMode';
import { browserLocalStorage } from '../../app/uiSettingsModel';
import {
  accountLoginStorageKey,
  forgetAccountLogin,
  readAccountLogins,
  rememberAccountLogin,
  type RememberedAccountLogin,
} from '../../lib/auth/rememberedAccountLogins';
import type { AppHeaderProps } from './AppHeaderTypes';

export function useAccountSwitcher(login?: string) {
  const cfg = getRuntimeConfig();
  const storage = browserLocalStorage();
  // Returning from impersonation clears its token before a full reload. That
  // departing document can still render the borrowed current-user response.
  const [normalLoginDocument] = useState(() => cfg.auth.kind === 'oauth2');
  const enabled =
    normalLoginDocument && selectedRuntimeMode() === 'bff' && cfg.auth.kind === 'oauth2' && Boolean(login);
  const key = enabled ? accountLoginStorageKey(cfg.apiUrl) : '';
  const [history, setHistory] = useState<{ key: string; accounts: RememberedAccountLogin[] }>({ key, accounts: [] });
  useEffect(() => {
    if (!enabled || !login) return;
    setHistory({ key, accounts: rememberAccountLogin(storage, key, login) });
    const refresh = (event: StorageEvent) => {
      if (event.key === key || event.key === null) setHistory({ key, accounts: readAccountLogins(storage, key) });
    };
    window.addEventListener('storage', refresh);
    return () => window.removeEventListener('storage', refresh);
  }, [enabled, key, login, storage]);
  return {
    enabled,
    accounts: enabled && history.key === key ? history.accounts.filter((entry) => entry.login !== login) : [],
    forget: (name: string) => setHistory({ key, accounts: forgetAccountLogin(storage, key, name) }),
  };
}

export function AccountSwitcher(props: { model: ReturnType<typeof useAccountSwitcher>; t: AppHeaderProps['t'] }) {
  const { model, t } = props;
  if (!model.enabled) return null;
  const cfg = getRuntimeConfig();
  const logout = new URL(cfg.logoutUrl || '/oauth/logout', window.location.origin);
  if (logout.origin !== window.location.origin || !logout.pathname.endsWith('/oauth/logout')) return null;
  const action = (login?: string) => {
    const url = new URL(logout);
    url.pathname = logout.pathname.replace(/\/logout$/, '/switch-user');
    url.search = '';
    url.hash = '';
    url.searchParams.set('next', cfg.routerBasename + '/app');
    url.searchParams.set(
      'theme',
      document.documentElement.getAttribute('data-theme') === 'dark'
        ? 'dark'
        : document.documentElement.getAttribute('data-theme') === 'light'
          ? 'light'
          : 'auto'
    );
    url.searchParams.set('theme_return', '1');
    if (login) url.searchParams.set('user', login);
    return url.pathname + url.search;
  };
  const buttonClass =
    'flex min-h-11 w-full items-center rounded-md px-2 text-left text-sm text-fg hover:bg-surface-2 md:min-h-9 [@media(any-pointer:coarse)]:min-h-11';
  return (
    <div data-testid="shell.account-switcher">
      <form method="post" action={action()} onSubmit={(event) => event.currentTarget.setAttribute('action', action())}>
        <button type="submit" className={buttonClass} data-testid="shell.switch-account">
          {t('user_menu.switch_account')}
        </button>
      </form>
      {model.accounts.length ? (
        <div className="max-h-48 overflow-y-auto" role="group" aria-label={t('user_menu.remembered_accounts')}>
          {model.accounts.map(({ login }) => (
            <div key={login} className="flex items-center gap-1">
              <form
                method="post"
                action={action(login)}
                onSubmit={(event) => event.currentTarget.setAttribute('action', action(login))}
                className="min-w-0 flex-1"
              >
                <button type="submit" className={buttonClass} data-testid="shell.switch-account.remembered">
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    {t('user_menu.switch_to_account', { login })}
                  </span>
                </button>
              </form>
              <button
                type="button"
                className="flex min-h-11 min-w-11 items-center justify-center rounded-md text-muted hover:bg-surface-2"
                aria-label={t('user_menu.forget_account', { login })}
                onClick={() => model.forget(login)}
              >
                <X size={14} aria-hidden />
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

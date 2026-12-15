import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { getRuntimeConfig } from './config';
import { fetchCurrentUser, type User } from '../lib/api/users';
import { canUseAdminUi, roleFromLevel, type UserRole } from '../lib/roles';
import { clearStoredOAuthToken } from '../lib/auth/tokenStore';
import { HaveApiError, isExpiredSessionError, SESSION_EXPIRED_EVENT } from '../lib/api/apiErrors';
import { markSessionExpiredNotice } from '../lib/auth/sessionExpiredNotice';
import { getBffSessionKey } from '../lib/auth/bffSession';
import { authSessionGeneration, isCurrentAuthSession, ownsIdleExpiry } from '../lib/auth/requestSession';
import { bindBffImpersonationToSession, browserSessionStorage } from '../lib/auth/impersonation';
import { selectedRuntimeMode } from './runtimeMode';
import { readSessionIdleLimitSeconds } from '../lib/auth/idleSession';
import { useIdleSession } from '../lib/auth/useIdleSession';
import { hardReplace } from '../lib/browserNavigation';
import { withRouterBasename } from '../lib/routerPaths';

export type AuthStatus = 'anonymous' | 'expired' | 'loading' | 'authenticated' | 'forbidden' | 'error';

export interface AuthContextValue {
  status: AuthStatus;
  user?: User;
  sessionGeneration?: number;
  role: UserRole;
  canUseAdminUi: boolean;
  error?: unknown;
  loginUrl: string;
  logoutUrl: string;
  /** Browser inactivity deadline, independent of the BFF cookie lifetime. */
  sessionExpiresAt?: number;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function buildLoginUrl(base: string | undefined, nextPath: string): string {
  const root = base ?? '';
  const normalized = root.endsWith('/') ? root.slice(0, -1) : root;
  return `${normalized}/?page=login&next=${encodeURIComponent(nextPath)}`;
}

function buildLogoutUrl(base: string | undefined, nextPath: string): string {
  const root = base ?? '';
  const normalized = root.endsWith('/') ? root.slice(0, -1) : root;
  return `${normalized}/?page=logout&next=${encodeURIComponent(nextPath)}`;
}

function buildEndpointUrl(
  explicitUrl: string | undefined,
  fallbackUrl: string,
  nextPath: string,
  reauthenticate = false
): string {
  if (!explicitUrl) return fallbackUrl;

  // If the explicit URL is same-origin, we can safely append `next=` so the backend can
  // redirect the user back after login/logout. For cross-origin URLs (e.g. direct auth server
  // authorize endpoint), we do not mutate the query string.
  try {
    const baseOrigin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost';
    const u = new URL(explicitUrl, baseOrigin);

    if (u.origin === baseOrigin) {
      if (!u.searchParams.has('next')) u.searchParams.set('next', nextPath);
      if (reauthenticate) u.searchParams.set('reauth', '1');
    }

    return u.toString();
  } catch {
    return explicitUrl;
  }
}

function sessionExpiredRedirectPath(routerBasename: string): string {
  return withRouterBasename('/?session=expired', routerBasename);
}

export function AuthProvider(props: {
  children: React.ReactNode;
  nextPath: string;
  redirectExpiredSessions?: boolean;
}) {
  const cfg = getRuntimeConfig();
  const sessionGeneration = authSessionGeneration(cfg);
  const queryClient = useQueryClient();
  const [sessionExpired, setSessionExpired] = useState(false);
  const [reauthenticationRequired, setReauthenticationRequired] = useState(false);
  const [, refreshSharedSession] = useState(sessionGeneration);
  const redirectExpiredSessions = props.redirectExpiredSessions ?? true;

  const enabled = cfg.auth.kind !== 'none';
  const observeSharedSession = selectedRuntimeMode() === 'legacy' && cfg.oauth2.storage === 'local';

  useEffect(() => {
    if (!observeSharedSession) return;
    const refresh = () => {
      const current = authSessionGeneration();
      if (current !== sessionGeneration) refreshSharedSession(current);
    };
    window.addEventListener('storage', refresh);
    refresh();
    return () => window.removeEventListener('storage', refresh);
  }, [observeSharedSession, sessionGeneration]);

  const expireSession = useCallback(() => {
    if (typeof window === 'undefined') return;
    const currentCfg = getRuntimeConfig();
    if (!isCurrentAuthSession(sessionGeneration, currentCfg)) return;
    setReauthenticationRequired(true);
    clearStoredOAuthToken(currentCfg.oauth2.storage);

    if (window.vpsAdmin) {
      window.vpsAdmin.accessToken = undefined;
      window.vpsAdmin.sessionToken = undefined;
    }
    if (selectedRuntimeMode() === 'bff') {
      bindBffImpersonationToSession(null, browserSessionStorage());
      queryClient.clear();
    }

    if (!redirectExpiredSessions) {
      setSessionExpired(false);
      return;
    }

    setSessionExpired(true);
    markSessionExpiredNotice();

    const target = sessionExpiredRedirectPath(currentCfg.routerBasename);
    const current = window.location.pathname + window.location.search;
    if (current !== target) {
      hardReplace(target);
    }
  }, [queryClient, redirectExpiredSessions, sessionGeneration]);

  useEffect(() => {
    if (!enabled) return;
    if (typeof window === 'undefined') return;

    const onSessionExpired = () => expireSession();
    window.addEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);
  }, [enabled, expireSession]);

  const q = useQuery({
    queryKey: ['user', 'current', sessionGeneration],
    queryFn: async ({ signal }) => (await fetchCurrentUser(sessionGeneration, signal)).data,
    enabled,
    retry: false,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!isExpiredSessionError(q.error)) return;
    expireSession();
  }, [expireSession, q.error]);

  const baseUrl = cfg.webuiUrl ?? (typeof window !== 'undefined' ? window.location.origin : undefined);

  const loginUrl = buildEndpointUrl(
    cfg.loginUrl,
    buildLoginUrl(baseUrl, props.nextPath),
    props.nextPath,
    selectedRuntimeMode() === 'bff' && (reauthenticationRequired || isExpiredSessionError(q.error))
  );
  // Logout must always land on the public overview. Returning to the current
  // protected route would immediately render a "login required" screen.
  const logoutNextPath = withRouterBasename('/', cfg.routerBasename);
  const logoutUrl = buildEndpointUrl(cfg.logoutUrl, buildLogoutUrl(baseUrl, logoutNextPath), logoutNextPath);

  const idleDeadline = useIdleSession(
    readSessionIdleLimitSeconds(q.data?.preferred_session_length),
    enabled && q.data ? sessionGeneration : undefined,
    getBffSessionKey(),
    (timerGeneration) => {
      const currentCfg = getRuntimeConfig();
      if (!ownsIdleExpiry(timerGeneration, currentCfg)) return;
      if (currentCfg.auth.kind !== 'none') clearStoredOAuthToken(currentCfg.oauth2.storage);
      if (selectedRuntimeMode() === 'bff') {
        bindBffImpersonationToSession(null, browserSessionStorage());
        if (window.vpsAdmin) window.vpsAdmin.accessToken = undefined;
        queryClient.clear();
      }
      markSessionExpiredNotice();
      // Use the real logout endpoint to destroy the BFF session/revoke tokens.
      hardReplace(logoutUrl);
    }
  );
  const sessionExpiresAt = idleDeadline;

  const value: AuthContextValue = useMemo(() => {
    if (sessionExpired) {
      return {
        status: 'expired',
        user: undefined,
        role: 'unknown',
        canUseAdminUi: false,
        error: undefined,
        loginUrl,
        logoutUrl,
        sessionExpiresAt,
      };
    }

    if (!enabled) {
      return {
        status: 'anonymous',
        user: undefined,
        role: 'unknown',
        canUseAdminUi: false,
        loginUrl,
        logoutUrl,
        sessionExpiresAt,
      };
    }

    if (q.isLoading) {
      return {
        status: 'loading',
        user: undefined,
        role: 'unknown',
        canUseAdminUi: false,
        loginUrl,
        logoutUrl,
        sessionExpiresAt,
      };
    }

    if (q.isError || !q.data) {
      const err = q.error;

      // Most common case: not signed in (or token expired) -> show a clean re-login state.
      // We rely on HTTP status which is surfaced on HaveApiError.
      if (err instanceof HaveApiError) {
        if (isExpiredSessionError(err)) {
          if (!redirectExpiredSessions) {
            return {
              status: 'anonymous',
              user: undefined,
              role: 'unknown',
              canUseAdminUi: false,
              loginUrl,
              logoutUrl,
              sessionExpiresAt,
            };
          }

          return {
            status: 'expired',
            user: undefined,
            role: 'unknown',
            canUseAdminUi: false,
            error: undefined,
            loginUrl,
            logoutUrl,
            sessionExpiresAt,
          };
        }

        if (err.httpStatus === 403) {
          return {
            status: 'forbidden',
            user: undefined,
            role: 'unknown',
            canUseAdminUi: false,
            error: err,
            loginUrl,
            logoutUrl,
            sessionExpiresAt,
          };
        }
      }

      return {
        status: 'error',
        user: undefined,
        role: 'unknown',
        canUseAdminUi: false,
        error: err,
        loginUrl,
        logoutUrl,
        sessionExpiresAt,
      };
    }

    const role = roleFromLevel(q.data.level);

    return {
      status: 'authenticated',
      user: q.data,
      sessionGeneration,
      role,
      canUseAdminUi: canUseAdminUi(role),
      loginUrl,
      logoutUrl,
      sessionExpiresAt,
    };
  }, [
    sessionExpiresAt,
    enabled,
    q.isLoading,
    q.isError,
    q.data,
    q.error,
    sessionGeneration,
    sessionExpired,
    loginUrl,
    logoutUrl,
    redirectExpiredSessions,
  ]);

  return <AuthContext.Provider value={value}>{props.children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}

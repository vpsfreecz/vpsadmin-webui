import { staticTForDocument } from '../staticI18n';
import { getRuntimeConfig } from '../../app/config';

interface BffSession {
  runtime: Window['vpsAdmin'];
  url: string;
  key: string;
  token: string;
  pending?: Promise<boolean>;
}

let session: BffSession | undefined;

export class BffSessionRecoveryUnavailable extends Error {
  constructor() {
    super(
      staticTForDocument(typeof document === 'undefined' ? undefined : document, 'auth.session_refresh_unavailable')
    );
    this.name = 'BffSessionRecoveryUnavailable';
  }
}

/** Called only after a successful same-origin bootstrap. Older BFFs opt out. */
export function rememberBffSession(url: string, key: unknown, token?: string): void {
  session = undefined;
  if (typeof window === 'undefined' || !token || typeof key !== 'string' || !/^[a-f0-9]{64}$/.test(key)) return;
  if (new URL(url, window.location.href).origin !== window.location.origin) return;
  session = { runtime: window.vpsAdmin, url, key, token };
}

function stillCurrent(state: BffSession): boolean {
  const auth = getRuntimeConfig().auth;
  return (
    session === state && window.vpsAdmin === state.runtime && auth.kind === 'oauth2' && auth.accessToken === state.token
  );
}

/** Non-credential identity for browser-local state; stable across token rotation. */
export function getBffSessionKey(): string | undefined {
  // Effective auth may be a bound impersonation token. The underlying BFF
  // login still owns this fingerprint and the inactivity deadline.
  return session &&
    typeof window !== 'undefined' &&
    window.vpsAdmin === session.runtime &&
    window.vpsAdmin?.accessToken === session.token
    ? session.key
    : undefined;
}

/** One bounded recovery per rejected request; concurrent callers share the lookup. */
export async function recoverBffSession(failedToken: string): Promise<boolean> {
  const state = session;
  if (!state || !stillCurrent(state)) return false;
  // A slower response may refer to the token another request already replaced.
  if (failedToken !== state.token) return true;
  if (state.pending) return state.pending;

  state.pending = (async () => {
    try {
      const response = await fetch(state.url, {
        credentials: 'same-origin',
        cache: 'no-store',
        redirect: 'error',
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(10_000),
      });
      if (response.status === 401 || response.status === 403) return false;
      if (!response.ok || !response.headers.get('content-type')?.toLowerCase().includes('application/json')) {
        throw new BffSessionRecoveryUnavailable();
      }
      const value: unknown = await response.json();
      if (!value || typeof value !== 'object' || Array.isArray(value)) throw new BffSessionRecoveryUnavailable();
      const data = value as Record<string, unknown>;
      if (data['accessToken'] === null) return false;
      if (
        typeof data['sessionKey'] !== 'string' ||
        typeof data['accessToken'] !== 'string' ||
        !data['accessToken'].trim()
      )
        throw new BffSessionRecoveryUnavailable();
      // A different login, even for the same user, must reload auth and caches.
      if (
        data['sessionKey'] !== state.key ||
        typeof data['accessToken'] !== 'string' ||
        !data['accessToken'].trim() ||
        data['accessToken'] === state.token ||
        !stillCurrent(state)
      )
        return false;
      const runtime = state.runtime;
      if (!runtime) return false;
      state.token = data['accessToken'];
      runtime.accessToken = state.token;
      const expiresAt = data['sessionExpiresAt'];
      runtime.webuiNext = {
        ...runtime.webuiNext,
        sessionExpiresAt:
          typeof expiresAt === 'number' && Number.isFinite(expiresAt) && expiresAt > 0 ? expiresAt : null,
      };
      return true;
    } catch {
      // A lookup outage is not an authoritative authentication rejection.
      throw new BffSessionRecoveryUnavailable();
    } finally {
      state.pending = undefined;
    }
  })();
  return state.pending;
}

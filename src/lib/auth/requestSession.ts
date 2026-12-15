import { getRuntimeConfig, type RuntimeConfig } from '../../app/config';
import { selectedRuntimeMode } from '../../app/runtimeMode';
import { getBffSessionKey } from './bffSession';
import { browserSessionStorage, readImpersonationState } from './impersonation';

let generation = 0;
let current: ReturnType<typeof sessionIdentity> | undefined;
let lastSessionBeforeAbsence: number | undefined;

function sessionIdentity({ apiBaseUrl, auth }: RuntimeConfig) {
  const bffKey =
    auth.kind === 'oauth2' && typeof window !== 'undefined' && window.vpsAdmin?.accessToken === auth.accessToken
      ? getBffSessionKey()
      : undefined;
  const impersonating =
    auth.kind === 'token' && readImpersonationState(browserSessionStorage())?.sessionToken === auth.sessionToken;
  return {
    apiBaseUrl,
    mode: selectedRuntimeMode(),
    kind: auth.kind,
    impersonating,
    bffKey,
    credential:
      bffKey === undefined
        ? auth.kind === 'oauth2'
          ? auth.accessToken
          : auth.kind === 'token'
            ? auth.sessionToken
            : undefined
        : undefined,
  };
}

/** Only this module retains the current credential for equality checks. */
export function authSessionGeneration(config = getRuntimeConfig()): number {
  const next = sessionIdentity(config);
  if (
    !current ||
    current.apiBaseUrl !== next.apiBaseUrl ||
    current.mode !== next.mode ||
    current.kind !== next.kind ||
    current.impersonating !== next.impersonating ||
    current.bffKey !== next.bffKey ||
    current.credential !== next.credential
  ) {
    lastSessionBeforeAbsence =
      next.kind === 'none' &&
      current &&
      current.kind !== 'none' &&
      current.apiBaseUrl === next.apiBaseUrl &&
      current.mode === next.mode
        ? generation
        : undefined;
    current = next;
    generation++;
  }
  return generation;
}

export function isCurrentAuthSession(expected: number, config?: RuntimeConfig): boolean {
  return authSessionGeneration(config) === expected;
}

/** An idle deadline can outlast the credential it belongs to. */
export function ownsIdleExpiry(expected: number, config: RuntimeConfig): boolean {
  const active = authSessionGeneration(config);
  return (config.auth.kind === 'none' ? lastSessionBeforeAbsence : active) === expected;
}

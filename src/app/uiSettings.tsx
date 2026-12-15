import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { getRuntimeConfig } from './config';
import { useAuth } from './auth';
import { loadBrowserAppearance } from './uiSettingsBrowser';
import {
  aggregateValue,
  browserLocalStorage,
  keepEditsDuringLoad,
  loadHelpPlacement,
  ordinarySettings,
  parseLegacyTheme,
  parseUiThemePreference,
  resetUiSettingsPreferences,
  saveHelpPlacement,
  saveUiSettingsToLocalStorage,
  type OrdinarySettings,
  type UiHelpPlacement,
  type UiLanguagePreference,
  type UiSettings,
  type UiTipLifecycleState,
  type UiThemePreference,
} from './uiSettingsModel';

import { clearOAuthTheme } from '../lib/auth/oauthTheme';
import { browserSessionStorage, isImpersonating } from '../lib/auth/impersonation';
import { isCurrentAuthSession } from '../lib/auth/requestSession';
import { staticTForDocument } from '../lib/staticI18n';

import { ClientInputError, isAmbiguousMutationError, SESSION_EXPIRED_EVENT } from '../lib/api/apiErrors';
import {
  fetchWebuiAccountTheme,
  fetchWebuiPreferences,
  saveWebuiAccountTheme,
  saveWebuiUserSetting,
} from '../lib/api/webuiUserSettings';

export type { UiLanguagePreference, UiSettings, UiThemePreference };

export interface UiSettingsSyncState {
  mode: 'local' | 'server';
  status: 'idle' | 'loading' | 'saving' | 'error';
  lastLoadedAt?: string;
  lastSavedAt?: string;
  lastLoadError?: string;
  lastSaveError?: string;
  error?: string;
}

interface UiSettingsCtx {
  helpPlacement: UiHelpPlacement;
  setHelpPlacement: (placement: UiHelpPlacement) => void;
  settings: UiSettings;
  setSettings: (s: UiSettings) => void;

  // Convenience helpers
  setSidebarCollapsed: (collapsed: boolean) => void;
  setTheme: (theme: UiThemePreference) => void;
  accountTheme: UiThemePreference | null;
  themeOverride: UiThemePreference | null;
  clearThemeOverride: () => void;
  saveAccountTheme: (theme: UiThemePreference) => Promise<void>;
  savingAccountTheme: boolean;
  setLanguage: (language: UiLanguagePreference) => void;
  setSidebarTimeZoneTipState: (state: UiTipLifecycleState) => void;
  retryLoad: () => Promise<void>;
  resetPreferences: (opts?: { includeTips?: boolean }) => Promise<void>;

  sync: UiSettingsSyncState;
}

const UiSettingsContext = createContext<UiSettingsCtx | null>(null);
const IDLE_SERVER_SYNC: UiSettingsSyncState = { mode: 'server', status: 'idle' };
const IDLE_LOCAL_SYNC: UiSettingsSyncState = { mode: 'local', status: 'idle' };

function safeErrorMessage(err: unknown): string {
  return String(err && typeof err === 'object' && 'message' in err ? err.message : err);
}

interface SettingsOwner {
  userId: number;
  sessionGeneration: number;
  namespace: string;
  key: string;
  includeAccountTheme: boolean;
}

interface SettingsSession {
  owner: SettingsOwner;
  controller: AbortController;
  read?: Promise<void>;
  write?: Promise<void>;
  timer?: number;
  aggregateJson?: string;
  legacyTheme?: UiThemePreference;
  themeVersion: number;
  savingTheme?: boolean;
  resetting?: boolean;
}

interface ServerSettingsView {
  owner: SettingsOwner;
  sync: UiSettingsSyncState;
  accountTheme: UiThemePreference | null;
  loaded: boolean;
  savingAccountTheme: boolean;
}

function stopSettingsSession(session: SettingsSession | null): void {
  if (!session) return;
  window.clearTimeout(session.timer);
  session.controller.abort();
}

function unavailableSave(): ClientInputError {
  return new ClientInputError(
    staticTForDocument(typeof document === 'undefined' ? undefined : document, 'common.save_failed')
  );
}

function sessionIsCurrent(session: SettingsSession): boolean {
  return !session.controller.signal.aborted && isCurrentAuthSession(session.owner.sessionGeneration);
}

function requireCurrentSession(session: SettingsSession): void {
  session.controller.signal.throwIfAborted();
  if (!isCurrentAuthSession(session.owner.sessionGeneration)) throw unavailableSave();
}

export function UiSettingsProvider(props: { children: React.ReactNode; serverSyncEnabled?: boolean }) {
  const auth = useAuth();
  const cfg = getRuntimeConfig();

  const localStorage = browserLocalStorage();
  const pathname = typeof window === 'undefined' ? undefined : window.location.pathname;

  const [helpPlacement, setHelpPlacementState] = useState(() => loadHelpPlacement(localStorage));
  const setHelpPlacement = useCallback(
    (placement: UiHelpPlacement) => {
      const next = placement === 'bottom' ? 'bottom' : 'top';
      setHelpPlacementState(next);
      saveHelpPlacement(localStorage, next);
    },
    [localStorage]
  );

  const [initial] = useState(() => loadBrowserAppearance(localStorage, cfg.routerBasename, pathname));
  const [ordinary, setOrdinary] = useState(() => ordinarySettings(initial.settings));
  const ordinaryRef = useRef(ordinary);
  ordinaryRef.current = ordinary;
  const [themeOverride, setThemeOverride] = useState(initial.themeOverride);
  const [oauthAppearance, setOAuthAppearance] = useState(initial.appearance);
  const [cache, setCache] = useState<{ theme: UiThemePreference; owner?: SettingsOwner }>({
    theme: initial.settings.theme,
  });

  useEffect(clearOAuthTheme, []);

  const serverEnabled =
    props.serverSyncEnabled !== false && cfg.uiSettings.persistence === 'server' && cfg.auth.kind !== 'none';
  const authenticated = auth.status === 'authenticated';
  const id = auth.user?.id;
  const userId = authenticated && typeof id === 'number' && Number.isSafeInteger(id) && id > 0 ? id : null;
  const generation = auth.sessionGeneration;
  const sessionGeneration = generation !== undefined && isCurrentAuthSession(generation, cfg) ? generation : undefined;
  const includeAccountTheme = !isImpersonating(browserSessionStorage());
  const { namespace, field } = cfg.uiSettings.server;
  const owner = useMemo<SettingsOwner | null>(
    () =>
      serverEnabled && userId !== null && sessionGeneration !== undefined
        ? { userId, sessionGeneration, namespace, key: field, includeAccountTheme }
        : null,
    [serverEnabled, userId, sessionGeneration, namespace, field, includeAccountTheme]
  );

  const [view, setView] = useState<ServerSettingsView>();
  const sessionRef = useRef<SettingsSession | null>(null);
  const sessionExpiredRef = useRef(false);
  const currentView = view?.owner === owner ? view : undefined;
  const accountTheme = currentView?.accountTheme ?? null;
  const cachedTheme =
    cache.owner &&
    userId !== null &&
    (cache.owner.userId !== userId || cache.owner.sessionGeneration !== sessionGeneration)
      ? 'system'
      : cache.theme;
  const appearance = oauthAppearance?.pathname === pathname ? oauthAppearance : undefined;
  const theme =
    (appearance?.onEntry ? appearance.theme : undefined) ??
    themeOverride ??
    accountTheme ??
    appearance?.theme ??
    cachedTheme;
  const settings = useMemo(() => ({ ...ordinary, theme }), [ordinary, theme]);

  // Temporary sign-in appearance must never change the normal browser cache.
  useEffect(() => {
    saveUiSettingsToLocalStorage(localStorage, { ...ordinary, theme: accountTheme ?? cachedTheme }, themeOverride);
  }, [ordinary, accountTheme, cachedTheme, localStorage, themeOverride]);

  useLayoutEffect(() => {
    sessionExpiredRef.current = false;
  }, [userId, sessionGeneration]);
  useLayoutEffect(() => {
    if (!owner || sessionExpiredRef.current) return;
    const session: SettingsSession = { owner, controller: new AbortController(), themeVersion: 0 };
    sessionRef.current = session;
    setView({ owner, accountTheme: null, loaded: false, savingAccountTheme: false, sync: IDLE_SERVER_SYNC });
    return () => {
      stopSettingsSession(session);
      sessionRef.current = null;
    };
  }, [owner]);

  useLayoutEffect(() => {
    const expire = () => {
      sessionExpiredRef.current = true;
      stopSettingsSession(sessionRef.current);
      setView(undefined);
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, expire);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, expire);
  }, []);

  const updateView = useCallback(
    (session: SettingsSession, change: (previous: ServerSettingsView) => ServerSettingsView) => {
      setView((previous) =>
        previous?.owner === session.owner && !session.controller.signal.aborted ? change(previous) : previous
      );
    },
    []
  );

  const updateSync = useCallback(
    (session: SettingsSession, change: Partial<UiSettingsSyncState>) => {
      updateView(session, (previous) => ({ ...previous, sync: { ...previous.sync, ...change } }));
    },
    [updateView]
  );

  const confirmTheme = useCallback(
    (session: SettingsSession, saved: UiThemePreference | null) => {
      updateView(session, (previous) => ({ ...previous, accountTheme: saved }));
      if (saved !== null) {
        setCache({ theme: saved, owner: session.owner });
        setOAuthAppearance(undefined);
      }
    },
    [updateView]
  );

  const loadFromServer = useCallback(async () => {
    const session = sessionRef.current;
    if (!session || session.owner !== owner || !sessionIsCurrent(session)) return;
    if (session.read) return session.read;
    const signal = session.controller.signal;
    const original = ordinaryRef.current;
    const themeVersion = session.themeVersion;
    updateSync(session, { status: 'loading', error: undefined, lastLoadError: undefined });
    const load = (async () => {
      try {
        const result = await fetchWebuiPreferences(session.owner.namespace, session.owner.key, {
          signal,
          scope: session.owner,
          includeAccountTheme: session.owner.includeAccountTheme,
        });
        requireCurrentSession(session);
        const aggregate = result.value === undefined ? original : ordinarySettings(result.value);
        session.legacyTheme = parseLegacyTheme(result.value);
        session.aggregateJson = JSON.stringify(aggregateValue(aggregate, session.legacyTheme));
        if (result.value !== undefined) setOrdinary((current) => keepEditsDuringLoad(aggregate, original, current));
        if (themeVersion === session.themeVersion && !session.savingTheme) confirmTheme(session, result.accountTheme);
        updateView(session, (previous) => ({ ...previous, loaded: true }));
        updateSync(session, { status: 'idle', lastLoadedAt: new Date().toISOString(), lastLoadError: undefined });
      } catch (error) {
        if (!sessionIsCurrent(session)) return;
        const message = safeErrorMessage(error);
        if (themeVersion === session.themeVersion && !session.savingTheme) confirmTheme(session, null);
        updateSync(session, { status: 'error', error: message, lastLoadError: message });
        throw error;
      }
    })().finally(() => {
      session.read = undefined;
    });
    session.read = load;
    return load;
  }, [owner, confirmTheme, updateSync, updateView]);

  useEffect(() => {
    void loadFromServer().catch(() => {
      /* Sync state records the load failure. */
    });
  }, [loadFromServer]);

  const writeAggregate = useCallback(
    async (session: SettingsSession, next: OrdinarySettings, skipUnchanged = false) => {
      const { namespace: saveNamespace, key } = session.owner;
      const signal = session.controller.signal;
      const previous = session.write;
      const write = (async () => {
        if (previous)
          await previous.catch(() => {
            /* A deliberate later edit can still save. */
          });
        requireCurrentSession(session);
        const value = aggregateValue(next, session.legacyTheme);
        const json = JSON.stringify(value);
        if (skipUnchanged && session.aggregateJson === json) return;
        updateSync(session, { status: 'saving', error: undefined, lastSaveError: undefined });
        try {
          await saveWebuiUserSetting(saveNamespace, key, value, { signal, scope: session.owner });
          requireCurrentSession(session);
          session.aggregateJson = json;
          updateSync(session, { status: 'idle', lastSavedAt: new Date().toISOString(), lastSaveError: undefined });
        } catch (error) {
          if (sessionIsCurrent(session)) {
            const message = safeErrorMessage(error);
            updateSync(session, { status: 'error', error: message, lastSaveError: message });
          }
          throw error;
        }
      })();
      session.write = write;
      try {
        await write;
      } finally {
        if (session.write === write) session.write = undefined;
      }
    },
    [updateSync]
  );

  const loaded = currentView?.loaded ?? false;
  useEffect(() => {
    const session = sessionRef.current;
    if (!session || session.owner !== owner || !loaded || session.resetting || !sessionIsCurrent(session)) return;
    const next = ordinarySettings(ordinary);
    if (!session.write && session.aggregateJson === JSON.stringify(aggregateValue(next, session.legacyTheme))) return;
    const timer = window.setTimeout(() => {
      void writeAggregate(session, next, true).catch(() => {
        /* Sync state records the save failure. */
      });
    }, 500);
    session.timer = timer;
    return () => window.clearTimeout(timer);
  }, [loaded, ordinary, owner, writeAggregate]);

  const clearThemeOverride = useCallback(() => {
    setThemeOverride(null);
    setOAuthAppearance(undefined);
    if (accountTheme === null) setCache({ theme: 'system' });
  }, [accountTheme]);

  const setTheme = useCallback(
    (next: UiThemePreference) => {
      if (!parseUiThemePreference(next)) return;
      if (!authenticated && next === 'system') clearThemeOverride();
      else {
        setOAuthAppearance(undefined);
        setThemeOverride(next);
      }
    },
    [authenticated, clearThemeOverride]
  );

  const saveAccountTheme = useCallback(
    async (next: UiThemePreference) => {
      const session = sessionRef.current;
      if (
        !session ||
        session.owner !== owner ||
        !owner?.includeAccountTheme ||
        accountTheme === null ||
        session.savingTheme ||
        !sessionIsCurrent(session)
      )
        throw unavailableSave();
      const request = { signal: session.controller.signal, scope: session.owner };
      session.savingTheme = true;
      session.themeVersion++;
      updateView(session, (previous) => ({ ...previous, savingAccountTheme: true }));
      try {
        try {
          await saveWebuiAccountTheme(next, request);
        } catch (error) {
          if (!sessionIsCurrent(session) || !isAmbiguousMutationError(error)) throw error;
          const readback = await fetchWebuiAccountTheme(request).catch(() => undefined);
          requireCurrentSession(session);
          if (readback?.canonicalTheme !== next) {
            if (readback) confirmTheme(session, readback.accountTheme);
            throw error;
          }
        }
        requireCurrentSession(session);
        confirmTheme(session, next);
        updateSync(session, { lastSavedAt: new Date().toISOString() });
      } finally {
        session.savingTheme = false;
        session.themeVersion++;
        updateView(session, (previous) => ({ ...previous, savingAccountTheme: false }));
      }
    },
    [accountTheme, confirmTheme, owner, updateSync, updateView]
  );

  const resetPreferences = useCallback(
    async (opts?: { includeTips?: boolean }) => {
      const next = ordinarySettings(resetUiSettingsPreferences(settings, opts));
      if (serverEnabled) {
        const session = sessionRef.current;
        if (!session || session.owner !== owner || session.resetting || !sessionIsCurrent(session))
          throw unavailableSave();
        session.resetting = true;
        window.clearTimeout(session.timer);
        try {
          if (session.read) await session.read;
          else if (session.aggregateJson === undefined) await loadFromServer();
          await writeAggregate(session, next);
          requireCurrentSession(session);
          if (!session.owner.includeAccountTheme) setCache({ theme: 'system' });
          setThemeOverride(null);
          setOAuthAppearance(undefined);
        } finally {
          session.resetting = false;
        }
      } else {
        clearThemeOverride();
      }
      setHelpPlacement('top');
      setOrdinary(next);
    },
    [clearThemeOverride, loadFromServer, owner, serverEnabled, setHelpPlacement, settings, writeAggregate]
  );

  const sync = currentView?.sync ?? (serverEnabled ? IDLE_SERVER_SYNC : IDLE_LOCAL_SYNC);
  const savingAccountTheme = currentView?.savingAccountTheme ?? false;
  const ctx: UiSettingsCtx = useMemo(
    () => ({
      helpPlacement,
      setHelpPlacement,
      settings,
      setSettings: (next) => setOrdinary(ordinarySettings(next)),
      setSidebarCollapsed: (sidebarCollapsed) => setOrdinary((previous) => ({ ...previous, sidebarCollapsed })),
      setTheme,
      accountTheme,
      themeOverride,
      clearThemeOverride,
      saveAccountTheme,
      savingAccountTheme,
      setLanguage: (language) => setOrdinary((previous) => ({ ...previous, language })),
      setSidebarTimeZoneTipState: (sidebarTimeZone) =>
        setOrdinary((previous) => ({
          ...previous,
          tips: { ...previous.tips, sidebarTimeZone },
        })),
      retryLoad: loadFromServer,
      resetPreferences,
      sync,
    }),
    [
      accountTheme,
      clearThemeOverride,
      helpPlacement,
      loadFromServer,
      resetPreferences,
      saveAccountTheme,
      savingAccountTheme,
      setHelpPlacement,
      settings,
      setTheme,
      sync,
      themeOverride,
    ]
  );

  return <UiSettingsContext.Provider value={ctx}>{props.children}</UiSettingsContext.Provider>;
}

export function useUiSettings(): UiSettingsCtx {
  const ctx = useContext(UiSettingsContext);
  if (!ctx) {
    throw new Error('useUiSettings must be used within UiSettingsProvider');
  }
  return ctx;
}

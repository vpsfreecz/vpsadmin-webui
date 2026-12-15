import {
  DEFAULT_DASHBOARD_SETTINGS,
  cloneDashboardSettings,
  normalizeDashboardSettings,
  type DashboardDensity,
  type DashboardSettings,
  type DashboardWidgetId,
} from './dashboardSettingsModel';

export type { DashboardDensity, DashboardSettings, DashboardWidgetId };

export type UiHelpPlacement = 'top' | 'bottom';
export const HELP_PLACEMENT_STORAGE_KEY = 'vpsadmin.contextualHelp.placement.v1';

/** Browser-only preference, deliberately excluded from the account settings payload. */
export function loadHelpPlacement(storage?: Storage): UiHelpPlacement {
  try {
    return storage?.getItem(HELP_PLACEMENT_STORAGE_KEY) === 'bottom' ? 'bottom' : 'top';
  } catch {
    return 'top';
  }
}

export function saveHelpPlacement(storage: Storage | undefined, placement: UiHelpPlacement): void {
  try {
    storage?.setItem(HELP_PLACEMENT_STORAGE_KEY, placement);
  } catch {
    // Keep the choice usable in memory when browser storage is unavailable.
  }
}

export type UiThemePreference = 'system' | 'light' | 'dark';

export function parseUiThemePreference(value: unknown): UiThemePreference | undefined {
  return value === 'system' || value === 'light' || value === 'dark' ? value : undefined;
}

export type UiLanguagePreference = 'system' | 'en' | 'cs';
export type UiTipLifecycleState = 'visible' | 'dismissed' | 'accepted';

export interface UiTipSettings {
  sidebarTimeZone: UiTipLifecycleState;
}

/**
 * Unified UI settings.
 *
 * Note: older builds stored an additional UI-mode field. The current UI ignores
 * that obsolete field for backwards compatibility when reading persisted settings.
 */
export interface UiSettings {
  /** Retained for persisted-settings compatibility; icon-only navigation is retired. */
  sidebarCollapsed: boolean;
  dnsRecordIdsVisible?: boolean;
  theme: UiThemePreference;
  language: UiLanguagePreference;
  tips: UiTipSettings;
  dashboard: DashboardSettings;
}

export type OrdinarySettings = Omit<UiSettings, 'theme'>;

export const DEFAULT_SETTINGS: UiSettings = {
  sidebarCollapsed: false,
  dnsRecordIdsVisible: false,
  theme: 'system',
  language: 'system',
  tips: {
    sidebarTimeZone: 'visible',
  },
  dashboard: cloneDashboardSettings(DEFAULT_DASHBOARD_SETTINGS),
};

export const STORAGE_KEY = 'vpsadmin.uiSettings.v1';

export function browserLocalStorage(): Storage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

/**
 * Coerce unknown input into a valid UiSettings object.
 *
 * - Unknown fields are ignored.
 * - Missing fields fall back to DEFAULT_SETTINGS.
 * - Obsolete legacy mode fields are accepted but ignored.
 */
export function normalizeUiSettings(input: unknown): UiSettings {
  if (!isRecord(input)) return { ...DEFAULT_SETTINGS };

  // Backward compatibility: ignore any obsolete stored mode field.
  // - legacy values: classic/novice

  const theme = parseLegacyTheme(input) ?? DEFAULT_SETTINGS.theme;

  const languageRaw = input['language'];
  const language: UiLanguagePreference = languageRaw === 'en' || languageRaw === 'cs' ? languageRaw : 'system';

  const tipsRaw = input['tips'];
  const tipsRecord = isRecord(tipsRaw) ? tipsRaw : {};
  const sidebarTimeZoneRaw = tipsRecord['sidebarTimeZone'];
  const sidebarTimeZone: UiTipLifecycleState =
    sidebarTimeZoneRaw === 'dismissed' || sidebarTimeZoneRaw === 'accepted'
      ? sidebarTimeZoneRaw
      : DEFAULT_SETTINGS.tips.sidebarTimeZone;

  return {
    // Ignore old local/server collapse preferences without resetting other settings.
    sidebarCollapsed: false,
    dnsRecordIdsVisible: input['dnsRecordIdsVisible'] === true,
    theme,
    language,
    tips: {
      sidebarTimeZone,
    },
    dashboard: normalizeDashboardSettings(input['dashboard']),
  };
}

export function resetUiSettingsPreferences(settings: UiSettings, opts?: { includeTips?: boolean }): UiSettings {
  const normalized = normalizeUiSettings(settings);

  return {
    ...DEFAULT_SETTINGS,
    tips: opts?.includeTips ? { ...DEFAULT_SETTINGS.tips } : normalized.tips,
  };
}

export function isUiTipVisible(settings: UiSettings, tip: keyof UiTipSettings): boolean {
  return normalizeUiSettings(settings).tips[tip] === 'visible';
}

export function parseUiSettingsJson(raw: string): UiSettings {
  try {
    return normalizeUiSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function toUiSettingsJson(settings: UiSettings): string {
  // Store the normalized form only.
  return JSON.stringify(normalizeUiSettings(settings));
}

export function ordinarySettings(value: unknown): OrdinarySettings {
  const { theme: _theme, ...ordinary } =
    typeof value === 'string' ? parseUiSettingsJson(value) : normalizeUiSettings(value);
  return ordinary;
}

export function keepEditsDuringLoad(
  server: OrdinarySettings,
  original: OrdinarySettings,
  current: OrdinarySettings
): OrdinarySettings {
  if (original === current) return server;
  const edits = Object.entries(current).filter(
    ([key, value]) => JSON.stringify(value) !== JSON.stringify(original[key as keyof OrdinarySettings])
  );
  return { ...server, ...Object.fromEntries(edits) };
}

/** Preserve a legacy theme previously loaded from the aggregate record. */
export function aggregateValue(settings: OrdinarySettings, legacyTheme: UiThemePreference | undefined) {
  return legacyTheme === undefined ? settings : { ...settings, theme: legacyTheme };
}

/** Read the legacy preference without filling in a theme that was absent. */
export function parseLegacyTheme(input: unknown): UiThemePreference | undefined {
  if (typeof input === 'string') {
    try {
      input = JSON.parse(input);
    } catch {
      return undefined;
    }
  }
  return isRecord(input) ? parseUiThemePreference(input['theme']) : undefined;
}

export function loadUiSettingsFromLocalStorage(storage?: Storage): {
  settings: UiSettings;
  themeOverride: UiThemePreference | null;
} {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    const stored: unknown = raw ? JSON.parse(raw) : undefined;
    return {
      settings: normalizeUiSettings(stored),
      themeOverride:
        isRecord(stored) && stored['themeOverride'] === true ? (parseUiThemePreference(stored['theme']) ?? null) : null,
    };
  } catch {
    return { settings: { ...DEFAULT_SETTINGS }, themeOverride: null };
  }
}

export function saveUiSettingsToLocalStorage(
  storage: Storage | undefined,
  settings: UiSettings,
  themeOverride: UiThemePreference | null
): void {
  try {
    const normalized = normalizeUiSettings(settings);
    const stored = themeOverride === null ? normalized : { ...normalized, theme: themeOverride, themeOverride: true };
    storage?.setItem(STORAGE_KEY, JSON.stringify(stored));
  } catch {
    // Preferences remain usable in memory when browser storage is unavailable.
  }
}

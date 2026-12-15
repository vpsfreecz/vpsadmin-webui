import { pendingOAuthTheme } from '../lib/auth/oauth2Client';
import { fromOAuthTheme, parseOAuthTheme, readOAuthTheme } from '../lib/auth/oauthTheme';
import { withRouterBasename } from '../lib/routerPaths';
import { loadUiSettingsFromLocalStorage } from './uiSettingsModel';

export function loadBrowserAppearance(storage: Storage | undefined, basename: string, pathname?: string) {
  const local = loadUiSettingsFromLocalStorage(storage);
  const handoff = readOAuthTheme();
  if (handoff && handoff.selected !== handoff.initiating) {
    return { ...local, themeOverride: handoff.selected, appearance: undefined };
  }
  let initiatingTheme = handoff?.initiating;
  const callback = pathname === withRouterBasename('/oauth/callback', basename);
  const login = pathname === withRouterBasename('/oauth/login', basename);
  if (callback) {
    initiatingTheme = pendingOAuthTheme() ?? initiatingTheme;
  } else if (login) {
    const themes = new URLSearchParams(window.location.search).getAll('theme');
    const requested = themes.length === 1 ? parseOAuthTheme(themes[0]) : undefined;
    if (requested) initiatingTheme = fromOAuthTheme(requested);
  }
  const appearance =
    initiatingTheme === undefined ? undefined : { theme: initiatingTheme, pathname, onEntry: callback || login };
  return { ...local, appearance };
}

import { getRuntimeConfig } from '../app/config';
import { browserLocalStorage } from '../app/uiSettingsModel';
import { browserSessionStorage, isImpersonating } from './auth/impersonation';

export type PreferredWorkspace = 'user' | 'admin';
export interface WorkspaceStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function workspaceStorageKey(apiUrl: string, userId: unknown): string | null {
  const id = Number(userId);
  return Number.isSafeInteger(id) && id > 0
    ? 'vpsadmin.workspace.v1:' + encodeURIComponent(apiUrl.replace(/\/+$/, '')) + ':' + id
    : null;
}

export function loadPreferredWorkspace(
  storage: WorkspaceStorage | undefined,
  apiUrl: string,
  userId: unknown
): PreferredWorkspace {
  const key = workspaceStorageKey(apiUrl, userId);
  try {
    return key && storage?.getItem(key) === 'admin' ? 'admin' : 'user';
  } catch {
    return 'user';
  }
}

export function savePreferredWorkspace(
  storage: WorkspaceStorage | undefined,
  apiUrl: string,
  userId: unknown,
  workspace: PreferredWorkspace
): void {
  const key = workspaceStorageKey(apiUrl, userId);
  try {
    if (key) storage?.setItem(key, workspace);
  } catch {
    /* The current navigation still works. */
  }
}

export function rememberWorkspaceChoice(userId: unknown, workspace: PreferredWorkspace): void {
  if (isImpersonating(browserSessionStorage())) return;
  savePreferredWorkspace(browserLocalStorage(), getRuntimeConfig().apiUrl, userId, workspace);
}

export function preferredLandingWorkspace(userId: unknown, canUseAdminUi: boolean): PreferredWorkspace {
  if (!canUseAdminUi || isImpersonating(browserSessionStorage())) return 'user';
  return loadPreferredWorkspace(browserLocalStorage(), getRuntimeConfig().apiUrl, userId);
}

import type { Page } from '@playwright/test';

export interface UiSettingsFixture {
  sidebarCollapsed?: boolean;
  theme?: 'system' | 'light' | 'dark';
  /** Set false to seed the cosmetic cache from before browser overrides. */
  themeOverride?: boolean;
  language?: 'system' | 'en' | 'cs';
}

export async function setUiSettingsLocalStorage(page: Page, settings: UiSettingsFixture) {
  await page.addInitScript((s: UiSettingsFixture) => {
    const { themeOverride = s.theme !== undefined, ...preferences } = s;
    localStorage.setItem(
      'vpsadmin.uiSettings.v1',
      JSON.stringify({ ...preferences, ...(themeOverride && s.theme !== undefined ? { themeOverride: true } : {}) }),
    );
  }, settings);
}

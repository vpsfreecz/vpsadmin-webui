import { clickShellControl, openShellNavigation } from '../../helpers/shellNavigation';
import { expect, test, type Page } from '@playwright/test';

import {
  bootstrapVpsAdminWindow, failEnvelope, installHaveApiMock, jsonFulfill, setUiSettingsLocalStorage,
} from '../../fixtures';

interface MockSetting {
  id: number;
  namespace: string;
  key: string;
  value: string;
}

const SETTINGS_NAMESPACE = 'ui';
const SETTINGS_KEY = 'settings';

function serverUiSettingsConfig() {
  return {
    uiSettings: {
      persistence: 'server',
      server: {
        path: '/webui_user_settings',
        namespace: SETTINGS_NAMESPACE,
        field: SETTINGS_KEY,
      },
    },
  };
}

async function closeThemeMenu(page: Page) {
  await page.keyboard.press('Escape');
  const drawer = page.getByTestId('nav.drawer.close');
  if (await drawer.isVisible()) await drawer.click();
}

function encodeSettings(settings: Record<string, unknown>): string {
  return JSON.stringify(settings);
}

test('@pr-smoke @pr-smoke-mobile authenticated UI preferences load from and save to webui_user_settings', async ({ page }) => {
  await bootstrapVpsAdminWindow(page, {
    sessionToken: 'TEST_USER_SESSION',
    webuiNext: serverUiSettingsConfig(),
  });

  const storedSetting: MockSetting = {
    id: 1,
    namespace: SETTINGS_NAMESPACE,
    key: SETTINGS_KEY,
    value: encodeSettings({
      sidebarCollapsed: true,
      theme: 'dark',
      language: 'system',
      tips: {
        sidebarTimeZone: 'visible',
      },
    }),
  };

  let savedTheme: MockSetting | undefined;
  const writes: Array<{ key: string; envelope: unknown }> = [];
  const user = { id: 10, login: 'alice', level: 1 };

  await installHaveApiMock(page, {
    user,
    handlers: {
      'GET users/10': () => ({ user }),
      'GET webui_user_settings': () => ({ webui_user_settings: savedTheme ? [storedSetting, savedTheme] : [storedSetting] }),
      'PUT webui_user_settings/ui/settings': ({ reqJson }) => {
        writes.push({ key: 'settings', envelope: reqJson });
        storedSetting.value = (reqJson as { webui_user_setting: { value: string } }).webui_user_setting.value;
        return { webui_user_setting: storedSetting };
      },
      'PUT webui_user_settings/ui/theme': ({ reqJson }) => {
        writes.push({ key: 'theme', envelope: reqJson });
        savedTheme = { id: 2, namespace: 'ui', key: 'theme',
          value: (reqJson as { webui_user_setting: { value: string } }).webui_user_setting.value };
        return { webui_user_setting: savedTheme };
      },
      'GET vpses': () => ({ vpses: [], _meta: { total_count: 0 } }),
    },
  });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/app/vps');

  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  const desktopSidebar = (page.viewportSize()?.width ?? 1280) >= 768;
  if (desktopSidebar) await expect(page.getByTestId('nav.sidebar.vps')).toHaveText('VPS');
  await expect(page.getByRole('button', { name: /collapse sidebar|expand sidebar|sbalit panel|rozbalit panel/i })).toHaveCount(0);

  await clickShellControl(page, 'shell.user-menu-button');
  const menu = page.getByTestId('shell.interface-preferences');
  const useAccount = menu.getByRole('button', { name: 'Use account theme' });
  const auto = menu.getByRole('button', { name: 'Auto', exact: true });
  await expect(useAccount).toHaveAttribute('aria-pressed', 'true');
  await auto.click();
  await expect(auto).toHaveAttribute('aria-pressed', 'true');
  await expect(useAccount).toHaveAttribute('aria-pressed', 'false');
  await expect(html).not.toHaveAttribute('data-theme');

  // The next aggregate save must carry only the backed-up legacy theme.
  await menu.getByTestId('shell.interface-preferences.language.en').click();
  await expect.poll(() => writes.map(({ key }) => key)).toEqual(['settings']);
  const savedPayload = JSON.parse(storedSetting.value);
  expect(savedPayload.theme).toBe('dark');
  expect(savedPayload.language).toBe('en');
  expect(savedPayload.sidebarCollapsed).toBe(false);

  await page.goto('/app/profile');
  const field = page.getByRole('combobox', { name: 'Default theme' });
  await expect(field).toHaveValue('dark');
  await expect(field).not.toHaveAttribute('aria-describedby');
  await field.selectOption('light');
  await expect(page.getByText('Default theme saved.', { exact: true })).toBeVisible();
  await expect(field).toHaveValue('light');
  await expect(html).not.toHaveAttribute('data-theme');

  await page.reload();
  await expect(field).toHaveValue('light');
  await expect(html).not.toHaveAttribute('data-theme');
  await clickShellControl(page, 'shell.user-menu-button');
  await expect(auto).toHaveAttribute('aria-pressed', 'true');
  await useAccount.click();
  await expect(useAccount).toHaveAttribute('aria-pressed', 'true');
  await expect(html).toHaveAttribute('data-theme', 'light');
  await closeThemeMenu(page);
  await expect(field).toHaveValue('light');

  await field.selectOption('system');
  await expect(page.getByText('Default theme saved.', { exact: true })).toBeVisible();
  await expect(html).not.toHaveAttribute('data-theme');
  expect(writes.slice(1)).toEqual([
    { key: 'theme', envelope: { webui_user_setting: { value: 'light' } } },
    { key: 'theme', envelope: { webui_user_setting: { value: 'auto' } } },
  ]);
  expect(JSON.parse(storedSetting.value).theme).toBe('dark');

  await page.evaluate(() => localStorage.removeItem('vpsadmin.uiSettings.v1'));
  await page.reload();
  await expect(field).toHaveValue('system');
  await expect(html).not.toHaveAttribute('data-theme');
});

test('an unmarked browser cache yields to Auto after an empty account load', async ({ page }) => {
  await bootstrapVpsAdminWindow(page, { sessionToken: 'TEST', webuiNext: serverUiSettingsConfig() });
  await setUiSettingsLocalStorage(page, { language: 'en', theme: 'dark', themeOverride: false });
  const user = { id: 10, login: 'alice', level: 1 };
  let finishLoad!: () => void;
  const accountLoad = new Promise<void>((resolve) => { finishLoad = resolve; });
  await installHaveApiMock(page, { user, handlers: {
    'GET users/10': () => ({ user }),
    'GET webui_user_settings': async () => {
      await accountLoad;
      return { webui_user_settings: [] };
    },
  } });
  await page.goto('/app/profile');
  const row = page.getByRole('group', { name: 'Default theme' });
  try {
    await expect(row.getByRole('status')).toHaveText('Loading…');
    await expect(row.getByRole('combobox')).toHaveCount(0);
  } finally {
    finishLoad();
  }
  await expect(row.getByRole('combobox', { name: 'Default theme' })).toHaveValue('system');
  await expect(page.locator('html')).not.toHaveAttribute('data-theme');
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('vpsadmin.uiSettings.v1')!).themeOverride)).toBeUndefined();
});

test('a rejected account theme retains a distinguishable draft for deliberate retry', async ({ page }) => {
  await bootstrapVpsAdminWindow(page, { sessionToken: 'TEST', webuiNext: serverUiSettingsConfig() });
  await setUiSettingsLocalStorage(page, { language: 'en', theme: 'system', themeOverride: true });
  const user = { id: 10, login: 'alice', level: 1 };
  const stored = { id: 1, namespace: 'ui', key: 'theme', value: 'light' };
  const attempts: unknown[] = [];
  let rejectFirstSave!: () => void;
  const firstSave = new Promise<void>((resolve) => { rejectFirstSave = resolve; });
  await installHaveApiMock(page, { user, handlers: {
    'GET users/10': () => ({ user }),
    'GET webui_user_settings': () => ({ webui_user_settings: [stored] }),
    'PUT webui_user_settings/ui/theme': async ({ reqJson }) => {
      attempts.push(reqJson);
      if (attempts.length === 1) {
        await firstSave;
        return jsonFulfill(failEnvelope('Theme update temporarily unavailable'), 503);
      }
      stored.value = 'dark';
      return { webui_user_setting: stored };
    },
  } });
  await page.goto('/app/profile');
  const field = page.getByRole('combobox', { name: 'Default theme' });
  const html = page.locator('html');
  await expect(field).toHaveValue('light');
  try {
    await field.selectOption('dark');
    await expect(field).toBeDisabled();
    await expect(html).not.toHaveAttribute('data-theme');

    await clickShellControl(page, 'shell.user-menu-button');
    const reset = page.getByTestId('shell.interface-preferences.theme.account');
    await expect(reset).toHaveAttribute('aria-pressed', 'false');
    await reset.press('Enter');
    await expect(reset).toBeFocused();
    await expect(reset).toHaveAttribute('aria-pressed', 'true');
    await expect(html).toHaveAttribute('data-theme', 'light');
    await closeThemeMenu(page);
    await expect(field).toBeDisabled();
    await expect(field).toHaveValue('dark');
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('vpsadmin.uiSettings.v1')!).themeOverride)).toBeUndefined();
    await expect.poll(() => attempts).toEqual([{ webui_user_setting: { value: 'dark' } }]);
  } finally {
    rejectFirstSave();
  }

  const alert = page.getByRole('alert').filter({ hasText: 'Could not save the account theme.' });
  await expect(alert).toContainText('Saved theme: Light');
  await expect(field).toHaveValue('dark');
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(field).toHaveAccessibleDescription(/Could not save the account theme\..*Saved theme: Light/);
  await expect(html).toHaveAttribute('data-theme', 'light');
  expect(attempts).toEqual([{ webui_user_setting: { value: 'dark' } }]);

  await page.getByTestId('prefs.theme.retry').click();
  await expect(alert).toHaveCount(0);
  await expect(field).toBeEnabled();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  expect(attempts).toEqual([
    { webui_user_setting: { value: 'dark' } },
    { webui_user_setting: { value: 'dark' } },
  ]);
});

test('public pages do not call webui_user_settings', async ({ page }) => {
  await bootstrapVpsAdminWindow(page, {
    sessionToken: 'TEST_USER_SESSION',
    webuiNext: serverUiSettingsConfig(),
  });

  let settingsCalls = 0;

  await installHaveApiMock(page, {
    user: { id: 10, login: 'alice', level: 1 },
    handlers: {
      'GET users/current': () => jsonFulfill(failEnvelope('Unauthorized'), 401),
      'GET webui_user_settings': () => {
        settingsCalls += 1;
        return { webui_user_settings: [] };
      },
      'GET cluster/public_stats': () => ({ cluster: { user_count: 0, vps_count: 0, ipv4_left: 999 } }),
      'GET nodes/public_status': () => ({ nodes: [] }),
      'GET outages': () => ({ outages: [] }),
      'GET news_logs': () => ({ news_logs: [] }),
      'GET help_boxes': () => ({ help_boxes: [] }),
    },
  });

  await page.goto('/');
  await expect(page.getByTestId('public.overview.page')).toBeVisible();

  expect(settingsCalls).toBe(0);
});

test('@pr-smoke @pr-smoke-mobile profile preferences: reset uses a retryable in-app confirmation', async ({ page }) => {
  await bootstrapVpsAdminWindow(page, {
    sessionToken: 'TEST_USER_SESSION',
    webuiNext: serverUiSettingsConfig(),
  });

  const user = { id: 10, login: 'alice', level: 1 };
  let resetAttempts = 0;
  const storedSetting: MockSetting = {
    id: 1,
    namespace: SETTINGS_NAMESPACE,
    key: SETTINGS_KEY,
    value: encodeSettings({
      sidebarCollapsed: true,
      theme: 'dark',
      language: 'en',
      tips: { sidebarTimeZone: 'dismissed' },
    }),
  };

  await installHaveApiMock(page, {
    user,
    handlers: {
      'GET users/current': () => ({ user }),
      'GET users/10': () => ({ user }),
      'GET webui_user_settings': () => ({ webui_user_settings: [storedSetting] }),
      'PUT webui_user_settings/ui/settings': ({ reqJson }) => {
        resetAttempts += 1;
        if (resetAttempts === 1) return jsonFulfill(failEnvelope('Reset temporarily unavailable'), 503);

        const payload = (reqJson as any).webui_user_setting;
        storedSetting.value = payload.value;
        return { webui_user_setting: storedSetting };
      },
    },
  });

  await page.goto('/app/profile');
  await expect(page.getByRole('combobox', { name: 'Default theme' })).toHaveValue('dark');
  await clickShellControl(page, 'shell.user-menu-button');
  await page.getByTestId('shell.interface-preferences.theme.light').click();
  await closeThemeMenu(page);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByTestId('profile.prefs.diagnostics').locator('summary').click();
  await page.getByTestId('profile.prefs.reset').click();
  const confirmation = page.getByTestId('profile.prefs.reset.confirmation');
  await expect(confirmation).toContainText('Your default theme stays saved.');
  await page.keyboard.press('Escape');
  await expect(confirmation).toHaveCount(0);
  await page.getByTestId('profile.prefs.reset.include_tips').check();

  await page.getByTestId('profile.prefs.reset').click();
  await expect(page.getByTestId('profile.prefs.reset.confirmation')).toBeVisible();
  await expect(page.getByTestId('profile.prefs.reset.confirmation')).toContainText('dismissed tips');
  await expect(confirmation).toContainText('Your default theme stays saved.');
  expect(resetAttempts).toBe(0);

  await page.getByTestId('profile.prefs.reset.confirmation.confirm').click();
  await expect.poll(() => resetAttempts).toBe(1);
  await expect(page.getByTestId('profile.prefs.reset.confirmation')).toContainText('Reset temporarily unavailable');
  await expect(page.getByTestId('profile.prefs.reset.confirmation.confirm')).toBeEnabled();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  await page.getByTestId('profile.prefs.reset.confirmation.confirm').click();
  await expect.poll(() => resetAttempts).toBe(2);
  await expect(page.getByTestId('profile.prefs.reset.confirmation')).toHaveCount(0);

  const saved = JSON.parse(storedSetting.value);
  expect(saved.theme).toBe('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('vpsadmin.uiSettings.v1')!).themeOverride)).toBeUndefined();
  expect(saved.sidebarCollapsed).toBe(false);
  expect(saved.tips.sidebarTimeZone).toBe('visible');
});


test('@pr-smoke @pr-smoke-mobile dark theme survives session expiry and a fresh login', async ({ page }) => {
  await bootstrapVpsAdminWindow(page, { sessionToken: 'TEST', webuiNext: serverUiSettingsConfig() });
  await page.emulateMedia({ colorScheme: 'light' });
  let authenticated = true;
  let savedTheme = 'light';
  const user = { id: 10, login: 'alice', level: 1 };
  await installHaveApiMock(page, {
    user,
    handlers: {
      'GET users/current': () => authenticated ? { user } : jsonFulfill(failEnvelope('Session expired'), 401),
      'GET users/10': () => ({ user }),
      'GET webui_user_settings': () => ({ webui_user_settings: [{
        id: 1, namespace: 'ui', key: 'theme', value: savedTheme,
      }] }),
      'PUT webui_user_settings': () => jsonFulfill(failEnvelope('No such action'), 404),
      'POST webui_user_settings': () => jsonFulfill(failEnvelope('No such action'), 404),
      'PUT webui_user_settings/ui/theme': ({ reqJson }) => {
        expect(reqJson).toEqual({ webui_user_setting: { value: 'dark' } });
        savedTheme = 'dark';
        return { webui_user_setting: { id: 1, namespace: 'ui', key: 'theme', value: savedTheme } };
      },
      'GET vpses': () => ({ vpses: [] }),
      'GET cluster/public_stats': () => ({ cluster: {} }),
      'GET nodes/public_status': () => ({ nodes: [] }),
      'GET outages': () => ({ outages: [] }),
      'GET news_logs': () => ({ news_logs: [] }),
      'GET help_boxes': () => ({ help_boxes: [] }),
    },
  });
  await page.goto('/app/profile');
  const field = page.getByRole('combobox', { name: 'Default theme' });
  await expect(field).toHaveValue('light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await field.selectOption('dark');
  await expect(page.getByText('Default theme saved.', { exact: true })).toBeVisible();
  authenticated = false;
  // A full navigation with an expired session recreates the public providers.
  await page.goto('/');
  await expect(page.getByTestId('public.overview.page')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  // A fresh browser cache must also recover the actual server preference.
  await page.evaluate(() => localStorage.removeItem('vpsadmin.uiSettings.v1'));
  authenticated = true;
  await page.goto('/app/vps');
  await openShellNavigation(page);
  await expect(page.getByTestId('shell.user-menu-button')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

for (const preferenceSource of ['device', 'account'] as const) {
  test(`@pr-smoke @pr-smoke-mobile expiry sign-in preserves ${preferenceSource} appearance and restores the page`, async ({ page }) => {
    await bootstrapVpsAdminWindow(page, { sessionToken: 'TEST', webuiNext: serverUiSettingsConfig() });
    await page.emulateMedia({ colorScheme: 'light' });
    await page.addInitScript((source) => {
      if (sessionStorage.getItem('appearance-fixture-seeded')) return;
      sessionStorage.setItem('appearance-fixture-seeded', '1');
      localStorage.setItem(
        'vpsadmin.uiSettings.v1',
        JSON.stringify(source === 'device' ? { theme: 'dark', language: 'cs', themeOverride: true } : { theme: 'light', language: 'en' }),
      );
    }, preferenceSource);

    const user = { id: 10, login: 'sample-user', level: 1 };
    let authenticated = true;
    let anonymousSettingsReads = 0;
    let signInTarget: string | null = null;
    const writes: string[] = [];
    page.on('request', (request) => {
      const path = new URL(request.url()).pathname;
      if (/\/v7\.0\//.test(path) && !['GET', 'HEAD', 'OPTIONS'].includes(request.method())) {
        writes.push(`${request.method()} ${path}`);
      }
    });

    await installHaveApiMock(page, {
      user,
      handlers: {
        'GET users/current': () => authenticated ? { user } : jsonFulfill(failEnvelope('Session expired'), 401),
        'GET webui_user_settings': () => {
          if (!authenticated) anonymousSettingsReads += 1;
          return { webui_user_settings: preferenceSource === 'account' ? [{
            id: 1, namespace: 'ui', key: 'settings', value: encodeSettings({ theme: 'dark', language: 'cs' }),
          }] : [] };
        },
        'GET vpses': () => ({ vpses: [] }),
      },
    });
    await page.route('**/oauth/login?**', async (route) => {
      signInTarget = new URL(route.request().url()).searchParams.get('next');
      authenticated = true;
      await route.fulfill({
        contentType: 'text/html',
        body: '<meta http-equiv="refresh" content="0;url=/app/vps">',
      });
    });
    await page.route('**/oauth/logout?**', async (route) => {
      authenticated = false;
      await route.fulfill({
        contentType: 'text/html',
        body: '<meta http-equiv="refresh" content="0;url=/">',
      });
    });

    const html = page.locator('html');
    // Device appearance is available before authentication. Wait for the actual
    // account settings read before expiring this signed-in session.
    await Promise.all([
      page.waitForResponse(response => response.request().method() === 'GET' &&
        new URL(response.url()).pathname.endsWith('/webui_user_settings') && response.status() === 200),
      page.goto('/app/vps?dialog=example#draft'),
    ]);
    await openShellNavigation(page);
    await expect(page.getByTestId('shell.user-menu-button')).toBeVisible();
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect(html).toHaveAttribute('lang', 'cs');

    authenticated = false;
    // Return the evaluation before the event intentionally replaces the document.
    await page.evaluate(() => {
      window.setTimeout(() => window.dispatchEvent(new Event('webui-next:session-expired')), 0);
    });
    await expect(page).toHaveURL(/\/$/);
    const signIn = page.getByTestId('auth.session-expired.sign-in');
    await expect(signIn).toBeVisible();
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect(html).toHaveAttribute('lang', 'cs');

    if (preferenceSource === 'account') {
      await page.evaluate(() => localStorage.removeItem('vpsadmin.uiSettings.v1'));
    }
    await signIn.click();
    expect(signInTarget).toBe('/app/vps');
    await expect(page).toHaveURL(/\/app\/vps$/);
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect(html).toHaveAttribute('lang', 'cs');

    await page.goto('/oauth/logout?next=%2F');
    await expect(page.getByTestId('public.overview.page')).toBeVisible();
    await expect(signIn).toHaveCount(0);
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect(html).toHaveAttribute('lang', 'cs');
    expect(anonymousSettingsReads).toBe(0);
    expect(writes).toEqual([]);
  });
}

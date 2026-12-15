import { expect, test } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import { bootstrapVpsAdminWindow, installHaveApiMock, setUiSettingsLocalStorage } from '../../fixtures';
import { expectNoDocumentHorizontalOverflow } from '../../helpers/horizontalOverflow';
import { clickShellControl } from '../../helpers/shellNavigation';

const message = 'Isolated preference synchronization failure; no real operation.';
const variants = [
  { language: 'cs', theme: 'dark', level: 1 },
  { language: 'en', theme: 'light', level: 1 },
  { language: 'cs', theme: 'light', level: 100 },
  { language: 'en', theme: 'dark', level: 100 },
] as const;
for (const { language, theme, level } of variants) {
  test(`@pr-smoke @pr-smoke-mobile preference sync errors remain readable ${language} ${theme} role${level}`, async ({
    page, hasTouch,
  }, info) => {
    const errors: string[] = [],
      writes: string[] = [];
    page.on('pageerror', (error) => errors.push(String(error)));
    page.on('request', (request) => {
      if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method())) writes.push(request.method());
    });
    await setUiSettingsLocalStorage(page, { language, theme });
    await bootstrapVpsAdminWindow(page, { sessionToken: 'TEST', webuiNext: { uiSettings: { persistence: 'server' } } });
    const user = {
      id: 1,
      login: 'preferences-layout',
      level,
      full_name: 'Synthetic profile',
      email: 'profile@example.test',
    };
    await installHaveApiMock(page, {
      user,
      handlers: {
        'GET users/1': () => ({ user }),
        'GET webui_user_settings': () => ({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({ status: false, message, response: null }),
        }),
      },
    });
    await page.goto((level === 1 ? '/app' : '/admin') + '/profile');
    const summary = page.getByTestId('profile.prefs.sync');
    const error = summary.getByText(message, { exact: true });
    await expect(error).toBeVisible();
    const measurements = [];
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await error.scrollIntoViewIfNeeded();
      const metrics = await error.evaluate((el) => {
        const style = getComputedStyle(el);
        let parent: Element | null = el,
          background = 'rgba(0, 0, 0, 0)';
        while (parent && background === 'rgba(0, 0, 0, 0)') {
          background = getComputedStyle(parent).backgroundColor;
          parent = parent.parentElement;
        }
        const luminance = (color: string) =>
          color
            .match(/[\d.]+/g)!
            .slice(0, 3)
            .map(Number)
            .map((value) => {
              const n = value / 255;
              return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
            })
            .reduce((sum, value, i) => sum + value * [0.2126, 0.7152, 0.0722][i]!, 0);
        const a = luminance(style.color),
          b = luminance(background),
          box = el.getBoundingClientRect();
        return {
          width: innerWidth,
          contrast: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
          weight: Number(style.fontWeight),
          marker: parseFloat(style.borderLeftWidth),
          left: box.left,
          right: box.right,
          color: style.color,
          background,
        };
      });
      measurements.push(metrics);
      expect(metrics.contrast).toBeGreaterThanOrEqual(4.5);
      expect(metrics.weight).toBeGreaterThanOrEqual(500);
      expect(metrics.marker).toBe(2);
      expect(metrics.left).toBeGreaterThanOrEqual(0);
      expect(metrics.right).toBeLessThanOrEqual(width);
      await expectNoDocumentHorizontalOverflow(page);
    }
    await page.getByTestId('profile.prefs.diagnostics').locator('summary').click();
    await expect(page.getByTestId('profile.prefs.retry_load')).toBeEnabled();
    const themeControl = page.getByRole('combobox', {
      name: language === 'cs' ? 'Vzhled v prohlížeči' : 'Browser theme',
    });
    await expect(themeControl).toHaveAccessibleDescription(
      language === 'cs' ? 'Nastavení vzhledu účtu není dostupné.' : 'The account theme is unavailable.',
    );
    await themeControl.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await expect(themeControl).toBeFocused();
    await expect(themeControl).toHaveValue(theme);
    await page.keyboard.press(theme === 'dark' ? 'ArrowUp' : 'ArrowDown');
    await expect(themeControl).toHaveValue(theme === 'dark' ? 'light' : 'dark');
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme === 'dark' ? 'light' : 'dark');
    await expect(error).toHaveText(message);
    await writeFile(info.outputPath('contrast.json'), JSON.stringify(measurements, null, 2));
    await error
      .locator('xpath=ancestor::div[@data-testid="profile.prefs.sync"]')
      .screenshot({ path: info.outputPath('preference-sync-error.png'), scale: 'css' });

    const html = page.locator('html');
    const profileReset = page.getByTestId('prefs.theme.account');
    const accountLabel = language === 'cs' ? 'Podle nastavení účtu' : 'Use account theme';
    await expect(profileReset).toHaveAccessibleName(accountLabel);
    await profileReset.focus();
    await page.keyboard.press('Enter');
    await expect(themeControl).toBeFocused();
    await expect(themeControl).toHaveValue('system');
    await expect(html).not.toHaveAttribute('data-theme');
    await expect(profileReset).toHaveCount(0);

    await themeControl.selectOption(theme);
    await clickShellControl(page, 'shell.user-menu-button', hasTouch);
    const menu = page.getByTestId('shell.interface-preferences');
    const menuReset = menu.getByRole('button', { name: accountLabel });
    await expect(menuReset).toHaveAttribute('aria-pressed', 'false');
    await expect(menuReset).toHaveAttribute('title', accountLabel);
    await menuReset.focus();
    await page.keyboard.press('Enter');
    await expect(menuReset).toHaveCount(0);
    await expect(page.getByTestId('shell.user-menu-button')).toBeFocused();
    await expect(html).not.toHaveAttribute('data-theme');
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('vpsadmin.uiSettings.v1')!).themeOverride)).toBeUndefined();
    await expect(error).toHaveText(message);
    expect(writes).toEqual([]);
    expect(errors).toEqual([]);
  });
}

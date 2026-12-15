import { expect, test } from '@playwright/test';
import { bootstrapVpsAdminWindow, installHaveApiMock, setUiSettingsLocalStorage } from '../../fixtures';

for (const actor of [{ mode: 'app', level: 1 }, { mode: 'app', level: 21 }, { mode: 'admin', level: 99 }] as const) {
  for (const language of ['cs', 'en'] as const) {
    test(`@pr-smoke @pr-smoke-mobile preference help sits under its label ${actor.mode}/${actor.level} ${language}`, async ({ page }) => {
      await bootstrapVpsAdminWindow(page, { sessionToken: 'SYNTHETIC_PREFERENCE_DESCRIPTION' });
      await setUiSettingsLocalStorage(page, { language, theme: language === 'cs' ? 'dark' : 'light' });
      const user = { id: 1, login: 'fixture', level: actor.level, email: 'member@example.test' };
      const writes: string[] = [];
      page.on('request', (request) => {
        if (new URL(request.url()).pathname.startsWith('/api/') && !['GET', 'HEAD', 'OPTIONS'].includes(request.method())) {
          writes.push(request.method());
        }
      });
      await installHaveApiMock(page, {
        user,
        handlers: {
          'GET users/1': () => ({ user }),
          'GET webui_user_settings': () => ({ webui_user_settings: [
            { id: 1, namespace: 'ui', key: 'theme', value: 'auto' },
          ] }),
        },
      });
      await page.goto(`/${actor.mode}/profile`);
      const themeLabel = language === 'cs' ? 'Výchozí vzhled' : 'Default theme';
      const languageLabel = language === 'cs' ? 'Jazyk' : 'Language';
      const theme = page.getByRole('combobox', { name: themeLabel, exact: true });
      const row = page.getByRole('group', { name: languageLabel, exact: true });
      const select = row.getByRole('combobox', { name: languageLabel, exact: true });
      await expect(theme).toHaveValue('system');
      await expect(select).toHaveAccessibleDescription(/.+/);
      await expect(theme).not.toHaveAttribute('aria-describedby');

      for (const width of [1440, 320]) {
        await page.setViewportSize({ width, height: 1000 });
        const geometry = await row.evaluate((element) => {
          const field = element.querySelector('select')!;
          const description = document.getElementById(element.getAttribute('aria-describedby')!)!;
          const label = document.getElementById(element.getAttribute('aria-labelledby')!)!;
          return {
            field: field.getBoundingClientRect().toJSON(),
            description: description.getBoundingClientRect().toJSON(),
            label: label.getBoundingClientRect().toJSON(),
            row: element.getBoundingClientRect().toJSON(),
            descriptionFits: description.scrollWidth <= description.clientWidth + 1,
          };
        });
        expect(geometry.description.top).toBeGreaterThanOrEqual(geometry.label.bottom);
        expect(geometry.description.left).toBe(geometry.label.left);
        expect(geometry.description.right).toBeLessThanOrEqual(geometry.row.right);
        expect(geometry.descriptionFits).toBe(true);
        if (width === 1440) {
          expect(geometry.description.right).toBeLessThan(geometry.field.left);
        } else {
          expect(geometry.field.top).toBeGreaterThanOrEqual(geometry.description.bottom);
          expect(geometry.field.left).toBe(geometry.label.left);
        }

        const themeField = (await theme.boundingBox())!;
        expect(themeField.x).toBe(geometry.field.left);
        expect(themeField.width).toBe(geometry.field.width);
        await select.focus();
        await page.keyboard.press('Tab');
        await page.keyboard.press('Shift+Tab');
        await expect(select).toBeFocused();
      }
      expect(writes).toEqual([]);
    });
  }
}

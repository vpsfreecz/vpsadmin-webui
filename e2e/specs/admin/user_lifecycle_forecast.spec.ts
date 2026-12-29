import { expect, test } from '@playwright/test';
import { bootstrapVpsAdminWindow, installHaveApiMock } from '../../fixtures';
import { setUiSettingsLocalStorage } from '../../fixtures/uiSettings';
import { expectNoDocumentHorizontalOverflow } from '../../helpers/horizontalOverflow';

for (const language of ['cs', 'en'] as const) {
  test(`@pr-smoke @pr-smoke-mobile member lifecycle forecast ${language}`, async ({ page }, info) => {
    await page.clock.setFixedTime(new Date('2026-12-28T12:00:00Z'));
    await bootstrapVpsAdminWindow(page, { webuiNext: { serverTimeZone: 'Europe/Prague' } });
    await setUiSettingsLocalStorage(page, { language, theme: 'dark' });
    const writes: string[] = [];
    await installHaveApiMock(page, {
      user: { id: 1, login: 'admin', level: 100 },
      handlers: {
        'GET users/42': () => ({
          user: {
            id: 42,
            login: 'fixture-member',
            level: 1,
            object_state: 'active',
            created_at: '2020-10-15T11:40:16Z',
            expiration_date: '2026-11-30T00:00:00Z',
            remind_after_date: '2027-01-31T12:00:00Z',
            full_name: 'Synthetic member',
          },
        }),
        'GET users': () => ({ users: [] }),
      },
    });
    page.on('request', (request) => {
      if (new URL(request.url()).pathname.startsWith('/api/') && !['GET', 'HEAD', 'OPTIONS'].includes(request.method()))
        writes.push(request.method());
    });
    await page.goto('/admin/users/42');
    const forecast = page.getByTestId('admin.user.lifecycle.forecast');
    await expect(forecast).toContainText(
      language === 'cs' ? 'Očekávané pozastavení účtu' : 'Expected account suspension'
    );
    await expect(forecast.getByTestId('admin.user.lifecycle.forecast.date')).toContainText(
      language === 'cs' ? '30. 12. 2026' : '12/30/2026'
    );
    await expect(forecast).toContainText('Europe/Prague');
    await expect(forecast.locator(':scope > div')).toHaveCount(2);
    await expect(forecast).not.toContainText(language === 'cs' ? 'Lhůta:' : 'Eligibility deadline:');
    await expect(forecast).not.toContainText(language === 'cs' ? 'Expirace +' : 'Expiration +');
    await expect(forecast).not.toContainText(
      language === 'cs' ? 'Odhad podle výchozího rozvrhu' : 'Estimate using the default backend schedule'
    );
    await expect(forecast).not.toContainText(language === 'cs' ? 'Text důvodu' : 'The reason text');
    await expect(page.getByTestId('admin.user.lifecycle.save')).toBeDisabled();
    await expect(page.getByTestId('admin.user.lifecycle.expiration')).toHaveAttribute(
      'aria-describedby',
      'admin-user-expiration-forecast'
    );
    await forecast.scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath('member-lifecycle-active.png'), fullPage: false });
    await page.getByTestId('admin.user.lifecycle.state').selectOption('suspended');
    await expect(forecast).toContainText(
      language === 'cs' ? 'Očekávaná deaktivace (soft_delete)' : 'Expected deactivation (soft_delete)'
    );
    await expect(forecast).toContainText(language === 'cs' ? 'Náhled neuložených změn' : 'Unsaved preview');
    await page.getByTestId('admin.user.lifecycle.reason').fill('Different reason');
    const expected = await forecast.getByTestId('admin.user.lifecycle.forecast.date').innerText();
    await page.getByTestId('admin.user.lifecycle.remind_after').fill('2028-01-01T12:00');
    await expect(forecast.getByTestId('admin.user.lifecycle.forecast.date')).toHaveText(expected);
    await page.getByTestId('admin.user.lifecycle.state').selectOption('soft_delete');
    await page.getByTestId('admin.user.lifecycle.expiration').fill('2027-01-15 12:00:00');
    await expect(forecast).toContainText(
      language === 'cs' ? 'Lhůta pro trvalé odstranění (hard_delete)' : 'Eligible for permanent removal (hard_delete)'
    );
    await expect(forecast).toContainText(language === 'cs' ? 'nemá zapnuté automatické' : 'does not enable automatic');
    await forecast.scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath('member-lifecycle-soft-delete.png'), fullPage: false });
    await page.getByTestId('admin.user.lifecycle.expiration').fill('invalid');
    await expect(forecast.getByTestId('admin.user.lifecycle.forecast.date')).toHaveCount(0);
    await page.getByTestId('admin.user.lifecycle.expiration').fill('');
    await expect(forecast).toContainText(
      language === 'cs' ? 'Bez expirace' : 'No automatic transition without an expiration'
    );
    await page.getByTestId('admin.user.lifecycle.state').selectOption('hard_delete');
    await expect(forecast).toContainText(language === 'cs' ? 'Žádný další automatický' : 'No further automatic');
    await expectNoDocumentHorizontalOverflow(page);
    expect(writes).toEqual([]);
  });
}

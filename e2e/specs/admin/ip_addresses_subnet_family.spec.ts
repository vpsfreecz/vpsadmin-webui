import { expect, test } from '@playwright/test';
import { bootstrapVpsAdminWindow, installHaveApiMock, setUiSettingsLocalStorage } from '../../fixtures';

for (const language of ['en', 'cs'] as const) {
  test(`subnet family and free-unowned filters preserve their exact scope (${language})`, async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(String(error)));
    await bootstrapVpsAdminWindow(page, { sessionToken: 'TEST' });
    await setUiSettingsLocalStorage(page, { language });
    const networks = [
      { id: 41, label: 'Praha IPv4', address: '192.0.2.0', prefix: 24, ip_version: 4, purpose: 'vps' },
      { id: 61, label: 'Praha IPv6', address: '2001:db8::', prefix: 64, ip_version: 6, purpose: 'vps' },
      { id: 99, label: 'Unknown family', address: '198.51.100.0', prefix: 24, purpose: 'vps' },
    ];
    const requests: URLSearchParams[] = [];
    await installHaveApiMock(page, {
      user: { id: 1, login: 'admin', level: 100 },
      handlers: {
        'GET locations': () => ({ locations: [
          { id: 8, label: 'Praha', environment: { id: 1, label: 'production' } },
          { id: 9, label: 'Brno', environment: { id: 1, label: 'production' } },
        ] }),
        'GET networks': (ctx) => {
          expect(ctx.searchParams.get('network[purpose]')).toBe('vps');
          expect(ctx.searchParams.has('network[ip_version]')).toBe(false);
          const brno = ctx.searchParams.get('network[location]') === '9';
          return { networks: brno ? [{ ...networks[0], id: 42, label: 'Brno IPv4' }] : networks };
        },
        'GET networks/41': () => ({ network: networks[0] }),
        'GET ip_addresses': (ctx) => {
          requests.push(new URLSearchParams(ctx.searchParams));
          const base = { addr: '192.0.2.1', prefix: 32, user: null, vps: null, network_interface: null };
          return { ip_addresses: [
            { ...base, id: 101 },
            { ...base, id: 102, user: { id: 7, login: 'owner' } },
            { ...base, id: 103, network_interface: { id: 12, name: 'eth0' } },
            { ...base, id: 104, user: undefined },
          ] };
        },
      },
    });
    await page.goto('/admin/ip-addresses?location=8&version=4&occupancy=any');
    const input = page.getByTestId('admin.ip_addresses.quick.subnet');
    const version = page.getByTestId('admin.ip_addresses.quick.version');
    const selectVersion = async (value: '' | '4' | '6') => {
      await version.selectOption(value);
      const chip = page.getByTestId('admin.ip_addresses.chip.version');
      if (value) await expect(chip).toHaveText(`IPv${value}`);
      else await expect(chip).toHaveCount(0);
    };
    await input.click();
    await expect(page.getByTestId('admin.ip_addresses.quick.subnet.opt.41')).toBeVisible();
    await expect(page.getByTestId('admin.ip_addresses.quick.subnet.opt.61')).toHaveCount(0);
    await expect(page.getByTestId('admin.ip_addresses.quick.subnet.opt.99')).toHaveCount(0);
    await selectVersion('6');
    await input.click();
    await expect(page.getByTestId('admin.ip_addresses.quick.subnet.opt.61')).toBeVisible();
    await expect(page.getByTestId('admin.ip_addresses.quick.subnet.opt.41')).toHaveCount(0);
    await selectVersion('');
    await input.click();
    await expect(page.getByTestId('admin.ip_addresses.quick.subnet.opt.41')).toBeVisible();
    await expect(page.getByTestId('admin.ip_addresses.quick.subnet.opt.61')).toBeVisible();
    await selectVersion('4');
    await input.click();
    await page.getByTestId('admin.ip_addresses.quick.subnet.opt.41').click();
    await expect(page).toHaveURL(/network=41/);
    await selectVersion('6');
    await expect(page).not.toHaveURL(/network=/);
    await selectVersion('4');
    await page.getByRole('button', { name: language === 'cs' ? 'Pokročilé filtry' : 'Advanced filters', exact: true }).click();
    const drawer = page.getByTestId('admin.ip_addresses.advanced.drawer');
    await drawer.getByTestId('admin.ip_addresses.advanced.network').click();
    await expect(page.getByTestId('admin.ip_addresses.advanced.network.opt.41')).toBeVisible();
    await expect(page.getByTestId('admin.ip_addresses.advanced.network.opt.61')).toHaveCount(0);
    await drawer.getByRole('button', { name: language === 'cs' ? 'Zavřít' : 'Close', exact: true }).click();
    await expect(drawer).not.toBeVisible();
    await page.getByTestId('admin.ip_addresses.quick.environment').selectOption('9');
    await expect(page.getByTestId('admin.ip_addresses.chip.location')).toHaveText('location:#9');
    await input.click();
    await expect(page.getByTestId('admin.ip_addresses.quick.subnet.opt.42')).toBeVisible();
    await expect(page.getByTestId('admin.ip_addresses.quick.subnet.opt.41')).toHaveCount(0);
    await page.getByTestId('admin.ip_addresses.quick.environment').selectOption('8');
    await expect(page.getByTestId('admin.ip_addresses.chip.location')).toHaveText('location:#8');
    await page.getByTestId('admin.ip_addresses.quick.shortcut.free_unowned').click();
    await expect(page).toHaveURL(/unowned=1/);
    await expect.poll(() => requests.at(-1)?.get('ip_address[assigned_to_interface]')).toBe('false');
    expect(requests.at(-1)?.has('ip_address[user]')).toBe(true);
    expect(requests.at(-1)?.get('ip_address[user]')).toBe('');
    expect(requests.at(-1)?.get('ip_address[location]')).toBe('8');
    expect(requests.at(-1)?.get('ip_address[version]')).toBe('4');
    const mobile = testInfo.project.name.startsWith('mobile-');
    const row = mobile ? 'card' : 'row';
    await expect(page.getByTestId(`admin.ip_addresses.${row}.101`)).toBeVisible();
    for (const id of [102, 103, 104]) await expect(page.getByTestId(`admin.ip_addresses.${row}.${id}`)).toHaveCount(0);
    await expect(page.getByTestId('admin.ip_addresses.chip.unowned')).toContainText(language === 'cs' ? 'Bez vlastníka' : 'Unowned');
    await page.reload();
    await expect(page.getByTestId(`admin.ip_addresses.${row}.101`)).toBeVisible();
    await expect(page.getByTestId('admin.ip_addresses.quick.shortcut.free_unowned')).toHaveText(language === 'cs' ? 'Volné a bez vlastníka' : 'Free and unowned');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect(errors).toEqual([]);
    await page.getByTestId('admin.ip_addresses.quick.shortcut.free_unowned').scrollIntoViewIfNeeded();
    await page.screenshot({ path: testInfo.outputPath(`network-filters-${language}.png`), fullPage: false, scale: 'css' });
  });
}

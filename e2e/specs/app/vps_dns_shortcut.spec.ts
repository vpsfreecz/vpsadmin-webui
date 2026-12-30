import { expect, test, type Page } from '@playwright/test';
import { bootstrapVpsAdminWindow, installHaveApiMock, setUiSettingsLocalStorage } from '../../fixtures';

async function setup(
  page: Page,
  language: 'cs' | 'en',
  level: number,
  longResolver = false,
  options: { missingCurrent?: boolean; rejectInventory?: boolean } = {}
) {
  await bootstrapVpsAdminWindow(page, { sessionToken: 'TEST' });
  await setUiSettingsLocalStorage(page, { language, theme: longResolver && language === 'en' ? 'light' : 'dark' });
  let resolverId = 3;
  let cpu = 2;
  const writes: unknown[] = [];
  const dnsRequests: URLSearchParams[] = [];
  const resolver = (id: number) => ({
    id,
    label:
      id === 8
        ? 'Foreign DNS'
        : id === 3
          ? 'Default DNS'
          : longResolver
            ? 'Dlouhý český název ověřovacího DNS resolveru'
            : 'Alternate DNS',
    is_universal: id === 4,
    location: id === 4 ? null : id === 8 ? { id: 2, label: 'Brno' } : { id: 1, label: 'Praha' },
    ip_addr: id === 3 ? '192.0.2.53' : longResolver ? '2001:db8:1234:5678:90ab:cdef:1234:5678' : '198.51.100.53',
  });
  await installHaveApiMock(page, {
    user: { id: 53, login: 'sample-member', level },
    handlers: {
      'GET users/53/cluster_resources': () => ({
        cluster_resources: ['cpu', 'memory', 'diskspace', 'swap'].map((name, i) => ({
          id: i + 1,
          cluster_resource: { id: i + 1, name },
          environment: { id: 1 },
          value: 1048576,
          free: 1048576,
        })),
      }),
      'GET vpses/123': () => ({
        vps: {
          id: 123,
          hostname: 'sample.example',
          user: { id: 53, login: 'sample-member' },
          object_state: 'active',
          is_running: true,
          cpu,
          memory: 2048,
          swap: 0,
          manage_hostname: true,
          dns_resolver: resolver(resolverId),
          node: { id: 1, location: { id: 1, label: 'Praha', environment: { id: 1 } } },
        },
      }),
      'GET transaction_chains': () => ({ transaction_chains: [] }),
      'GET ip_addresses': () => ({ ip_addresses: [] }),
      'GET dns_resolvers': ({ searchParams }) => {
        dnsRequests.push(new URLSearchParams(searchParams));
        if (options.rejectInventory)
          return { status: false, message: 'Resolver inventory unavailable', response: null };
        const vpsId = searchParams.get('dns_resolver[vps]');
        // Reproduce API Index: global reads expose all locations; scoped reads do not.
        const ids = vpsId === '123' ? (options.missingCurrent ? [4] : [3, 4]) : vpsId === '124' ? [8, 4] : [3, 4, 8];
        return { dns_resolvers: ids.map(resolver) };
      },
      'GET vpses/124': () => ({
        vps: {
          id: 124,
          hostname: 'other.example',
          user: { id: 53, login: 'sample-member' },
          object_state: 'active',
          is_running: true,
          cpu: 2,
          memory: 2048,
          swap: 0,
          manage_hostname: true,
          dns_resolver: resolver(8),
          node: { id: 2, location: { id: 2, label: 'Brno', environment: { id: 1 } } },
        },
      }),
      'GET user_namespace_maps': () => ({ user_namespace_maps: [] }),
      'PUT vpses/123': (ctx) => {
        const payload = ctx.request.postDataJSON() as { vps: { dns_resolver?: number; cpu?: number } };
        writes.push(payload);
        cpu = payload.vps.cpu ?? cpu;
        resolverId = payload.vps.dns_resolver ?? resolverId;
        return { vps: {}, _meta: { action_state_id: 801 } };
      },
      'GET action_states/801': () => ({
        action_state: { id: 801, finished: true, status: true, current: 1, total: 1 },
      }),
    },
  });
  return { writes, dnsRequests };
}

for (const language of ['cs', 'en'] as const) {
  for (const mode of ['member', 'admin'] as const) {
    test(`@pr-smoke @pr-smoke-mobile ${language} ${mode} opens DNS from the top menu and saves only the resolver`, async ({
      page,
    }, info) => {
      const { writes } = await setup(page, language, mode === 'admin' ? 100 : 1);
      const base = mode === 'admin' ? '/admin' : '/app';
      await page.goto(`${base}/vps/123${mode === 'admin' ? '?user=53' : ''}`);
      const menu = page.getByTestId('vps.actions.menu');
      const label = language === 'cs' ? 'DNS servery' : 'DNS servers';
      await expect(menu.locator('optgroup').first().locator('option').first()).toHaveText(label);
      await menu.selectOption({ label });
      await expect(page).toHaveURL(/\/config\?/);
      expect(new URL(page.url()).searchParams.get('section')).toBe('dns');
      if (mode === 'admin') expect(new URL(page.url()).searchParams.get('user')).toBe('53');
      const section = page.getByTestId('vps.config.dns');
      const selector = page.getByTestId('vps.config.dns.resolver');
      await expect(selector).toHaveValue('3');
      await expect(page.getByTestId('vps.config.advanced')).not.toHaveAttribute('open', '');
      await expect(section).toBeFocused();
      const box = await section.boundingBox();
      expect(box?.y).toBeGreaterThanOrEqual(0);
      expect(box!.y).toBeLessThan((page.viewportSize()?.height ?? 720) / 2);
      expect(writes).toEqual([]);
      await page.screenshot({ path: info.outputPath('dns-settings.png'), scale: 'css' });
      await selector.selectOption('4');
      await page.getByTestId('vps.config.dns.save').click();
      const confirm = page.getByTestId('vps.config.confirm');
      await expect(confirm).toContainText('Alternate DNS');
      expect(writes).toEqual([]);
      await page.getByTestId('vps.config.confirm.confirm').click();
      await expect(confirm).toBeHidden();
      expect(writes).toEqual([{ vps: { dns_resolver: 4 } }]);
      await page.reload();
      await expect(selector).toHaveValue('4');
      const advanced = page.getByTestId('vps.config.advanced');
      await advanced.locator('summary').click();
      await advanced.locator('summary').click();
      await expect(selector).toBeVisible();
      await menu.selectOption({ label });
      await expect(selector).toBeVisible();
      await expect(section).toBeFocused();
      expect(writes).toHaveLength(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });
  }
}

test('@pr-smoke @pr-smoke-mobile opening DNS keeps other unsaved configuration changes in the common review', async ({
  page,
}) => {
  const { writes } = await setup(page, 'en', 1);
  await page.goto('/app/vps/123/config?section=resources');
  await page.getByLabel('CPU', { exact: true }).fill('4');
  await page.getByTestId('vps.actions.menu').selectOption({ label: 'DNS servers' });
  await expect(page.getByLabel('CPU', { exact: true })).toHaveValue('4');
  await page.getByTestId('vps.config.dns.resolver').selectOption('4');
  await expect(page.getByTestId('vps.config.dns.save')).toHaveText('Save (2)');
  await page.getByTestId('vps.config.dns.save').click();
  await expect(page.getByTestId('vps.config.confirm')).toContainText('CPU');
  await expect(page.getByTestId('vps.config.confirm')).toContainText('Alternate DNS');
  await page.getByTestId('vps.config.confirm.cancel').click();
  expect(writes).toEqual([]);
});

test('@pr-smoke @pr-smoke-mobile support can find DNS settings but retains read-only permissions', async ({ page }) => {
  const { writes, dnsRequests } = await setup(page, 'en', 21);
  await page.goto('/admin/vps/123');
  await page.getByTestId('vps.actions.menu').selectOption({ label: 'DNS servers' });
  await expect(page.getByTestId('vps.config.dns.resolver')).toHaveValue('3');
  await expect(page.getByTestId('vps.config.dns.resolver')).toBeDisabled();
  await expect(page.getByTestId('vps.config.dns.save')).toBeDisabled();
  expect(dnsRequests).toEqual([]);
  expect(writes).toEqual([]);
});

for (const language of ['cs', 'en'] as const) {
  test(`@pr-smoke @pr-smoke-mobile ${language} contains full long resolver values in both review surfaces`, async ({
    page,
  }, info) => {
    const { writes } = await setup(page, language, 1, true);
    await page.setViewportSize(
      info.project.name.startsWith('mobile') ? { width: 390, height: 844 } : { width: 1440, height: 1000 }
    );
    await page.goto('/app/vps/123/config?section=dns');
    const selector = page.getByTestId('vps.config.dns.resolver');
    await selector.selectOption('4');
    const review = page.getByTestId('vps.config.diff.dns_resolver');
    const ip = '2001:db8:1234:5678:90ab:cdef:1234:5678';
    await expect(review).toContainText(ip);
    await page.setViewportSize({ width: 320, height: 750 });
    await review.scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    const value = review.getByText(new RegExp(ip));
    expect(await value.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await page.getByTestId('vps.config.dns.save').click();
    const confirm = page.getByTestId('vps.config.confirm');
    const confirmedValue = confirm.getByTestId('vps.config.diff.dns_resolver').getByText(new RegExp(ip));
    await expect(confirmedValue).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    expect(await confirmedValue.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath(`config-long-resolver-${language}.png`), scale: 'css' });
    await page.getByTestId('vps.config.confirm.cancel').click();
    await expect(selector).toHaveValue('4');
    expect(writes).toEqual([]);
  });
}

for (const mode of ['member', 'admin'] as const) {
  test(`@pr-smoke @pr-smoke-mobile ${mode} DNS resolver choices use VPS eligibility instead of the global catalog`, async ({
    page,
  }, info) => {
    const { writes, dnsRequests } = await setup(page, 'en', mode === 'admin' ? 100 : 1);
    await page.goto(`${mode === 'admin' ? '/admin' : '/app'}/vps/123/config?section=dns`);
    const selector = page.getByTestId('vps.config.dns.resolver');
    await expect(selector.locator('option[value="4"]')).toHaveJSProperty('disabled', false);
    await expect(selector.locator('option[value="3"]')).toHaveJSProperty('disabled', false);
    await expect(selector.locator('option[value="8"]')).toHaveCount(0);
    expect(dnsRequests.length).toBeGreaterThan(0);
    expect(
      dnsRequests.every(
        (params) => params.get('dns_resolver[vps]') === '123' && params.get('dns_resolver[limit]') === '250'
      )
    ).toBe(true);
    await info.attach('resolver-scope', {
      body: JSON.stringify(dnsRequests.map((params) => Object.fromEntries(params))),
      contentType: 'application/json',
    });
    await selector.selectOption('4');
    await page.getByTestId('vps.config.dns.save').click();
    expect(writes).toEqual([]);
    await page.getByTestId('vps.config.confirm.confirm').click();
    await expect(page.getByTestId('vps.config.confirm')).toBeHidden();
    expect(writes).toEqual([{ vps: { dns_resolver: 4 } }]);
  });
}

test('@pr-smoke @pr-smoke-mobile DNS resolver cache follows another VPS without reloading the application', async ({
  page,
}) => {
  const { dnsRequests, writes } = await setup(page, 'en', 1);
  await page.goto('/app/vps/123/config?section=dns');
  const selector = page.getByTestId('vps.config.dns.resolver');
  await expect(selector.locator('option[value="3"]')).toHaveJSProperty('disabled', false);
  await page.evaluate(() => {
    window.history.pushState(null, '', '/app/vps/124/config?section=dns');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await expect(page).toHaveURL(/vps\/124\/config/);
  await expect(selector).toHaveValue('8');
  await expect(selector.locator('option[value="8"]')).toHaveJSProperty('disabled', false);
  await expect(selector.locator('option[value="4"]')).toHaveJSProperty('disabled', false);
  await expect(selector.locator('option[value="3"]')).toHaveCount(0);
  expect(dnsRequests.some((params) => params.get('dns_resolver[vps]') === '124')).toBe(true);
  expect(dnsRequests.every((params) => ['123', '124'].includes(params.get('dns_resolver[vps]') ?? ''))).toBe(true);
  expect(writes).toEqual([]);
});

test('@pr-smoke @pr-smoke-mobile unavailable current DNS resolver stays visible without becoming a selectable destination', async ({
  page,
}) => {
  const { writes } = await setup(page, 'en', 1, false, { missingCurrent: true });
  await page.goto('/app/vps/123/config?section=dns');
  const selector = page.getByTestId('vps.config.dns.resolver');
  await expect(selector.locator('option[value="4"]')).toHaveJSProperty('disabled', false);
  await expect(selector).toHaveValue('3');
  await expect(selector.locator('option[value="3"]')).toHaveJSProperty('disabled', true);
  await page.getByLabel('CPU', { exact: true }).fill('4');
  await page.getByTestId('vps.config.dns.save').click();
  await page.getByTestId('vps.config.confirm.confirm').click();
  await expect(page.getByTestId('vps.config.confirm')).toBeHidden();
  expect(writes).toEqual([{ vps: { cpu: 4 } }]);
  await selector.selectOption('4');
  await selector.focus();
  await selector.press('ArrowDown');
  await expect(selector).toHaveValue('4');
  await expect(selector.locator('option[value="3"]')).toHaveJSProperty('disabled', true);
});

test('@pr-smoke @pr-smoke-mobile failed scoped DNS inventory does not fall back to global choices or discard the draft', async ({
  page,
}) => {
  const { writes, dnsRequests } = await setup(page, 'en', 1, false, { rejectInventory: true });
  await page.goto('/app/vps/123/config?section=dns');
  await page.getByLabel('CPU', { exact: true }).fill('4');
  await expect(page.getByText('Resolver inventory unavailable', { exact: false }).first()).toBeVisible();
  const selector = page.getByTestId('vps.config.dns.resolver');
  await expect(selector).toHaveCount(0);
  await expect(page.getByLabel('CPU', { exact: true })).toHaveValue('4');
  expect(dnsRequests.length).toBeGreaterThan(0);
  expect(dnsRequests.every((params) => params.get('dns_resolver[vps]') === '123')).toBe(true);
  expect(writes).toEqual([]);
});

import { expect, test, type Page } from '@playwright/test';
import { bootstrapVpsAdminWindow, installHaveApiMock, jsonFulfill, setUiSettingsLocalStorage } from '../../fixtures';

// Real React routes with isolated API responses; no production account or VPS.
async function setup(page: Page, options: { level?: number; allocation?: number; used?: number; fail?: boolean; language?: 'cs' | 'en' } = {}) {
  await bootstrapVpsAdminWindow(page, { sessionToken: 'TEST' });
  await setUiSettingsLocalStorage(page, { language: options.language ?? 'en' });
  const state = { fail: options.fail ?? false, allocation: options.allocation ?? 0, writes: [] as Record<string, unknown>[], queries: [] as string[] };
  const template = { id: 6, label: 'Debian', enabled: true };
  await installHaveApiMock(page, {
    user: { id: 42, login: 'example-member', level: options.level ?? 1 },
    handlers: {
      'GET vpses/123': () => ({ vps: { id: 123, hostname: 'example.test', object_state: 'active', is_running: true,
        cpu: 2, memory: 2048, swap: options.used ?? 0, used_swap: options.used ?? 0, diskspace: 20480,
        user: { id: 42, login: 'example-member' }, node: { id: 1, location: { id: 2, environment: { id: 1 } } } } }),
      'GET users/42/cluster_resources': ctx => {
        state.queries.push(ctx.url.href);
        if (state.fail) return jsonFulfill({ status: false, message: 'Fixture allocation read failed', response: null }, 503);
        return { cluster_resources: ['cpu', 'memory', 'diskspace', 'swap'].map((name, i) => ({
          id: i + 1, cluster_resource: { id: i + 1, name, min: 0, max: 1048576, stepsize: 1 },
          environment: { id: 1 }, value: name === 'swap' ? state.allocation : 1048576, free: 0,
        })) };
      },
      'GET locations': () => ({ locations: [{ id: 2, label: 'Test location', environment: { id: 1 } }] }),
      'GET os_templates': () => ({ os_templates: [template] }),
      'GET os_templates/6': () => ({ os_template: template }),
      'GET default_object_cluster_resources': () => ({ default_object_cluster_resources: [{ id: 1, cluster_resource: { id: 4, name: 'swap' }, value: 4096 }] }),
      'GET dns_resolvers': () => ({ dns_resolvers: [] }),
      'GET user_namespace_maps': () => ({ user_namespace_maps: [] }),
      'GET transaction_chains': () => ({ transaction_chains: [] }),
      'GET ip_addresses': () => ({ ip_addresses: [] }),
      'PUT vpses/123': ctx => { state.writes.push(ctx.json as Record<string, unknown>); return { vps: {}, _meta: { action_state_id: 902 } }; },
      'POST vpses': ctx => { state.writes.push(ctx.json as Record<string, unknown>); return { vps: { id: 123 }, _meta: { action_state_id: 902 } }; },
      'GET action_states/902': () => ({ action_state: { id: 902, finished: true, status: true, current: 1, total: 1 } }),
    },
  });
  return state;
}

test.describe('@pr-smoke @pr-smoke-mobile VPS swap visibility matches PHP', () => {
  for (const language of ['en', 'cs'] as const) {
    test(`member with zero quota has no swap control or write, ${language}`, async ({ page }, testInfo) => {
      const state = await setup(page, { language });
      await page.goto('/app/vps/123/config?section=resources');
      const memory = page.getByRole('spinbutton', { name: language === 'cs' ? /^Paměť/ : /^Memory/ });
      await expect(memory).toBeVisible();
      await expect(page.getByRole('spinbutton', { name: /^Swap/ })).toHaveCount(0);
      expect(state.queries.some(url => new URL(url).searchParams.get('cluster_resource[environment]') === '1')).toBe(true);
      await memory.fill('4096');
      await page.getByTestId('vps.config.header.save').click();
      await page.getByTestId('vps.config.confirm.confirm').click();
      await expect.poll(() => state.writes.length).toBe(1);
      expect(state.writes[0]).toEqual({ vps: { memory: 4096 } });
      await page.getByTestId('vps.resources.workspace').screenshot({ path: testInfo.outputPath(`member-zero-${language}.png`) });
    });
  }

  test('positive allocation remains editable when free capacity is zero', async ({ page }, testInfo) => {
    const state = await setup(page, { allocation: 1024, used: 512 });
    await page.goto('/app/vps/123/config');
    const swap = page.getByRole('spinbutton', { name: /^Swap/ });
    await expect(swap).toHaveValue('512');
    await swap.fill('256');
    await page.getByTestId('vps.config.header.save').click();
    await page.getByTestId('vps.config.confirm.confirm').click();
    await expect.poll(() => state.writes.length).toBe(1);
    expect(state.writes[0]).toEqual({ vps: { swap: 256 } });
    await page.getByTestId('vps.resources.workspace').screenshot({ path: testInfo.outputPath('member-allocated.png') });
  });

  test('administrator keeps swap at zero allocation without a quota lookup', async ({ page }, testInfo) => {
    const state = await setup(page, { level: 99 });
    await page.goto('/admin/vps/123/config');
    const swap = page.getByRole('spinbutton', { name: /^Swap/ });
    await expect(swap).toBeVisible();
    await swap.fill('1024');
    await page.getByTestId('vps.config.header.save').click();
    await page.getByTestId('vps.config.confirm.confirm').click();
    await expect.poll(() => state.writes.length).toBe(1);
    expect(state.writes[0]).toEqual({ vps: { swap: 1024 } });
    expect(state.queries).toEqual([]);
    await page.getByTestId('vps.resources.workspace').screenshot({ path: testInfo.outputPath('admin-zero.png') });
  });

  test('support viewing another account does not gain administrator fields', async ({ page }) => {
    const state = await setup(page, { level: 21 });
    await page.goto('/admin/vps/123/config');
    await expect(page.getByTestId('vps.config.title')).toBeVisible();
    await expect(page.getByRole('spinbutton', { name: /^Swap/ })).toHaveCount(0);
    await expect(page.getByTestId('vps.config.admin_override')).toHaveCount(0);
    expect(state.writes).toEqual([]);
  });

  test('failed allocation reads hide editable resources and expose recovery', async ({ page }) => {
    const state = await setup(page, { fail: true, allocation: 1024 });
    await page.goto('/app/vps/123/config');
    await expect(page.getByText('Resource limits could not be verified.', { exact: false })).toBeVisible();
    await expect(page.getByRole('spinbutton', { name: /^Swap/ })).toHaveCount(0);
    state.fail = false;
    await page.getByRole('button', { name: 'Retry', exact: true }).click();
    await expect(page.getByRole('spinbutton', { name: /^Swap/ })).toBeVisible();
    expect(state.writes).toEqual([]);
  });

  test('creation omits a hidden swap even after a default and performance preset', async ({ page }) => {
    const state = await setup(page);
    await page.goto('/app/vps/new');
    await page.getByTestId('vps.create.location').selectOption('2');
    await page.getByTestId('vps.create.os_template').selectOption('6');
    await expect(page.getByTestId('vps.create.cpu')).toBeVisible();
    await expect(page.getByTestId('vps.create.swap')).toHaveCount(0);
    await page.getByTestId('vps.create.preset.performance').click();
    await expect(page.getByTestId('vps.create.review')).not.toContainText(/swap/i);
    await page.getByTestId('vps.create.submit').click();
    await expect.poll(() => state.writes.length).toBe(1);
    expect(state.writes[0]).toMatchObject({ vps: { cpu: 16, memory: 16384 } });
    expect((state.writes[0] as { vps: object }).vps).not.toHaveProperty('swap');
  });
});

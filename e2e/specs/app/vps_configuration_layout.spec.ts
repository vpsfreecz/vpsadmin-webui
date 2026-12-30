import { expect, test, type Page } from '@playwright/test';
import { bootstrapVpsAdminWindow, installHaveApiMock, setUiSettingsLocalStorage } from '../../fixtures';

async function setup(page: Page, options: { level?: number; language?: 'cs' | 'en' } = {}) {
  const language = options.language ?? 'en';
  await bootstrapVpsAdminWindow(page, { sessionToken: 'SYNTHETIC_CONFIG' });
  await setUiSettingsLocalStorage(page, { language, theme: 'dark' });
  const owner = { id: 42, login: 'sample-member', level: 1 };
  const state = {
    vps: {
      id: 123,
      hostname: 'server.example',
      user: owner,
      object_state: 'active',
      is_running: true,
      manage_hostname: true,
      cpu: 2,
      memory: 2048,
      swap: 0,
      cpu_limit: 100,
      cgroup_version: 'cgroup_any',
      map_mode: 'native',
      allow_admin_modifications: true,
      user_namespace_map: { id: 22, name: 'Default map' },
      dns_resolver: { id: 3, label: 'Default DNS', ip_addr: '192.0.2.53' },
      node: {
        id: 1,
        domain_name: 'node1.example',
        location: { id: 1, label: 'Praha', environment: { id: 1, label: 'Production' } },
      },
    },
    writes: [] as unknown[],
  };
  await installHaveApiMock(page, {
    user: { ...owner, level: options.level ?? 1 },
    handlers: {
      'GET vpses/123': () => ({ vps: state.vps }),
      'GET ip_addresses': () => ({ ip_addresses: [] }),
      'GET transaction_chains': () => ({ transaction_chains: [] }),
      'GET dns_resolvers': () => ({
        dns_resolvers: [
          { id: 3, label: 'Default DNS', ip_addr: '192.0.2.53' },
          { id: 4, label: 'Alternate DNS', ip_addr: '198.51.100.53' },
        ],
      }),
      'GET user_namespace_maps': () => ({ user_namespace_maps: [{ id: 22, name: 'Default map' }] }),
      'GET users/42/cluster_resources': () => ({
        cluster_resources: ['cpu', 'memory', 'swap', 'diskspace'].map((name, i) => ({
          id: i + 1,
          cluster_resource: { id: i + 1, name },
          environment: { id: 1 },
          value: 1048576,
          free: 1048576,
        })),
      }),
      'PUT vpses/123': (ctx) => {
        state.writes.push(ctx.json);
        Object.assign(state.vps, (ctx.json as { vps: object }).vps);
        return { vps: {}, _meta: { action_state_id: 902 } };
      },
      'GET action_states/902': () => ({
        action_state: { id: 902, finished: true, status: true, current: 1, total: 1 },
      }),
    },
  });
  return state;
}

async function visibleSave(page: Page) {
  const button = page.getByTestId('vps.config.header.save');
  const box = await button.boundingBox();
  expect(box).not.toBeNull();
  const viewport = page.viewportSize()!;
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height);
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width);
  expect(box!.height).toBeGreaterThanOrEqual(44);
  expect(
    await button.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    })
  ).toBe(true);
  return button;
}

test.describe('@pr-smoke @pr-smoke-mobile VPS configuration layout', () => {
  for (const language of ['cs', 'en'] as const) {
    test(`named common settings and collapsed advanced controls (${language})`, async ({ page }, info) => {
      const state = await setup(page, { language });
      if (info.project.name.startsWith('mobile')) await page.setViewportSize({ width: 320, height: 780 });
      await page.goto('/app/vps/123/config');
      await expect(page.getByRole('heading', { name: 'Hostname', exact: true })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'DNS resolver', exact: true })).toBeVisible();
      const advanced = page.getByTestId('vps.config.advanced');
      await expect(advanced).not.toHaveAttribute('open', '');
      const cgroupLabel = advanced.getByText(language === 'cs' ? 'Verze cgroup' : 'Cgroup version', { exact: true });
      await expect(cgroupLabel).toHaveCount(1);
      await expect(cgroupLabel).toBeHidden();
      expect(state.writes).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.screenshot({ path: info.outputPath(`configuration-${language}.png`), fullPage: true, scale: 'css' });
    });
  }

  for (const mode of ['member', 'admin'] as const) {
    test(`bottom edits keep a visible shared save and exact review (${mode})`, async ({ page }, info) => {
      const state = await setup(page, { level: mode === 'admin' ? 99 : 1 });
      if (info.project.name.startsWith('mobile')) await page.setViewportSize({ width: 320, height: 780 });
      await page.goto(`/${mode === 'admin' ? 'admin' : 'app'}/vps/123/config`);
      await page.getByRole('spinbutton', { name: 'CPU', exact: true }).fill('3');
      const advanced = page.getByTestId('vps.config.advanced');
      await advanced.locator('summary').click();
      await page.getByRole('combobox', { name: 'Cgroup version', exact: true }).selectOption('cgroup_v2');
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      const scrollY = await page.evaluate(() => window.scrollY);
      const save = await visibleSave(page);
      await expect(save).toHaveText('Save (2)');
      await save.click();
      const review = page.getByTestId('vps.config.confirm');
      await expect(review).toBeVisible();
      await expect(review.getByTestId('vps.config.diff.cpu')).toContainText('3');
      await expect(review.getByTestId('vps.config.diff.cgroup_version')).toContainText('cgroup v2');
      await expect(review.getByTestId('vps.config.diff.cgroup_version')).toContainText('Requires restart');
      expect(state.writes).toEqual([]);
      await review.getByTestId('vps.config.confirm.cancel').click();
      expect(await page.evaluate(() => window.scrollY)).toBeGreaterThanOrEqual(scrollY - 5);
      await (await visibleSave(page)).click();
      await review.getByTestId('vps.config.confirm.confirm').click();
      await expect.poll(() => state.writes).toEqual([{ vps: { cpu: 3, cgroup_version: 'cgroup_v2' } }]);
      await expect(review).toBeHidden();
    });
  }

  test('hidden advanced drafts remain explicit and reset with the rest of the form', async ({ page }) => {
    const state = await setup(page);
    await page.goto('/app/vps/123/config');
    const advanced = page.getByTestId('vps.config.advanced');
    await advanced.locator('summary').click();
    await page.getByRole('combobox', { name: 'Cgroup version', exact: true }).selectOption('cgroup_v2');
    await advanced.locator('summary').click();
    await expect(advanced.locator('summary')).toContainText('Unsaved changes: 1');
    await expect(page.getByTestId('vps.config.review')).toContainText('cgroup v2');
    await page.getByTestId('vps.config.header.reset').click();
    await expect(advanced.locator('summary')).not.toContainText('Unsaved changes');
    await advanced.locator('summary').click();
    await expect(page.getByRole('combobox', { name: 'Cgroup version', exact: true })).toHaveValue('cgroup_any');
    await expect(page.getByTestId('vps.config.header.save')).toBeDisabled();
    expect(state.writes).toEqual([]);
  });

  test('a support viewer can inspect advanced settings without gaining writes', async ({ page }) => {
    const state = await setup(page, { level: 21 });
    await page.goto('/admin/vps/123/config');
    await page.getByTestId('vps.config.advanced').locator('summary').click();
    await expect(page.getByRole('combobox', { name: 'Cgroup version', exact: true })).toBeDisabled();
    await expect(page.getByTestId('vps.config.header.save')).toBeDisabled();
    expect(state.writes).toEqual([]);
  });
});

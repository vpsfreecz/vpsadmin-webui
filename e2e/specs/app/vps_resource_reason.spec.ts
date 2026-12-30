import { expect, test, type Page } from '@playwright/test';
import { bootstrapVpsAdminWindow, installHaveApiMock, jsonFulfill, setUiSettingsLocalStorage } from '../../fixtures';

async function setup(page: Page, options: { level?: number; language?: 'cs' | 'en'; rejectReason?: boolean } = {}) {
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
        if (options.rejectReason)
          return jsonFulfill(
            {
              status: false,
              message: 'Validation failed',
              errors: { vps: { change_reason: ['Reason rejected by fixture'] } },
              response: null,
            },
            422
          );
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

test.describe('@pr-smoke @pr-smoke-mobile administrator resource reason', () => {
  for (const language of ['cs', 'en'] as const) {
    test(`clears CPU limit with reviewed reason (${language})`, async ({ page }) => {
      const state = await setup(page, { level: 99, language });
      await page.goto('/admin/vps/123/config');
      const reason = page.getByRole('textbox', {
        name: language === 'cs' ? 'Důvod změny' : 'Change reason',
        exact: true,
      });
      const limit = page.getByRole('spinbutton', { name: /^CPU limit/ });
      const value = 'Limit no longer needed';
      await expect(reason).toBeVisible();
      await expect(
        page.getByText(
          language === 'cs'
            ? 'Volitelný důvod změny prostředků. API jej odešle vlastníkovi VPS e-mailem.'
            : 'Optional reason for the resource change. The API emails it to the VPS owner.',
          { exact: true }
        )
      ).toBeVisible();
      await limit.fill('');
      await reason.fill(`  ${value}  `);
      await page.getByTestId('vps.config.header.save').click();
      const review = page.getByTestId('vps.config.confirm');
      await expect(review.getByTestId('vps.config.diff.cpu_limit')).toBeVisible();
      await expect(review.getByTestId('vps.config.diff.change_reason')).toContainText(value);
      expect(state.writes).toEqual([]);
      await review.getByTestId('vps.config.confirm.cancel').click();
      await expect(limit).toHaveValue('');
      await expect(reason).toHaveValue(`  ${value}  `);
      await page.getByTestId('vps.config.header.save').click();
      await review.getByTestId('vps.config.confirm.confirm').click();
      await expect.poll(() => state.writes).toEqual([{ vps: { cpu_limit: null, change_reason: value } }]);
      await expect(review).toBeHidden();
      await expect(reason).toHaveValue('');
    });

    test(`resource editor scene ${language}`, async ({ page }, info) => {
      const state = await setup(page, { level: 99, language });
      await page.goto('/admin/vps/123/config');
      await expect(page.getByRole('spinbutton', { name: /^CPU limit/ })).toHaveValue('100');
      await page
        .getByRole('heading', { name: language === 'cs' ? 'Výkon VPS' : 'VPS performance', exact: true })
        .scrollIntoViewIfNeeded();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      expect(state.writes).toEqual([]);
      await info.attach('resource-editor', {
        body: await page.screenshot({ fullPage: true, scale: 'css' }),
        contentType: 'image/png',
      });
    });
  }

  test('preserves a rejected reason and CPU clear draft until reset', async ({ page }) => {
    const state = await setup(page, { level: 99, rejectReason: true });
    await page.goto('/admin/vps/123/config');
    const reason = page.getByRole('textbox', { name: 'Change reason', exact: true });
    const limit = page.getByRole('spinbutton', { name: /^CPU limit/ });
    await limit.fill('');
    await reason.fill('Keep this explanation');
    await page.getByTestId('vps.config.header.save').click();
    const review = page.getByTestId('vps.config.confirm');
    await review.getByTestId('vps.config.confirm.confirm').click();
    await expect
      .poll(() => state.writes)
      .toEqual([{ vps: { cpu_limit: null, change_reason: 'Keep this explanation' } }]);
    await expect(review).toContainText('Reason rejected by fixture');
    await review.getByTestId('vps.config.confirm.cancel').click();
    await expect(reason).toHaveValue('Keep this explanation');
    await expect(reason).toHaveAttribute('aria-invalid', 'true');
    await expect(reason.locator('..').getByRole('alert')).toHaveText('Reason rejected by fixture');
    await expect(limit).toHaveValue('');
    await page.getByTestId('vps.config.header.reset').click();
    await expect(reason).toHaveValue('');
    await expect(limit).toHaveValue('100');
    await expect(page.getByTestId('vps.config.header.save')).toBeDisabled();
    expect(state.writes).toHaveLength(1);
  });

  test('does not submit a reason alone and reset clears it', async ({ page }) => {
    const state = await setup(page, { level: 99 });
    await page.goto('/admin/vps/123/config');
    const reason = page.getByRole('textbox', { name: 'Change reason', exact: true });
    await reason.fill('Only a note');
    await expect(page.getByTestId('vps.config.header.save')).toBeDisabled();
    await page.getByTestId('vps.config.header.reset').click();
    await expect(reason).toHaveValue('');
    expect(state.writes).toEqual([]);
  });

  for (const [mode, level] of [
    ['app', 1],
    ['admin', 21],
  ] as const) {
    test(`omits administrator reason in ${mode} level ${level}`, async ({ page }) => {
      const state = await setup(page, { level });
      await page.goto(`/${mode}/vps/123/config`);
      await expect(page.getByRole('heading', { name: 'VPS performance', exact: true })).toBeVisible();
      await expect(page.getByRole('textbox', { name: 'Change reason', exact: true })).toHaveCount(0);
      await expect(page.getByRole('spinbutton', { name: /^CPU limit/ })).toHaveCount(0);
      expect(state.writes).toEqual([]);
    });
  }
});

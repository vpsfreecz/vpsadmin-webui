import { expect, test, type Page } from '@playwright/test';
import { bootstrapVpsAdminWindow, failEnvelope, installHaveApiMock, setUiSettingsLocalStorage } from '../../fixtures';
import { expectNoDocumentHorizontalOverflow } from '../../helpers/horizontalOverflow';

const locations = [
  { id: 2, label: 'Praha', environment: { id: 1, label: 'Production' } },
  { id: 5, label: 'Brno', environment: { id: 2, label: 'Playground' } },
  { id: 9, label: 'Empty', environment: { id: 2, label: 'Playground' } },
];
const nodes = [
  { id: 1, domain_name: 'node1.prg.example', location: locations[0] },
  { id: 3, domain_name: 'node3.prg.example', location: locations[0] },
  { id: 5, domain_name: 'node5.brn.example', location: locations[1] },
];
const source = {
  id: 123,
  hostname: 'source.example',
  object_state: 'active',
  is_running: false,
  user: { id: 7, login: 'source-owner' },
  node: nodes[0],
  os_template: { id: 1, label: 'Debian' },
  memory: 2048,
  swap: 0,
  cpus: 2,
  diskspace: 20480,
};

async function setup(
  page: Page,
  opts: { member?: boolean; language?: 'cs' | 'en'; nodesError?: boolean; sourceHostname?: string } = {}
) {
  await bootstrapVpsAdminWindow(page, { sessionToken: 'SYNTHETIC_CLONE' });
  await setUiSettingsLocalStorage(page, { language: opts.language ?? 'en', theme: 'dark' });
  const writes: unknown[] = [];
  const nodeQueries: URL[] = [];
  let failed = opts.nodesError ?? false;
  const mock = await installHaveApiMock(page, {
    user: { id: opts.member ? 7 : 1, login: opts.member ? 'source-owner' : 'admin', level: opts.member ? 1 : 100 },
    handlers: {
      'GET vpses/123': () => ({ vps: { ...source, hostname: opts.sourceHostname ?? source.hostname } }),
      'GET vpses/456': () => ({ vps: { ...source, id: 456, hostname: 'staging.example' } }),
      'GET locations': () => ({ locations }),
      'GET users': () => ({ users: [{ id: 8, login: 'target-owner', level: 1, full_name: 'Synthetic target owner' }] }),
      'GET cluster/search': () => ({ objects: [] }),
      'GET nodes': (ctx) => {
        nodeQueries.push(ctx.url);
        if (failed) return failEnvelope('Synthetic node inventory failure');
        const location = Number(ctx.url.searchParams.get('node[location]') ?? ctx.url.searchParams.get('location'));
        const fromId = Number(ctx.url.searchParams.get('node[from_id]') ?? ctx.url.searchParams.get('from_id') ?? 0);
        // A capped one-row page must still expose the second node.
        return { nodes: nodes.filter((node) => node.location?.id === location && node.id > fromId).slice(0, 1) };
      },
      'GET ip_addresses': () => ({ ip_addresses: [] }),
      'GET vpses/123/statuses': () => ({ statuses: [] }),
      'GET vpses/123/state_logs': () => ({ state_logs: [] }),
      'GET vpses/456/statuses': () => ({ statuses: [] }),
      'GET vpses/456/state_logs': () => ({ state_logs: [] }),
      'POST vpses/123/clone': (ctx) => {
        writes.push(ctx.request.postDataJSON());
        return { vps: { id: 456, hostname: 'staging.example' }, _meta: { action_state_id: 507 } };
      },
      'GET action_states/507': () => ({
        action_state: { id: 507, status: true, finished: false, current: 1, total: 2 },
      }),
    },
  });
  await page.goto(`${opts.member ? '/app' : '/admin'}/vps/123/lifecycle/clone`);
  await expect(page.getByTestId('vps.lifecycle.clone')).toBeVisible();
  return {
    writes,
    nodeQueries,
    mock,
    recover: () => {
      failed = false;
    },
  };
}

test.describe('@pr-smoke @pr-smoke-mobile named clone placement and editable hostname', () => {
  test('admin selects named owner and node and submits the typed hostname', async ({ page, hasTouch }) => {
    const state = await setup(page);
    const node = page.getByTestId('vps.lifecycle.clone.node');
    await expect(node).toHaveValue('1');
    await expect(node.locator('option[value="3"]')).toHaveText('node3.prg.example');
    await expect(page.getByTestId('vps.lifecycle.clone.user')).toHaveValue('source-owner');
    const owner = page.getByTestId('vps.lifecycle.clone.user');
    // Real users first expose/focus the field. WebKit fill alone can focus an
    // offscreen input, whose popover correctly remains hidden by its viewport.
    if (hasTouch) await owner.tap();
    else await owner.click();
    await owner.fill('target-owner');
    const choice = page.getByRole('option', { name: /target-owner/ });
    await expect(choice).toBeVisible();
    await expect
      .poll(() =>
        choice.evaluate((element) => {
          const box = element.getBoundingClientRect();
          return element.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
        })
      )
      .toBe(true);
    if (hasTouch) await choice.tap();
    else await choice.click();
    await expect(page.getByTestId('vps.lifecycle.clone.user')).toHaveValue('target-owner');
    await node.selectOption({ label: 'node3.prg.example' });
    const hostname = page.getByTestId('vps.lifecycle.clone.hostname');
    await expect(hostname).toHaveValue('source.example-clone');
    await hostname.fill('');
    await hostname.pressSequentially('staging.example');
    await expect(hostname).toBeFocused();
    await expect(hostname).toHaveValue('staging.example');
    await page.getByTestId('vps.lifecycle.clone.confirm').check();
    await expectNoDocumentHorizontalOverflow(page);
    await page.getByTestId('vps.lifecycle.clone.submit').click();
    await expect(page).toHaveURL(/\/admin\/vps\/456\?user=8$/);
    expect(state.writes).toEqual([
      {
        vps: {
          hostname: 'staging.example',
          user: 8,
          node: 3,
          dataset_plans: true,
          resources: true,
          features: true,
          stop: true,
        },
      },
    ]);
    expect(state.nodeQueries.length).toBeGreaterThanOrEqual(3);
  });

  test('changing placement and every clone option clears confirmation', async ({ page }) => {
    const state = await setup(page);
    const confirm = page.getByTestId('vps.lifecycle.clone.confirm');
    await expect(confirm).toBeEnabled();
    await confirm.check();
    await page.getByTestId('vps.lifecycle.clone.location').selectOption({ label: 'Brno' });
    const node = page.getByTestId('vps.lifecycle.clone.node');
    await expect(node).toBeEnabled();
    await expect(node).toHaveValue('');
    await expect(node.locator('option[value="1"]')).toHaveCount(0);
    await expect(confirm).not.toBeChecked();
    await expect(page.getByTestId('vps.lifecycle.clone.submit')).toBeDisabled();
    await node.selectOption({ label: 'node5.brn.example' });
    for (const field of ['dataset_plans', 'resources', 'features', 'stop']) {
      await confirm.check();
      await page.getByTestId(`vps.lifecycle.clone.${field}`).uncheck();
      await expect(confirm).not.toBeChecked();
      await expect(page.getByTestId('vps.lifecycle.clone.submit')).toBeDisabled();
    }
    await confirm.check();
    await page.getByTestId('vps.lifecycle.clone.hostname').fill('changed.example');
    await expect(confirm).not.toBeChecked();
    expect(state.writes).toEqual([]);
  });

  test('empty location and failed node inventory stay blocked; failed inventory can be retried', async ({ page }) => {
    const state = await setup(page, { nodesError: true });
    await expect(page.getByText('Unable to load nodes.')).toBeVisible();
    await expect(page.getByTestId('vps.lifecycle.clone.confirm')).toBeDisabled();
    state.recover();
    await page.getByRole('button', { name: 'Retry', exact: true }).click();
    await expect(page.getByTestId('vps.lifecycle.clone.confirm')).toBeEnabled();
    await page.getByTestId('vps.lifecycle.clone.location').selectOption('9');
    await expect(page.getByText('No nodes are available for cloning in this location.')).toBeVisible();
    await expect(page.getByTestId('vps.lifecycle.clone.confirm')).toBeDisabled();
    expect(state.writes).toEqual([]);
  });

  test('member selects location while automatic placement omits admin owner and node', async ({ page }) => {
    const state = await setup(page, { member: true });
    await expect(page.getByTestId('vps.lifecycle.clone.user')).toHaveCount(0);
    await expect(page.getByTestId('vps.lifecycle.clone.node')).toHaveCount(0);
    await page.getByTestId('vps.lifecycle.clone.location').selectOption('5');
    await page.getByTestId('vps.lifecycle.clone.hostname').fill('staging.example');
    await page.getByTestId('vps.lifecycle.clone.confirm').check();
    await page.getByTestId('vps.lifecycle.clone.submit').click();
    await expect(page).toHaveURL(/\/app\/vps\/456$/);
    expect(state.nodeQueries).toEqual([]);
    expect(state.writes).toEqual([
      {
        vps: {
          hostname: 'staging.example',
          location: 5,
          environment: 2,
          dataset_plans: true,
          resources: true,
          features: true,
          stop: true,
        },
      },
    ]);
  });

  test('long source hostnames wrap without changing the editable draft', async ({ page }) => {
    const hostname = 'a'.repeat(60) + '.' + 'b'.repeat(60) + '.' + 'c'.repeat(60) + '.example';
    const state = await setup(page, { sourceHostname: hostname });
    await expect(page.getByTestId('vps.lifecycle.clone.node')).toHaveValue('1');
    await expect(page.getByTestId('vps.lifecycle.clone.hostname')).toHaveValue(hostname + '-clone');
    await expectNoDocumentHorizontalOverflow(page);
    expect(state.writes).toEqual([]);
  });

  for (const language of ['cs', 'en'] as const) {
    test(`compact ${language} clone form screenshot`, async ({ page }, info) => {
      const state = await setup(page, { language });
      await expect(page.getByTestId('vps.lifecycle.clone.node')).toHaveValue('1');
      await page.getByTestId('vps.lifecycle.clone.hostname').fill('staging.example');
      await expect(page.getByTestId('vps.lifecycle.clone')).not.toContainText('legacy');
      await expect(page.getByTestId('vps.lifecycle.clone')).not.toContainText('vps#clone');
      await expectNoDocumentHorizontalOverflow(page);
      const screenshot = info.outputPath(`clone-${language}.png`);
      await page
        .getByTestId('vps.lifecycle.clone')
        .screenshot({ path: screenshot, animations: 'disabled', scale: 'css' });
      await info.attach('clone-form', { path: screenshot, contentType: 'image/png' });
      expect(state.writes).toEqual([]);
    });
  }
});

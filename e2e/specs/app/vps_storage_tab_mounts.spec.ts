import { clickShellControl } from '../../helpers/shellNavigation';
import { expect, test, type Page } from '@playwright/test';

import { bootstrapVpsAdminWindow, installHaveApiMock, setUiSettingsLocalStorage } from '../../fixtures';

const vps = {
  id: 123,
  hostname: 'vps123.example',
  object_state: 'active',
  is_running: true,
  enable_network: true,
  cpu: 2,
  memory: 2048,
  swap: 0,
  diskspace: 20480,
  used_memory: 768,
  used_swap: 0,
  used_diskspace: 5120,
  uptime: 12345,
  loadavg1: 0.12,
  dataset: { id: 10, name: 'tank/data' },
  node: { id: 1, domain_name: 'node1.example', hypervisor_type: 'vpsadminos' },
  user: { id: 1, login: 'user' },
  os_template: { label: 'debian' },
  dns_resolver: null,
};

const dataset = {
  id: 10,
  name: 'tank/data',
  user: { id: 1, login: 'user' },
  used: 5120,
  avail: 15360,
  referenced: 4096,
  refquota: 20480,
  quota: 0,
  snapshots_count: 3,
  mount_count: 1,
  export_count: 2,
  object_state: 'active',
};

function mountItem(page: Page, mountId: number) {
  const layout = (page.viewportSize()?.width ?? 1280) < 768 ? 'card' : 'row';
  return page.getByTestId(`vps.storage.mounts.${layout}.${mountId}`);
}

function mountItemControl(page: Page, mountId: number, control: 'dataset' | 'delete') {
  const layout = (page.viewportSize()?.width ?? 1280) < 768 ? 'card' : 'row';
  return page.getByTestId(`vps.storage.mounts.${layout}.${mountId}.${control}`);
}

test.describe('@smoke VPS storage tab mounts', () => {
  for (const override of [false, true]) {
    test(`lets an admin resize the VPS root SSD live from the storage entrypoint (override: ${override})`, async ({ page }) => {
      await bootstrapVpsAdminWindow(page, { sessionToken: 'TEST' });
      let vpsUpdateCount = 0;

      await installHaveApiMock(page, {
        user: { id: 1, login: 'admin', level: 99 },
        handlers: {
          'GET vpses/123': () => ({ vps }),
          'GET datasets/10': () => ({ dataset }),
          'GET ip_addresses': () => ({ ip_addresses: [] }),
          'GET transaction_chains': () => ({ transaction_chains: [] }),
          'GET vpses/123/mounts': () => ({ mounts: [] }),
          'GET dns_resolvers': () => ({ dns_resolvers: [] }),
          'GET user_namespace_maps': () => ({ user_namespace_maps: [] }),
          'PUT vpses/123': () => {
            vpsUpdateCount += 1;
            return { vps };
          },
          'PUT datasets/10': () => ({ dataset: {}, _meta: { action_state_id: 905 } }),
          'GET action_states/905': () => ({
            action_state: {
              id: 905,
              label: 'Resize root dataset',
              status: true,
              finished: false,
              current: 0,
              total: 1,
            },
          }),
        },
      });

      await page.goto('/admin/vps/123/storage?resize=ssd');
      await expect(page.getByTestId('vps.storage.root_dataset.plans')).toHaveAttribute('href', '/admin/datasets/10/plans?recursive=true');
      await expect.poll(() => new URL(page.url()).pathname).toBe('/admin/vps/123/storage');
      await expect.poll(() => new URL(page.url()).searchParams.has('resize')).toBe(false);
      await expect.poll(() => new URL(page.url()).searchParams.get('ds_limit')).toBe('50');
      await expect.poll(() => new URL(page.url()).searchParams.get('ds_page')).toBe('1');
      const modal = page.getByTestId('vps.storage.resize.modal');
      await expect(modal).toBeVisible();
      await expect(modal).toContainText('No VPS restart');
      await expect(modal).toContainText('Current size: 20 GiB');
      await expect(modal.getByTestId('vps.storage.resize.submit')).toBeDisabled();

      await modal.getByTestId('vps.storage.resize.size').fill('3');
      await expect(modal).toContainText('cannot be smaller than the currently used space');
      await expect(modal.getByTestId('vps.storage.resize.submit')).toBeDisabled();

      await modal.getByTestId('vps.storage.resize.size').fill('4');
      await expect(modal.getByTestId('vps.storage.resize.submit')).toBeEnabled();
      await modal.getByTestId('vps.storage.resize.size').fill('32');
      await expect(modal.getByTestId('vps.storage.resize.admin_override')).not.toBeChecked();
      if (override) await modal.getByTestId('vps.storage.resize.admin_override').check();
      const requestPromise = page.waitForRequest(
        (request) => request.method() === 'PUT' && request.url().includes('/api/v7.0/datasets/10')
      );
      await modal.getByTestId('vps.storage.resize.submit').click();

      expect((await requestPromise).postDataJSON()).toEqual({ dataset: { refquota: 32 * 1024, ...(override ? { admin_override: true } : {}) } });
      expect(vpsUpdateCount).toBe(0);
      await expect(modal).toBeHidden();
      await expect(page.getByTestId('vps.storage.root_dataset.resize')).toBeVisible();

      await page.goto('/app/vps/123/config');
      await expect(page.getByTestId('vps.resources.disk')).toHaveCount(0);
      await page.goto('/app/vps/123/storage');
      await expect(page.getByTestId('vps.storage.root_dataset.resize')).toHaveCount(0);
    });

  }

  test('resets a mount deletion confirm when the VPS route changes', async ({ page }) => {
    await bootstrapVpsAdminWindow(page, { sessionToken: 'TEST' });
    const mounts = [{
      id: 1, mountpoint: '/mnt/old', mode: 'ro', enabled: true,
      on_start_fail: 'ignore', dataset: { id: 9, name: 'tank/old' },
    }];
    await installHaveApiMock(page, {
      user: { id: 1, login: 'user', level: 1 },
      handlers: {
        'GET vpses/123': () => ({ vps }),
        'GET datasets/10': () => ({ dataset }),
        'GET vpses/456': () => ({ vps: { ...vps, id: 456, hostname: 'vps456.example', dataset: null } }),
        'GET ip_addresses': () => ({ ip_addresses: [] }),
        'GET transaction_chains': () => ({ transaction_chains: [] }),
        'GET vpses/123/mounts': () => ({ mounts }),
        'GET vpses/456/mounts': () => ({ mounts: [] }),
      },
    });

    await page.goto('/app/vps/123/storage');
    await mountItemControl(page, 1, 'delete').click();
    await expect(page.getByTestId('vps.storage.mounts.delete_confirm')).toBeVisible();
    await page.evaluate(() => {
      window.history.pushState({}, '', '/app/vps/456/storage');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await expect(page.getByTestId('vps.storage.mounts.delete_confirm')).toHaveCount(0);
    await expect(page.getByTestId('vps.storage.page')).toBeVisible();
  });

  test('creates a user subdataset from the VPS storage entrypoint', async ({ page }) => {
    await bootstrapVpsAdminWindow(page, { sessionToken: 'TEST' });

    const childDataset = {
      ...dataset,
      id: 11,
      name: 'tank/data/storage-child',
      parent: { id: 10 },
      used: 0,
      referenced: 0,
      snapshots_count: 0,
      mount_count: 0,
      export_count: 0,
    };

    await installHaveApiMock(page, {
      user: { id: 1, login: 'user', level: 1 },
      handlers: {
        'GET vpses/123': () => ({ vps }),
        'GET datasets/10': () => ({ dataset }),
        'GET datasets/11': () => ({ dataset: childDataset }),
        'GET ip_addresses': () => ({ ip_addresses: [] }),
        'GET transaction_chains': () => ({ transaction_chains: [], _meta: { total_count: 0 } }),
        'GET vpses/123/mounts': () => ({ mounts: [] }),
        'POST datasets': () => ({ dataset: childDataset, _meta: { action_state_id: 906 } }),
        'GET action_states/906': () => ({
          action_state: {
            id: 906,
            label: 'Create subdataset',
            status: true,
            finished: true,
            current: 1,
            total: 1,
          },
        }),
      },
    });

    await page.goto('/app/vps/123/storage');

    await page.getByTestId('vps.storage.root_dataset.create_subdataset').click();

    const createModal = page.getByTestId('dataset.manage.create.modal');
    await expect(createModal).toBeVisible();
    await expect(page).toHaveURL(/\/app\/datasets\/10$/);
    await createModal.getByTestId('dataset.manage.create.name').fill('storage-child');

    const createRequest = page.waitForRequest(
      (request) => request.method() === 'POST' && request.url().includes('/api/v7.0/datasets')
    );
    await createModal.getByTestId('dataset.manage.create.submit').click();

    expect((await createRequest).postDataJSON()).toEqual({
      dataset: {
        name: 'storage-child',
        dataset: 10,
        automount: true,
      },
    });
    await expect(page).toHaveURL(/\/app\/datasets\/11$/);
    await expect(page.getByTestId('dataset.header')).toContainText('tank/data/storage-child');
  });

  test('@workflow-matrix creates mount by finding dataset and posting', async ({ page }) => {
    await bootstrapVpsAdminWindow(page, { sessionToken: 'TEST' });

    let mounts: Array<{ id: number; mountpoint: string; mode: string; enabled: boolean; on_start_fail: string; current_state: string; expiration_date?: string; dataset: { id: number; name: string }; created_at: string }> = [
      {
        id: 1,
        mountpoint: '/mnt/old',
        mode: 'ro',
        enabled: true,
        on_start_fail: 'ignore',
        current_state: 'mounted',
        expiration_date: '2026-02-28T00:00:00Z',
        dataset: { id: 9, name: 'tank/old' },
        created_at: '2026-01-31T00:00:00Z',
      },
    ];

    await installHaveApiMock(page, {
      user: { id: 1, login: 'user', level: 1 },
      handlers: {
        'GET vpses/123': () => ({ vps }),
        'GET datasets/10': () => ({ dataset }),
        'GET ip_addresses': () => ({ ip_addresses: [] }),
        'GET transaction_chains': () => ({ transaction_chains: [] }),
        'GET vpses/123/mounts': () => ({ mounts }),
        'GET datasets': () => ({ datasets: [{ ...dataset, id: 11, name: 'tank/data/child' }], _meta: { total_count: 1 } }),
        'POST vpses/123/mounts': () => {
          const created = {
            id: 2,
            mountpoint: '/mnt/data',
                mode: 'rw',
            enabled: true,
            on_start_fail: 'ignore',
                current_state: 'mounted',
            expiration_date: '2026-02-28T00:00:00Z',
            dataset: { ...dataset },
            created_at: '2026-01-31T01:00:00Z',
          };
          mounts = [...mounts, created];
          return { mount: created, _meta: { action_state_id: 703 } };
        },
        'GET action_states/703': () => ({
          action_state: {
            id: 703,
            label: 'Create mount',
            status: true,
            finished: false,
            current: 1,
            total: 2,
          },
        }),
      },
    });

    await page.goto('/app/vps/123/storage');

    await expect(page.getByTestId('vps.storage.page')).toBeVisible();
    await expect(page.getByTestId('vps.storage.root_dataset')).toBeVisible();
    await expect(page.getByTestId('vps.storage.root_dataset.metadata')).toContainText('4.0 GiB');
    await expect(page.getByTestId('vps.storage.root_dataset.metadata')).toContainText('15 GiB');
    await expect(page.getByTestId('vps.storage.root_dataset.metadata')).toContainText('20 GiB');
    await expect(page.getByTestId('vps.storage.no_backup_cta_note')).toHaveCount(0);
    await expect(page.getByTestId('vps.storage.root_dataset.details')).toBeVisible();
    await expect(page.getByTestId('vps.storage.root_dataset.system_context')).toHaveCount(0);
    await expect(page.getByTestId('vps.storage.root_dataset.open')).toHaveAttribute('href', '/app/datasets/10');
    await expect(page.getByTestId('vps.storage.root_dataset.create_subdataset')).toHaveAttribute(
      'href',
      '/app/datasets/10?create=subdataset'
    );
    await expect(page.getByTestId('vps.storage.root_dataset.snapshots')).toHaveAttribute('href', '/app/datasets/10/snapshots');
    await expect(page.getByTestId('vps.storage.root_dataset.downloads')).toHaveAttribute('href', '/app/datasets/10/downloads');
    await expect(page.getByTestId('vps.storage.root_dataset.plans')).toHaveAttribute('href', '/app/datasets/10/plans?recursive=true');
    await expect(page.getByTestId('vps.storage.root_dataset.create_snapshot')).toHaveCount(0);
    await expect(page.getByTestId('vps.storage.root_dataset.restore')).toHaveCount(0);
    await expect(page.getByTestId('vps.storage.root_dataset.backup')).toHaveCount(0);
    await expect(mountItem(page, 1)).toBeVisible();
    await expect(mountItemControl(page, 1, 'dataset')).toHaveAttribute('href', '/app/datasets/9');
    await expect(mountItem(page, 1)).toContainText('mounted');
    await expect(mountItem(page, 1)).toContainText('2026');
    await expect(page.getByText('Master enabled')).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

    await page.getByTestId('vps.storage.mounts.add').click();
    await expect(page.getByTestId('vps.storage.mounts.create')).toBeVisible();
    await expect(page.getByTestId('vps.storage.mounts.create.master_enabled')).toHaveCount(0);

    await page.getByTestId('vps.storage.dataset_picker.open').click();
    await page.getByTestId('vps.storage.dataset_picker.candidate.11').click();
    await page.getByTestId('vps.storage.dataset_picker.choose').click();

    await page.getByTestId('vps.storage.mounts.create.mountpoint').fill('/mnt/data');

    const reqPromise = page.waitForRequest(
      (r) => r.method() === 'POST' && r.url().includes('/api/v7.0/vpses/123/mounts')
    );

    await page.getByTestId('vps.storage.mounts.create.submit').click();

    const req = await reqPromise;
    expect(req.postDataJSON()).toEqual({
      mount: {
        dataset: 11,
        mountpoint: '/mnt/data',
        mode: 'rw',
        on_start_fail: 'ignore',
        enabled: true,
      },
    });

    await expect(page.getByTestId('vps.storage.mounts.create')).toBeHidden();
    await expect(page.getByTestId('modal.action_progress')).toBeHidden();
    await clickShellControl(page, 'tasks.open-button');
    await expect(page.getByTestId('tasks.row.703')).toBeVisible();
    await expect(mountItem(page, 2)).toBeVisible();
  });

  test('deletes mount via confirm dialog', async ({ page }) => {
    await bootstrapVpsAdminWindow(page, { sessionToken: 'TEST' });

    let mounts = [
      {
        id: 1,
        mountpoint: '/mnt/old',
        mode: 'ro',
        enabled: true,
        on_start_fail: 'ignore',
        dataset: { id: 9, name: 'tank/old' },
        created_at: '2026-01-31T00:00:00Z',
      },
    ];

    await installHaveApiMock(page, {
      user: { id: 1, login: 'user', level: 1 },
      handlers: {
        'GET vpses/123': () => ({ vps }),
        'GET datasets/10': () => ({ dataset }),
        'GET ip_addresses': () => ({ ip_addresses: [] }),
        'GET transaction_chains': () => ({ transaction_chains: [] }),
        'GET vpses/123/mounts': () => ({ mounts }),
        'DELETE vpses/123/mounts/1': () => {
          mounts = mounts.filter((m) => m.id !== 1);
          return { mount: {}, _meta: { action_state_id: 704 } };
        },
        'GET action_states/704': () => ({
          action_state: {
            id: 704,
            label: 'Delete mount',
            status: true,
            finished: true,
            current: 1,
            total: 1,
          },
        }),
      },
    });

    await page.goto('/app/vps/123/storage');

    await expect(mountItem(page, 1)).toBeVisible();

    await mountItemControl(page, 1, 'delete').click();
    await expect(page.getByTestId('vps.storage.mounts.delete_confirm')).toBeVisible();
    await expect(page.getByTestId('vps.storage.mounts.delete_confirm.confirm')).toBeEnabled();

    const reqPromise = page.waitForRequest(
      (r) => r.method() === 'DELETE' && r.url().includes('/api/v7.0/vpses/123/mounts/1')
    );

    await page.getByTestId('vps.storage.mounts.delete_confirm.confirm').click();

    await reqPromise;

    await expect(page.getByTestId('vps.storage.mounts.delete_confirm')).toBeHidden();
  });

  test('shows admin-only mount controls to admins', async ({ page }) => {
    await bootstrapVpsAdminWindow(page, { sessionToken: 'TEST' });

    await installHaveApiMock(page, {
      user: { id: 1, login: 'admin', level: 99 },
      handlers: {
        'GET vpses/123': () => ({ vps }),
        'GET datasets/10': () => ({ dataset }),
        'GET ip_addresses': () => ({ ip_addresses: [] }),
        'GET transaction_chains': () => ({ transaction_chains: [] }),
        'GET vpses/123/mounts': () => ({
          mounts: [
            {
              id: 1,
              mountpoint: '/mnt/old',
                    mode: 'ro',
              enabled: true,
              master_enabled: false,
              on_start_fail: 'ignore',
                    current_state: 'mounted',
              dataset: { id: 9, name: 'tank/old' },
              created_at: '2026-01-31T00:00:00Z',
            },
          ],
        }),
      },
    });

    await page.goto('/admin/vps/123/storage');

    await expect(page.getByTestId('vps.storage.root_dataset.open')).toHaveAttribute('href', '/admin/datasets/10');
    await expect(page.getByTestId('vps.storage.root_dataset.system_context')).toContainText('3 snapshots');
    await expect(page.getByTestId('vps.storage.mounts.table')).toContainText('Master');
    await expect(mountItem(page, 1)).toContainText('No');

    await page.getByTestId('vps.storage.mounts.add').click();
    await expect(page.getByTestId('vps.storage.mounts.create.master_enabled')).toHaveCount(0);
  });

  test('keeps mounts visible and explains missing root dataset references', async ({ page }) => {
    await bootstrapVpsAdminWindow(page, { sessionToken: 'TEST' });

    const vpsWithoutDataset = {
      ...vps,
      dataset: null,
    };

    await installHaveApiMock(page, {
      user: { id: 1, login: 'user', level: 1 },
      handlers: {
        'GET vpses/123': () => ({ vps: vpsWithoutDataset }),
        'GET ip_addresses': () => ({ ip_addresses: [] }),
        'GET transaction_chains': () => ({ transaction_chains: [] }),
        'GET vpses/123/mounts': () => ({
          mounts: [
            {
              id: 1,
              mountpoint: '/mnt/old',
                    mode: 'ro',
              enabled: true,
              on_start_fail: 'ignore',
                    current_state: 'mounted',
              dataset: { id: 9, name: 'tank/old' },
              created_at: '2026-01-31T00:00:00Z',
            },
          ],
        }),
      },
    });

    await page.goto('/app/vps/123/storage');

    await expect(page.getByTestId('vps.storage.root_dataset.empty')).toBeVisible();
    await expect(page.getByTestId('vps.storage.root_dataset.empty')).toContainText('No root dataset reference');
    await expect(page.getByTestId('vps.storage.root_dataset.open')).toHaveCount(0);
    await expect(mountItem(page, 1)).toBeVisible();
    await expect(mountItemControl(page, 1, 'dataset')).toHaveAttribute('href', '/app/datasets/9');
  });
});

for (const language of ['cs', 'en'] as const) {
  test(`shows storage capacity, mount access and root dataset actions (${language})`, async ({ page, isMobile }, testInfo) => {
    await page.setViewportSize({ width: isMobile ? 320 : 1440, height: 900 });
    await bootstrapVpsAdminWindow(page, { sessionToken: 'TEST' });
    await setUiSettingsLocalStorage(page, { language, theme: 'dark' });
    const configuredMounts = [
      { id: 1, mountpoint: '/srv/data', mode: 'rw', enabled: true, current_state: 'mounted', dataset },
      { id: 2, mountpoint: '/srv/archive', mode: 'ro', enabled: false, current_state: 'unmounted', dataset },
      { id: 3, mountpoint: '/srv/waiting', enabled: true, current_state: 'waiting', dataset },
    ];
    let mounts = configuredMounts;
    let loadError = false;
    await installHaveApiMock(page, {
      user: { id: 1, login: 'user', level: 1 },
      handlers: {
        'GET vpses/123': () => ({ vps }),
        'GET datasets/10': () => ({ dataset }),
        'GET vpses/123/mounts': () => loadError
          ? { status: 503, contentType: 'application/json', body: '{"status":false}' }
          : { mounts },
        'GET ip_addresses': () => ({ ip_addresses: [] }),
        'GET transaction_chains': () => ({ transaction_chains: [] }),
      },
    });

    await page.goto('/app/vps/123/storage');
    const summary = page.getByTestId('vps.storage.summary');
    const access = summary.getByTestId('vps.storage.summary.access');
    const root = page.getByTestId('vps.storage.root_dataset');
    const technical = root.getByTestId('vps.storage.root_dataset.details');
    const create = root.getByTestId('vps.storage.root_dataset.create_subdataset');
    await expect(summary.getByTestId('vps.storage.summary.capacity')).toContainText(language === 'cs' ? 'Využito 4.0 GiB z 20 GiB' : '4.0 GiB used of 20 GiB');
    await expect(summary.getByRole('link', { name: language === 'cs' ? 'Ruční mounty (3)' : 'Manual mounts (3)' })).toHaveAttribute('href', '#vps-storage-mounts');
    await expect(summary).toContainText(language === 'cs' ? '2 povoleno · 1 vypnuto' : '2 enabled · 1 disabled');
    await expect(access).toContainText(language === 'cs' ? '1 čtení a zápis · 1 pouze čtení' : '1 read/write · 1 read-only');
    await expect(access).toContainText(language === 'cs' ? 'Neznámý režim (1)' : 'Unknown mode (1)');
    await expect(access).toContainText(language === 'cs' ? 'Mounty ke kontrole (1)' : 'Mounts needing attention (1)');
    await expect(mountItem(page, 3)).toContainText(language === 'cs' ? 'Čeká na připojení' : 'Waiting to mount');
    await expect(root.getByTestId('vps.storage.root_dataset.open')).toHaveText('#10');
    await expect(root.getByTestId('vps.storage.root_dataset.open')).toHaveAttribute('href', '/app/datasets/10');
    await expect(create).toHaveAttribute('href', '/app/datasets/10?create=subdataset');
    await expect(root.getByTestId('vps.storage.root_dataset.snapshots')).toHaveAttribute('href', '/app/datasets/10/snapshots');
    await expect(root.getByTestId('vps.storage.root_dataset.downloads')).toHaveAttribute('href', '/app/datasets/10/downloads');
    await expect(root.getByTestId('vps.storage.root_dataset.metadata').getByText('4.0 GiB', { exact: true })).toBeVisible();
    await expect(technical.getByText('5.0 GiB', { exact: true })).toBeVisible();
    await expect(summary.getByTestId('vps.storage.summary.capacity')).toContainText('(20%)');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      await page.evaluate(() => document.documentElement.clientWidth + 1),
    );

    if (language === 'cs') {
      await summary.screenshot({ path: testInfo.outputPath('storage-overview.png'), scale: 'css' });
      await access.screenshot({ path: testInfo.outputPath('mount-access.png'), scale: 'css' });
      await create.screenshot({ path: testInfo.outputPath('subdataset.png'), scale: 'css' });
      await root.screenshot({ path: testInfo.outputPath('root-dataset.png'), scale: 'css' });
      await technical.screenshot({ path: testInfo.outputPath('technical.png'), scale: 'css' });
    }

    mounts = [];
    await page.reload();
    await expect(summary.getByTestId('vps.storage.summary.mounts')).toHaveText(language === 'cs' ? 'Žádné mounty nejsou nastavené.' : 'No mounts configured.');
    await expect(access).toHaveCount(0);

    loadError = true;
    await page.reload();
    await expect(summary.getByTestId('vps.storage.summary.mounts')).toHaveText(language === 'cs' ? 'Nepodařilo se načíst mounty.' : 'Failed to load mounts.');
    await expect(access).toHaveCount(0);

    await create.click();
    await expect(page.getByTestId('dataset.manage.create.modal')).toBeVisible();
    await expect(page).toHaveURL(/\/app\/datasets\/10$/);
  });
}

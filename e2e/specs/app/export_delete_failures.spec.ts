import { expect, test, type Page } from '@playwright/test';

import { bootstrapVpsAdminWindow, installHaveApiMock } from '../../fixtures';

const uncaughtErrors = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const errors: string[] = [];
  uncaughtErrors.set(page, errors);
  page.on('pageerror', (error) => errors.push(error.message));
});
test.afterEach(({ page }) => {
  expect(uncaughtErrors.get(page) ?? []).toEqual([]);
});

const exportItem = {
  id: 10,
  dataset: { id: 20, name: 'data', full_name: 'tank/user/data' },
  snapshot: null,
  user: { id: 1, login: 'demo' },
  host_ip_address: { id: 5, addr: '198.51.100.10' },
  path: '/tank/user/data',
  all_vps: false,
  rw: true,
  sync: true,
  subtree_check: false,
  root_squash: false,
  threads: 8,
  enabled: true,
};

const host = {
  id: 11,
  ip_address: { id: 9, addr: '203.0.113.11' },
  rw: true,
  sync: true,
  subtree_check: false,
  root_squash: false,
};

function rejected(message: string) {
  return {
    status: 409,
    contentType: 'application/json',
    body: JSON.stringify({ status: false, message }),
  };
}

test('@pr-smoke @pr-smoke-mobile @smoke @smoke-mobile rejected export deletion stays in context and allows retry', async ({
  page,
}) => {
  let deleteCalls = 0;
  await bootstrapVpsAdminWindow(page, { sessionToken: 'TEST' });
  await installHaveApiMock(page, {
    user: { id: 1, login: 'demo', level: 1 },
    handlers: {
      'GET exports': () => ({ exports: [] }),
      'GET exports/10': () => ({ export: exportItem }),
      'GET exports/10/hosts': () => ({ hosts: [host], _meta: { total_count: 1 } }),
      'GET ip_addresses': () => ({ ip_addresses: [host.ip_address], _meta: { total_count: 1 } }),
      'DELETE exports/10': () => {
        deleteCalls += 1;
        return deleteCalls === 1
          ? rejected('Export is still mounted')
          : { export: {}, _meta: { action_state_id: 901 } };
      },
    },
  });

  await page.goto('/app/exports/10');
  await page.getByTestId('exports.detail.delete.open').click();
  const dialog = page.getByTestId('exports.detail.delete.dialog');
  await dialog.getByTestId('exports.detail.delete.dialog.confirm').click();

  await expect(dialog.getByTestId('exports.detail.delete.dialog.error')).toContainText('Export is still mounted');
  await expect(dialog).toContainText('tank/user/data');
  await expect(dialog).toBeVisible();

  await dialog.getByTestId('exports.detail.delete.dialog.confirm').click();

  await expect(page).toHaveURL('/app/exports');
  expect(deleteCalls).toBe(2);
});

test('@pr-smoke @pr-smoke-mobile @smoke @smoke-mobile rejected export host deletion stays in context and allows retry', async ({
  page,
}) => {
  let deleteCalls = 0;
  const hosts = [host];
  await bootstrapVpsAdminWindow(page, { sessionToken: 'TEST' });
  await installHaveApiMock(page, {
    user: { id: 1, login: 'demo', level: 1 },
    handlers: {
      'GET exports/10': () => ({ export: exportItem }),
      'GET exports/10/hosts': () => ({ hosts, _meta: { total_count: hosts.length } }),
      'GET ip_addresses': () => ({ ip_addresses: [host.ip_address], _meta: { total_count: 1 } }),
      'DELETE exports/10/hosts/11': () => {
        deleteCalls += 1;
        if (deleteCalls === 1) return rejected('Host access changed on the server');
        hosts.length = 0;
        return { host: {}, _meta: { action_state_id: 902 } };
      },
    },
  });

  await page.goto('/app/exports/10');
  await page.getByTestId('exports.detail.hosts.row.11.delete').click();
  const dialog = page.getByTestId('exports.detail.host.delete.dialog');
  await dialog.getByTestId('exports.detail.host.delete.dialog.confirm').click();

  await expect(dialog.getByTestId('exports.detail.host.delete.dialog.error')).toContainText(
    'Host access changed on the server'
  );
  await expect(dialog).toContainText('203.0.113.11');
  await expect(dialog).toBeVisible();

  await dialog.getByTestId('exports.detail.host.delete.dialog.confirm').click();

  await expect(dialog).toBeHidden();
  await expect(page.getByTestId('exports.detail.hosts.row.11')).toHaveCount(0);
  expect(deleteCalls).toBe(2);
});

for (const target of ['export', 'host'] as const) {
  test(`@pr-smoke @pr-smoke-mobile @smoke @smoke-mobile rejected ${target} edit retains its draft and retries without an uncaught error`, async ({
    page,
  }) => {
    const message = `Synthetic ${target} update rejection`;
    let updateCalls = 0;
    let currentExport = { ...exportItem };
    let currentHost = { ...host };
    await bootstrapVpsAdminWindow(page, { sessionToken: 'TEST' });
    await installHaveApiMock(page, {
      user: { id: 1, login: 'demo', level: 1 },
      handlers: {
        'GET exports/10': () => ({ export: currentExport }),
        'GET exports/10/hosts': () => ({ hosts: [currentHost], _meta: { total_count: 1 } }),
        'GET ip_addresses': () => ({ ip_addresses: [host.ip_address], _meta: { total_count: 1 } }),
        'PUT exports/10': () => {
          expect(target).toBe('export');
          updateCalls += 1;
          if (updateCalls === 1) return rejected(message);
          currentExport = { ...currentExport, enabled: false };
          return { export: currentExport, _meta: { action_state_id: 903 } };
        },
        'PUT exports/10/hosts/11': () => {
          expect(target).toBe('host');
          updateCalls += 1;
          if (updateCalls === 1) return rejected(message);
          currentHost = { ...currentHost, rw: false };
          return { host: currentHost, _meta: { action_state_id: 904 } };
        },
      },
    });

    await page.goto('/app/exports/10');
    await page
      .getByTestId(target === 'export' ? 'exports.detail.edit.open' : 'exports.detail.hosts.row.11.edit')
      .click();
    const dialog = page.getByTestId(target === 'export' ? 'exports.detail.edit.drawer' : 'exports.detail.host.editor');
    const changed = page.getByTestId(target === 'export' ? 'exports.edit.enabled' : 'exports.host.rw');
    const submit = page.getByTestId(target === 'export' ? 'exports.edit.submit' : 'exports.host.submit');
    await changed.uncheck();
    await submit.click();
    await expect(page.getByText(message, { exact: true })).toBeVisible();
    await expect(dialog).toBeVisible();
    await expect(changed).not.toBeChecked();
    await expect(submit).toBeEnabled();
    expect(updateCalls).toBe(1);
    expect(uncaughtErrors.get(page)).toEqual([]);

    await submit.click();
    await expect(dialog).toBeHidden();
    expect(updateCalls).toBe(2);
    expect(target === 'export' ? currentExport.enabled : currentHost.rw).toBe(false);
  });
}

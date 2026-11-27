import { expect, test, type Page, type Locator } from '@playwright/test';
import { bootstrapVpsAdminWindow, defaultHaveApiDescription, failEnvelope, installHaveApiMock } from '../../fixtures';
import { setUiSettingsLocalStorage } from '../../fixtures/uiSettings';
import { expectNoDocumentHorizontalOverflow } from '../../helpers/horizontalOverflow';
import { snapshotRemovalDescription, snapshotRemovalWireFixture } from '../../../src/test/snapshotRemoval';
import { enStorage } from '../../../src/i18n/locales/en/storage';
import { csStorage } from '../../../src/i18n/locales/cs/storage';


async function actionGroup(first: Locator, count: number, singleRow: boolean) {
  const group = first.locator('..');
  await expect(group.getByRole('button')).toHaveCount(count);
  expect(await group.evaluate(el => getComputedStyle(el).display)).toBe('flex');
  const boxes = await group.getByRole('button').evaluateAll(buttons => buttons.map(button => {
    const rect = button.getBoundingClientRect();
    return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right,
      fits: button.scrollWidth <= button.clientWidth && button.scrollHeight <= button.clientHeight };
  }));
  expect(boxes.every(box => box.fits)).toBe(true);
  const bounds = await group.boundingBox();
  expect(bounds).not.toBeNull();
  expect(boxes.every(box => box.left >= bounds!.x && box.right <= bounds!.x + bounds!.width)).toBe(true);
  if (singleRow) expect(new Set(boxes.map(box => box.top)).size).toBe(1);
}

async function fixture(page: Page, language: 'en' | 'cs', opts: { level?: number; supported?: boolean; unknown?: boolean } = {}) {
  const description = { ...defaultHaveApiDescription(), ...snapshotRemovalDescription() };
  if (opts.supported === false) description.resources = {} as typeof description.resources;
  await bootstrapVpsAdminWindow(page, { sessionToken: 'TEST', description });
  await setUiSettingsLocalStorage(page, { language, theme: 'dark' });
  const previews: unknown[] = [];
  const removals: unknown[] = [];
  const mock = await installHaveApiMock(page, { description, user: { id: 1, login: 'synthetic-admin', level: opts.level ?? 90 }, handlers: {
    'GET datasets/42': () => ({ dataset: { id: 42, name: 'root', full_name: 'synthetic/root', environment: { id: 7, label: 'Synthetic' }, object_state: 'active' } }),
    'GET datasets/42/plans': () => ({ plans: [] }),
    'GET environments/7/dataset_plans': () => ({ dataset_plans: [] }),
    'POST datasets/42/preview_snapshot_removal': ({ json }) => {
      previews.push(json);
      const body = json as { dataset: { recursive: boolean; disable_plans: boolean } };
      return snapshotRemovalWireFixture(body.dataset, 4);
    },
    'POST datasets/42/remove_snapshots': ({ json }) => {
      removals.push(json);
      return opts.unknown ? { status: 503, body: 'Unavailable' } : { dataset: {}, _meta: { action_state_id: 71 } };
    },
    'GET action_states/71': () => ({ action_state: { id: 71, finished: false, status: true, current: 0, total: 1, label: 'Synthetic snapshot removal' } }),
  } });
  return { previews, removals, mock };
}

for (const language of ['en', 'cs'] as const) {
  test(`@pr-smoke @pr-smoke-mobile complete inventory and two separate removal confirmations (${language})`, async ({ page }, testInfo) => {
    const copy = language === 'cs' ? csStorage : enStorage;
    const f = await fixture(page, language);
    await page.goto('/admin/datasets/42/plans?recursive=true');
    const card = page.getByTestId('dataset.snapshot_removal');
    await expect(card).toBeVisible();
    await expect(page.getByTestId('dataset.plans.empty')).toBeVisible();
    await expect(page.getByTestId('dataset.snapshot_removal.recursive')).not.toBeChecked();
    await expect(page.getByTestId('dataset.snapshot_removal.disable_plans')).toBeChecked();
    await page.getByTestId('dataset.snapshot_removal.preview').click();
    const inventory = page.getByTestId('dataset.snapshot_removal.inventory');
    await expect(inventory).toBeVisible();
    const snapshots = page.getByTestId('dataset.snapshot_removal.snapshots');
    await expect(inventory.getByRole('table')).toHaveCount(1);
    await expect(snapshots.getByRole('columnheader')).toHaveText(
      ['dataset', 'snapshot', 'label'].map(key => copy[`dataset.snapshot_removal.${key}` as keyof typeof copy]),
    );
    await expect(snapshots.locator('tbody tr')).toHaveCount(4);
    const timestamp = await page.evaluate(() => new Date('2026-11-26T12:00:00Z').toLocaleString());
    await expect(snapshots.locator('[title="ID: 4"]')).toHaveText(timestamp);
    await expect(snapshots.locator('[title="ID: 42"]')).toHaveText(['synthetic/root', 'synthetic/root', 'synthetic/root', 'synthetic/root']);
    await expect(snapshots).not.toContainText('snapshot-4');
    await expect(inventory).not.toContainText('(#');
    await expect(inventory.getByTestId('dataset.snapshot_removal.totals').locator('dd')).toHaveText(['4', '1']);
    await actionGroup(page.getByTestId('dataset.snapshot_removal.change_options'), 2, testInfo.project.name === 'chromium');
    await expect(inventory).toContainText(copy['dataset.snapshot_removal.plans_disabled']);
    await expect(page.getByTestId('dataset.snapshot_removal.continue')).toBeDisabled();
    expect(f.removals).toEqual([]);
    await page.getByTestId('dataset.snapshot_removal.acknowledgement').check();
    await page.getByTestId('dataset.snapshot_removal.continue').focus();
    await page.keyboard.press('Enter');
    const final = page.getByTestId('dataset.snapshot_removal.final');
    await expect(final).toBeVisible();
    expect(f.removals).toEqual([]);
    await expect(final.locator('[title="ID: 42"]')).toHaveText('synthetic/root');
    await expect(final).not.toContainText('(#');
    await actionGroup(page.getByTestId('dataset.snapshot_removal.final.secondary'), 3, testInfo.project.name === 'chromium');
    await expect(final).toContainText(copy['dataset.snapshot_removal.scope_root']);
    await expect(final).toContainText(copy['dataset.snapshot_removal.plans_disabled']);
    expect(await final.locator('dt').evaluateAll(labels => labels.every(label => label.scrollWidth <= label.clientWidth))).toBe(true);
    await expectNoDocumentHorizontalOverflow(page);
    await testInfo.attach(`snapshot-removal-final-${language}-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });
    await page.keyboard.press('Escape');
    await expect(final).toHaveCount(0);
    await expect(inventory).toBeVisible();
    await page.getByTestId('dataset.snapshot_removal').scrollIntoViewIfNeeded();
    await expectNoDocumentHorizontalOverflow(page);
    await testInfo.attach(`snapshot-removal-review-${language}-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });
    await expect(page.getByTestId('dataset.snapshot_removal.acknowledgement')).not.toBeChecked();
    await expect(page.getByTestId('dataset.snapshot_removal.continue')).toBeDisabled();
    await page.getByTestId('dataset.snapshot_removal.change_options').click();
    await expect(inventory).toHaveCount(0);
    expect(f.removals).toEqual([]);
    await expect(page.getByTestId('dataset.snapshot_removal.recursive')).not.toBeChecked();
    await expect(page.getByTestId('dataset.snapshot_removal.disable_plans')).toBeChecked();
    await page.getByTestId('dataset.snapshot_removal.preview').click();
    await page.getByTestId('dataset.snapshot_removal.acknowledgement').check();
    await page.getByTestId('dataset.snapshot_removal.continue').click();
    await page.getByTestId('dataset.snapshot_removal.final.confirm').dblclick();
    await expect.poll(() => f.removals).toEqual([{ dataset: { recursive: false, disable_plans: true, manifest_digest: `v3:${'a'.repeat(64)}` } }]);
    expect(f.previews).toEqual(Array(2).fill({ dataset: { recursive: false, disable_plans: true } }));
    await expect(page.getByTestId('modal.action_progress')).toBeVisible();
  });

  test(`option edits and stale review require a new complete preview (${language})`, async ({ page }, testInfo) => {
    const copy = language === 'cs' ? csStorage : enStorage;
    const f = await fixture(page, language);
    f.mock.addHandler('POST datasets/42/remove_snapshots', ({ json }) => {
      f.removals.push(json); return failEnvelope('Review again', { manifest_digest: ['stale_preview'] });
    });
    await page.goto('/admin/datasets/42/plans');
    await page.getByTestId('dataset.snapshot_removal.disable_plans').uncheck();
    await page.getByTestId('dataset.snapshot_removal.preview').click();
    await expect(page.getByTestId('dataset.snapshot_removal.inventory')).toContainText(copy['dataset.snapshot_removal.plans_retained']);
    await page.getByTestId('dataset.snapshot_removal.acknowledgement').check();
    await page.getByTestId('dataset.snapshot_removal.recursive').check();
    await expect(page.getByTestId('dataset.snapshot_removal.inventory')).toHaveCount(0);
    await page.getByTestId('dataset.snapshot_removal.preview').click();
    await expect(page.getByTestId('dataset.snapshot_removal.acknowledgement')).not.toBeChecked();
    await expect(page.getByTestId('dataset.snapshot_removal.snapshots').locator('tbody tr')).toHaveCount(4);
    await expect(page.getByTestId('dataset.snapshot_removal.snapshots').locator('[title="ID: 43"]')).toHaveText('synthetic/root/data');
    await expect(page.getByTestId('dataset.snapshot_removal.snapshots').locator('[title="ID: 4"]')).toBeVisible();
    await actionGroup(page.getByTestId('dataset.snapshot_removal.change_options'), 2, testInfo.project.name === 'chromium');
    await expect(page.getByTestId('dataset.snapshot_removal.inventory')).toContainText(copy['dataset.snapshot_removal.scope_recursive']);
    await expect(page.getByTestId('dataset.snapshot_removal.dataset.44')).toHaveCount(0);
    await page.getByTestId('dataset.snapshot_removal').scrollIntoViewIfNeeded();
    await expectNoDocumentHorizontalOverflow(page);
    await testInfo.attach(`snapshot-removal-recursive-review-${language}-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });
    await page.getByTestId('dataset.snapshot_removal.acknowledgement').check();
    await page.getByTestId('dataset.snapshot_removal.continue').click();
    await expect(page.getByTestId('dataset.snapshot_removal.final')).toContainText(copy['dataset.snapshot_removal.plans_retained']);
    await actionGroup(page.getByTestId('dataset.snapshot_removal.final.secondary'), 3, testInfo.project.name === 'chromium');
    await expectNoDocumentHorizontalOverflow(page);
    await testInfo.attach(`snapshot-removal-recursive-final-${language}-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });
    await page.getByTestId('dataset.snapshot_removal.final.secondary').click();
    await expect(page.getByTestId('dataset.snapshot_removal.inventory')).toHaveCount(0);
    await expect(page.getByTestId('dataset.snapshot_removal.final')).toHaveCount(0);
    await expect(page.getByTestId('dataset.snapshot_removal.recursive')).toBeChecked();
    await expect(page.getByTestId('dataset.snapshot_removal.disable_plans')).not.toBeChecked();
    expect(f.removals).toEqual([]);
    await page.getByTestId('dataset.snapshot_removal.preview').click();
    await expect(page.getByTestId('dataset.snapshot_removal.acknowledgement')).not.toBeChecked();
    await page.getByTestId('dataset.snapshot_removal.acknowledgement').check();
    await page.getByTestId('dataset.snapshot_removal.continue').click();
    await page.getByTestId('dataset.snapshot_removal.final.confirm').click();
    await expect(page.getByTestId('dataset.snapshot_removal.error')).toContainText(copy['dataset.snapshot_removal.stale']);
    await expect(page.getByTestId('dataset.snapshot_removal.inventory')).toHaveCount(0);
    await expect(page.getByTestId('dataset.snapshot_removal.disable_plans')).not.toBeChecked();
    expect(f.previews).toHaveLength(3); expect(f.removals).toHaveLength(1);
    await page.getByTestId('dataset.snapshot_removal.preview').click();
    await expect(page.getByTestId('dataset.snapshot_removal.acknowledgement')).not.toBeChecked();
    expect(f.removals).toHaveLength(1);
  });
}

test('unknown removal outcome blocks a fresh preview and replay', async ({ page }) => {
  const f = await fixture(page, 'en', { unknown: true });
  await page.goto('/admin/datasets/42/plans');
  await page.getByTestId('dataset.snapshot_removal.preview').click();
  await page.getByTestId('dataset.snapshot_removal.acknowledgement').check();
  await page.getByTestId('dataset.snapshot_removal.continue').click();
  await page.getByTestId('dataset.snapshot_removal.final.confirm').click();
  await expect(page.getByTestId('dataset.snapshot_removal.error')).toContainText(enStorage['dataset.snapshot_removal.unknown']);
  await expect(page.getByTestId('dataset.snapshot_removal.preview')).toBeDisabled();
  expect(f.removals).toHaveLength(1);
});

test('members and older APIs expose no removal controls', async ({ page }) => {
  const f = await fixture(page, 'en', { level: 1, supported: false });
  await page.goto('/app/datasets/42/plans');
  await expect(page.getByTestId('dataset.plans.empty')).toBeVisible();
  await expect(page.getByTestId('dataset.snapshot_removal')).toHaveCount(0);
  expect(f.previews).toEqual([]); expect(f.removals).toEqual([]);
});

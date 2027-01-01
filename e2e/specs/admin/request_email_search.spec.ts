import { expect, test } from '@playwright/test';

import { bootstrapVpsAdminWindow, failEnvelope, installHaveApiMock, jsonFulfill, setUiSettingsLocalStorage } from '../../fixtures';
import { expectNoDocumentHorizontalOverflow } from '../../helpers/horizontalOverflow';

const address = 'alex+vps@example.test';
const registration = {
  id: 401, state: 'denied', login: 'alex', email: address, user: null, created_at: '2026-12-10T12:00:00Z',
};

for (const language of ['cs', 'en'] as const) {
  test(`@pr-smoke @pr-smoke-mobile registration email without an account in ${language}`, async ({ page }) => {
    await setUiSettingsLocalStorage(page, { language, theme: 'dark' });
    await bootstrapVpsAdminWindow(page);
    const cursors: (string | null)[] = [];
    let userLookups = 0;
    await installHaveApiMock(page, {
      user: { id: 1, login: 'admin', level: 100 },
      handlers: {
        'GET user_request/changes': () => ({ changes: [] }),
        'GET users': () => { userLookups++; return { users: [] }; },
        'GET user_request/registrations': ({ searchParams }) => {
          expect(searchParams.has('registration[email]')).toBe(false);
          expect(searchParams.has('registration[q]')).toBe(false);
          if (searchParams.has('registration[state]')) return { registrations: [] };
          const cursor = searchParams.get('registration[from_id]');
          cursors.push(cursor);
          if (!cursor) return { registrations: Array.from({ length: 100 }, (_, i) => ({
            ...registration, id: 600 - i, email: address + '.invalid',
          })) };
          return { registrations: [registration, { ...registration, id: 400, state: 'pending_correction' }] };
        },
        'GET user_request/registrations/401': () => ({ registration }),
      },
    });
    await page.goto('/admin/requests');
    const input = page.getByTestId('admin.requests.smart_filter.input');
    await expect(page.getByTestId('admin.requests.empty')).toBeVisible();
    const queueUrl = page.url();
    await input.fill('  Alex+VPS@example.test  ');
    await input.press('Enter');
    const result = page.getByTestId('admin.requests.email.result.401');
    await expect(result).toBeVisible();
    await expect(page.getByTestId('admin.requests.email.result.400')).toBeVisible();
    await expect(page.getByTestId('admin.requests.email')).toContainText(language === 'cs' ? 'Registrace' : 'Registrations');
    expect(cursors).toEqual([null, '501']);
    expect(userLookups).toBe(0);
    await expect(page).toHaveURL(queueUrl);
    await expectNoDocumentHorizontalOverflow(page);
    await result.click();
    await expect(page).toHaveURL(/\/admin\/requests\/registration\/401\?returnTo=/);
    expect(decodeURIComponent(page.url())).not.toContain('@');
  });
}

test('@pr-smoke @pr-smoke-mobile email lookup keeps failures retryable and distinguishes partial results', async ({ page }) => {
  await setUiSettingsLocalStorage(page, { language: 'en', theme: 'light' });
  await bootstrapVpsAdminWindow(page);
  let reads = 0;
  await installHaveApiMock(page, {
    user: { id: 1, login: 'admin', level: 100 },
    handlers: {
      'GET user_request/changes': () => ({ changes: [] }),
      'GET user_request/registrations': ({ searchParams }) => {
        if (searchParams.has('registration[state]')) return { registrations: [] };
        reads++;
        if (reads === 6) return jsonFulfill(failEnvelope('Unavailable'), 503);
        if (reads > 6) return { registrations: [] };
        return { registrations: Array.from({ length: 100 }, (_, i) => ({
          ...registration, id: 1001 - reads * 100 - i,
        })) };
      },
    },
  });
  await page.goto('/admin/requests?state=ignored');
  const input = page.getByTestId('admin.requests.smart_filter.input');
  await input.fill('other@example.test');
  await page.getByTestId('admin.requests.smart.suggest.email').click();
  const dialog = page.getByTestId('admin.requests.email');
  await expect(dialog).toContainText('500');
  await expect(dialog).toContainText('No matches so far');
  const more = page.getByTestId('admin.requests.email.more');
  await more.click();
  await expect(more).toHaveText('Retry');
  await more.click();
  await expect(dialog).toContainText('No registrations found');
  expect(reads).toBe(7);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(/state=ignored/);
});

test('@pr-smoke @pr-smoke-mobile email search preserves applicant lookup by login', async ({ page }) => {
  await bootstrapVpsAdminWindow(page);
  await installHaveApiMock(page, {
    user: { id: 1, login: 'admin', level: 100 },
    handlers: {
      'GET user_request/changes': () => ({ changes: [] }),
      'GET user_request/registrations': () => ({ registrations: [] }),
      'GET users': () => ({ users: [{ id: 42, login: 'alex', level: 1 }] }),
    },
  });
  await page.goto('/admin/requests');
  const input = page.getByTestId('admin.requests.smart_filter.input');
  await input.fill('alex');
  await page.getByTestId('admin.requests.smart.suggest.user.42').click();
  await expect(page).toHaveURL(/user=42/);
  await expect(page.getByTestId('admin.requests.email')).toHaveCount(0);
});

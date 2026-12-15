import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { bootstrapVpsAdminWindow, installHaveApiMock, setUiSettingsLocalStorage } from '../../fixtures';
import { clickShellControl } from '../../helpers/shellNavigation';

// Default CI fixture mirrors the pinned router's 600px terminal + 280px keyboard.
// Set E2E_CONSOLE_ROUTER_SOURCE to the theme-aware console_router source to
// exercise its actual renderer with synthetic feed responses.
const geometryFixture = `<!doctype html><html><body>
<div id="terminal" style="height:600px;background:black;color:white;font:16px monospace">Synthetic console: login:</div>
<div class="keyboardContainer" style="height:280px;background:#ddd">Synthetic keyboard <button>Enter</button></div>
</body></html>`;
const assets = new Set([
  'xterm.css',
  'simple-keyboard.css',
  'keyboard.css',
  'xterm.js',
  'addon-fit.js',
  'console.js',
  'simple-keyboard.js',
  'keyboard.js',
  'haveapi-client.js',
]);

for (const language of ['cs', 'en'] as const) {
  test(`@pr-smoke @pr-smoke-mobile console and keyboard fit the viewport (${language})`, async ({ page }, testInfo) => {
    const mobile = testInfo.project.name.includes('mobile');
    if (!mobile) await page.setViewportSize({ width: 1366, height: 768 });
    await bootstrapVpsAdminWindow(page);
    await setUiSettingsLocalStorage(page, { language, theme: 'dark' });
    let creations = 0;
    let validations = 0;
    let deletions = 0;
    let frameLoads = 0;
    let feedCalls = 0;
    const settingsWrites: string[] = [];
    page.on('request', (request) => {
      if (request.method() === 'PUT' && new URL(request.url()).pathname.includes('/webui_user_settings/')) {
        settingsWrites.push(request.url());
      }
    });
    const source = process.env['E2E_CONSOLE_ROUTER_SOURCE'];
    if (source) await page.emulateMedia({ colorScheme: 'light' });
    await page.route('https://console.example.test/**', async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname.startsWith('/console/feed/')) {
        const request = route.request();
        const body = new URLSearchParams(request.postData() ?? '');
        expect(request.method()).toBe('POST');
        expect([...body.keys()].sort()).toEqual(['height', 'keys', 'session', 'width']);
        expect(body.get('session')).toBe('FIXTURE');
        expect(body.get('keys')).toBe('');
        const output = feedCalls++ === 0 ? 'Synthetic console: login: ' : '';
        return route.fulfill({
          json: { data: Buffer.from(output).toString('base64'), session: Boolean(source) },
        });
      }
      if (url.pathname === '/console/123') {
        frameLoads++;
        expect(url.searchParams.getAll('parent_origin')).toEqual([new URL(page.url()).origin]);
        expect(url.searchParams.getAll('session')).toEqual(['FIXTURE']);
        const body = source
          ? (await readFile(path.join(source, 'views/console.erb'), 'utf8'))
              .replace(/<%= Time.now.to_i %>/g, 'fixture')
              .replace('<%= vps_id %>', '123')
              .replace('<%= session %>', 'FIXTURE')
          : geometryFixture;
        return route.fulfill({ contentType: 'text/html; charset=utf-8', body });
      }
      const file = url.pathname.slice(1);
      if (source && assets.has(file)) {
        return route.fulfill({
          contentType: file.endsWith('.css') ? 'text/css' : 'text/javascript; charset=utf-8',
          body: await readFile(path.join(source, 'public', file)),
        });
      }
      return route.abort();
    });
    await installHaveApiMock(page, {
      user: { id: 1, login: 'console-review', level: language === 'cs' ? 90 : 1 },
      handlers: {
        'GET vpses/123': () => ({
          vps: {
            id: 123,
            hostname: 'console-demo.example',
            is_running: true,
            object_state: 'active',
            node: { id: 1, location: { remote_console_server: 'https://console.example.test' } },
          },
        }),
        'GET ip_addresses': () => ({ ip_addresses: [] }),
        'GET transaction_chains': () => ({ transaction_chains: [] }),
        'GET webui_user_settings': () => ({ webui_user_settings: [{ id: 1, namespace: 'ui', key: 'theme', value: 'dark' }] }),
        'GET vpses/123/console_token': () => {
          validations++;
          return { console_token: { token: 'FIXTURE', expiration: '2027-12-31T00:00:00Z' } };
        },
        'POST vpses/123/console_token': () => {
          creations++;
          return { console_token: { token: 'FIXTURE', expiration: '2027-12-31T00:00:00Z' } };
        },
        'DELETE vpses/123/console_token': () => {
          deletions++;
          return { console_token: {} };
        },
      },
    });
    await page.goto(`/${language === 'cs' ? 'admin' : 'app'}/vps/123/console`);
    const viewport = page.getByTestId('vps.console.viewport');
    const iframe = page.getByTestId('vps.console.iframe');
    const keyboard = page.frameLocator('[data-testid="vps.console.iframe"]').locator('.keyboardContainer');
    await expect(keyboard).toBeVisible();
    await expect.poll(() => validations).toBeGreaterThan(0);
    await expect(page.getByTestId('vps.console.validation_error')).toHaveCount(0);
    await expect(page.getByTestId('vps.header')).toHaveCount(0);
    await expect(page.getByTestId('contextual.help.panel')).toHaveCount(0);
    await expect(page.getByTestId('contextual.help.toggle')).toHaveCount(0);
    await expect(page.getByTestId('vps.console.header')).toContainText('console-demo.example');
    const assertFits = async () => {
      const height = page.viewportSize()!.height;
      await expect
        .poll(async () => (await viewport.boundingBox())!.y + (await viewport.boundingBox())!.height)
        .toBeLessThanOrEqual(height);
      // Playwright's cross-frame box adds the parent offset without applying
      // ancestor CSS transforms. Project the child's rectangle through the iframe.
      const frameBox = (await iframe.boundingBox())!;
      const localBottom = await keyboard.evaluate((element) => element.getBoundingClientRect().bottom);
      const innerHeight = await iframe
        .contentFrame()
        .locator('body')
        .evaluate(() => window.innerHeight);
      expect(frameBox.y + (localBottom * frameBox.height) / innerHeight).toBeLessThanOrEqual(height);
      const frame = await iframe
        .contentFrame()
        .locator('body')
        .evaluate((body) => ({
          width: body.scrollWidth,
          height: body.scrollHeight,
          viewWidth: window.innerWidth,
          viewHeight: window.innerHeight,
        }));
      expect(frame.height).toBeLessThanOrEqual(frame.viewHeight);
      expect(frame.width).toBeLessThanOrEqual(frame.viewWidth);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1)).toBe(true);
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
    };
    await assertFits();
    if (source) {
      const child = iframe.contentFrame();
      const body = child.locator('body');
      const keys = child.locator('.simple-keyboard-main .hg-button');
      const terminal = await body.evaluateHandle(() => Reflect.get(window, 'remoteConsole').term);
      const originalSrc = await iframe.getAttribute('src');
      const expectTheme = async (theme: 'light' | 'dark') => {
        const dark = theme === 'dark';
        await expect(child.locator('html')).toHaveAttribute('data-theme', theme);
        await expect(body).toHaveCSS('background-color', dark ? 'rgb(17, 31, 51)' : 'rgb(255, 255, 255)');
        await expect(keys.first()).toHaveCSS('background-color', dark ? 'rgb(31, 57, 89)' : 'rgb(255, 255, 255)');
        await expect.poll(() => terminal.evaluate(term => term.options.theme.background)).toBe(dark ? '#111f33' : '#ffffff');
        expect(await body.evaluate((_, original) => Reflect.get(window, 'remoteConsole').term === original, terminal)).toBe(true);
        await expect(child.locator('.xterm-rows')).toContainText('Synthetic console: login:');
        await expect(iframe).toHaveAttribute('src', originalSrc!);
      };
      // The explicit host preference wins over the opposite system appearance.
      await expectTheme('dark');
      await clickShellControl(page, 'shell.user-menu-button', mobile);
      await page.getByTestId('shell.interface-preferences.theme.light').click();
      await page.emulateMedia({ colorScheme: 'dark' });
      await expectTheme('light');
      await page.getByTestId('shell.interface-preferences.theme.system').click();
      await expectTheme('dark');
      await page.emulateMedia({ colorScheme: 'light' });
      await expectTheme('light');
      await page.getByTestId('shell.interface-preferences.theme.account').click();
      await expectTheme('dark');
      await clickShellControl(page, 'shell.user-menu-button', mobile);
      if (mobile) await page.getByTestId('nav.drawer.close').tap();
      const lastFeed = feedCalls;
      await expect.poll(() => feedCalls).toBeGreaterThan(lastFeed);
      expect(settingsWrites).toEqual([]);
      await terminal.dispose();
    }
    await page.screenshot({ path: testInfo.outputPath(`console-${language}-${mobile ? 'mobile' : 'laptop'}.png`) });
    if (!mobile) {
      await page.setViewportSize({ width: 1280, height: 640 });
      await assertFits();
      await page.setViewportSize({ width: 1920, height: 1080 });
      await assertFits();
    }
    await page.getByTestId('vps.console.focus').click();
    await expect(page.getByTestId('vps.console.exit_focus')).toBeVisible();
    await page.getByTestId('vps.console.exit_focus').click();
    await assertFits();
    expect(creations).toBe(1);
    expect(deletions).toBe(0);
    expect(frameLoads).toBe(1);
  });
}


for (const language of ['cs', 'en'] as const) for (const state of ['loading', 'disconnected'] as const) {
  test(`@pr-smoke @pr-smoke-mobile console ${state} messages keep their size at narrow widths (${language})`, async ({ page }, testInfo) => {
    await page.clock.install();
    await bootstrapVpsAdminWindow(page);
    await setUiSettingsLocalStorage(page, { language, theme: language === 'cs' ? 'dark' : 'light' });
    const held: import('@playwright/test').Route[] = [];
    await page.route('https://console.example.test/**', (route) => { held.push(route); });
    let creations = 0;
    await installHaveApiMock(page, {
      user: { id: 1, login: 'console-review', level: 1 },
      handlers: {
        'GET vpses/123': () => ({ vps: {
          id: 123, hostname: 'console-demo.example', is_running: true, object_state: 'active',
          node: { id: 1, location: { remote_console_server: 'https://console.example.test' } },
        } }),
        'GET ip_addresses': () => ({ ip_addresses: [] }),
        'GET transaction_chains': () => ({ transaction_chains: [] }),
        'POST vpses/123/console_token': () => {
          creations++;
          return { console_token: { token: 'FIXTURE', expiration: '2027-12-31T00:00:00Z' } };
        },
      },
    });
    await page.goto('/app/vps/123/console', { waitUntil: 'domcontentloaded' });
    const loading = page.getByTestId('vps.console.iframe_loading');
    await expect(loading).toBeVisible();
    if (state === 'disconnected') await page.clock.runFor(12_200);
    const overlay = page.getByTestId(state === 'loading' ? 'vps.console.iframe_loading' : 'vps.console.embed_fallback');
    await expect(overlay).toBeVisible();
    for (const width of [320, 768]) {
      await page.setViewportSize({ width, height: 900 });
      const geometry = await overlay.evaluate((element) => {
        const box = element.getBoundingClientRect();
        const range = document.createRange(); range.selectNodeContents(element);
        return { width: box.width, layoutWidth: (element as HTMLElement).offsetWidth,
          documentWidth: document.documentElement.scrollWidth,
          text: [...range.getClientRects()].filter(r => r.width > 0).map(r => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom })),
          bounds: { left: box.left, right: box.right, top: box.top, bottom: box.bottom } };
      });
      // Application messages and their actions must not inherit the terminal scale.
      expect(geometry.width / geometry.layoutWidth).toBeCloseTo(1, 2);
      expect(geometry.documentWidth).toBeLessThanOrEqual(width + 1);
      for (const rect of geometry.text) {
        expect(rect.left).toBeGreaterThanOrEqual(geometry.bounds.left - 1);
        expect(rect.right).toBeLessThanOrEqual(geometry.bounds.right + 1);
        expect(rect.top).toBeGreaterThanOrEqual(geometry.bounds.top - 1);
        expect(rect.bottom).toBeLessThanOrEqual(geometry.bounds.bottom + 1);
      }
      if (state === 'disconnected') {
        const reconnect = page.getByTestId('vps.console.fallback.reconnect');
        const coarse = await page.evaluate(() => matchMedia('(any-pointer: coarse)').matches);
        const box = (await reconnect.boundingBox())!;
        expect(box.height).toBeGreaterThanOrEqual(coarse ? 44 : 32);
        await reconnect.focus(); await expect(reconnect).toBeFocused();
      }
    }
    if (state === 'disconnected') {
      await page.getByTestId('vps.console.fallback.reconnect').click();
      await expect(loading).toBeVisible();
    }
    expect(creations).toBe(1);
    // Fulfill held fixture documents; aborting them creates opaque browser-error
    // documents where the test bootstrap cannot access localStorage.
    for (const route of held) await route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body>Synthetic console</body></html>' }).catch(() => {});
  });
}


for (const [language, theme, colorScheme] of [['cs', 'dark', 'light'], ['en', 'light', 'dark'], ['cs', 'system', 'dark'], ['en', 'system', 'light']] as const) {
  test(`@pr-smoke @pr-smoke-mobile console revoke confirmation keeps readable text (${language} ${theme} ${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await bootstrapVpsAdminWindow(page);
    await setUiSettingsLocalStorage(page, { language, theme });
    await page.route('https://console.example.test/**', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body>Synthetic console</body></html>' }));
    let creations = 0, deletions = 0;
    await installHaveApiMock(page, { user: { id: 1, login: 'console-review', level: 1 }, handlers: {
      'GET vpses/123': () => ({ vps: { id: 123, hostname: 'console-demo.example', is_running: true, object_state: 'active', node: { id: 1, location: { remote_console_server: 'https://console.example.test' } } } }),
      'GET ip_addresses': () => ({ ip_addresses: [] }), 'GET transaction_chains': () => ({ transaction_chains: [] }),
      'POST vpses/123/console_token': () => { creations++; return { console_token: { token: 'FIXTURE', expiration: '2027-12-31T00:00:00Z' } }; },
      'DELETE vpses/123/console_token': () => { deletions++; return { console_token: {} }; },
    } });
    await page.goto('/app/vps/123/console');
    await expect(page.getByTestId('vps.console.frame_status')).toContainText(language === 'cs' ? 'Připojeno' : 'Connected');
    await page.getByTestId('vps.console.revoke_session').click();
    const confirm = page.getByTestId('vps.console.revoke_session_dialog.confirm');
    const contrast = () => confirm.evaluate(element => {
      const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1;
      const ctx = canvas.getContext('2d')!;
      const rgba = (css: string) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = css; ctx.fillRect(0, 0, 1, 1); const d = ctx.getImageData(0, 0, 1, 1).data; return [d[0]!, d[1]!, d[2]!, d[3]! / 255]; };
      const over = (f: number[], b: number[]) => f.slice(0, 3).map((x, i) => x * f[3]! + b[i]! * (1 - f[3]!));
      const lum = (c: number[]) => c.map(v => { const n = v / 255; return n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i]!, 0);
      const chain: Element[] = []; for (let n: Element | null = element; n; n = n.parentElement) chain.unshift(n);
      let bg = [255, 255, 255]; for (const n of chain) bg = over(rgba(getComputedStyle(n).backgroundColor), bg);
      const fg = over(rgba(getComputedStyle(element).color), bg), x = lum(bg), y = lum(fg);
      return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
    });
    for (const width of [320, 768]) {
      await page.setViewportSize({ width, height: 900 }); await page.mouse.move(0, 0);
      await expect.poll(contrast).toBeGreaterThanOrEqual(4.5);
      await confirm.hover(); await expect.poll(contrast).toBeGreaterThanOrEqual(4.5);
      await page.getByTestId('vps.console.revoke_session_dialog.cancel').focus(); await page.keyboard.press('Tab');
      await expect(confirm).toBeFocused(); await expect.poll(contrast).toBeGreaterThanOrEqual(4.5);
    }
    await page.getByTestId('vps.console.revoke_session_dialog.cancel').click();
    expect(creations).toBe(1); expect(deletions).toBe(0);
  });
}

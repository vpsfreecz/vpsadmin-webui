'use strict';

const assert = require('node:assert/strict');
const { once } = require('node:events');
const { mkdtempSync, rmSync, writeFileSync } = require('node:fs');
const { createServer } = require('node:http');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const test = require('node:test');

let origin, server, provider, directory, credentialDirectory, gate;
let sequence = 0;
let refreshFailure;
const refreshes = [], revoked = [], used = new Set();
const providerRequests = [];
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const deferred = () => { let resolve; const promise = new Promise((r) => { resolve = r; }); return { promise, resolve }; };
function holdRefresh(fail = false) {
  const entered = deferred(), release = deferred();
  gate = { entered, release, fail };
  return gate;
}
const cookieOf = (response) => response.headers.getSetCookie().find((value) => value.startsWith('webui_next_sess=')).split(';', 1)[0];
const request = (path, cookie, signal) => fetch(origin + path, {
  redirect: 'manual', signal,
  headers: { 'x-forwarded-proto': 'https', 'sec-fetch-site': 'same-origin', ...(cookie ? { cookie } : {}) },
});
async function login() {
  const start = await request('/oauth/login');
  const state = new URL(start.headers.get('location')).searchParams.get('state');
  const cookie = cookieOf(start); await start.text();
  const callback = await request(`/oauth/callback?code=fixture-${++sequence}&state=${state}`, cookie);
  assert.equal(callback.status, 302);
  const authenticated = cookieOf(callback); await callback.text();
  return authenticated;
}
async function session(cookie, suffix = '', signal) {
  const response = await request('/session.json' + suffix, cookie, signal);
  assert.equal(response.status, 200);
  return response.json();
}

test.before(async () => {
  provider = createServer(async (req, res) => {
    const chunks = []; for await (const chunk of req) chunks.push(chunk);
    const params = new URLSearchParams(Buffer.concat(chunks).toString());
    providerRequests.push({
      type: req.url === '/revoke' ? 'revoke' : params.get('grant_type'),
      clientIp: req.headers['client-ip'] ?? null,
      userAgent: req.headers['user-agent'] ?? null,
    });
    res.setHeader('content-type', 'application/json');
    if (req.url === '/revoke') { revoked.push(params.get('token')); return res.end('{}'); }
    if (params.get('grant_type') === 'authorization_code') {
      return res.end(JSON.stringify({ access_token: params.get('code'), refresh_token: params.get('code'), expires_in: 1 }));
    }
    const token = params.get('refresh_token'); refreshes.push(token);
    if (refreshFailure) { res.statusCode = refreshFailure.status; return res.end(refreshFailure.body); }
    const currentGate = gate;
    if (currentGate) { currentGate.entered.resolve(); await currentGate.release.promise; }
    if (used.has(token) || currentGate?.fail) {
      res.statusCode = 400; return res.end(JSON.stringify({ error: 'invalid_grant' }));
    }
    used.add(token);
    res.end(JSON.stringify({ access_token: `renewed-${token}`, refresh_token: `rotated-${token}`, expires_in: 3600 }));
  });
  provider.listen(0, '127.0.0.1'); await once(provider, 'listening');
  const providerOrigin = `http://127.0.0.1:${provider.address().port}`;
  directory = mkdtempSync(join(tmpdir(), 'bff-concurrency-'));
  credentialDirectory = mkdtempSync(join(tmpdir(), 'bff-concurrency-creds-'));
  for (const [name, value] of [
    ['oauth-client-id', 'fixture-client'],
    ['oauth-client-secret', 'fixture-secret'],
    ['session-secret', 'fixture-session-signing-secret-long-enough'],
  ]) writeFileSync(join(credentialDirectory, name), value);
  for (const name of ['OAUTH_CLIENT_ID', 'OAUTH_CLIENT_SECRET', 'SESSION_SECRET']) delete process.env[name];
  Object.assign(process.env, {
    CREDENTIALS_DIRECTORY: credentialDirectory,
    BFF_RUNTIME_MODE: 'legacy-test',
    NODE_ENV: 'test',
    OAUTH_AUTHORIZE_URL: 'https://auth.example.test/authorize',
    OAUTH_TOKEN_URL: providerOrigin + '/token', OAUTH_REVOKE_URL: providerOrigin + '/revoke',
    OAUTH_REDIRECT_URI: 'https://ui.example.test/oauth/callback',
    SESSION_STORE_PATH: directory,
    LOGIN_RATE_LIMIT_MAX: '100',
  });
  server = require('./server').app.listen(0, '127.0.0.1'); await once(server, 'listening');
  origin = `http://127.0.0.1:${server.address().port}`;
});
test.after(async () => {
  gate?.release.resolve();
  await Promise.all([server, provider].map((s) => new Promise((resolve) => s.close(resolve))));
  rmSync(directory, { force: true, recursive: true });
  rmSync(credentialDirectory, { force: true, recursive: true });
});
test.afterEach(() => { gate?.release.resolve(); gate = undefined; refreshFailure = undefined; });

test('overlapping bootstraps exchange once and all read the persisted rotation', async () => {
  const cookie = await login(), held = holdRefresh(), before = refreshes.length;
  const first = session(cookie, '?first'); await held.entered.promise;
  const others = Array.from({ length: 7 }, (_, i) => session(cookie, `?other=${i}`));
  await pause(80); held.release.resolve();
  const results = await Promise.all([first, ...others]);
  assert.equal(refreshes.length - before, 1);
  assert.ok(results[0].accessToken);
  assert.ok(results.every((r) => r.accessToken === results[0].accessToken));
  assert.equal((await session(cookie)).accessToken, results[0].accessToken);
});

test('logout waits for rotation, revokes the new tokens and cannot be resurrected', async () => {
  const before = providerRequests.length;
  const cookie = await login(), held = holdRefresh();
  const first = session(cookie); await held.entered.promise;
  const logout = request('/oauth/logout', cookie);
  await pause(40); held.release.resolve();
  const refreshed = await first, response = await logout; await response.text();
  assert.equal(response.status, 302);
  assert.ok(revoked.includes(refreshed.accessToken));
  assert.ok(revoked.includes(refreshed.accessToken.replace('renewed-', 'rotated-')));
  assert.equal((await session(cookie)).accessToken, null);
  assert.deepEqual(providerRequests.slice(before).map(({ type, clientIp, userAgent }) => ({
    type, clientIp, userAgent,
  })), [
    { type: 'authorization_code', clientIp: '127.0.0.1', userAgent: 'vpsadmin-webui' },
    { type: 'refresh_token', clientIp: null, userAgent: 'vpsadmin-webui' },
    { type: 'revoke', clientIp: null, userAgent: 'vpsadmin-webui' },
    { type: 'revoke', clientIp: null, userAgent: 'vpsadmin-webui' },
  ]);
});

test('failed refresh is persisted once and queued readers stay anonymous', async () => {
  const cookie = await login(), held = holdRefresh(true), before = refreshes.length;
  const first = session(cookie); await held.entered.promise;
  const second = session(cookie, '?second'); await pause(40); held.release.resolve();
  for (const result of await Promise.all([first, second])) assert.equal(result.accessToken, null);
  assert.equal(refreshes.length - before, 1);
  assert.equal((await session(cookie)).accessToken, null);
});

test('disconnect during refresh does not unlock before saving; queued logout still wins', async () => {
  const cookie = await login(), held = holdRefresh();
  const controller = new AbortController();
  const first = session(cookie, '?abort', controller.signal).catch((e) => e);
  await held.entered.promise; controller.abort(); await first;
  const logout = request('/oauth/logout', cookie);
  await pause(40); held.release.resolve();
  const response = await logout; assert.equal(response.status, 302); await response.text();
  assert.equal((await session(cookie)).accessToken, null);
});

test('a blocked refresh does not serialize another user', async () => {
  const a = await login(), b = await login();
  const ready = await session(b);
  const held = holdRefresh(); const blocked = session(a); await held.entered.promise;
  try { assert.equal((await session(b)).accessToken, ready.accessToken); }
  finally { held.release.resolve(); await blocked; }
});

test('a disconnected queued reader is skipped without blocking later requests', async () => {
  const cookie = await login(), held = holdRefresh();
  const first = session(cookie); await held.entered.promise;
  const controller = new AbortController();
  const skipped = session(cookie, '?queued-abort', controller.signal).catch((e) => e);
  await pause(40); controller.abort(); await skipped;
  const third = session(cookie, '?third');
  held.release.resolve();
  assert.equal((await third).accessToken, (await first).accessToken);
});

for (const failure of [
  { status: 503, body: '{"error":"provider_unavailable"}' },
  { status: 429, body: '{"error":"slow_down"}' },
  { status: 400, body: '{"error":"invalid_client"}' },
  { status: 200, body: 'malformed' },
]) test(`temporary renewal failure ${failure.status}/${failure.body} retains the login for retry`, async () => {
  const cookie = await login();
  refreshFailure = failure;
  const response = await request('/session.json', cookie);
  assert.equal(response.status, 503);
  assert.match(response.headers.get('cache-control'), /no-store/);
  assert.equal(response.headers.get('retry-after'), '5');
  assert.deepEqual(await response.json(), { error: 'session_refresh_unavailable' });
  refreshFailure = undefined;
  const recovered = await session(cookie);
  assert.match(recovered.accessToken, /^renewed-/);
  assert.ok(recovered.sessionKey);
  assert.ok(recovered.sessionExpiresAt > Date.now() + 24 * 60 * 60 * 1000);
});
test('login and passkey outages preserve cookie lifetime and expose only a safe localized retry', async () => {
  for (const path of ['/oauth/login?next=%2Fadmin%2Fusers&theme=dark', '/oauth/passkey?lang=cs']) {
    const cookie = await login(); refreshFailure = {status:503,body:'{"error":"temporary"}'};
    const response = await request(path, cookie);
    assert.equal(response.status, 503);
    const html = await response.text();
    assert.match(html, /temporarily unavailable/);
    assert.ok(!html.includes('fixture-secret'));
    assert.ok(!html.includes('refresh_token'));
    refreshFailure = undefined;
    assert.ok((await session(cookie)).accessToken);
  }
});

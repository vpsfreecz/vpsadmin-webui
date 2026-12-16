'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { accountLoginHint, registerAccountSwitch } = require('./account-switch');

test('login hints are bounded text rather than arrays or control characters', () => {
  assert.equal(accountLoginHint('  another.user  '), 'another.user');
  for (const value of [undefined, [], ['user'], {}, 'a'.repeat(129), 'a\nb', '']) {
    assert.equal(accountLoginHint(value), undefined);
  }
});

test('an unconfigured revoke provider fails clearly without changing the existing login', async () => {
  let handler;
  let calls = 0;
  registerAccountSwitch({ post: (_path, _limit, callback) => { handler = callback; } }, {
    rateLimit: () => {}, webOrigin: 'https://webui.test', canRevoke: false,
    revoke: () => { calls += 1; }, cookieName: 'session',
  });
  const oauth = { access_token: 'private-test-token' };
  const request = { session: { oauth }, query: {}, get: (name) => name === 'origin' ? 'https://webui.test' : undefined };
  const response = {
    code: 0, body: '', setHeader() {},
    status(code) { this.code = code; return this; },
    type() { return this; },
    send(body) { this.body = body; return this; },
  };
  await handler(request, response);
  assert.equal(response.code, 503);
  assert.equal(calls, 0);
  assert.equal(request.session.oauth, oauth);
  assert.match(response.body, /Account switch failed/);
  assert.equal(response.body.includes('private-test-token'), false);
});

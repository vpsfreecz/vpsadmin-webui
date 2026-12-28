'use strict';
function isInvalidRefreshGrant(status, body) {
  if (status !== 400 && status !== 401) return false;
  try { return JSON.parse(body)?.error === 'invalid_grant'; } catch { return false; }
}
module.exports = { isInvalidRefreshGrant };

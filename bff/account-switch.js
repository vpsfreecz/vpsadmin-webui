'use strict';

const { clearSessionCookie, destroySession, isSameOriginRequest, sanitizeNext } = require('./security');
// The cumulative preview predates the separate OAuth-theme feature.
function parseTheme(value) { return ['light', 'dark', 'auto'].includes(value) ? value : undefined; }
const { preferredLanguage, renderOAuthErrorPage, setOAuthRecoverySecurityHeaders } = require('./oauth-error-page');

function accountLoginHint(value) {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= 128 &&
    !/[\u0000-\u001f\u007f]/.test(value) ? value.trim() : undefined;
}

function registerAccountSwitch(app, options) {
  app.post('/oauth/switch-user', options.rateLimit, async (req, res) => {
    setOAuthRecoverySecurityHeaders(res);
    const recover = (status) => res.status(status).type('html').send(
      renderOAuthErrorPage(preferredLanguage(req.get('accept-language')), req.query.theme, true),
    );
    if (!isSameOriginRequest(req, options.webOrigin)) return recover(403);
    if (!options.canRevoke) return recover(503);
    let oauth;
    try { oauth = await options.freshOAuth(req); }
    catch (error) {
      if (error?.code === 'oauth_refresh_unavailable') return recover(503);
      throw error;
    }
    if (!oauth?.access_token) return recover(401);

    // PHP's close_sso contract is handled only by access-token revocation.
    // Refresh-only success must not be mistaken for SSO closure.
    if (!await options.revoke(oauth.access_token, true)) return recover(502);
    await options.revoke(oauth.refresh_token);
    try {
      await destroySession(req);
    } catch {
      clearSessionCookie(res, options.cookieName);
      return recover(500);
    }
    clearSessionCookie(res, options.cookieName);
    const query = new URLSearchParams({ next: sanitizeNext(req.query.next) });
    const hint = accountLoginHint(req.query.user);
    if (hint) query.set('user', hint);
    const theme = parseTheme(req.query.theme);
    if (theme) query.set('theme', theme);
    if (req.query.theme_return === '1') query.set('theme_return', '1');
    return res.redirect(303, '/oauth/login?' + query.toString());
  });
}

module.exports = { accountLoginHint, registerAccountSwitch };

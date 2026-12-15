# Configuration and persisted data reference

Canonical source reference: `3f31fce5`, reviewed 2026-10-03. Sources:
[runtime config](../../src/app/config.ts), [bootstrap](../../src/app/runtimeBootstrap.ts),
[Vite](../../vite.config.ts), [BFF](../../bff/server.js).
Defaults describe code, not verified values on any deployment host.

## Loading order and supported modes

Production builds select required BFF mode. Bootstrap validates bounded same-origin
`/config.json` and `/session.json` within one 15-second deadline and installs a
single runtime snapshot before mounting. Failure shows a bilingual retry screen;
it does not fall back to standalone browser credentials or config scripts.
`/config.js` remains a compatibility projection for explicit legacy builds.

Standalone Vite development and explicit legacy builds can load config.js and,
on dev/loopback, config.local.js. Runtime values override public VITE build inputs
and defaults in that mode. Never put secrets or bearer tokens in either surface.

Deployed OAuth code exchange/refresh tokens stay in the BFF; the authenticated
browser receives an access token through same-origin session JSON for direct
HaveAPI calls. An anonymous BFF snapshot cannot revive stored standalone OAuth.
Impersonation is bound to the validated base-session fingerprint, survives token
rotation within that session and is cleared on a new login or invalid binding.
See [authentication boundaries](ARCHITECTURE.md#authentication-and-session-lifecycle)
and [impersonation](ACTION_CONTRACTS.md#impersonation).

## Frontend controls

Paths below are relative to window.vpsAdmin unless explicitly VITE-only.

| Setting | Runtime / VITE equivalent | Default and interpretation |
| --- | --- | --- |
| API | api.url / VITE_API_URL; api.version / VITE_API_VERSION | https://api.vpsfree.cz; 7.0. Client appends /v7.0; version normalizes leading v. Use an owned API for live tests. |
| Router | webuiNext.basePath / VITE_ROUTER_BASENAME or VITE_BASE_PATH | Root. Vite asset base must match router and reverse proxy; changing only runtime does not relocate built assets. |
| HaveAPI | webuiNext.haveApi.authHeader/metaNamespace / VITE_HAVEAPI_AUTH_HEADER, VITE_HAVEAPI_META_NAMESPACE | BFF supplies X-HaveAPI-OAuth2-Token and _meta; standalone behavior must match description/API CORS. |
| UI persistence | webuiNext.uiSettings.persistence / VITE_UI_SETTINGS_PERSISTENCE | server, with local fallback; only explicit local disables server sync. |
| UI record | uiSettings.server.path/namespace/field under webuiNext / VITE_UI_SETTINGS_SERVER_PATH, VITE_UI_SETTINGS_NAMESPACE, VITE_UI_SETTINGS_FIELD | `/webui_user_settings`, `ui`, `settings`. The `field` specifies the aggregate record key. The adapter sends the aggregate as a JSON string and reserves `ui/theme` for the shared account choice. Set the path to `/webui_user_settings` with optional trailing slashes. The API base supplies the mount and version. An unsupported path or a conflicting record key reports a sync error before dispatch. |
| Login/logout | webuiNext.loginUrl/logoutUrl / VITE_LOGIN_URL, VITE_LOGOUT_URL | {basename}/oauth/login and /oauth/logout; BFF supplies root endpoints. |
| Recovery | webuiNext.passwordRecoveryUrl / VITE_PASSWORD_RECOVERY_URL | Unset in generic runtime; BFF supplies provider URL with client_id. |
| Passkey | webuiNext.passkeyRegistrationUrl | BFF supplies /oauth/passkey; enrollment stays on authentication origin. |
| Legacy links | webui.url / VITE_WEBUI_URL; webuiNext.legacyUrl / VITE_LEGACY_WEBUI_URL | Optional and distinct; not authorization bypasses. |
| Timezone | webuiNext.serverTimeZone, then serverTimeZone / VITE_SERVER_TIME_ZONE | Europe/Prague fallback; explicit account zone still takes precedence in display. |
| Status thresholds | webuiNext.publicStatus.ipv4Warn/ipv4Critical / VITE_PUBLIC_IPV4_WARN, VITE_PUBLIC_IPV4_CRITICAL | 64/16; rounded nonnegative, critical capped at warning. |
| Standalone OAuth | webuiNext.oauth2.* / VITE_OAUTH2_AUTHORIZE_URL, TOKEN_URL, CLIENT_ID, SCOPE, TYPE, FLOW, STORAGE, REDIRECT_PATH (each with VITE_OAUTH2_ prefix) | Provider defaults in config.ts; clientId hostname, scope all, type web_server, pkce flow, session storage, {basename}/oauth/callback. BFF does not obtain its secret from these fields. |

Vite-only controls: VITE_DEV_HOST/PORT (default port 5173), VITE_DEV_HTTPS and
VITE_DEV_HTTPS_KEY/CERT paths; VITE_API_PROXY_TARGET/PREFIX/SECURE for optional local
API proxy (prefix /api, certificate validation on). No proxy is configured by default.
Keep TLS validation on. VITE_PUBLIC_BASE_PATH is a build-base alias only; prefer
VITE_ROUTER_BASENAME for matched asset/router configuration. VITE_BUILD_SHA is a
build provenance override, not proof of clean source. VITE_ENABLE_DESIGN_SANDBOX
exposes the internal design sandbox in production when enabled; do not enable it
incidentally for a release. Heatmap configuration is a separate API/legacy fact;
see [URL eligibility](../../src/lib/nodeHeatmap.ts), not an invented VITE endpoint.

## BFF environment

The authoritative validator is [runtime-config.js](../../bff/runtime-config.js),
with credential parsing in [credentials.js](../../bff/credentials.js). Production
validates configuration and the writable, pre-existing session directory before
listening. The table describes source rules, not live secret values.

| Input | Production contract / default |
| --- | --- |
| BFF_RUNTIME_MODE | `production` by default; explicit `legacy-test` for fixtures only, forbidden with NODE_ENV=production |
| CREDENTIALS_DIRECTORY | Absolute directory containing raw regular files `oauth-client-id`, `oauth-client-secret`, `session-secret`; normally systemd LoadCredential |
| Retired OAUTH_CLIENT_ID / OAUTH_CLIENT_SECRET / SESSION_SECRET | Environment variables are rejected, including in legacy-test; do not migrate secrets back into environment or Nix store |
| PUBLIC_ORIGIN | Required canonical HTTPS origin |
| OAUTH_REDIRECT_URI | Required exact PUBLIC_ORIGIN + /oauth/callback |
| DOMAIN | Optional; if present must match PUBLIC_ORIGIN host; legacy-test callback fallback only |
| OAUTH_AUTHORIZE_URL / OAUTH_TOKEN_URL / OAUTH_REVOKE_URL | Required HTTPS endpoints on one provider origin; no query/fragment credentials |
| PASSWORD_RECOVERY_URL | Required same-provider URL; only matching client_id query accepted |
| API_URL / API_VERSION | Required HTTPS API URL and numeric version |
| HAVEAPI_AUTH_HEADER / HAVEAPI_META_NAMESPACE | Required valid header and underscore-prefixed namespace |
| OAUTH_SCOPE / OAUTH_TYPE / SESSION_COOKIE_NAME | Required validated strings; do not rely on legacy-test defaults in production |
| SESSION_STORE_PATH | Required existing writable absolute private directory; one BFF process per store |
| LEGACY_WEBUI_URL | Optional validated public URL |
| PORT / BFF_PORT | Default 3001; 1–65535, conflicting values fail; binds loopback |
| REFRESH_SKEW_MS | 60000; range 1–600000, less than session age |
| SESSION_MAX_AGE_MS | 2592000000 (30 days); range 60000–7776000000 |
| OAUTH_STATE_MAX_AGE_MS | 600000; range 1000–1800000, no greater than preauth age |
| PREAUTH_SESSION_MAX_AGE_MS | 600000; range 1000–1800000, no greater than session age |
| LOGIN_RATE_LIMIT_WINDOW_MS / LOGIN_RATE_LIMIT_MAX | 600000 / 20; ranges 1000–3600000 / 1–1000 |
| OAUTH_FETCH_TIMEOUT_MS / OAUTH_RESPONSE_MAX_BYTES | 10000 / 65536; ranges 100–30000 / 1024–1048576 |

Credential files are limited to 16 KiB, strict UTF-8, at most one terminal LF/CRLF;
symlinks, BOM, whitespace/control characters fail. Production secrets must meet
strength/length validation. Provision and transfer them privately; never print
contents. [BFF setup](../../bff/README.md#production-startup-contract) describes
the exact startup contract and the separate local test mode. The fixed single
trusted proxy hop requires a private loopback listener and a correctly configured
edge. Public configuration uses root paths; a subpath is not enabled just by
changing one VITE setting.

## Persisted data and recovery boundaries

| Data | Location / lifetime | Recovery consequence |
| --- | --- | --- |
| BFF OAuth session | Private file store, access/refresh tokens and signed cookie identity; single process per store | Preserve on routine code rollback. Losing store or changing signing secret can log users out; restoring old sessions can restore stale/revoked tokens. Never copy a production store into tests. |
| Browser access token | Runtime memory in BFF mode; optional vpsadmin_ui_next.oauth2 in session/local storage for standalone | Valid BFF session response clears standalone residue. Do not export storage or raw session.json in bug reports. |
| Impersonation | vpsadmin.ui.impersonation in sessionStorage: full borrowed token, target/session IDs, reason and return path | Sensitive credential; bound to the originating validated BFF session and overrides normal auth only while that binding remains valid. Return attempts server close before clearing/reload, but close failure is tolerated. Browser tab/session restoration is not a revocation guarantee. |
| Idle activity | `vpsadmin.idle.{sessionKey}` in localStorage with a stable BFF fingerprint, otherwise tab-local | Trusted pointer, key, wheel or touch activity extends the deadline. The API supplies the limit in `preferred_session_length` seconds. Zero disables the timer. The timer belongs to the login that started it and can complete logout after its credential expires if no replacement login has been observed. BFF cookie age and token expiry are tracked separately. |
| UI preferences | `vpsadmin.uiSettings.v1` in localStorage plus keyed API settings when authenticated with server sync enabled | The browser cache belongs to the origin and supplies the public layout and first paint. The account theme loads separately for the authenticated user. A different hostname has its own browser cache. |
| Pending/uncertain operations | User-scoped browser-local lock records and Web Locks where available | Clearing storage is not evidence an operation failed. Reconcile server receipt/object state first; preserve safe record of target/intent before recovery. |
| Domain objects and history | API/database/node services | Frontend/BFF rollback does not restore datasets, DNS, payments or users. API backup/restore belongs to backend operations. |
| Test traces/screenshots/logs | Ignored local outputs or CI artifact retention | Synthetic images may be published after inspection; authenticated traces may contain secrets/PII and need restricted retention. |

There is no documented automatic UI database migration in this product. Preference
schema normalization is in [uiSettingsModel](../../src/app/uiSettingsModel.ts);
locks have their own migration/uncertainty handling. Changing either requires old
stored-state cases, not an instruction to erase all browser data. Retention periods
and backup owners for private stores/evidence are handover decisions, not invented
service guarantees.

### Account theme and browser cache

The profile saves the account theme under the fixed `ui/theme` key as an exact
`auto`, `light` or `dark` string. The adapter reads the `ui` namespace in one
bounded request. When `ui/theme` is absent, it reads the legacy `theme` from
`ui/settings`, where `system` means Auto. If `ui/theme` is missing and no valid
legacy theme is saved, the account defaults to Auto. An invalid `ui/theme` also
defaults to Auto. A custom aggregate key changes where the other preferences
load and save, while the theme lookup and fallback keep their fixed keys.
[Shared account appearance contract](https://github.com/vpsfreecz/vpsadmin/blob/master/docs/webui-appearance.md)

The cached `theme` holds the display preference (`system`, `light` or `dark`).
`themeOverride: true` marks an explicit browser choice. Clearing the override
returns to the account choice when available. Quick choices and OAuth handoffs
apply in the browser. The profile writes the account theme. Aggregate saves and
resets carry forward any theme loaded from that aggregate for compatibility.
A successful reset clears the browser override and preserves the account choice.

The account editor requires a known authenticated user on an app or admin route
with server sync enabled. If the resource is missing or denied, the sync
diagnostics show the read error and local appearance controls remain usable.
Impersonation keeps the ordinary preferences path and omits the account theme.
When a save result is uncertain, the WebUI reads back the account choice and
leaves further writes to the user.

## OAuth theme handoff

The [provider contract](https://github.com/vpsfreecz/haveapi/blob/439beea801df3139b7154283a171f53c68295939/doc/en/oauth-theme.md)
uses `theme=light|dark|auto` and independent `theme_return=1`. React's `system`
preference maps to `auto`; the effective OS color is never substituted. All
entry and retry links use the current preference. The legacy browser flow stores
it with the existing random state and PKCE verifier in sessionStorage.
Session storage remains required for validating that flow; optional localStorage
failures do not make state validation optional.

The matched BFF/frontend pair uses `vpsadmin_oauth_theme`, a host-only,
JavaScript-readable cookie with `Path=/`, `SameSite=Lax`, `Secure` on HTTPS and a
120-second lifetime. Its exact value is `selected.initiating`, with both fields
restricted to `light`, `dark` or `auto`. The initiating value comes from the
current pending attempt; the selected value comes from a valid successful
callback, falling back to the initiating value when the provider omits it.
It contains no authentication data and grants no access. The legacy success
callback uses the same handoff before its existing hard navigation.

The head script uses the cookie for first paint. React validates both enums
and clears the cookie, including malformed payloads. A successful return whose
selection differs from the initiating preference sets a browser override,
including an explicit Auto. An echoed preference can show the initiating theme
until the account settings load. New login attempts and failures clear stale
handoffs. The initiating preference stays available for failure and retry
screens without changing the browser override. If localStorage is blocked,
appearance changes remain usable for the current document.

The authenticated shell tolerates failures when reading lock status for display
or cleaning up legacy pins. Display refresh keeps previously loaded guards when
storage cannot be read. Acquiring a durable mutation lock still requires verified
persistence before dispatch.

`/session.json` keeps its existing three fields. Older providers can omit the
response theme, and an older BFF/frontend pair can omit or ignore the cosmetic
handoff. Full continuity requires the matched frontend/BFF and provider support.
Rollback restores the matched application pair; the cosmetic cookie expires and
requires no session-store or preference-data conversion.

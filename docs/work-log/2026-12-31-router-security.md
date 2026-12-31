# Refresh the React Router production security baseline

Requirement: REQ-068. Initial preparation status: verification, CI and preview
delivery are pending; this record is not a production release receipt.

## Scope and applicability

Select the exact published `react-router-dom@7.18.8` and its matching
`react-router@7.18.8`, replacing 7.18.2 with an npm-generated lock and unchanged
registry-integrity enforcement. Keep the existing React, generated SDK, HaveAPI,
BFF, Node/npm, flake inputs, application routes and audit thresholds.

The upstream [route-matching advisory](https://github.com/advisories/GHSA-x8j4-g9rr-8j87)
includes browser Data mode, which this application's `createBrowserRouter` uses.
That makes the patch relevant even though this service does not use React Router
Framework SSR or unstable RSC rendering. No denial-of-service payload or exploited
application path was tested on a shared service. Other flagged SSR/RSC-specific
advisories do not by themselves prove an exploitable BFF vulnerability here.
See also the upstream [redirect advisory](https://github.com/advisories/GHSA-7m2v-44vx-v55w)
and [Framework deserialization advisory](https://github.com/advisories/GHSA-qhgm-jj2j-75wj).
The independent BFF origin/session checks have their own verification scope.

The npm-generated graph also selects the router's related
`set-cookie-parser@2.7.3` patch from its existing range. The new router's optional
`@types/react` peer changes only `dev`/`devOptional` bookkeeping for the existing
type packages; npm also records an existing cookie license. Verify these exact
metadata changes and registry integrity separately. No unrelated package version
or BFF lock changes are included. The initial strict lock-inventory guard stopped
before commit and qualification until these related differences were inspected.

## Verification and release gates

Inspect the lock delta to retain every unrelated dependency and the exact SDK
selection. Run clean installation, the complete quick, unit, script and BFF
suites, a production build, production audits and all five local Nix packaging
outputs on the exact committed source before pushing. For this patch also
require production audits at moderate severity, while preserving the repository's
existing CI thresholds. Use the existing navigation, object-route isolation,
expired-session, authenticated-home and passkey-handoff browser cases against
compiled assets with synthetic intercepted API responses. Preserve original
assertions and all failed attempts; fixture checks are not live mutation proof.

Main uses `importNpmLock`. The separately retained SDK0.6 cumulative preview
still uses an aggregate frontend cache hash; regenerate that hash from its own
updated lock without importing unrelated packaging or SDK changes. Follow
original CI jobs to completion and retain their logs. Only the two authorized
preview deployments are in scope; no PR merge, API activation, production or
newadmin deployment is implied. No visual redesign or new user text is intended.

## Existing expired-session fixture drift

The compiled routing audit stopped on two expired-session URL assertions. The
same unchanged scenario also fails on the previous 7.18.2 router build, so this
is not a 7.18.8 regression. The existing auth redirect deliberately preserves
`/?session=expired`; its public-layout unit test explicitly requires that URL
to remain unchanged. The browser test still expected a URL ending in `/`.
Assert the exact configured origin and `/?session=expired` path/query instead,
retaining both the public overview and fresh expiry-notice assertions. No
application redirect, timeout, retry, skip or audit threshold is changed. Keep
the original two failure reports and repeat exact-head qualification after this
test-contract correction.

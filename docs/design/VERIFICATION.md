# Verification, readiness and release evidence

Requirements: REQ-039, 042–046, 056–065, 067–069. Documentation coverage, implemented code,
passing fixtures and production readiness are separate claims.

## Evidence levels

| Level | Proves | Does not prove |
| --- | --- | --- |
| Source inspection | Route/adapter/guard exists at a revision; request shape can be reviewed. | Deployed API accepts it or UI works in a browser. |
| Unit/script/BFF tests | Tested model, guard, serialization, server and script contracts. | End-to-end deployed workflow. |
| Fixture Playwright | Rendering, interaction, request expectations against synthetic intercepted responses. | Backend ordering, actual permissions/mutations or real DNS/restore outcomes. |
| Real isolated API/VM | Exact workflow against pinned backend with synthetic objects and receipts. | Every other workflow, another revision, or shared production state. |
| Anonymous deployed checks | Build provenance, public pages, endpoint routing, selected auth/health properties. | Logged-in member/admin lifecycle certification. |
| Human review/audit | Scoped UX/security/code conclusions with named reviewer and findings. | Unreviewed areas or permanent freedom from defects. |

Evidence records need date, commit/tree, API revision when relevant, environment,
command/scenario, role, locale, viewport, data origin, result, artifacts and limits.
For mutations include object ownership, acceptance/action-state IDs, final state
and cleanup receipt. Do not rerun completed destructive scenarios blindly.

## Full browser suite and generated wire fixtures

Keep full-suite failures separate from PR-selection results. Reproduce the original
failed cases before repair, preserve logs, and validate the complete affected suites
and final release source. Fixtures must match published generated namespaces and
field types, including explicit nullable delete members. Correct stale expectations
against the actual workflow without dropping error, ownership, payload or retry
assertions. See the [2026-11-26 repair](../work-log/2026-11-26-nightly-browser-contracts.md).

For deployed-site fixture runs, bind external-origin guards to the exact
configured `baseURL` origin. Do not assume localhost or allow other origins.
Storage fixtures must pair `referenced` with `refquota` and `used` with `quota`;
an absent measurement stays unknown instead of borrowing another metric.
See the [2026-12-31 audit fixture correction](../work-log/2026-12-31-deployed-audit-fixtures.md).

## Touch interaction regression

`npm run e2e:touch:webkit` runs the focused `mobile-webkit` project using iPhone
emulation. The same specification is tagged `@pr-smoke-mobile` for Chromium.
The PR smoke workflow installs each engine explicitly. Cases use `tap()` or raw
touchscreen coordinates and disable retries; viewport coverage includes
320 × 568, 360 × 640, 390 × 500, 393 × 727 and 844 × 390.
Cases also cover owner-filter changes while typing and the scrolled mailbox editor. The short portrait viewport
checks limited vertical room; it does **not** emulate a real software keyboard.
A desktop case protects compact mouse sizing.

See the [2026-10-06 audit](../work-log/2026-10-06-mobile-touch-audit.md) for deployed
versus candidate results and synthetic API boundaries. These fixtures do not
certify authenticated live requests, physical iOS keyboard/zoom, momentum
scrolling or every application screen.

## Repeatable checks

The application supports the Node range in [package.json](../../package.json).
Required checks select the exact `.node-version`/`.nvmrc` value, Node 24.22.3,
which is also supplied by the locked Nix development shell. Its bundled npm is
11.19.1. `env:locked` checks both values; CI no longer installs a different npm.
Before claiming a Nix-based result, record the effective versions and pinned
vpsAdmin source revision; site configuration can override that input at build
time.

The separate immutable [frontend and BFF packages](PACKAGING.md) require an
exact-source Nix build of both outputs and all three package checks: provenance,
cleaned source contents and installed package contents. The content check builds
both packages and compares their schema-1 metadata. Local Node checker fixtures
and Nix syntax checks cannot substitute for an offline dependency build, actual
source filtering or closure inspection. The disabled-by-default
[NixOS service module](NIXOS_SERVICE.md) has a build-free evaluation fixture
covering disabled, valid, invalid and legacy PHP coexistence cases. Inspect
its rendered service and nginx settings on the exact pinned input. The separate
`nixos-webui` VM check uses a fixture TLS edge, private backend, client and
HTTPS OAuth provider to exercise listener/forwarding trust, public routes,
response policies, login/session restart and synthetic legacy-state isolation.
Its passkey assertion checks the BFF's fixed response-specific CSP, which has
no nonce. Evaluation does not substitute for actually building and running
that VM test. Site deployment is a later gate.

The credential cutover adds a browser-free BFF reader suite for exact raw
UTF-8 files, terminal newline handling, retired-variable rejection, missing
and unsafe file types, malformed bytes and size bounds. Production startup
tests check failure before listening without printing secret values. Module
evaluation checks the three fixed `LoadCredential` mappings and
`UnsetEnvironment`; the ordinary VM must prove missing/weak files fail,
synthetic valid files start, retired values are absent from the process
environment, and persisted sessions survive restart. These synthetic checks
do not prove site credential provisioning or authorize activation.

```sh
npm ci
npm run ci:quick
npm run ci:pr
npm run e2e:pr
```

`ci:quick` runs the locked toolchain check, design-docs audit, scoped ESLint and
Prettier checks, the existing Tailwind/pattern lint, application, tooling,
strict E2E core and BFF queue typechecks, parser-based i18n checks, CSP and
architecture audits, including structural budgets and UI strings. It does not
launch a browser or build production assets.
`ci:pr` and `ci:check` run the same required non-E2E sequence:
`ci:quick`, all nonbrowser script, BFF and unit tests, then `npm run build`.
That production build explicitly selects `VITE_RUNTIME_MODE=bff`; the separate
`build:legacy` command is for a deliberately selected standalone artifact.

Root `test` and `test:watch` use the installed Vitest/jsdom graph without
rewriting `node_modules`. On 2026-09-28, a fresh locked `npm ci` followed by
direct, unpatched Vitest passed 279 files and 1,628 tests on Node 24.21.0.
After removing the obsolete patch hook and shims, `npm test` passed 279 files
and 1,628 tests on the same installed graph. Five added Node script-test cases
check Czech UTF-8 HTML, UTF-8/UTF-16 BOM precedence, Windows-1252 bytes that
differ from Latin-1, DOMParser and FileReader. This establishes the pinned
Node/jsdom unit-test runtime; it does not certify other supported Node versions,
browser engines or deployed text decoding. Re-run `scripts/dom-encoding.test.mjs`
after a jsdom, encoding or Node pin change. The fresh-install and pre-change
full-suite logs are local session evidence, not published CI artifacts.

The source quality gate uses ESLint 9 with TypeScript parsing, React Hooks and
JSX accessibility rules, plus Prettier 3. The versioned
[`lint-coverage.json`](../../scripts/fixtures/lint-coverage.json) adopts eight
source files: early bootstrap failure/runtime mode, the idle-session hook, two
shared hooks, and the Input, Checkbox and ConfirmDialog primitives. These files
receive `rules-of-hooks`, `exhaustive-deps`, ARIA/role, form-label and keyboard
interaction checks. `lint:scoped` and `format:check` are required by `ci:quick`;
`quality:coverage` runs the source inventory alone. Formatting also checks the
new tooling/configuration/test files. The pre-existing custom audits still run.

The gate inventories all non-test TS/TSX source beneath `src/app`,
`src/lib/auth`, `src/lib/hooks` and `src/components/ui`. At the reviewed source
revision, 82 files are eligible: eight adopted and 74 deferred by exact SHA-256.
The manifest records the maintainer owner and removal condition. A new file,
changed deferred file, deleted path or source symlink fails until that file is
adopted and passes both tools. The same filesystem inventory runs with or
without `.git`; a Gitless archive cannot silently treat its changed-file set
as empty. Do not refresh a deferred hash to avoid a newly reported diagnostic.

The tooling typecheck uses [tsconfig.tooling.json](../../tsconfig.tooling.json)
with the existing strict compiler flags, Node-only globals and no emit. It
covers the Vite and Playwright configurations and all TypeScript under `build/`.
Vite and Playwright load their ESM configs at runtime; this gate only compiles
them. The root lock selects `@types/node` 24.19.0 for the Node 24 toolchain.
The initial inventory found 23 environment index-signature errors in the two
configs. Indexed access resolved them without changing the selected values.
Compile-only fixtures accept a schema-1 build record and valid Playwright
options. They reject a schema-2 record and a string retry count. They do not
launch a browser or import an executable config.

The initial full-scope ESLint inventory found 12 diagnostics in ten deferred
files. Nine `exhaustive-deps` messages occur in `src/app/toasts.tsx`,
`src/components/ui/{Drawer,HostIpLookupInput,LockBadge,Modal,NodeLookupInput}.tsx`
and `src/lib/hooks/{useCountedKeysetPagination,useKeysetPagination}.ts` (two in
the latter). `Button.tsx` has a noninteractive span with click handlers;
`StackedBar.tsx` names an unavailable legacy React rule; and
`useKeysetPagination.ts` has an unused legacy rule-disable comment. These are
recorded findings, not accepted ESLint exemptions. The WebUI maintainers own
adoption when a deferred file changes or the reviewed scope expands; any
behavioral fix needs focused tests and review. Full E2E and BFF static type
coverage remain separate open work. A strict E2E no-emit preflight found 231
diagnostics in 75 files. Even a diagnostic-only probe disabling
index-signature and unchecked-index checks left 90 diagnostics in 29 files,
including fixture contract and inferred mock-shape mismatches. That preflight
did not add an E2E gate or relax the compiler. The named core below is the
first adoption.

The required `typecheck:e2e:core` gate now compiles eleven explicit E2E roots:
the eight files in `e2e/fixtures/`, `e2e/helpers/horizontalOverflow.ts`,
`authenticated_home_smoke.spec.ts` and `theme_language_bootstrap.spec.ts`.
`src/types/vpsadmin.d.ts` supports their actual Window contract. The ESM
TypeScript project retains strict, unchecked-index, index-signature and override
checks with DOM and Playwright types, and emits nothing. Its program import
closure contains exactly those eleven E2E files. The archive-safe
[coverage runner](../../scripts/e2e-type-coverage.mjs) checks all 239 E2E
TypeScript files in checkout or Gitless source: eleven checked and 228 existing
specs deferred by immutable path and SHA-256. The initial deferred baseline is
bound to source revision `abab859d94a3f364d2bb719fa09f00749fd69ef9`;
new or changed deferred files, stale entries, missing adopted roots and altered
compiler scope fail. Future adoption removes entries from the deferred list;
new deferrals need a separate decision. A browser-free router harness preserves
both helper forms, body/query aliases, response selection and malformed-body
failure. Compile-only negative fixtures show that phantom fields, bad options,
un-narrowed JSON and both strictness regressions fail. No browser is launched.

`typecheck:e2e:all:diagnostic` separately compiles every E2E file under the same
strict flags and still exits nonzero. After the shared-helper corrections it
reports 198 diagnostics in 68 files on the current source; this is a diagnostic
snapshot, not a passing allowance or browser result. The staged core gate does
not close full E2E type coverage, synthetic-browser behavior, real API proof or
release readiness.

The required `typecheck:bff:core` gate checks `bff/session-queue.js` and its
precise `cookie-signature` declaration under strict `allowJs`/`checkJs`, no emit,
Node 24 types and Node16/CommonJS module resolution. The project and compile
fixtures import no BFF server or response page. The fixture runner proves the
checked source closure and rejects invalid queue option, request-cookie and
middleware callback types. The initial three-module strict preflight reported
109 diagnostics: 64 in `runtime-config.js`, 38 in `security.js` and seven in
`session-queue.js`. The queue is the first zero-error unit; runtime config
imports security, so both remain outside the required gate together. Neither
`server.js` nor response pages are statically checked here. BFF runtime
rejection, concurrency and startup tests remain separate requirements; a
browser-free queue regression checks end forwarding, order and busy rejection,
but a compile pass does not certify a running service. The new root script and
config use the existing development graph and do not alter either npm lock or
the production BFF package.

In GitHub Actions these appear as separate nonbrowser and production-build jobs;
the build job records `GITHUB_SHA` in its summary. Root and BFF production
dependency audits retain their critical/high thresholds as separate online CI
steps. The dev-host TLS audit requires DNS/network access and remains a separate
operator check. The browser script regression has its own required Chromium job.

The PR browser workflow runs desktop `e2e:pr:desktop`, mobile Chrome
`e2e:pr:mobile` and mobile WebKit `e2e:touch:webkit`. Each complete project
selection is partitioned across three independent file shards, with separate
project/shard artifacts and no matrix fail-fast. The existing project check names
remain required gates: they succeed only after every browser shard succeeds.
Two workers per shard, retry settings and the 40-minute job limit remain unchanged.
Dry-run test ID comparison must prove that each project's shard union equals its
unsharded selection without duplicates or omissions. Main/manual broad smoke and nightly desktop/mobile jobs are separate
signals. The config and both PR commands explicitly default to two workers;
`npm run e2e:pr:desktop -- --workers=1 --retries=0` (or the mobile equivalent)
selects a deliberate serial diagnostic without changing the normal retry count.
Each job uploads its HTML report and any retained failed-attempt traces/results
on completion, including when a retry passes. The pinned Playwright trace mode
retains the failed attempt; the report records title, project, first error,
timing and retry outcome, while its trace records requests and console/page
errors. Artifact retention remains seven days for PR smoke and fourteen days
for broad/nightly. These are runner and workflow contracts, not a browser run.
CI records video on the first retry rather than encoding every passing test.
The first failed attempt still retains its trace and screenshot, and the first
retry adds video; local retain-on-failure video behavior is unchanged when
artifact recording is enabled. Test selection, workers, timeouts and retry
counts remain the same.
Browser fixtures do not establish live API behavior. Release readiness also
requires later built-assets/nginx/BFF and pinned-API evidence.

The wrapper runs the installed `@playwright/test` CLI only when its version
matches `e2e/PLAYWRIGHT_VERSION` and `package-lock.json`. Browser-launching CI
jobs install the locked Chromium with `e2e:install -- --with-deps chromium`;
the script regression sets its executable to that Playwright browser. The
`--container` system-browser and policy-relaxation shortcut is only for explicit
local use. Node setup uses [setup-node v7](https://github.com/actions/setup-node/releases/tag/v7.1.0)
on GitHub-hosted Ubuntu runners. It requires [runner 2.327.1 or newer](https://github.com/actions/setup-node/blob/v7.1.0/README.md).

The i18n audit checks all literal locale modules and root aggregators before
spread composition for duplicate definitions, en/cs keys, placeholders and
plural groups. Rendered tests are still needed for interpolation at call sites
and language switching.
For changed count copy, check rendered output in both languages at 0, 1, 2, 4,
5 and 11, and at a fraction when the displayed value can be fractional. Check
the early bootstrap screen and BFF OAuth error page separately: neither waits
for the lazy application catalog. Source/catalog tests cannot certify a deployed
login flow or the effective API locale for transaction-provided labels.
CI fixture servers prepare immutable development modules before Vite starts.
The child compiler explicitly uses `NODE_ENV=development`, preserves dynamic
imports and uses the pinned Rollup small-chunk merger, whose merges preserve
entry side effects. React stays in development mode and the application retains
StrictMode. A CI-only probe shares the application's React vendor chunk and
asserts two renders/effects plus DEV=true/PROD=false in every PR browser engine.
This is a prepared development graph, not a production build or a hot-reload test.

`VPSADMIN_E2E_APP_BUNDLE=1` selects the prepared HTML/assets only in the CI Vite
server. Ordinary development/HMR and production builds do not select that plugin;
contracts verify those boundaries and generated-asset serving. Preparation occurs
in a separate CLI process, without changing the parent environment. Generated
modules stay under ignored `node_modules/.cache/webui-e2e-development`. The
readiness URL becomes healthy after preparation and Vite startup. The 120-second
server-start allowance and all existing test selections, workers, timeouts,
retries and failure trace/PNG/first-retry video settings stay unchanged. The
older dictionary-only preparation remains a source-value parity/diagnostic tool;
it alone did not bring the larger preview suite inside its job bound.

PR Playwright uses deterministic fixtures. Inspect [workflows](../../.github/workflows)
and [Playwright config](../../playwright.config.ts) for exact current selection,
projects, timeouts and artifacts. Broad/nightly checks and optional audits are
separate from the PR selection; do not assume every npm audit script runs in CI.
Use focused tests during a small change, and an integrated candidate before a
multi-PR release. Repeat the full suite only for relevant changes or new failures.

`npm run docs:inventory` regenerates route/API inventory; `audit:design-docs`
checks it, local handbook links/requirement IDs and external redesign references
across regular Markdown, TypeScript and CSS source files. It uses the same sorted
filesystem walk in a checkout and Gitless archive, includes unstaged source,
prunes generated trees and rejects source symlinks. These are documentation
consistency checks, not a substitute for semantic review or backend tests.

The structural audit keeps the historical baseline unchanged. It writes a complete
JSON inventory to `work/audits/structural.json`, with old/current/excess values for
every raw per-file and aggregate rule. `scripts/fixtures/structural-debt-ledger.json`
records inherited exceptions by exact path, rule, source revision, SHA-256
content hash, current metric allowance, rationale, owner and removal condition.
Its review status starts `pending`; validated entries remain proposed and the
audit fails until the lead explicitly accepts this exact ledger. The session
lead accepted the original 43 exceptions after matching their hashes against the
recorded source revision `e7ce3d73e799fc60e5933fe23bdb3a979eb4d6b9`.
The header and lifecycle power-control extractions reduced `VpsLayout.tsx` and
`VpsLifecyclePage.tsx` below their historical line ceilings, so their two
`grown-over-500` exceptions were removed. The HaveAPI transport extraction also
resolves its `crossed-500` exception. Remaining entries retain their recorded hashes, metrics, allowances and baseline.
Raw violations, proposed/accepted exceptions, unaccepted violations and invalid
entries are separate report fields. A changed or deleted file, resolved rule, expired
removal condition, changed allowance or unlisted new violation fails the audit;
aggregate adjustment comes only from active accepted entries. The ledger is a
temporary disposition, not a new baseline. Remove an entry as soon as its rule
is resolved, and review any source edit before replacing its recorded hash.

The UI-string audit excludes only `*.test.tsx` fixtures from its source walk.
Production TSX still participates. Focused fixture tests cover that distinction and
the structural failure cases. A passing quick gate is local source evidence;
production build, browser scripts, PR matrix and remote CI remain separate gates.
The structural audit passes for the accepted source bytes. Record the exact
locked-toolchain quick gate and production build results for each candidate
separately from this source audit.

## Production HaveAPI verification

The normal application imports the installed `haveapi-client` dependency. Run
`npm run typecheck` and the actual-package API tests alongside the domain tests:
`npm test -- src/lib/api`. The stable controlled XHR in test setup receives real
serialized requests and returns wire responses to the package. It does not mock
AsyncClient or send HaveAPI through fetch; BFF session fixtures use fetch
separately. Cover public/auth separation, OPTIONS discovery, live auth, original
retry inputs, nested errors, malformed responses, receipts and cancellation.

After committed-deliverable review, run the full app suite/build, Nix frontend
and package checks, then ordinary browser workflows: public pages, authenticated
home, expiry/recovery, create failures, blocking-action progress and cancellation.
Authenticated home and public overview assert native XHR requests through the
normal entry. These synthetic API fixtures do not prove live OAuth exchange,
backend permissions or deployment. Historical pilot results are scoped to their original revisions and are not
verification of the installed release. Current package inputs and reproduction
are in the [provenance guide](HAVEAPI_CLIENT.md).

Browser request observers compare the exact method and pathname, then use
`URL.searchParams` for decoded query keys and values. Resource-body assertions
retain the exact namespace even for empty inputs, including the absence of extra
mutation fields. Dispatch-order checks capture the browser URL synchronously at
native XHR send, alongside positive request and recorder counts.
See the [serialization fixture correction](../work-log/2026-11-01-browser-wire-expectations.md).

## Recorded release evidence (2026-09-27)

The [work log](../../WORK_LOG.md) records release `fd290b5e` (PR517–520), including
exact counts and limitations. Its integrated tree passed unit/script/BFF/static
checks, 681 full PR fixture cases and targeted Chromium/WebKit checks. Post-deploy
browser cases still used synthetic API fixtures; actual anonymous provenance,
health/session/auth routing checks also passed. These facts do not certify a live
VPS deletion simply because a delete dialog fixture passed.

Historical failed run [36274080869](https://github.com/Kerrycek/clankerdev/actions/runs/36274080869)
was superseded by [successful 36276637276](https://github.com/Kerrycek/clankerdev/actions/runs/36276637276)
after correcting exact settings-PUT test guards. Preserve the failed history and
fix the expectation for the real contract; never remove protection to get green.

Earlier isolated VM evidence is recorded for auth/MFA/sessions, VPS, DNS publication,
local/remote restore and a scoped user-data scenario. Full local artifacts have not
all been transferred into public durable CI storage. Reconcile receipts and pins
before reuse; do not present them as a fresh exact-candidate certification.

## Beta acceptance checklist

This replaces percent-based readiness claims. Each unchecked gate needs a named
review owner and a durable evidence link before closing it.

- [x] Reviewable deployed frontend/BFF baseline and previous rollback revision
  recorded for the 2026-09-27 release (not an approval for the next release).
- [x] Existing release fixture/static evidence identified and scoped honestly.
- [ ] User-data, IP history and dataset/snapshot contracts resolved on the selected
  API; rejected backend proposal/dependent PR status explicitly decided.
- [ ] Adversarial multipage matrix complete for each affected collection: IDs,
  timestamps/ties, owner scope, errors, end, reload/back, no loss/duplication.
- [ ] Full admin application/account lifecycle certified against the exact isolated
  UI/API candidate, including permissions, failed requests, persisted state and cleanup.
- [ ] Dev soft-delete default retention chosen and verified through an authorized
  configuration change, or explicitly excluded from the beta's supported scope.
- [ ] Mobile error-toast/Cancel overlap resolved and checked in cs/en.
- [ ] Live audit consumers of session.json match sessionKey/expiry contract while
  retaining origin/security checks.
- [ ] Prior real auth/MFA/session, VPS, DNS publication and local/remote restore
  receipts reconciled against candidate changes; revalidate affected paths only.
- [ ] KB minimum has current page bindings, reviewed text and real cs/en captures
  with independent pins; publication/cutover policy agreed.
- [ ] Current candidate reviewed on member/admin, desktop/mobile, cs/en and both
  themes; pending visual PRs are not mistaken for already-deployed behavior.
- [ ] Independent code/security audit scope, reviewer, findings and dispositions recorded.
- [ ] Handover owner has source, docs, private operational access transfer, validated
  rollback runbook and known limitations; explicit release authorization recorded.

## Required high-value regression matrix

| Area | Scenarios |
| --- | --- |
| Auth/session | anonymous endpoints, login/failure, MFA/passkeys, idle expiry, token rotation across tabs, reload, logout races, persistence after login |
| Permissions | owner vs other owner, admin My vs admin view, support capability restrictions, direct routes, API denial |
| Mutations | valid/invalid draft, rejection in dialog, acceptance receipt, failed chain, missing receipt, lost response, reload/tab locks, reconciliation |
| VPS/storage | creation late defaults, compute/disk overrides, console entry/revoke, soft/hard/retention, snapshot/restore/replication and cleanup |
| Requests | current/resolved states, orphaned owner, risk unknown/high, correction token, approve/reject/ignore/correction, queue and retained errors |
| DNS | record validation, secret handling, permission failure, transaction and actual published response |
| Navigation | active route, keyboard focus, mobile drawer, compact labels, long names, localization, back/forward/query state |

## Reporting a failure

Record sanitized reproduction, exact revision/environment, expected vs actual,
first failing boundary and whether a mutation may have been accepted. Preserve
trace/receipt privately if it contains data. Investigate test drift versus product
regression; do not dismiss a failure based solely on another passing run. A passing
retry is not automatically a resolved race. Update the requirement/work log with
the limitation and evidence needed to close it.

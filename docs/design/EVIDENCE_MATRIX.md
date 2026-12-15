# Requirement evidence matrix

Review baseline: UI/BFF `3f31fce5cd58f3ace204c27e917b85527bfc08c0`, 2026-10-03.
This maps **all 73 register IDs**, including policy/non-runtime requirements. A
verification entry is a reproducible review starting point, **not** proof that
all acceptance criteria passed. A source link is not a test and a fixture does
not establish API behavior. For broad requirements use the linked action catalog
and the additional cases below, not just one representative test.

Implementation and historical delivery are recorded in [REQUIREMENTS.md](REQUIREMENTS.md).
Detailed current behavior is in [ACTION_CONTRACTS.md](ACTION_CONTRACTS.md).
Fresh commands and results for this documentation change are in its
[port work log](../work-log/2026-10-03-documentation-port.md). Historical whole-suite
counts must not be relabeled fresh tests of this branch. Historical pre-transfer main
release CI is [static](https://github.com/Kerrycek/clankerdev/actions/runs/36342559547)
and [fixture browser](https://github.com/Kerrycek/clankerdev/actions/runs/36342559546).
Not every test file in this matrix necessarily ran in that PR-selected browser run.

## Requirement coverage

| Requirement | Verification entry | Acceptance focus | Evidence / implementation limitation |
| --- | --- | --- | --- |
| REQ-001 | [Roles and direct routes](../../e2e/specs/app/vps_support_permissions.spec.ts) | Role gates; owner/admin My scope | Source/test coverage identified; live permission matrix pending |
| REQ-002 | [Tab identity](../../e2e/specs/app/document_title.spec.ts) | Public/app/admin titles in cs/en | Delivered per linked PR |
| REQ-003 | [Legacy favicon asset](../../public/favicon.png) | Manual byte/build-asset comparison | Delivered per release receipt; no standalone favicon test |
| REQ-004 | [Normal labeled sidebar](../../e2e/specs/app/sidebar_active_nav.spec.ts) | Destination icons, active routes, labels; manual width review; [nickname menu and theme source](../../e2e/specs/app/account_controls_direct.spec.ts) | Current expanded-sidebar behavior: canonical PR1; historical PR522 is provenance |
| REQ-005 | [UI preference persistence](../../e2e/specs/app/ui_preferences_persistence.spec.ts) | Separate keyed writes, browser override/reset, basic retry, reload and expiry/login; private API isolation | Synthetic API fixture; real account persistence remains a separate check |
| REQ-006 | [Idle countdown](../../e2e/specs/app/header_session_limit.spec.ts) | Activity/idle timer and expiry display | Fixture evidence; do not infer idle from background polling |
| REQ-007 | [Token/session races](../../bff/README.md); [Account-switch HTTP regressions](../../bff/server.test.js), [switch preconditions](../../bff/account-switch.test.js), [bounded login memory](../../src/lib/auth/rememberedAccountLogins.test.ts) | Refresh/logout serialization and single-process store boundary | BFF tests and source; no multi-worker guarantee |
| REQ-008 | [Page outline/focus](../../e2e/specs/app/route_focus_navigation.spec.ts) | Route/skip focus and preserved keyboard indicators | Delivered per PR506 |
| REQ-009 | [Locale/theme](../../e2e/specs/public/theme_language_bootstrap.spec.ts) | cs/en, anonymous theme bootstrap and signed-in controls | Fixture evidence; complete contrast audit not recorded; [bounded TODO follow-up](../work-log/2026-11-03-todo-dashboard-contrast.md) |
| REQ-010 | [Responsive accessibility](../../e2e/specs/app/modal_focus_trap.spec.ts) | Focus trap/restore; [centered form/filter geometry and touch verification](../work-log/2026-10-17-centered-form-dialogs.md); mobile overflow and [nickname-menu reset during sync error, keyboard and contrast](../../e2e/specs/app/profile_preference_sync_error.spec.ts) | Partial coverage; toast overlap gate open; [bounded TODO follow-up](../work-log/2026-11-03-todo-vps-filter-rhythm.md); [bounded TODO follow-up](../work-log/2026-11-03-todo-dashboard-contrast.md) |
| REQ-011 | [Rejected vs uncertain writes](../../e2e/specs/admin/requests_operations_smoke.spec.ts) | Known rejection retains form; ambiguous mutation locks retry | Exact scenario titles in critical-case table below |
| REQ-012 | [Async receipts](../../e2e/specs/app/action_state_detail_page.spec.ts) | Identity/progress and accepted vs completed | Fixture/source; completed real task evidence separate |
| REQ-013 | [Route identity](../../e2e/specs/app/detail_route_param_isolation.spec.ts) | Change ID/back/reload without stale draft | Fixture coverage; [bounded TODO follow-up](../work-log/2026-11-03-todo-member-vps-journey.md) |
| REQ-014 | [Distribution](../../e2e/specs/app/vps_header_system_summary.spec.ts) | Header OS identity and missing values | Delivered per PR513 |
| REQ-015 | [Runtime summary](../../e2e/specs/app/vps_header_system_summary.spec.ts) | Uptime/load/processes/CPU formatting | Delivered per PR513; metrics freshness remains API fact |
| REQ-016 | [Equal cards](../../src/pages/app/vps/VpsOverviewMetricsCard.test.tsx) | Card composition; visual desktop/mobile check | Delivered per PR515; DOM test alone not geometry proof |
| REQ-017 | [Compute and disk workspace](../../e2e/specs/app/vps_resource_workspace.spec.ts) | Independent drafts/saves, failed fresh disk read, used-space change | Source/test coverage; live resize requires synthetic target; [bounded TODO follow-up](../work-log/2026-11-03-todo-member-vps-journey.md) |
| REQ-018 | [Allocation override](../../e2e/specs/app/dataset_management_actions.spec.ts) | Explicit admin controls, no unrelated ZFS changes/member leak | Fixture payload proof; backend permission authoritative |
| REQ-019 | [Late create defaults](../../src/pages/app/vps/VpsCreatePage.test.ts) | Preserve edited resource values | Delivered per PR498 |
| REQ-020 | [Console entry](../../e2e/specs/app/vps_console_page.spec.ts) | Entry token request/reuse, retry/revoke and viewport/fit boundaries | Delivered per PR517; fixture is not connected live console |
| REQ-021 | [Delete modes](../../src/pages/app/vps/VpsDeleteModel.test.ts) | Default lazy, no member flags, future expiry, hard ignores expiry | Historical focused run in original PR530; current port checks recorded separately |
| REQ-022 | [Dev retention policy](../../docs/design/API_CONTRACTS.md) | Inspect prior receipt before repeat; choose actual policy | Open operator decision; not a passing test |
| REQ-023 | [Power/access/maintenance](../../e2e/specs/app/vps_lifecycle_tab_actions.spec.ts) | Capabilities, target review, busy/preflight and errors | Fixture/source; per-action live coverage pending reconciliation; [bounded TODO follow-up](../work-log/2026-11-03-todo-member-vps-journey.md) |
| REQ-024 | [Storage navigation](../../e2e/specs/app/storage_sections_contract.spec.ts) | VPS disks versus member NAS/backups | Delivered per PR491 |
| REQ-025 | [Heatmap eligibility](../../e2e/specs/admin/node_heatmaps.spec.ts) | Configured secure URL and node eligibility; no pre-open requests | Fixture/source |
| REQ-026 | [Icon-only heatmap](../../e2e/specs/admin/node_heatmaps.spec.ts) | Icon with localized accessible name | Delivered per PR521 receipt |
| REQ-027 | [Node history](../../e2e/specs/app/node_history.spec.ts) | Kernel/history view and scope | Delivered per PR493; backend paging scope separate |
| REQ-028 | [Infrastructure and migration](../../src/pages/app/vps/VpsAdminLifecycleModel.test.ts) | Timing/IP options/payload; plan gates separate | Baseline model verified; Feedback/API parity pending canonical PR10; picker port based on it |
| REQ-029 | [Effective timezone](../../src/pages/app/admin/users/UsersModel.test.ts) | Account/server effective zone resolution and personal API owner scope | Source/test; never universal hardcoded Prague |
| REQ-030 | [Account-change metadata](../../src/pages/app/admin/RequestDetailPage.test.tsx) | Initially visible metadata and current vertical decision layout | Source/test coverage |
| REQ-031 | [Registration metadata](../../e2e/specs/admin/requests_operations_smoke.spec.ts) | Applicant block contains initially open technical data | Delivered per PR516 |
| REQ-032 | [Risk placement](../../e2e/specs/admin/requests_operations_smoke.spec.ts) | Checks below applicant, mobile stacking | Delivered per PR508/512; visual reference linked separately |
| REQ-033 | [Wide applicant layout](../../e2e/specs/admin/requests_operations_smoke.spec.ts) | Width/grouping, no tall side decision card | Delivered per PR512 |
| REQ-034 | [Compact decision preference](../../e2e/specs/admin/requests_operations_smoke.spec.ts) | Small preference, following action row, queue outcome | Delivered per PR516 |
| REQ-035 | [Resolved reconsideration](../../src/pages/app/admin/RequestReviewActions.test.ts) | Every state and bulk distinction; orphaned owner | Historical focused model tests; backend acceptance not implied |
| REQ-036 | [Risk/address failure](../../e2e/specs/admin/requests_operations_smoke.spec.ts) | Unknown/pending fraud, map retry/fallback | Fixture; actual geocoder lookup separate |
| REQ-037 | [Rejected map proposal](../../docs/design/DECISIONS.md) | DEC-005; PR435 rejected | Manual policy review, not runtime test |
| REQ-038 | [Review and correction](../../src/pages/app/admin/RequestReviewActions.test.ts) | State/reason/placement/bulk rules; public correction token separately | Baseline unit/source; localized presets ported to canonical PR9, pending |
| REQ-039 | [Live admin lifecycle](../../docs/design/VERIFICATION.md) | Persisted state, mail/action receipt, owner denial, cleanup | Open exact-candidate certification |
| REQ-040 | [Account contracts](ACTION_CONTRACTS.md#account-and-user-administration), [MFA fixture](../../e2e/specs/app/profile_mfa_recovery.spec.ts), [impersonation model](../../src/components/user/UserSecurityModel.test.ts) | Owner/admin security, credential deletion, lifecycle dates, environment limits, mail precedence; token parsing only for impersonation; [personal theme save and retry](../../e2e/specs/app/ui_preferences_persistence.spec.ts) | Representative fixtures/models; complete impersonation start/return/revocation live proof missing |
| REQ-041 | [Passkey auth origin](../../e2e/specs/app/profile_passkey_handoff.spec.ts) | Origin-bound handoff; no cross-origin bypass | Delivered per PR499 |
| REQ-042 | [User-data cursors](../../src/lib/api/vpsUserData.test.ts) | Owner/format/query payload; selected historical live scenario | Blocked; PR496 and agreed backend needed |
| REQ-043 | [IP history cursors](../../src/lib/api/ipAddresses.test.ts) | Assignment filter/order serialization | Blocked; PR507 does not prove deployed lossless traversal |
| REQ-044 | [Storage cursors](../../src/lib/api/datasets.test.ts) | Dataset/snapshot adapter serialization | Blocked; PR509 requires actual order agreement |
| REQ-045 | [Rejected backend work](../../docs/design/API_CONTRACTS.md) | PR44/242 excluded; PR43 only payments | Manual release-scope check |
| REQ-046 | [Cursor navigation](../../src/lib/hooks/useKeysetPagination.ts) | Tie filter/scope/history and back/reload | Source plus list fixture suites; open server-order gaps remain |
| REQ-047 | [Backup tabs/filters](../../e2e/specs/app/backup_center.spec.ts) | Preserve owner/location filters, late response races | Delivered per PR497 |
| REQ-048 | [Storage actions](../../e2e/specs/app/dataset_snapshot_confirm_workflows.spec.ts), [cleanup component](../../src/pages/app/datasets/DatasetBackupCleanup.test.tsx), [removal component](../../src/pages/app/datasets/DatasetSnapshotRemoval.test.tsx), [removal inventory](../../src/lib/api/datasetSnapshotRemovalManifest.test.ts), [removal browser fixture](../../e2e/specs/app/dataset_snapshot_removal.spec.ts), [cleanup browser fixture](../../e2e/specs/app/dataset_backup_cleanup.spec.ts) | Create/rollback/delete/download, lost response, owner scope; inline placement after plans/empty state, local recursive choice, exact concise EN/CS copy, one-mutation task receipt, preservation default and independent required acknowledgement/reset; complete typed snapshot list and global v3 digest/plan effect, strict row validation, captured request scope, two confirmations and stale/uncertain no-replay | Focused component evidence; earlier browser/package results retain their source scope; current matching package and real UI proof pending; actual restored contents require live proof |
| REQ-049 | [DNS contract](../../e2e/specs/app/dns_ttl_contract.spec.ts) | Inherited/null TTL and constraints; types use separate model suite | Historical unit model verification; publication not rerun |
| REQ-050 | [Networking scope](../../e2e/specs/app/vps_network_destructive_feedback.spec.ts), [assignment selector tests](../../src/pages/app/networking/fetchAssignableIpAddresses.test.ts) | Detach target, address family/owner, detached-address revalidation and disabled-network visibility | Synthetic fixture/unit entry points; assignment cursor blocker independent; live availability proof separate |
| REQ-051 | [Generic policy adapter](../../src/lib/api/incidentPolicies.test.ts), [shared VPS contract](../../src/lib/api/vps.incident.test.ts), [policy presentation](../../src/pages/app/vps/VpsIncidentPolicySection.test.tsx), [confirmed settings and durable locks](../../src/pages/app/vps/VpsIncidentSettingsEditor.test.tsx), [scoped notice/mail history](../../src/pages/app/incidents/IncidentNoticeSummary.test.tsx), [matched policy history and safe links](../../src/pages/app/incidents/IncidentPolicyHistory.test.tsx); [Operations surfaces](../../e2e/specs/app/transaction_chain_detail_page.spec.ts), [refresh/stale-lock contract](ARCHITECTURE.md#refresh-cache-and-stale-lock-information) | Chain/item/action distinction, bounded shell samples and unreliable-refresh TTL; monitoring/OOM separate cases | Source/test inventory; no whole-domain live certification or refresh-latency guarantee |
| REQ-052 | [Payment value copy and QR stability](../../e2e/specs/app/payment_qr_images.spec.ts), [Finance gates](../../e2e/specs/app/admin_user_finance_role.spec.ts) | Role denial for global/user finance; individual clipboard values, locale-specific help, first-tap/keyboard activation, copy failure and QR stability; assignment/bulk tests separate | Fixture/source |
| REQ-053 | [Mail/content](../../e2e/specs/admin/mailer_template_crud_safety.spec.ts) | Safe template preview, errors; recipients/handlers separate suites | Fixture/source; real outbound mail not sent |
| REQ-054 | [Public information](../../e2e/specs/public/overview.spec.ts), [scrolling status links](../../e2e/specs/app/sidebar_status.spec.ts) | Anonymous status; signed-in status links at the end of the scrolling menu; role/mode destinations and mobile navigation | Local synthetic fixture checks; [prepared sidebar change](../work-log/2026-10-16-status-sidebar.md), not deployed |
| REQ-055 | [Advisory/audit](../../e2e/specs/app/security_advisories_admin.spec.ts) | Privileged guarded original/lifecycle controls and relations; exact namespaced API serialization, localized notes and sequential revisions; audit scope separate | Source/unit; four synthetic desktop/mobile cs/en capture-only cases passed; mutation browser acceptance pending; see [correction work log](../work-log/2026-11-01-advisory-corrections.md). No live API or deployment claim. |
| REQ-056 | [Independent live pins](../../docs/design/VERIFICATION.md) | Exact UI/API pair, synthetic objects, receipts and cleanup | Some operator-held prior proof; handover reconciliation open |
| REQ-057 | [KB integration](../../docs/design/HANDOVER.md) | Bindings, reviewed text, real cs/en captures, original evidence | Open beta minimum; cross-repo review required |
| REQ-058 | [Toast/Cancel overlap](../../docs/design/VERIFICATION.md) | Mobile error must not obscure cancellation | Open targeted fix/verification; no PASS asserted |
| REQ-059 | [Session audit contract](../../bff/server.js) | accessToken/sessionKey/sessionExpiresAt and null anonymous values | Runtime source checked; all live audit consumers not certified |
| REQ-060 | [Release acceptance](../../docs/design/HANDOVER.md) | Exact candidate, exclusions, evidence/rollback, explicit approval | Open beta acceptance, not closed by docs checks |
| REQ-061 | [CI integrity](../../scripts/design-docs.test.mjs) | Negative cases remain enforced; no baseline loosening | Current port results in work log |
| REQ-062 | [Isolated changes](../../AGENTS.md) | Preserve main edits, scoped branch and bilingual PR | Manual git diff/status review |
| REQ-063 | [Authorization/automation](../../docs/design/DECISIONS.md) | No merge/deploy from docs approval; background work paused | Manual scope check; [issue-runner trust policy](../../deploy/ai-issue-runner/README.md) also applies |
| REQ-064 | [Docs/work-log handover](../../docs/design/DOCUMENTATION_REVIEW.md) | Audit dispositions, receipts, requirements/evidence and owner checklist | This PR; receiver acceptance remains explicit |
| REQ-065 | [Independent security audit](../../docs/design/HANDOVER.md) | Named reviewer, scope, findings and decisions | Open; this self-review is not independent security audit |
| REQ-066 | [Hostname and publication](../../docs/design/HANDOVER.md) | newadmin selected; DNS/TLS/OAuth/access/KB cutover gates | Parallel preview deployed in release 718cf759; authenticated acceptance and default-interface cutover remain separate |
| REQ-067 | [BFF bootstrap](../../src/app/runtimeBootstrap.ts), [architecture](ARCHITECTURE.md) | Required bounded config/session JSON, bilingual failure/retry, no legacy fallback, bound impersonation | Delivered; runtime fixtures and anonymous checks in [release receipt](../work-log/2026-09-30-three-site-release.md); authenticated certification separate |
| REQ-068 | [Packaging](PACKAGING.md), [flake](../../flake.nix) | Separate immutable frontend/BFF, Gitless audit and matching clean provenance | Builds/source/package checks in release receipt; no new release from this docs port |
| REQ-069 | [NixOS service](NIXOS_SERVICE.md), [module](../../nixos/modules/webui.nix) | Private state, systemd credentials, routing, trusted edge, callback boundary, PHP coexistence | Dry activation and health checks recorded; real login/VM certification separate |
| REQ-070 | [Cold search](../../e2e/specs/app/global_search_cold_start.spec.ts) | Cold IP/DNS search, owner scope and visible lookup failures | Canonical PR5 fixtures; authenticated live search not certified |
| REQ-071 | [Network adapter tests](../../src/lib/api/networks.test.ts), [availability workflow](WORKFLOWS.md#network-availability) | Explicit false, optional authoritative counters, keyboard descriptions, distinct owned total, metadata capability, both toggle directions and retained errors | Synthetic unit/browser coverage; final-head execution and deployment evidence recorded separately |
| REQ-072 | [About browser tests](../../e2e/specs/public/about.spec.ts), [build metadata](../../build/buildInfo.test.ts) | Public cs/en About, compact footer in member/admin/mobile navigation, loaded revision and unknown/modified states | Updated credit/source layout deployed as f2ad625d; [release evidence](../work-log/2026-10-16-about-payments-release.md) |
| REQ-073 | [Filter bar alignment](../../e2e/specs/app/filter_bar_chip_alignment.spec.ts) | Controls stay beside the search field and chips render below them; long chips stay within the bar | Desktop/mobile fixture geometry for transaction chains and VPS list, long-chip overflow for VPS list; other lists share the component and were checked by source review only; [bounded TODO follow-up](../work-log/2026-11-03-todo-vps-filter-rhythm.md) |
| REQ-074 | [Recent failure unit tests](../../src/pages/app/vps/recentVpsFailures.test.ts), [VPS list row navigation](../../e2e/specs/app/vps_list_row_click.spec.ts) | 7-day window edge, old/undated chains dropped, expiry during failed refetches, newest chain per VPS, member/admin badge link, Enter activation and tooltip, old failure hidden | Synthetic unit and desktop/mobile fixture coverage; real API chain timestamps not certified |
| REQ-075 | [Header usage badges](../../e2e/specs/app/vps_header_system_summary.spec.ts), [usage rule unit tests](../../src/pages/app/vps/vpsListSemantics.test.ts) | Same RAM/Disk high badges and tones in list and detail header, none below 90 %, non-numeric values ignored | Synthetic unit and desktop/mobile fixture coverage; real API usage values not certified |
| REQ-076 | [Bulk removal model](../../src/pages/app/admin/user/UserPackageBulkRemovalModel.test.ts), [desktop/mobile fixture](../../e2e/specs/admin/user_packages_bulk_remove.spec.ts) | Exact assignment IDs, protected packages, owner/admin scope, cancellation/pending guards, partial failures, uncertain outcomes and fresh reviewed retry | Synthetic unit and browser checks; no live member resources changed |

## Critical acceptance cases

Use these exact case titles/selectors to find the expected assertion, then check
that the scenario still matches the changed API/UI. Fixture names containing
"live contract" still use intercepted responses unless explicitly run against a
real pinned API. Each live proof must include owner/role, UI/API pins, outcome
and cleanup. Ongoing policy rows are reviewed manually rather than forced into
meaningless tests.

| Requirement | Case / expected result | Concrete suite |
| --- | --- | --- |
| REQ-035 / REQ-038 | State matrix includes approved/denied/ignored/pending_correction; unknown/non-admin denied; bulk registration approval excluded | [RequestReviewActions](../../src/pages/app/admin/RequestReviewActions.test.ts) |
| REQ-011 / REQ-038 | "stale detail is rechecked immediately before resolve"; no stale mutation | [request browser](../../e2e/specs/admin/requests_operations_smoke.spec.ts) |
| REQ-011 / REQ-038 | "ambiguous bulk mutation stops before untouched targets"; no automatic replay | [request browser](../../e2e/specs/admin/requests_operations_smoke.spec.ts) |
| REQ-017 / REQ-018 | "preserves the other draft when saving"; independent compute/disk saves | [workspace](../../e2e/specs/app/vps_resource_workspace.spec.ts) |
| REQ-017 | "fails closed when a fresh disk read fails or used space has increased" | [workspace](../../e2e/specs/app/vps_resource_workspace.spec.ts); [bounded TODO follow-up](../work-log/2026-11-03-todo-member-vps-journey.md) |
| REQ-021 | "never sends administrative options in member view"; custom deadline only for future soft delete | [delete model](../../src/pages/app/vps/VpsDeleteModel.test.ts) |
| REQ-028 | "builds cross-environment migration payload with IP and custom schedule options"; "resets IP flags and scheduling for same-location migrations" | [migration model](../../src/pages/app/vps/VpsAdminLifecycleModel.test.ts) |
| REQ-048 | "an applied rollback outside recent history with a lost response cannot be posted twice" | [snapshots](../../e2e/specs/app/dataset_snapshot_confirm_workflows.spec.ts) |
| REQ-048 | "sends only quota fields and preserves untouched advanced properties on update"; foreign create deep-link denied | [dataset mutations](../../e2e/specs/app/dataset_management_actions.spec.ts) |
| REQ-049 | Record TTL blank create vs null update, 60–604800; MX/SRV priority, A/AAAA dynamic updates and supported content types | [TTL](../../src/pages/app/dns/dnsTtlContract.test.ts), [record model](../../src/pages/app/dns/DnsRecordModel.test.ts) |
| REQ-052 | Role gates and partial bulk assignment reconciliation | [finance gates](../../e2e/specs/app/admin_user_finance_role.spec.ts), [bulk](../../e2e/specs/app/admin_incoming_payments_bulk_reconciliation.spec.ts) |

## Historical pending-branch evidence

These are the original repository runs, not results for the canonical ports.
PR529 is now [canonical PR9](https://github.com/vpsfreecz/vpsadmin-webui/pull/9);
PR528 is [canonical PR12](https://github.com/vpsfreecz/vpsadmin-webui/pull/12),
based on PR10.
Current port receipts are linked from the work-log index.

- **PR528**, `94784cf4c93253bc8996f7b15b8dbfe3e96b0899`:
  [static CI](https://github.com/Kerrycek/clankerdev/actions/runs/36359596240),
  [browser CI](https://github.com/Kerrycek/clankerdev/actions/runs/36359596147).
  Its migration tests cover 60 destinations, bounded dropdown/search, keyboard,
  retained selection, payloads and errors. Fixture proof only; no live migration.
- **PR529**, `169ad7fac8d8daab8d6d96d1e561dd2877915f0e`:
  [static CI](https://github.com/Kerrycek/clankerdev/actions/runs/36358609408),
  [browser CI](https://github.com/Kerrycek/clankerdev/actions/runs/36358609409).
  Preset tests cover reason bodies, editable/custom text, language resolution and
  submitted payload in cs/en. No email was actually delivered by these tests.
- **PR496/507/509**: do not treat green fixture CI as resolution of backend ordering.
  Their integration needs a newly agreed API pin and adversarial multi-page proof.

## Evidence transfer and retention

For each actual live scenario, store a sanitized receipt containing: scenario ID,
exact UI/API pins, date, role, locale/viewport, synthetic-object provenance,
command/test revision, accepted operation ID, final state and cleanup outcome.
Do not publish cookies, tokens, real applicant data or raw private traces.

The receiving operator must get access to the restricted artifact archive and
verify hashes/retention with its custodian. Prior private VM evidence is not
silently certified here; [HANDOVER.md](HANDOVER.md) names the transfer tasks and
explicitly unassigned owners. Test links remain useful even if an old CI artifact
has expired, but a reproducible test is not a replacement for a claimed past run.

### REQ-072 — Application identity and credits

[About browser tests](../../e2e/specs/public/about.spec.ts) exercise public access,
cs/en text, member/admin footer navigation and mobile drawer closure.
The [credit simplification record](../work-log/2026-10-16-about-simple-credits.md)
provides reviewed desktop/mobile captures of the plain names and year ranges.
[Build metadata tests](../../build/buildInfo.test.ts) cover source availability
and dirty state. See the [task record](../work-log/2026-10-16-about-build-version.md)
for initial verification; the [release receipt](../work-log/2026-10-16-about-payments-release.md) records the deployed follow-up.

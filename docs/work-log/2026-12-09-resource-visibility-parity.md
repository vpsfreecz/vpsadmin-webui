# Resource visibility parity with PHP (ticket97410)

The maintainer requested the legacy swap show/hide rules and a review of related
controls, explicitly preserving administrators and members with allocated swap.
Requirements: REQ-017, REQ-018, REQ-019 and REQ-023. Based on canonical WebUI
main ae58f7f3119c3223d1b9eafde3e243071a67a048; no API/SDK changes.
Localization guides were resolved using the byte-identical locked development
flake: vpsAdmin a65a4dfeb92a59df4a80a737a20bcbf8558793ff. The previously deployed
site effective input991c455b is historical provenance, not a fresh API deployment
or verification in this task.

## Source comparison and scope

PHP source was fetched read-only from canonical master
`d0d4d39c0a9e101a65b004521e778ada964ed53f`. This is source evidence, not a live
certification of the currently deployed PHP frontend.

| Surface | PHP rule / WebUI disposition |
| --- | --- |
| Resource edit | `page_adminvps.php`, resources form: hide memory/CPU/swap for non-admin when the owner's environment quota `value === 0`; administrator exception retained. Added the missing quota lookup and fail-closed handling for absent/failed facts. |
| Create VPS | `vps.forms.php`, new-VPS parameters: same total-quota rule for CPU/memory/swap/disk. Added form and payload filtering, including preset/default bypass prevention, and a matching review. |
| Consumed allocation | The rule uses total `value`, not `free`, current VPS allocation or a hardcoded platform switch. Positive quota with `free=0` stays visible. Backend validates the requested amount. |
| Scope | Query uses the VPS owner and node location environment, or selected creation owner/location. No global current-user quota assumption and no cross-environment fallback. |
| Administrator/support | Actual administrator role retains resource controls, including personal mode. Support does not inherit the administrator exception or allocation override; administrative support mutation fieldsets remain disabled. |
| Overview / usage | PHP used-swap row is conditional; canonical resource card already hides nonpositive allocated swap. Removed remaining zero summaries in older overview/reinstall/clone helpers; preserved positive swap and node administration/OOM metrics. |
| Two-VPS swap preview | PHP `format_swap_preview` shows memory swap only to administrators. Applied the same preview distinction; the permitted Swap VPS lifecycle action and its admin-only payload options are retained. |
| CPU limit / allocation overrides | Already administrator-mode-only in the form and request builder; preserved, not broadened to support or members. |
| Ownership / map mode / boot priority / timeout | Existing WebUI administrator gates inspected against PHP. Existing member hostname/DNS/namespace/cgroup/admin-modification preference controls retained. No speculative blanket hiding of advanced settings. |
| Root disk resize | Existing dedicated administrator form and separate dataset mutation remain unchanged; creation disk availability follows the quota rule. |
| IP allocation | Existing owned-IP and route/return-address contracts remain unchanged; a zero network quota is not a reason to indiscriminately hide already-owned IP workflows. |

Resource numeric validation and server-side authorization remain authoritative.
This change aligns visibility; it does not certify every legacy min/max/step or
all unrelated screens. The existing hardcoded creation numeric ranges require
separate API-metadata review before claiming complete numeric-bound parity.
Missing quota metadata is not interpreted as an available resource. Quota-read
failures have retry feedback; unrelated configuration fields remain usable.

The creation card extraction removes an inherited >500-line structural exception;
no structural, lint, assertion or retry budget is relaxed.

## Verification and release state

Initial focused tests exposed the missing new quota endpoint in old synthetic
creation fixtures. Their owner/environment allocations were made explicit while
retaining all original acceptance assertions. Original failed logs are preserved
outside Git. Initial structural/format failures were repaired by extracting
coherent resource/network cards and formatting the strict E2E configuration.

The first isolated run passed21 targeted unit cases and14 Playwright cases
(desktop Chromium/mobile WebKit, cs/en, zero/positive quota, exhausted free
capacity, administrator/support, failed-read retry, preset/default payload).
Later code refinements and broader final checks must be qualified on the final
commit before publication. Screenshots and private logs live under
`/data/webui-browser-runner/verification-20261103/swap-parity-20261209`.

Not yet published, merged or deployed at this checkpoint. Browser API responses
are isolated fixtures; no real user resource allocation or production VPS was
modified. The prohibited builder was never accessed. Production activation and
API changes are outside this task. The external KB workflow and current navigation/page/capture consumers were
reviewed read-only in `vpsfreecz/vpsfree-kb-contracts` (the former repository URL
redirects there). Its resource-settings and swap-preview concepts bind to PHP
`?page=adminvps` routes and `webui/` source fingerprints. This change touches only
the separate React WebUI, without altering PHP labels/routes/landmarks, backend
rules or those capture/runtime dependencies. No contracts pin, KB source or
legacy capture needs modification for this scoped parity fix. This assessment
is not a new KB runtime/capture certification.

## Focused pre-publication qualification (2026-12-09)

Complete repository quick checks passed on the focused checkout. Script and BFF
suites passed, and the complete frontend unit run passed2719 cases in389 files.
The four additional ownership/cache/error hook cases passed separately in the
25-case focused run. Native frontend build passed. Final isolated Playwright
regressions passed64/64 cases, zero skipped/flaky/unexpected results or retries,
across desktop Chromium and mobile WebKit. They include existing creation,
initialization, hostname, mutation-failure and disk-draft safeguards.

One earlier browser run stopped after a missing quota fixture for the existing
member-ID1 hostname scenarios was diagnosed (42 passed, one failed, two
interrupted,19 not run). The explicit ID1 quota response repaired the fixture;
all assertions remain and the complete final64-case run passed. Original trace,
screenshot, video and terminal evidence are retained in the private task folder.
No failure was hidden with a retry or timeout/permission-budget change.

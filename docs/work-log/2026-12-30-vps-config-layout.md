# VPS configuration layout and reachable saving

The maintainer reported a cluttered configuration page and having to scroll
back to the performance card to save settings edited below it. Inspection of
the legacy PHP configuration shows named forms for DNS, hostname, compute,
boot and admin-team preferences. This change adopts that visual grouping while
preserving the React page's common draft and explicit before/after confirmation.

Performance, hostname and DNS have distinct cards. Less frequent namespace,
boot, admin-team preferences and administrator settings sit under Advanced
settings, initially collapsed; its summary reports hidden unsaved changes.
The shared Save/Reset footer becomes sticky at the bottom while dirty on every
viewport. Its text states that saving applies to all configuration changes.
Review follows all fields instead of being inserted above the active input.
Common settings stay visible through disclosure toggles and DNS shortcuts.

No autosave, independent per-field mutation or combined compute/dataset save.
Existing role/busy gates, snapshot targeting, pending locks, exact changed-key
payloads, error handling, task receipts and draft retention are preserved. The
separate cumulative preview keeps its capacity units and owner/environment
resource-availability behavior. No BFF, API, SDK, dependency, flake or pin changes.

REQ-023/REQ-010. The direct 2026-12-30 instruction supersedes the previous
open-by-default Additional configuration disclosure; its old record is retained.
Localization uses the locked vpsAdmin guides: main528dba356fce31ff2ecb0a0b2ea9383e1f2d7e38
and previewa65a4dfeb92a59df4a80a737a20bcbf8558793ff. Their terminology guides
and localization procedures were read; exact Nix resolution is retained in
local task evidence. KB relevance assessment at contracts3d2366e8f52552e8a3bde02b265a2b2cd7095af6
read the full change workflow, bilingual navigation/page registry, capture
inventory and vps-management scenario. Hostname/resource captures navigate to
the PHP ?page=adminvps&action=info route and its named sections. This React-only
layout change leaves that PHP, its labels/landmarks/routes, documented operation
semantics and capture fixtures unchanged. No React consumer is declared in the
inspected bindings; leave contracts, pins and media unchanged. Current React
CS/EN evidence is separate and does not certify external KB publication.

Prepared implementation. Regression coverage checks viewport-visible actions,
complete shared review and payload, no writes before confirmation, hidden
advanced drafts/reset, keyboard disclosure, DNS deep links, permissions and
separate disk drafts. Full exact-source quick/unit/script/BFF/build checks,
compiled desktop/mobile CS/EN evidence, CI and hosted fixture verification are
pending. No merge or production/newadmin activation is claimed.

The full local quick check caught the new spec and modified deferred map-mode
spec missing from strict E2E adoption. Both complete files are now registered
in the existing strict project; no compiler flags, baseline hashes, assertions
or test budgets changed. Original failed local logs are retained before push.

Existing member/admin detail-navigation and namespace-owner-scope regressions
now explicitly open Advanced settings before inspecting its fields. Their
visibility, role and exact request-filter assertions remain unchanged.

The first compiled geometry probe retained two exact-label locator timeouts.
The native select's label text includes its option text; its accessible role
and name are correct. A separate unchanged-build diagnostic passed the full
member save/review/payload/scroll assertions in all four projects after changing
only that locator to the same role/name used by existing regressions, with no
retry. The source tests now use that role; the collapsed-field check also
requires a real matching label before asserting hidden. Original failures and
interrupted cases remain retained; no timeout, payload or geometry assertion
was weakened. Final exact-head qualification is still pending.

The cumulative preview's structural audit caught its configuration page
crossing the existing 500-line boundary after layout formatting. Extract the
performance view into a typed component on both bases; keep the mutation state
and preview availability hook in the page, passing their current values into
the view. Preserve all original CPU/capacity/override controls and JSX behavior.
No structural budget or accepted exception is changed.

Local compiled regressions caught insufficient DNS shortcut scroll range in
the shorter form. Reserve only the missing trailing distance on that focused
route, before the shared action bar; preserve the existing focus, upper-half
visibility and exact full-draft request assertions. Ordinary configuration
layout gets no spacer. Test adapters also cover specs importing the shared
bootstrap test export; this does not change application session behavior.

The existing support-account shell regression explicitly opens Advanced before
checking all privileged-field absences and disabled controls. Its permission
assertions and mutation observations remain unchanged.

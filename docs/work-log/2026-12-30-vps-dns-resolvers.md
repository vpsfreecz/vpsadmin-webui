# VPS-scoped DNS resolver choices (REQ-023)

The maintainer reported that configuration offered resolvers rejected by the
API. Legacy PHP `page_adminvps.php` lists resolvers with the VPS ID. API
`DnsResolver::Index` then restricts results to universal resolvers or the VPS
node location; `Vps::Update` checks the same availability rule. The React page
previously requested the global catalog instead.

Use the existing adapter's `vpsId` parameter and key its query by VPS/node/location.
Read-only support does not request the scoped foreign-owner catalog. Preserve
a missing current value as disabled, so an unrelated edit does not silently
change DNS and the stale value cannot become a new selection. Keep the existing
manual DNS choice, draft, review, mutation gates and changed-key payload.
No SDK, API adapter, route, BFF, dependency, flake or backend change is required.
The existing 250-result bound is retained; eligibility can still change after
loading, and fixtures do not certify a live API mutation.

Extend the adopted DNS browser suite with exact scoped request/choice assertions
for member and admin, same-application navigation between VPS locations,
read-only support, missing current values and scoped-query rejection. Existing
Czech/English, mobile, shared-draft and long-label cases remain intact.

Prepared as a follow-up to draft PR356. Exact-source checks, CI and paired preview
delivery must be recorded separately after completion; production is excluded.

## Local browser assertion correction

Playwright 1.61 retargets enabled/disabled matchers from an option inside a
label to that label's select. The first local run therefore reported enabled
while its own trace and accessibility snapshot showed the option disabled.
Use the actual native option `disabled` property for eligible and unavailable
choices, and verify that ArrowDown cannot select the unavailable final option.
The full missing-current/unrelated-update case passed on the unchanged compiled
artifact in desktop Chromium/WebKit and mobile Chrome/WebKit before changing
this test. Preserve the original failure and trace; no product behavior,
asserted eligibility/payload contract, timeout, retry or budget is relaxed.
Final exact-head qualification remains separate from that diagnostic.

## Cumulative preview fixture preservation

The cumulative preview retains quota-aware resource controls. Preserve its
existing owner cluster-resource response and node-location environment metadata
when extending the DNS fixture; the initial port omitted them and correctly
triggered the fail-closed resource UI instead of rendering CPU editing. Restore
the original synthetic capacity values and environment, also for the second
VPS. Do not bypass the resource gate or relax any draft/payload assertion.
All 12 affected scenarios across four projects passed on the unchanged compiled
artifact before this fixture correction. Final head qualification remains
separate. The focused main-based source and its CI head are unchanged.

## CI DNS catalog mutation synchronization

The original broad Chromium CI job for the first focused head passed only after
retrying the catalog create/edit/delete test. Preserve its original log and
trace: the test synchronously read the captured request counter immediately
after a forced Save click, while request observation was asynchronous.
Use native actionable Save clicks, wait for the observed POST/PUT/DELETE,
and wait for each editor to close before advancing. Keep every exact payload
assertion and the explicit deletion-force choice; no product behavior,
assertion, retry, timeout or budget is relaxed. The corrected scenario passed
three independent repetitions in each of four projects on the unchanged
compiled artifact before the source update. Final exact-head qualification
and fresh CI remain required.

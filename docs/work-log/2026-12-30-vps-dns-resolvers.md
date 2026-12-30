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

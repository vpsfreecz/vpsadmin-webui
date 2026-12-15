# Account feedback and current VPS health preview

Direct maintainer authorization covers the two existing preview hosts only.
This branch starts at the previously deployed eeecee6b cumulative preview and
adds four focused changes: current VPS health without historical failure badges
or red rows, explicit SSO account switching with remembered names, per-account
My/All preference and a direct member-header impersonation entry.

The focused implementations start at main15851b6a. Integration preserves the
preview's existing transport, SDK, console, theme and earlier approved work;
it does not pull all intervening main commits. Documentation conflicts retain
the cumulative requirements and append only these changes. Account-switch BFF
integration uses a local bounded theme parser because the preview predates the
separate OAuth theme module; it preserves the old default login/error appearance.
The focused PR keeps main's theme support. Only server.js, oauth-error-page.js
and the new account-switch.js change the deployed BFF runtime. Dependencies,
configuration, credentials and API endpoints are unchanged.

All 22 visible Discourse372 posts were read and matched to the read-only TODO
revision544 (165 existing points); accepted, rejected and deferred human choices
remain authoritative. BAK-07's Czech API error is an external backend dependency.
Post7 image-only item4 was recovered from the pre-existing TODO archive and
checked against its recorded SHA-256 (88f3ed1715fa6483a581f0acf9b119ac5601e9b0622fab0829fa1e79e90bd37e).
It shows administrator modifications (RES-06), already approved/accepted and
present in the current shared form; include its regression in browser review. A detailed evidence ledger is retained in
the local verification directory, separate from public source and private comments.

KB impact was assessed at 80dcb9796fe94d11136646cc951420aba860178b.
Existing session/member/VPS capture bindings target unchanged PHP routes, not
these new React workflows. App documentation and fresh browser acceptance cover
the new paths; no KB pin change or wiki publication is included.

Prepared state only: exact-head local checks, CI, compiled browser acceptance
and paired activation are recorded separately after completion. No merge,
newadmin/production activation, backend change or prohibited builder access.

Integration also provides the small guarded browserLocalStorage accessor used by
both new account preferences. Main already exports it; the older preview did not.
Only that storage guard is transplanted, without the account-theme feature.
The initial combined typecheck caught this missing dependency before publication.

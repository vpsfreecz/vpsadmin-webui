# Admin subnet family and free/unowned IP filters

Direct maintainer requests, 14 December 2026; REQ-050 and REQ-046.

The IPv4/IPv6 selection constrained IP addresses but was not passed to either
subnet lookup. Both quick and advanced lookups now receive the family. Match
family before text search and the 25-option cap, and include family alongside
location and purpose in the query key, so late results cannot cross scopes.
The published Network.Index contract has no family argument: filter the existing
bounded 250-network snapshot locally; do not invent an API parameter. Explicit
ID entry remains available. Changing location or family clears a selected subnet
atomically; direct bookmarked network IDs remain supported.

Add the administrator-only **Free and unowned** shortcut. It sends `user: null`
and `assigned_to_interface: false` together, retaining environment, family and
subnet. It clears conflicting owner/VPS/interface and legacy search/cursor
filters. A separate Unowned chip makes ownership visible and independently
removable; ordinary Free addresses continues to include owned detached IPs.
Positive owner selection clears the unowned filter. Unknown owner or assignment
metadata is not evidence that an address is free/unowned. No IPs are deleted.
URLs retain both conditions through reload and history; non-admin owner-filter
URLs are blocked rather than silently broadened.

Terminology input: `a65a4dfeb92a59df4a80a737a20bcbf8558793ff`, both locked guides read.
English and Czech labels use the existing React catalogs. This admin inventory
utility changes no member/PHP KB navigation or capture concept; no external KB
pin or backend/SDK update is required.

Initial verification: full quick audits/typechecks passed; 392 unit-test files
(2,884 assertions) and script/BFF suites passed on the working candidate. Six
Playwright cases passed without retries across Chromium, mobile Chrome and
mobile WebKit in English/Czech. A first browser draft needed to wait for the
rendered filter chip after native selectOption, before reopening the remounted
lookup; original failures are retained. The final exact-head qualification, CI
and paired previews remain pending. Coverage includes family-before-cap and late/cache scope unit tests,
nullable-owner AND assignment page tests, and browser fixtures exercising both
families, Any, location changes, quick/advanced lookup, selection reset, both
languages and persisted free/unowned conditions. Fixture evidence does not
certify a real authenticated API. No merge or production deployment authorized.

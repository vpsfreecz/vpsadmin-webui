# Remove repetitive capacity conversion help

Direct maintainer request, 2026-12-30; REQ-017 and the existing capacity-unit
work in PR351. Prepared follow-up; qualification and deployment are recorded
separately rather than assumed by this source entry.

Remove the repeated “1 GiB = 1024 MiB” helper from the shared CapacityInput
used by VPS creation, resource/configuration and disk editing, and administrator
resource-package capacity items. Remove its unused English/Czech key and its
accessible description reference. Retain the numeric precision error ID and
description when invalid. Unit selectors, canonical MiB conversion, bounds,
validation, drafts, payloads, permissions and save/review behavior are unchanged.

Use the existing capacity component/conversion and resource/package regressions;
this reversible helper-text deletion does not add a test mirroring its markup.
Run the complete exact-checkout quick checks and relevant existing tests/builds
before publishing, then follow required CI and qualify both preview sites.
No routes, adapters, SDK, API or backend configuration change is involved.

Localization guide: focused locked vpsAdmin
528dba356fce31ff2ecb0a0b2ea9383e1f2d7e38; cumulative preview retains effective
a65a4dfeb92a59df4a80a737a20bcbf8558793ff. Both locked terminology/localization
guides were read. New visible wording is not introduced. KB relevance is assessed
in the task evidence against current consumer bindings; no publication is implied.

The separate proposed IP-exchange API action remains awaiting an explicit backend
scope decision; this UI-copy request does not grant that authorization.

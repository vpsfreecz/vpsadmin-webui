# Administrator VPS resource change reason — 2026-12-30

The maintainer could not enter a reason while removing an existing CPU limit.
The model and review already supported `change_reason`, but its single-line
input lived in the collapsed advanced administrator settings, away from the
performance editor. Move it to one administrator-only multiline field beside
the resource options, with draft retention, Reset, pending-state disabling and
existing field-error mapping. Keep the existing API contract: an empty CPU limit
is an explicit `null`, a nonblank reason is trimmed and included only with an
actual administrator resource change, and the review shows it before submission.
The reason remains optional. Explain in Czech and English that the API emails a
supplied reason to the VPS owner; it is not a private administrator note.

Legacy evidence: `webui/pages/page_adminvps.php` resources handler and form;
`Vps::Update` describes `change_reason` as an email to the owner. No API, BFF,
SDK, dependency, route or pin change is needed. REQ-017 and the workflow catalog
record the resulting behavior. Resource, disk and unrelated configuration save
boundaries and role gates are preserved.

Terminology: focused locked vpsAdmin revision
`528dba356fce31ff2ecb0a0b2ea9383e1f2d7e38`; cumulative preview effective revision
`a65a4dfeb92a59df4a80a737a20bcbf8558793ff`. Both locked guides were reviewed.
KB relevance: the inspected managed navigation, page bindings and capture manifest
have no administrator CPU-limit/change-reason consumer. Member workflows and
existing semantic actions are unchanged. Leave contracts and their pin unchanged;
a green WebUI suite does not certify external KB pages. Production KB writes and
production WebUI activation are outside this request.

The first local compiled browser run caught the old advanced input still present,
so its removal is part of this move; retain the strict unique-help assertion and
original failed logs. Qualification and delivery are pending. Tests use synthetic sessions and API
responses, including explicit null clearing, exact reason payload, review,
rejection retention, Reset and role exclusion. No real VPS limit is changed.

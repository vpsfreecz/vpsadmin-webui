# Match PHP impersonation without a reason prompt

REQ-040; explicit maintainer correction, 28 December 2026. Updates draft PR349.
The earlier reason-required confirmation was an additional frontend policy, not
an API requirement. Remove the field, its validation and the instruction to enter
a reason from both languages and both entry points. Keep confirmation of the
selected login/ID and the existing return banner. Session metadata uses the
automatic label `vpsAdmin WebUI (context switch)`, rather than invented operator text.

Locked PHP `webui/lib/login.lib.php::switchUserContext` creates a target token
with an automatic client/context-switch label, without asking for a reason.
Terminology guide and localization procedure: locked vpsAdmin revision
`a65a4dfeb92a59df4a80a737a20bcbf8558793ff`.

Preserve API authorization, selected target, renewable 1200-second interval,
BFF fingerprint binding, cache isolation, duplicate submission protection,
cancel and return to the original operator path. No backend changes.
Existing tab records with an optional reason remain readable.

Prepared; exact-checkout quick/unit/build, browser qualification, CI and paired
preview activation are pending. Existing dated checks do not certify this change.
Evidence is retained under the local impersonation-no-reason-20261228 QA folder.
No merge, production activation or prohibited builder access.

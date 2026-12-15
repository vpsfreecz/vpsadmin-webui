# Account theme and browser overrides

Prepared on `dev/per-user-theme-setting` from
`7d5866a24e15d63e01f216edc7326cbb277ecb9f`. Covers REQ-004, REQ-005,
REQ-009, REQ-010 and REQ-040, with the REQ-020 console appearance contract
retained.

The personal profile saves Auto, Light or Dark for the account. The nickname
menu sets a browser override that can survive sign-out and reload. Use account
theme clears the override, including an explicit local Auto. A general
preferences reset clears the override after a successful reset and preserves
the saved choice. Only a deliberate change during successful OAuth sign-in
sets a browser override. This replaces the earlier OAuth theme writeback.

The settings plugin stores a separate `ui/theme` value. An absent value can
use the legacy server setting without rewriting it. The change uses the
existing generated `vpsadmin-typescript-client` 0.8.0 Index and Set actions.
It needs no dependency update, schema migration or backfill. The Czech wording
uses the WebUI flake's locked vpsAdmin revision
`a65a4dfeb92a59df4a80a737a20bcbf8558793ff`.

See the [requirements register](../design/REQUIREMENTS.md), the
[account workflow](../design/WORKFLOWS.md#account-profile-and-user-administration)
and [verification entries](../design/EVIDENCE_MATRIX.md).
Browser fixtures use synthetic profiles and intercepted API calls. Real
cross-WebUI persistence, backend capability and live deployment remain
separate verification steps.

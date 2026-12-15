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

## Review correction

The current-user cache and settings requests now share an in-memory session
generation. The request policy compares it with the configuration used to
send the auth header. A stale response is discarded before it can apply a
preference or expire a replacement login. Same-session BFF renewal still
supports safe read retry. A failed theme acknowledgement can count as success
when a read in the same session confirms the exact canonical value, without
sending another write.

Synthetic unit coverage exercises credential replacement, stale responses,
same-session renewal, owner checks and canonical readback. Legacy automatic
expiry retains its existing shared-storage cleanup. Shared localStorage can
still change between the final check and removal during a simultaneous login.

## Profile layout follow-up

The profile shows the saved account theme. The nickname menu handles browser
choices and Use account theme. Language help sits under its label. The
selects align on desktop and stack below their labels on narrow screens.

# Explicit account switching and remembered login names

Direct maintainer screenshot request, 15 December 2026; REQ-007.

The nickname menu offers Switch account separately from ordinary logout.
POST the same-origin BFF endpoint, refresh an expiring access token, require its successful revoke with close_sso=1
as PHP logoutAndSwitchUser does, and then revoke its refresh token best-effort, then start a fresh OAuth attempt. Forward only a bounded
user login hint, a local return path and allowlisted theme preferences. Never
replace a healthy login just to open another window. Failed access-token revocation cannot be
presented as a successful switch; retain the local login and use localized recovery.
Browser history stores only up to eight login names and last-use times per API,
expires after seven days, and offers forgetting. Do not store credentials there
or record the target identity during impersonation. The runtime package explicitly
includes the new BFF module; no dependency or API/SDK change is needed.

Prepared from main15851b6a. Focused draft review and paired preview verification
are pending; tests and actual activation outcomes will be recorded separately.
No merge, production/newadmin activation, backend change or prohibited builder access.
Terminology guide and procedure read at locked a65a4dfeb92a59df4a80a737a20bcbf8558793ff.
KB consumers reviewed at 80dcb9796fe94d11136646cc951420aba860178b.
Existing session.login/member.menu/VPS-list paths and captures target the
unchanged PHP WebUI, not these React routes. This new React account workflow
is documented here; the KB contract does not certify it. No PHP source or
contract/pin change and no wiki publication are part of this preview.

Browser review caught a cosmetic integration error before deployment: the WebUI
uses data-theme rather than a dark class. Read the current data-theme preference when submitting the native form, with
an absent attribute mapped to auto, instead of reading a class. Refreshing the
action at submit also preserves a choice changed while the menu was open.
The regression covers light/dark/automatic handoff; the native browser assertion
also waits for the real theme attribute rather than assuming a class or a loaded
app immediately after the URL changes. Original failing evidence is retained.

The packaged-browser test also caught an operator-return race: the borrowed
document clears its token before full navigation, while a render can still
hold the borrowed current-user response. Only a document bootstrapped with
normal OAuth credentials may expose or record account-switch history. The
borrowed document remains excluded through teardown; a focused regression
checks that intermediate OAuth-kind render without recording its stale name.

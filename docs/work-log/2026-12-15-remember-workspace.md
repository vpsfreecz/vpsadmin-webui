# Remember My and All objects for each browser account

Direct maintainer screenshot request, 15 December 2026; REQ-001.

Remember explicit My/All choices in browser storage, separately for each API and
authenticated account ID. On the neutral /app sign-in landing, restore All only
when current capabilities permit administrator UI. Keep explicit deep links.
Switching back to My, including the scope-toast action, updates that account choice.
An impersonated context starts in My and never overwrites the operator preference;
another login cannot inherit it. Blocked storage must not break manual navigation.
This is a browser/account preference, not a new server-side setting or privilege.

Prepared from main15851b6a. Focused draft review and paired preview verification
are pending; tests and actual activation outcomes will be recorded separately.
No merge, production/newadmin activation, backend change or prohibited builder access.
Terminology guide and procedure read at locked a65a4dfeb92a59df4a80a737a20bcbf8558793ff.
KB navigation and screenshot impact must be checked with the feature commit.

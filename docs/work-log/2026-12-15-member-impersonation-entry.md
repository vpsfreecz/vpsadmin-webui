# Expose Sign in as user directly on the member header

Direct maintainer screenshot request, 15 December 2026; REQ-040.

Provide Sign in as user on an administrator's selected-member header as well as
the existing Security tab. Both reuse one control and confirmation, with the target
login/ID and required reason. The API issues and authorizes the target user_session;
retain the existing 20-minute renewable token and all base-session binding checks.
Clear operator query caches before loading the target My overview. The banner ends
the borrowed session, clears its state/cache and returns to the saved operator path.
No fabricated role switch, alternate credentials, API change or nested impersonation.

Prepared from main15851b6a. Focused draft review and paired preview verification
are pending; tests and actual activation outcomes will be recorded separately.
No merge, production/newadmin activation, backend change or prohibited builder access.
Terminology guide and procedure read at locked a65a4dfeb92a59df4a80a737a20bcbf8558793ff.
KB navigation and screenshot impact must be checked with the feature commit.

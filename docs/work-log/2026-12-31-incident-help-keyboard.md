# Confirm incident help before moving keyboard focus

Status: prepared follow-up to the direct development security/functional audit;
not yet tested, published, CI-qualified or deployed. REQ-010 and REQ-051.

## Problem and behavior

The deployed `d951a5d7` audit recorded a mobile WebKit English administrator
failure when opening advanced incident filters with Space after closing help.
The original trace also records unsolicited `? vps:` in the search input.
Typing `?` opened the help modal from an effect before the following Enter;
that Enter could reach an action inside the newly focused modal instead of
confirming the search suggestion. The first failed screenshot, video and trace
remain retained in the audit evidence; no retry masks that result.

Remove that eager effect. The existing question-mark suggestion, explicit
Enter submission and Help button continue to open the existing modal. Merely
typing does not move focus into a dialog. Extend the existing CS/EN member/admin
keyboard cases to require the help to stay closed until confirmation and to
preserve the question-mark draft and input focus after closing help. Retain the
original Space/advanced-filter assertion, timeouts and all later interactions.

## Scope and verification limits

No API, SDK, permission, filter parser, owner scope, request, pagination, BFF or
translation change. The correction is a focused main-based follow-up because
the earlier incident readability PR307 is already merged. The separate broad
baseline audit continues against its original deployed revision and isolated
API fixtures; it cannot certify this candidate. Exact-source quick checks,
relevant unit/browser tests, production build, CI and paired preview verification
must finish before publication/deployment claims. Production and API activation
remain outside this task.

## Original CI retry diagnosed before release

The first exact-head CI completed all 19 checks successfully but retained one
retried mobile-WebKit public contrast scenario. Its original trace shows the
fixture's default authenticated administrator causing the public advisory page
to move into the signed-in shell while `scrollIntoViewIfNeeded` holds the old
element. The public-surface contrast fixture must be anonymous. Seed an empty
session only for that surface, require the exact public URL and no current-user
reads, and retain every normal/focus/hover, 4.5:1 contrast, opacity, width, no-write
and no-page-error assertion. Other signed-in surfaces remain unchanged. Preserve
the original failed-attempt trace and requalify this same PR's exact new head;
do not rerun or mute the existing job to hide the failure.

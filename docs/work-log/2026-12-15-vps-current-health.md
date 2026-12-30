# VPS list: current health versus historical failures

Direct maintainer screenshot request, 15 December 2026; REQ-074.
A running VPS appeared red because an old failed transaction was attached to it.
The previous seven-day cutoff still conflated operation history with current health.

Remove that polling, badge and history-derived Failed classification for both
member and administrator lists, desktop and mobile. Keep current object/disk
severity and OOM/active-lock signals, but remove full red row/card fill; danger
remains explicit in the dot and badges. Keep actual operation history in Tasks
and the existing history views. Remove the unused warning hook/component/model
and replace their obsolete acceptance assertions with current-health regressions.

Prepared on main15851b6a. Validation, focused draft PR and paired activation pending.
No backend change, merge, production activation or prohibited builder access.
Terminology locked at a65a4dfeb92a59df4a80a737a20bcbf8558793ff.
External KB navigation/screenshot impact review will be recorded with verification.

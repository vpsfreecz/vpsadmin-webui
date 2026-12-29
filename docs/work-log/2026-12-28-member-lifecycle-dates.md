# Administrator member lifecycle dates

Explicit maintainer request, 28 December 2026; REQ-040.

Show the next account-state transition beside expiration in administrator member
Overview. Keep payment coverage, account expiration, reminder suppression and
actual current state distinct. The projection is read-only and follows form edits
as an explicitly unsaved preview. It neither submits requests nor bypasses the
existing lifecycle confirmation, permissions, locks or asynchronous receipts.

## Verified source contract

Terminology and behavior reviewed at the locked vpsAdmin revision
528dba356fce31ff2ecb0a0b2ea9383e1f2d7e38, specifically
`api/lib/vpsadmin/api/tasks/lifetimes.rb`, `api/models/user.rb` and
`nixos/modules/vpsadmin/api/rake-tasks.nix`.

- Active users: default task selects expiration strictly older than 14 days.
  The API additionally keeps users with no creation timestamp, or created more
  than 180 fixed days before execution, active until expiration +30 fixed days.
  The age comparison happens at execution, including birthdays crossed while
  waiting for the next run. Default timer is Tuesday–Friday at 09:15.
- Suspended users: expiration strictly before execution selects soft deletion,
  irrespective of suspension reason. Default timer is daily at 09:20. Do not add
  21 days to an existing suspended expiration: that interval was assigned when
  automatic suspension actually happened, or an administrator set another date.
- Soft-deleted users: the stored expiration is the hard-delete eligibility
  deadline. The default hard-delete service has no enabled timer. Show the
  deadline, explicitly without promising an automatic deletion appointment.
- Hard-deleted/deleted users have no supported further automatic transition.
  Blank, invalid or unavailable lifecycle data must not fabricate a date.
- Reason text and remind_after_date do not affect progression selection.
  Reminder suppression controls email only. Future states receive their new
  expiration when the backend executes; do not invent a complete future chain.

The UI labels the default-schedule result as an estimate. Current API user output
contains no live scheduler configuration, execution receipt, overridden schedule
or queue/lock state. Therefore this is not a certified production execution time.
Display dates and default clock in the configured server time zone, with its IANA
name. Convert each calendar occurrence using that zone, including DST. Overdue
eligibility is shown separately from the next future default job, retaining the
actually loaded current state. Recheck account age at that future job even when
an earlier eligible run was missed; the account may have crossed 180 days while
still active. Historical membership cessation and data retention are not redefined by this presentation.

## Isolation and verification

Focused branch starts from current canonical main (`6056675e`) in a new independent
checkout. The separately active capacity-units/storage/session work retains its
source, controller and deployment ownership. Do not activate a competing older
preview; eventual integration must append only this feature to the then-current
qualified paired release. No backend changes, real account writes, merges,
newadmin/production deployment or prohibited builder access.

Unit coverage checks API boundary comparisons, account age at execution, null
versus unknown creation, weekends, strict cutoffs, server zone/DST, suspended
and soft-deleted deadlines, absent data and unsaved/overdue presentation.
Browser coverage uses synthetic accounts and intercepts all API traffic; it
checks Czech/English, read-only draft updates, reason/reminder independence,
accessible description and responsive containment. These fixtures do not certify
live authorization, timers or API mutations. Final exact-head quick/full suites,
build, browser, CI and paired preview outcomes belong in the scoped QA review;
prepared source is not a deployment claim.

KB impact assessed at contracts revision `3d2366e8f52552e8a3bde02b265a2b2cd7095af6`:
reviewed the canonical workflow, navigation/page registry and capture consumers.
The member/account contracts and captures bind the legacy PHP routes and do not
consume this administrator React Overview projection. No PHP label, API rule,
member procedure, existing capture or semantic navigation control changes.
Keep contracts and its pin unchanged; new administrator projection is documented
in this repository. No wiki publication is part of this task.

## Additive paired preview preparation, 29 December 2026

Integrate only PR354 above the freshly inspected paired a81be01b release in an
independent checkout. Preserve its capacity/storage/session fixes, generated SDK,
transport, account switching and dependency/Nix pins. The effective preview
vpsAdmin input is a65a4dfeb92a59df4a80a737a20bcbf8558793ff; its terminology guide
was read and its lifetime task and default scheduler files are byte-identical
to focused input528dba. Current KB consumer relevance assessment remains valid.
Resolve the work-log/REQ-040, mobile test selection and structural-ledger conflicts
by retaining all paired-base content and adding only this feature. The inherited
page allowance is reduced, never enlarged. Prepared only; exact integrated checks,
CI and paired activation remain qualification gates, and no backend/BFF change is
included. The previous release owner retains its hosted acceptance/finalization.

# VPS clone placement and hostname editing

## Request and scope

The maintainer reported numeric node entry, an unclear clone form and difficulty
changing the clone hostname. PHP source inspection confirms the placement order:
select owner (admin), select location, select a named node (admin), then edit
hostname and copy flags. Keep the existing API adapter and authorization model.

This change replaces node ID entry with a location-filtered named select, keeps
owner login text separate from its selected API ID, and defaults the hostname
to SOURCE-clone. The field remains freely editable; no claim is made that the
old input failure was reproduced on a real production account. Character-level
browser and component regressions verify editing, focus and the submitted value.
Duplicate alerts and six impact boxes are replaced by one source summary,
ordinary fields, copy choices, an explicit source-stop choice and optional
collapsed details. Stop wording describes source interruption without promising
an automatic restart. Location changes clear node/confirmation; all editable
clone choices clear confirmation. Inventory errors and empty locations cannot
submit; all cursor pages are read, and invalid scope/cursors fail closed.

## Compatibility

Admins still send user/node, not location; members send location/environment
and never request the admin node list. Copy flags, optional blank hostname,
preflight, busy locks, role gates, action receipt handling and target navigation
are preserved. No BFF, API, SDK, dependency, flake or deployment pin change.
REQ-023 and the clone workflow document the revised interaction.

Terminology reference: focused main uses vpsAdmin
528dba356fce31ff2ecb0a0b2ea9383e1f2d7e38; the cumulative preview retains
its locked a65a4dfeb92a59df4a80a737a20bcbf8558793ff reference. Their Czech
terminology guide is identical. Both localization procedures were reviewed.
KB relevance assessment inspected the current contracts workflow plus bilingual
navigation, page registry and capture bindings. The vps.clone control and
playground/clone-vps-form captures bind PHP webui/forms/vps.forms.php and
?page=adminvps&action=clone-step-2, not this React application. That PHP source,
its routes, documented operation semantics and capture fixtures are unchanged.
No React consumer or managed capture is declared in those inspected bindings;
this is a parity/presentation correction to the same operation. Leave the PHP
contracts/pin/media unchanged; do not relabel old PHP screenshots as React proof.
Current React CS/EN screenshots are separate review evidence. UI fixtures alone
do not certify external KB, its current publication or the live API.

## Verification status

A compiled 320px WebKit run exposed a test interaction issue: fill focused an
owner field at y809 below the 780px viewport, so the existing clipping hook
correctly hid its popover. A separate unchanged-build diagnostic proved one
real tap scrolls it to y368, exposes the option to hit testing and submits the
exact selected owner/node/hostname. Browser regressions now first click/tap the
input and then select the exposed option, retaining all payload/confirmation
assertions and zero retries. Original 46/48 report and diagnostic are retained;
they are not a passing certificate for the final revision. The source-stop
choice also omits its redundant description; the label already states its
impact. No shared lookup positioning behavior was changed.

Owner-search fixtures carry the required numeric user level, matching the
strict published SDK reader used by the compiled application.

Prepared implementation. Component/model tests cover named choices, owner
search, character-level hostname editing, location reset, retry, pagination,
scope rejection and member placement. Compiled desktop/mobile CS/EN evidence,
complete exact-checkout quick/unit/script/BFF/build checks and head-specific CI
are pending. No merge or deployment is claimed by this commit.

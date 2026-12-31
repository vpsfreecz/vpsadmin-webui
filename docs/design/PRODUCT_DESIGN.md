# Product and interaction design

Related requirements: REQ-001–041, REQ-046–055, REQ-073, REQ-075. Current intent is in the
[register](REQUIREMENTS.md); [decisions](DECISIONS.md) explain revisions.

## Audiences and information architecture

The product replaces the PHP web UI for members managing their VPS/services and
administrators operating the service. Public pages expose status information and
entry points for authentication. Backend support-level users retain limited
privileges in the administrator surface; this is not a third product experience.

- `/`: public overview, outages, news, advisories and token-scoped correction.
- `/app`: member/owned-object navigation, including an administrator's My view.
- `/admin`: operational navigation across users and infrastructure, subject to
  backend role and per-action checks.

Sidebar destinations reflect tasks, not the API table list. VPS storage belongs
with the VPS; NAS and backups are separate member destinations. Tasks is a global
navigation action, not a duplicate primary action-states destination. Search, Tasks,
session duration and account preferences sit in a bordered panel above the
sidebar navigation. Tasks and session duration share a row when space permits.
The nickname aligns with the Tasks label and opens the account popover.
A small shield identifies administrators beside the nickname. A neutral badge
shows the current view for administrators with scope access. The nickname
truncates first so the shield, badge and disclosure arrow stay visible.
The popover contains appearance, language, Account and logout, plus view
choices for administrators. It scrolls on short screens. Branding sits directly above About and uses the existing favicon beside the visible vpsAdmin name in both the sidebar and mobile drawer. The image is decorative because the adjacent name identifies the product.
Mobile has one navigation trigger, with the same controls inside its drawer.
Only one controls instance mounts at a time, so search and outside-click refs
never point at a hidden duplicate. Tasks/search close mobile navigation before
opening their own panel. Account submenus retain Escape and focus restoration. Administrators
see service, operations, users/finance, infrastructure and content groups.
Outages and security advisories are the final destinations in the scrolling
sidebar and mobile drawer navigation. Their read or management destinations
follow the current view and role.
The complete routing surface, including aliases and child pages not present in
menus, is in the [inventory](IMPLEMENTATION_INVENTORY.md).

The normal sidebar remains 256px wide with full localized destination names and
section headings. The maintainer clarified on 2026-09-27 that this menu already
has labels and should not be narrowed. PR522 now only distinguishes destination
icons and preserves accessible names; its proposed 176px compact labeled mode
and abbreviated labels were withdrawn. On 2026-09-30 the maintainer also
removed the optional icon-only mode: desktop navigation always shows its labels
and has no collapse/expand control. Legacy local/server collapse preferences
normalize to false while other preferences remain intact. Mobile navigation
still opens as a labelled drawer and closes after selecting a destination.
Windows at most 640px high also use this drawer, including landscape tablets,
so fixed sidebar controls/footer cannot squeeze the destination list to zero.

## Visual language

The implementation uses reusable React primitives and semantic Tailwind tokens.
Read [styles](../../src/styles/index.css), [Button](../../src/components/ui/Button.tsx),
[Modal](../../src/components/ui/Modal.tsx), and [Drawer](../../src/components/ui/Drawer.tsx).
Textual accents and empty-field hints have separate readable foreground roles.
Use the derived link palette on textual accent elements and the tertiary role
for enabled placeholders, at full opacity against the field background. Keep
brand/glyph/checkbox fills independently tokenized. See the [measured foreground
follow-up](../work-log/2026-11-10-readable-link-and-placeholder-foregrounds.md).

Keep surface/border/text/status colors semantic across light/dark themes rather
than introducing page-local hardcoded palettes. Orange marks primary actions;
state meaning also needs text/icons, not color alone. All icons use the established
Lucide family, with consistent size and stroke conventions.

Prefer an object summary, the next useful action, and related content over repeated
technical explanations. Visible product copy should describe the user's task;
endpoint names and implementation details belong in diagnostics/documentation.
Keep card widths aligned. Allow content-driven height and mobile stacking rather
than clipping long addresses, SSH commands, errors or translated labels.

Public chrome, application chrome and privileged controls have different context,
but share labels, status semantics, overlays, focus treatment and error behavior.
Browser titles start with vpsAdmin. Favicon reuse was delivered by PR524. Heatmap rows
are icon-only following PR521; that action still has a tooltip and accessible
name, and does not imply removing labels from primary navigation.

VPS Access uses strong-border tokens around its three main sections and on
key/password selectors. Section titles are larger level-two headings. The
change is local: warnings, nested metadata and action guards retain their
existing styling and behavior. This does not certify contrast on physical
displays or the rest of the application.

The dashboard widget editor uses the existing strong-border token on its
boundary, group cards and controls, with a larger h2 editor title, semibold h3
widget titles and smaller descriptions. This is a bounded response to weak
dark-mode grouping, not a global palette or density change.

On the VPS list, filter actions beside the 44px smart search field use the
same height and compact label size. Filter chips stay on their own row; other
list layouts and the embedded help action are unchanged.

## VPS detail and resource editing

Header order: object identity and distribution; state and owner (when relevant);
node/location and SSH access; runtime summary (uptime, load 1/5/15 minutes,
processes, CPU use); detail navigation. The RAM/Disk high badges match the VPS list
(from 90 %, danger from 98 %); usage bars keep their earlier 80 % warning colour as
a gradual cue. The recent-failure badge remains list-only. Header metrics use API data. A stopped or
unknown value must not be fabricated. The overview organizes resource, access,
network and storage cards in equal desktop columns, followed by wider history or
graph content as needed. A graph request must not obscure the basic facts.

The resource workspace places compute controls and root dataset sizing together
because administrators commonly increase both. They remain distinct mutations
with different backend constraints. Review before/after values and identify the
VPS/root dataset target. Admin allocation override is explicit and privileged;
it is not a new default for member requests or a promise of unlimited resources.
Late defaults must not overwrite drafts. Configuration separates common performance, hostname and DNS cards from an initially collapsed Advanced settings group. One shared bottom action bar remains visible while editing, at every viewport width. Review comes after the inputs, so its appearance does not move the edited field; confirmation still identifies all staged changes and their risks. See [workflow catalog](WORKFLOWS.md).

Console entry automatically acquires/reuses a session with bounded requests. An
error offers recovery instead of repeatedly creating tokens. Explicit session
replacement/revocation still requires the existing safeguards. A console-specific
compact header replaces the overview cards, runtime strip, tabs and contextual
help. Terminal plus keyboard fit the available viewport by default; Original size
remains available for readability. See the [console workflow](WORKFLOWS.md#console-and-vps-deletion)
for the pinned renderer constraint and verification scope.

## Registration and account-change review

Current registration composition follows the maintainer's final corrections:

1. A wide Applicant details block with identity/contact, address/map fallback,
   preferences and technical metadata. Metadata starts open in this block.
2. IP and email checks below applicant information, within the same review area.
   On desktop the two check summaries may share a row; on mobile they stack.
   Tor/VPN/proxy and mail signals are never an unrelated right-hand sidebar.
3. A separate Decision block below the applicant area. The next-request option is
   compact; action buttons occupy the following row. Do not restore the large
   preference card or a tall empty sidebar beside the applicant.

The risk summary does not replace the underlying checks. Unknown/not-completed
checks are not a safe score. High-risk labels are visible without requiring a
user to expand every signal. Keep raw/full technical responses expandable where
appropriate, but do not collapse away the requested metadata by default.

Resolved registration records expose only supported reconsideration actions.
Existing created-user links and server transition restrictions still matter.
Account-change review compares old/new values, preserves the reason, opens
technical metadata initially, and retains target/state-specific decisions.
Queue navigation is a preference, not an implicit obligation to process the next
person. See [decision history](DECISIONS.md) for the superseded side layout.

## Lists, forms, errors and asynchronous work

The transaction chain filter row uses 44px search and action controls. The
embedded help action shares that height and keeps a visible keyboard focus
indicator. Active filters stay below the controls.

Lists retain filters, current scope and meaningful pagination in URLs. Page numbers
represent known cursor history; they do not imply arbitrary page access or a total
that the API does not provide. Search scope must be honest: filtering the loaded
rows is not server-wide search. Empty, loading, forbidden, failed and stale are
separate states. Do not treat an API failure as an empty successful list.
Active filter chips and lookup hints occupy a full-width row below the filter
controls, so applying a filter does not move the buttons beside the search field.

Mutation sequence:

```mermaid
stateDiagram-v2
  [*] --> Editing
  Editing --> Review: valid draft
  Review --> Sending: confirm target
  Sending --> Rejected: known API rejection
  Rejected --> Review: retain values and error
  Sending --> Accepted: valid receipt
  Accepted --> Running: Tasks / transaction
  Running --> Completed
  Running --> Failed
  Sending --> Uncertain: response lost or receipt invalid
  Uncertain --> Reconciled: inspect server/action state
  Reconciled --> Editing: explicit safe recovery
```

Never automatically resend an uncertain destructive request. “Accepted” is not
“finished”. Keep a useful receipt and target link. Display rejected errors next
to the dialog/form rather than discarding input or relying only on a transient
toast. Local locks protect against duplicate UI submissions but are not server
transactions. Cancel remains reachable after a known rejection. Registration review keeps
its error next to the actions and its draft intact. Background toasts wait while
a modal owns interaction and pause expiry until it closes. Urgent error/warning
notifications render in a bounded scrollable slot inside the active dialog;
they must not cover a dialog footer. Pending submission still follows its explicit cancellation gate.

### Contextual page help

A single help-circle button follows the primary page or object heading when
that route has usable help. Use the existing localized Page help label for the
button, tooltip and centered dialog. The shared heading anchor does not change
the heading's accessible name. The dialog uses the large Modal size and scrolls
its body while the close actions stay reachable. Keep HTML and links in their
existing script-free sandbox, in API order. The existing management permission
and page/action filters govern the discreet link inside the dialog. Preserve
public idle loading, page drafts, failure recovery and the console exemption.

Incident search treats `?` as an explicit help suggestion. Confirm it with
Enter or use Help; typing alone must not open a modal and redirect the next
keystroke to one of its actions. Closing help preserves the search draft and
returns keyboard focus before another filter control is activated.

### Centered forms and filters

The approved DNS-zone creation exception keeps a stable top viewport inset
when switching between primary and secondary fields. It remains horizontally
centered with bounded body scrolling and reachable footer actions. Other forms
keep the default vertical centering; see approved DNS-05 / REQ-049.

Creation/editing forms and advanced filters use the shared centered `Modal`,
including user-data templates/deployment, exports/hosts, user editing and
namespace maps. Use content-sized dialog height bounded by the visual viewport,
with internal scrolling and an explicit Close button. User-data form actions
stay in a fixed footer while the code editor scrolls. Preserve focus trapping,
Escape/backdrop close, focus restoration and pending-submission guards. Keep
existing selector IDs stable even if a historical ID ends in `.drawer`.

`Drawer` remains appropriate only for the mobile navigation, ongoing Tasks,
read-only lifecycle history and the design sandbox. The overlay audit guards
this distinction against new accidental left-hand forms. This maintainer
clarification (2026-10-17) supersedes the earlier drawer presentation for forms
and filters; see the [verification record](../work-log/2026-10-17-centered-form-dialogs.md).

### Exit action names

Use **Cancel / Zrušit** to abandon an unfinished action, **Back / Zpět** for
navigation from a viewing context, and **Close / Zavřít** to dismiss a viewing
overlay. A link naming its destination, such as Overview / Přehled, is also
explicit navigation. Name the actual effect; do not rename console fit/original
size controls as navigation or imply that leaving a view revokes its session.
Cancelling a confirmation must not perform the confirmed action.

Preserve the existing draft, pending-submission and focus-restoration contracts.
This rule does not add an unsaved-changes prompt where none exists. In the
audited dataset creation paths, explicit cancellation discards the unfinished
draft; the standalone form has no existing dirty-navigation blocker. The child
form resets on Cancel, Escape or backdrop dismissal. The console Overview link
returns to the VPS overview while its view-size controls preserve the session.
See the [UX-07 audit](../work-log/2026-11-12-exit-action-rule.md) for exact source,
finite fixture coverage and limits.

## Accessibility, localization and persistence

Shared buttons keep compact desktop sizing but use a minimum 44 × 44 CSS px
hit area when any pointer is coarse, including landscape phones and tablets. Filter-chip removal follows this rule for both ordinary and error chips; allow the chip group to grow and wrap rather than overlapping neighboring targets.
Screen-reader-only labels inside these controls must stay positioned relative to
their button so a horizontally scrolling table cannot expand the document.
Cold modal code must show an immediate, cancellable modal loading state without
shifting the page layout; inline loading is reserved for content already inside
a panel. Use touch input (not only mouse clicks at a narrow viewport) to verify first-tap
activation, cancel-after-error and search selection. Test retries must not hide
an initially lost tap. The [mobile audit](../work-log/2026-10-06-mobile-touch-audit.md)
records what was reproduced and what still needs real-device evidence. The
[workflow follow-up](../work-log/2026-10-06-mobile-workflows.md) unifies user/node
combobox activation, preserves URL-bound drafts and sizes VPS cards/tables by
content width. Modal/drawer geometry follows the visual viewport at normal zoom;
keyboard shrinkage must leave actions visible without overriding pinch zoom.
User/node lookup choices stay inside the visible viewport and every clipping
scroll panel. They can open upwards when necessary; the last option must remain
fully reachable by scrolling the choices, including near a fixed dialog footer.

Interactive icons need accessible names; decorative icons are hidden from assistive
technology. Focus moves predictably after navigation, modal open/close and errors.
Removing the page-wide blue outline must not remove normal keyboard indicators.
Use real links/buttons/labels and preserve direct URL operation. Drawer navigation
closes appropriately and restores focus. Long labels must fit in cs/en.

Date/time displays use the effective account zone, not a vague server-default
label; `Europe/Prague` is an example, not a universal replacement. Use consistent
units for MiB/GiB, duration and CPU percentage. Explicit theme/language preferences
persist through the keyed settings API; local bootstrap avoids the wrong theme
flash and supports public pages without requesting private settings.

English and Czech catalog wording follows the vpsAdmin guide selected by this
repository's locked `vpsadmin` flake input. Account `Login` is distinct from a
nickname, console and audit sessions are `relace`, and VPS power state is
`vypnuto`. The VPS address count labels use `tc` so Czech forms agree with the
rendered count; key and placeholder parity alone cannot establish that. The
early bootstrap screen remains bilingual without waiting for lazy locale chunks.
Blank network interface rate fields omit that update and retain the current
limit; their help text must not promise an unlimited rate.
VPS shutdown requests distinguish a graceful shutdown (`force: false`) from
an immediate poweroff (`force: true`). The header, list and lifecycle controls
name the selected request and retain the same backend action identifiers.
Changing force in the lifecycle form requires a fresh acknowledgment. Pending
copy describes request submission, not completed shutdown. Generic historical
task records without a force value retain a neutral Stop label.


### VPS overview access and runtime data

SSH stays in the detail header with its copy action. Current runtime values stay
in the header summary. Console and Access remain reachable through the existing
header action/navigation, without a second overview access card.


### Lifetime editor field actions

VPS expiration/reminder and selected-user reminder Clear actions use the same 36px desktop height as their adjacent date inputs; both retain the shared 44px coarse-pointer minimum. Compact standalone lifecycle card actions keep their existing size. Clearing dates retains the existing reason, validation, null handling and confirmation behavior. See the [scoped follow-up](../work-log/2026-11-08-todo-lifetime-field-rhythm.md).

### News publication date row

Keep the publication date and Set now action at the shared 36px desktop /
44px coarse-pointer heights. The action keeps its natural single-line width;
the mobile form stacks it beneath the date field. Preserve date conversion,
drafts, localization and submission guards (REQ-010, REQ-053).

### Configuration review value wrapping

Let before/after review tracks shrink and wrap unbroken values, including IPv6,
within the review panel and confirmation dialog at 320px. Preserve the full
value and original labels, risk meaning, target and confirmation behavior
(REQ-010, REQ-023).


## Personal server lookup controls

The conditional personal-server retry action shares its neighboring selector height:36px on fine pointers and44px on coarse pointers. Keep failed membership distinct from an empty result and preserve explicit retry. [Scope and verification](../work-log/2026-11-10-dashboard-own-scope-retry-alignment.md).



### Complete filter-chip labels

A selected address/prefix can be longer than the available mobile row. The
shared FilterChip wraps the full label within its existing maximum width and
keeps the removal button separate and nonshrinking. Preserve compact desktop
controls and coarse-pointer targets, existing labels, tones and callbacks.
This presentation correction does not change address/prefix URL update semantics.


### Host-IP filter wrapping

Host-IP text/lookup fields, assignment select and conditional clear action share
the flat FilterBar layout. At desktop wrap boundaries, each44px control aligns
with its row instead of centering a separate actions group between input rows.
At narrow widths every field and clear action uses the available row width.
Keep lookup scope, role restrictions, query keys and clear callback unchanged.


### Console connection messages

The terminal retains its pinned virtual viewport and scale. Application loading
and disconnected recovery messages are separate, unscaled viewport overlays.
Their normal text and controls remain readable at320px; the panel grows when
wrapping needs more room. Original size, session creation/revocation and role
guards retain their existing behavior (REQ-020, approved UX03/04).

Console revocation retains its danger surface, label and confirmation workflow.
Only its dark confirmation foreground uses black to retain readable contrast
against the existing red surface, including hover. Other confirmation styles
and all session handlers remain unchanged.


### VPS Access field dimensions

Use36px height for the SSH-key and password-type native selectors beside their
existing desktop actions. Preserve44px coarse-pointer minima, labels, selection
callbacks and confirmation guards. This is a bounded UX03/REQ-010 correction;
remaining Access states and broad presentation acceptance remain separate.


### Host fingerprint containment

VPS Access fingerprint grid items may shrink below their intrinsic code width.
Retain the full fingerprint in a local horizontal scroller and keep Copy beside
it within the card. Preserve the table scroller, SDK fields, clipboard value,
roles and every mutation guard.


### Access result presentation

The generated-password field shares36px fine-pointer and44px coarse-pointer
height with its reveal, copy and local-clear actions. Preserve masking,
read-only semantics and callbacks. Key-deployment pending, failure and success
messages wrap long identifiers without truncating their contents or changing
the action-state, role, lock or retry contracts.

### Export list value containment

The export table reserves the existing1280px minimum width inside TableCard's
local horizontal scroller so fixed ID, owner, state, mode and date columns do
not reduce dataset, address and path columns to zero width. Let complete text
wrap anywhere in table cells and mobile card links. Use the ordinary muted
owner role on semantic warning cards; small tertiary owner text was below
the unchanged4.5 threshold in dark mode. Preserve navigation, row variants,
filters, pagination and the full source strings.

### VPS list context and usage text

Let owner, location and node metadata wrap anywhere within the existing
context column. Keep its original column allocation and complete source
strings. Within the VPS resource group, use the existing muted role for
tertiary child labels and amounts so warning-row backgrounds do not reduce
small-text contrast. Scope the descendant override to that group; retain
shared UsageBar defaults, data/severity decisions and action dimensions.




## Personal server lookup controls

The conditional personal-server retry action shares its neighboring selector height:36px on fine pointers and44px on coarse pointers. Keep failed membership distinct from an empty result and preserve explicit retry. [Scope and verification](../work-log/2026-11-10-dashboard-own-scope-retry-alignment.md).

### Shared error recovery action alignment

Use the standard medium button size for Copy details inside a shared ErrorState recovery row, matching Retry, Back and Status. Retain the compact copy default everywhere else and the existing 44 px coarse-pointer minimum.

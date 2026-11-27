# Review snapshots in one logical list

Requirement: REQ-048. The administrator removal preview now shows one logical
snapshot table across the selected datasets. Each row shows the full dataset name,
formatted snapshot creation time and label. Mouseover tooltips show dataset and
snapshot IDs. Raw snapshot names
and a duplicate creation-time column are omitted. The same table
remains available on mobile through ordinary horizontal overflow. A short scope
summary reports root-only or recursive scope, snapshots to remove and the total
backup-plan assignment effect, without a dataset list or dataset deletion total.
This replaces the previous public storage-topology inventory without reducing
the backend's deletion scope or safeguards.

## Boundary and interaction

The API returns one typed snapshot list with `id`, `dataset_id`, `dataset_name`,
nullable `created_at` and nullable `label`. Its ordinary global metadata carries the
v3 digest and total `plans_to_disable`. React validates rows and metadata together,
retains the original `ActionResult` and captures the requested root/options before
dispatch. It neither deduplicates rows nor reconstructs private scope. The server
binds the full private inventory, including empty datasets and plan assignments,
into the digest; hidden-only drift still invalidates review. Old v2 reviews fail
closed after the coordinated API/UI update. Plans may still be removed when the
snapshot list is empty. Snapshot totals come from the complete list length.

The existing administrator and full-capability gates, recursion-off and
plan-removal-on defaults, initially unchecked acknowledgement, Continue and
separate final ConfirmDialog remain. Final submission sends the same reviewed
options/digest once through the generated client. Option/context/stale resets,
normal task tracking, durable locks and uncertainty handling remain unchanged.
Change options clears the preview and both stages while preserving options.
Back to review, Escape and backdrop dismissal preserve the preview and clear
acknowledgement. Review actions share one group; the final footer groups Change
options, Back to review and removal. Pending submission blocks all exits.
Navigation does not submit. Live datasets and files are preserved. Removing selected
dataset plan assignments does not delete shared plan definitions; retaining
assignments may recreate snapshots/backups and make the next backup take longer.

The English and Czech catalogs remove obsolete topology labels and use concise
list/confirmation wording. Locked terminology source:
`a65a4dfeb92a59df4a80a737a20bcbf8558793ff`. The lead completed the English and
Czech writing pass, preserving the snapshot list, plan effects and failure warnings.

## Verification and release limits

The typed-list adaptation requires its own focused parser/generated-wire/component
checks, type/locale/documentation audits and independent affected review. Existing
v2 and presentation browser/package/real-UI receipts retain their original source
and payload attribution. No new browser/package/runtime result is claimed here.

Published `vpsadmin-typescript-client@0.8.0` supplies the typed list and global
metadata. The normal registry manifest/lock and
[registry provenance](../../packages/vpsadmin-typescript-client-provenance.json)
replace the temporary development archive and Nix override. The package was
released from
`957b5992a077823f3ae3f6b4315e25f26a9d49e9` at tag `v0.8.0`, with API
`dcdc325d1b6b11aa2f3b90eee6fbc2866bf147b9`, generator
`3e16fdb3166ebf2b95c4a4acd91fa7752e874c5d` and runtime peer
`haveapi-client@0.32.0` unchanged. Registry archive bytes match the checked tagged
workflow artifact; runtime code and declarations match the accepted development
input.
No generated declarations changed by hand. The published-SDK prerequisite is
satisfied; registry consumption does not itself merge or deploy WebUI.
No database or persisted-format migration is introduced; old preview digests
cannot be reused with v3.

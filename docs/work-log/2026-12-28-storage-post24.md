# 2026-12-28 — Restore VPS subdataset inventory

Discourse post 372/24 reports that only the root dataset is visible. Add a bounded, independently paginated hypervisor subtree inventory to VPS storage, matching legacy PHP dataset_list('hypervisor', root). Query by subtree, never VPS-id: descendants can have vps:null. Preserve full dataset names and detail links, mount management and existing ownership/capability gates. Root has its existing card; descendants show referenced space, available space and reference quota. Failure/retry, loading, empty pages and unknown limits remain distinct. An explicit zero limit is unlimited; missing limits remain unknown.

Root capacity now compares referenced with refquota, or aggregate used with quota; unconfigured limits have no invented percentage. SSD refquota resize validation uses referenced space when supplied, with conservative aggregate fallback only for missing data. No backend changes, new mutations, global dataset queries or unlimited fetch loops.

Terminology: locked vpsAdmin revision `528dba356fce31ff2ecb0a0b2ea9383e1f2d7e38`; guide and procedure reviewed. Preview integration retains its separately locked `a65a4dfeb92a59df4a80a737a20bcbf8558793ff` input. Requirement REQ-018. Evidence is recorded under `/data/webui-browser-runner/verification-20261103/discourse-post24-20261228`. Prepared, not merged or deployed. Exact-head quick checks, full tests/build, browser qualification and hosted CI are pending at this entry.

Original browser expectations assumed aggregate used5GiB as the root refquota floor although referenced is4GiB. Update those scenarios to assert3GiB rejected and4GiB accepted with no write before confirmation. This strengthens the intended boundary after correcting accounting; validation assertions and contrast/geometry budgets remain intact. CI evidence for the original mismatch is retained.

The root resize deep link now coexists with the subtree's ds_limit/ds_page URL state. Its browser regression asserts the exact storage pathname, consumed resize flag and normalized subtree pagination parameters instead of incorrectly requiring an empty query string. Existing resize validation and mutation assertions remain.

The original WebKit resize case exposed a real URL-update race: parent resize-flag cleanup could overwrite the child's already-normalized subtree pagination parameters. Cleanup now reads the current browser query only while the same basename-aware pathname still owns it, removes only resize, and preserves the pager's state. The original strict pathname/flag/pagination checks are retained as a regression.

Keep displayed usage and percentage consistent: the overview legend and main root metric use referenced space when comparing with refquota. Aggregate used remains separately visible in root details. Existing storage workflow tests now assert both measurements in their named locations and the matching20% ratio, preserving mount/access/actions coverage.

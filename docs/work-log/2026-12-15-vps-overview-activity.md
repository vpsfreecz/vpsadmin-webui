# Pair VPS activity with storage in both workspaces

Direct maintainer screenshot feedback, 15 December 2026; REQ-016.
The reference is the administrator view. My/member view inserted a full-width
history card before Activity and left Activity full-width, producing an empty
cell beside Storage even when recent operations existed. This behavior is
present on current main as well as the cumulative preview; it is a view-specific
layout difference rather than a version-only regression.

Use half-width Activity beside Storage in either workspace and put the existing
full-width history card after the pair. Keep all contents, empty/loading/error
visibility, links, role guards and on-demand metric queries. No new backup card,
removed disk metric, localization or API change is part of this request.

Verification and paired preview activation are pending. Use synthetic member
and administrator scenes, running/stopped VPS, desktop/mobile geometry and
original screenshots. No new unit test for this reversible markup rearrangement;
run existing relevant suites and browser verification without copying class-name
assertions into product tests. No merge or production activation is authorized.

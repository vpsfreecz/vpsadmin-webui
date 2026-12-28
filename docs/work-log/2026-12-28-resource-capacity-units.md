# Capacity unit selection in VPS and package editors

Explicit maintainer request, 28 December 2026; REQ-017 / REQ-040.

Add one shared MiB/GiB capacity input to VPS creation (RAM/disk/swap), existing
VPS performance/storage editors and administrator resource-package item creation
and editing, including personal packages. Keep canonical API MiB and presentation
units separate: switching alone must not change a value, dirty a form or dispatch
a request. Fractional GiB is supported at integral-MiB precision. No decimal MB/GB
reinterpretation: the existing API uses binary MiB/GiB, with factor1024.

Preserve zero swap, limits, presets/defaults/reset, permission/availability guards,
package/resource identity, errors, confirmations and separate mutations. Disk
editors now preserve non-GiB-aligned MiB quotas exactly rather than rounding their
initial GiB display to two decimals. Other package resource types keep plain inputs.

Focused source starts at current main6056675e; integrate only this feature above
the previously deployed paired preview bccb8c16. No merge or production/newadmin
activation is authorized. All growing verification state lives on local /data;
remote builders and build.vpsfree.cz remain prohibited. Full-system-store Node
wrapper creation encountered existing disk exhaustion; verification uses the exact
locked Nix Node24.22.3/npm11.19.1 component outputs, with the cached Nix development
shell and /data build/cache paths. No shared service or unrelated data was removed.

Terminology/procedure read at locked vpsAdmin
528dba356fce31ff2ecb0a0b2ea9383e1f2d7e38; preview's effective older input is
reviewed separately during integration. SDK manifests and API adapters are unchanged.

Prepared; relevant tests, exact-head quick/full suites/build, browser qualification,
CI and paired preview activation outcomes will be recorded in the scoped QA review.

Extract creation resource cards and the package item editor/labels to keep the changed
files within the existing structural ratchet. Remove three now-unneeded historical
waivers after reducing the parent sizes and pre-existing casts. No budget or test
assertion is relaxed; routes, selectors and unrelated item actions stay intact.

CI caught a parent-validation accessibility regression: valid MiB precision must not mask a resize rejection such as below-used or unchanged. The shared input now accepts the parent invalid state, preserving the existing SSD dialog behavior while keeping precision feedback separate. Add a unit regression and rerun the original storage-header browser cases before updating this PR. Original failed CI job logs are retained; no assertion, retry limit or budget is weakened.

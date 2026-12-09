# Copy paid periods in administrator member detail

The maintainer requested a small per-payment copy icon on the member overview and
Payments tab, with text such as `20.12.2026 až 20.12.2027`. REQ-052.

A shared administrator payment control uses the existing CopyButton and clipboard
fallback/feedback. It copies compact zero-padded dates in the same signed-in
account time zone used for the visible period; the range word is localized (`až`
in Czech, `to` in English). Missing or invalid periods have no copy action.
Existing incoming-payment links, finance role gates, displayed dates and API
requests are preserved. No new backend, SDK or financial mutation is introduced.

Terminology guides resolved from locked vpsAdmin revision
`a65a4dfeb92a59df4a80a737a20bcbf8558793ff`; development flake files are byte-identical
to the resolved locked toolchain. This administrator React-only addition does not
alter the PHP labels/routes/source fingerprints used by the current KB consumers;
no external PHP contracts pin or capture update is required for this scope.

Verification targets exact copy contents on both pages, Czech and English,
account-zone differences, keyboard activation, empty endpoints and narrow layouts.
The browser fixtures capture the clipboard write argument; they do not prove an
operating-system paste or real financial API mutation. Results and screenshots:
`/data/webui-browser-runner/verification-20261103/payment-period-copy-20261209`.

Prepared from main ae58f7f3. Not yet published, merged or deployed at this
checkpoint. Existing swap PR340 and cumulative preview4bfe are preserved. No
production/API activation or prohibited builder access is authorized by this task.

The existing payment-period browser spec is adopted into strict TypeScript instead
of updating its deferred-source hash. Extracting the recent-payment row reduces
the overview file from768 to739 measured lines; the inherited structural exception
is retained with a tighter allowance and reviewed content hash, without any budget
increase. Initial local coverage failures from the previously deferred spec are
preserved; rerun the complete checks after adoption before publication.

Pre-publication checks passed15 existing/new Chromium and link regressions plus5
additional WebKit period scenarios, without retries/skips/flakes. The new yearly
case uses the maintainer's exact Czech clipboard example on both member surfaces.
Strict adoption exposed two historical mock-user fields outside the identity
contract and unchecked destructured expectations. Move the extra fields into the
explicit current-user response and assert two endpoints, preserving the original
response data and every date assertion. The complete strict E2E compiler now passes.
Final exact-head quick/native build, full suites and compiled/deployed acceptance
remain release gates; earlier success is not a claim that those gates have run.

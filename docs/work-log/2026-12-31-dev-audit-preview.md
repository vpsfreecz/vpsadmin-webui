# Integrate the development audit fixes on the retained preview

Initial status: prepared cumulative source; exact-source qualification, CI and
the two authorized preview deliveries remain separate gates. No production,
newadmin or API activation is included.

Apply the locally qualified incident keyboard, deployed-origin/reference-data
fixtures, export rejection handling and React Router security fixes from their
focused current-main branches. Preserve the cumulative preview's published
SDK0.6, HaveAPI, BFF, API input, Node/toolchain and existing approved features.
The focused main sources use SDK0.8; neither their SDK nor their newer packaging
importer belongs in this preview update. Generate the preview npm lock normally,
inspect the exact router-related graph and regenerate its own aggregate frontend
dependency hash before committing and building all five local Nix outputs.

Keep the preview's existing `refquota` dataset fixture when adding its missing
`referenced` measurement. The main-based patch has a different `quota` context;
its rename is not part of this retained-contract integration. Preserve all
existing alert, role, cursor and pagination assertions. The original deployed
reference-quota fixture already passed after adding only that measurement.

The original deployed audit and its failed results remain retained at d951a5d7.
Fixture corrections were requalified separately on that unchanged old build;
strengthened keyboard/export controls failed there for the intended causes.
Browser APIs, sessions and config are synthetic in these fixture phases. The
separate genuine authorization tests have their own original-source provenance
and cleanup receipt. Passing fixtures do not certify real VM/NAS mutations.

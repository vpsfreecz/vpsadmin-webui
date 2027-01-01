# Registration email lookup

An applicant may have no account. Searching the user directory or just the
visible queue therefore misses registrations. The existing registration index
does not accept an email filter. On explicit submission the admin lookup reads
descending pages of 100, pausing at the first page with exact matches or after
five pages. A separate action continues from the last ID. Closing the dialog
stops subsequent reads. Incomplete searches and errors stay distinct from
exhausted history. The queue filters and the ID and login paths are unchanged.

Unit tests cover matching, cursor progress, cancellation and bounded reads.
The bilingual browser fixture checks later-page results, retry, continuation,
login selection and links without an email in the URL. It uses synthetic
registration records and cannot certify a live administrative database.

Locked Czech terminology revision a65a4dfeb92a59df4a80a737a20bcbf8558793ff.
This admin-only lookup changes no member-facing workflow or KB example.

The compiled fixture passed but React development Strict Mode replayed
the query subscription before the first response. Check cancellation
after the mount turn, before issuing any non-abortable read. Keep the
exact request counts in the browser regression in both runtime modes.

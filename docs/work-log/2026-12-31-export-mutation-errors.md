# Keep rejected export mutations inside their error UI

Status: prepared only; not yet tested, committed, published, CI-qualified or
deployed. REQ-048. No API/BFF change or real export mutation is involved.

## Observed issue and correction

The deployed `d951a5d7` audit caught browser-level HaveApiError events for both
rejected export deletion and rejected host-access deletion. The existing tests
passed their dialog, error-message and deliberate-retry assertions; the audit's
additional uncaught-error check exposed the rejected promise escaping to the
page. Original traces, videos, screenshots and failed results remain retained.

The export detail uses fire-and-forget `mutateAsync` callbacks for four buttons:
export update, host save, export delete and host delete. Use React Query's void
`mutate` entry point for these event handlers. Keep the existing mutation
functions, onError toast/dialog state, onSuccess tracking/readback, pending locks,
onSettled behavior and explicit retry decisions unchanged. Do not blanket-ignore
browser errors or suppress the API rejection itself.

Extend the existing export deletion regression file with uncaught-page-error
checks and rejected export/host edit flows. Preserve the delete-dialog and retry
assertions; require edit drafts to survive rejection and exactly one request per
explicit submission. Add this file to the supported mobile WebKit selection and
retain desktop/mobile smoke tags so every event handler has browser coverage.

## Verification boundaries

Exact-source full quick checks, relevant scripts/units/builds, all four browser
cases across the supported profiles, CI and paired preview delivery remain
pending. Tests use intercepted synthetic API responses. No production/newadmin,
backend activation, live export/host deletion or merge is authorized here.
There is no layout or text redesign; retained error-flow media provide the
interaction evidence.

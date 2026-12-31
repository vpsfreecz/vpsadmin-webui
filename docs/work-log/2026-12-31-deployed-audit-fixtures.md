# Keep deployed-site audit fixtures within their contracts

Status: prepared only; not yet tested, committed, published or CI-qualified.
This changes test setup and coverage, with no product, API or BFF behavior change.

## Observed failures

The direct deployed-build audit on `d951a5d7` found seven administrator incident
policy cases blocked before loading the page: the test-local external-origin
guard allowed only localhost, although the configured target was the dev host.
Bind the guard to the exact configured `baseURL` origin. Keep rejecting every
other origin and preserve all route, permission, geometry and diagnostic checks.
Original blocked-run traces and logs remain retained in the audit record.

The dataset pagination case supplied `used` and `refquota` but omitted
`referenced`, then expected a danger row. The UI correctly compares `referenced`
with `refquota` and `used` with `quota`; an absent measurement stays unknown.
Supply the reference measurement for this intentionally over-quota fixture,
without changing the existing danger, status-dot, cursor or back-navigation
assertions. The fixture has no descendants, so its used and referenced values
are equal. Retain the page size and expected exclusive cursor unchanged.
Tag this existing case for PR and broad desktop/mobile smoke selection so the
measurement/highlight and pagination assertions remain part of CI coverage.

## Verification boundaries

These are fixture corrections discovered by the security/functional audit,
separate from its product keyboard-help fix. Source contract inspection also
confirmed the API's distinct used/referenced and quota/refquota properties.
Full quick checks, exact-source relevant browser cases, scripts/units/build and
CI are still pending. Deployed fixture checks must keep the original source
revision pinned and deny real API writes. A successful fixture does not certify
live storage mutation or activate new API capabilities. No visual comparison is
required for this test-only change; the original failure media remain evidence.

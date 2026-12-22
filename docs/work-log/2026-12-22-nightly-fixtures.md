# Nightly Chromium fixtures

[The December 22 run](https://github.com/vpsfreecz/vpsadmin-webui/actions/runs/51031468900)
failed the dataset pagination test and all three OAuth theme return cases.

The pagination fixture now pairs total usage with its quota. The list compares
referenced space with the reference quota separately. The test still checks the
over-limit row and both status dots before and after navigation. It joins the
strict E2E TypeScript project. This covers REQ-044 and REQ-048.

For REQ-005, the theme test records the root theme when the document becomes
interactive. The inline head script has run by then, and deferred application
modules have yet to execute. The earlier request hook waited for a source URL
that the bundled CI fixture never requests.

All seven Chromium tests in the two files passed against the bundled development
fixture with mocked API responses and retries disabled. This change only affects
tests. It has no deployment or live OAuth verification.

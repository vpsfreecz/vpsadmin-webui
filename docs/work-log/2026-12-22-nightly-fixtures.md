# Nightly Chromium fixtures

[The December 22 run](https://github.com/vpsfreecz/vpsadmin-webui/actions/runs/51031468900)
failed the dataset pagination test and all three OAuth theme return cases.

The pagination fixture now pairs total usage with its quota. The list compares
referenced space with the reference quota separately. The test still checks the
over-limit row and both status dots before and after navigation. It joins the
strict E2E TypeScript project. This covers REQ-044 and REQ-048.

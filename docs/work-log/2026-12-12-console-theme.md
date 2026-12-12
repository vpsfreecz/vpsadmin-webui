# Match the remote console to the WebUI theme

The console frame, loading view and reconnect controls use the WebUI theme on
member and administrator pages. The WebUI sends its effective light or dark
theme when the frame loads and whenever that theme changes. The session stays
connected when the user changes themes or System mode follows the device's
appearance. Older console routers keep their original appearance.

See [REQ-020](../design/REQUIREMENTS.md) and the
[console router embedding contract](https://github.com/vpsfreecz/vpsadmin/tree/master/console_router).

The viewport test accepts an actual console router source through
`E2E_CONSOLE_ROUTER_SOURCE` and uses a simulated feed. Its default fixture covers
layout; theme verification requires the actual router assets. This change is
prepared for review.

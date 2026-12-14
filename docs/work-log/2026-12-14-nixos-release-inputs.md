# Update the WebUI NixOS build and test inputs

The WebUI flake uses NixOS 26.11 for local development, NixOS evaluation and
packaging. It pins vpsAdmin at `528dba356fce31ff2ecb0a0b2ea9383e1f2d7e38` for the
legacy PHP WebUI fixture's structured PHP-FPM options. The fixture follows the
WebUI's root Nixpkgs input.

The frontend and BFF retain their npm locks and published SDK. The site
configuration still selects its own production inputs. This change covers
[REQ-068 and REQ-069](../design/REQUIREMENTS.md) and requires no data migration.

The selected Nixpkgs supplies Node 24.22.3 and npm 11.19.1. The repository’s
development and CI version checks use the same versions.

Build-free NixOS evaluation passed all 12 assertions, including legacy PHP
coexistence. The synthetic NixOS VM check is pending.

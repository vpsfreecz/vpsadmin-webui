# Public overview outage window

The anonymous overview could show months-old resolutions whenever the cluster
had few recent outages. Follow the PHP overview and request announced outages
plus resolutions updated within two days. The API knows the last update time
and applies the cutoff before pagination. A long-running outage stays visible
and the existing history and detail routes keep their normal queries.

The public API test checks parameter serialization and omission. The overview
Playwright fixture fixes the clock and covers both languages, current and
planned outages, a recent resolution, and an October entry visible only in
history. Fixtures model the API contract and cannot verify its database.

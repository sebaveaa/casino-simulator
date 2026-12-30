# Crash artwork and live stages

Local follow-up to [#100](https://github.com/sebaveaa/casino-simulator/issues/100). The approved study is on `prototype/100-crash-redesign` at `bbf36a9`. Use the existing project checkout as the integration base to preserve the in-progress portal and backoffice changes.

- [x] T1 Integrate ticket covers and panoramic stages, test the real routes and deploy the web image locally.

Acceptance: the two live games share their illustrated actors with the hub. The runner falls under a meteor shower. The plane ditches or deploys a parachute consistently for all viewers of a round. Keep the cap distinct, honor reduced motion and preserve the server-driven lifecycle, history and verification. No review controls, URL switches or demo login in production.

Checks: workspace lint and types, frontend tests and build, Chromium at desktop and phone widths, Docker web health and live round events.

Verified the local portal on port 8080 with the HTTP API and SSE. Both games reached the impact phase in Chromium. Checked 360, 768 and 1280 px, ticket links, full round transitions, static reduced-motion scenes and both landing paths (the water landing live, the parachute in tests). All 466 frontend tests, workspace lint, typecheck and frontend build passed. Vite reported its existing chunk size warning.

- [x] T2 Compare two beak profiles in motion and after impact. Check SVG renders and stage tests.

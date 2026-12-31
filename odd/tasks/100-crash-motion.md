# Visible travel and immediate impact

Follow-up to [#100](https://github.com/sebaveaa/casino-simulator/issues/100).
Give both panoramic actors room to travel and show contact as soon as the round resolves.

- [x] T1 Resize and move the actors along responsive paths. Check the stage tests and inspect the path at phone and desktop sizes.
- [x] T2 Align meteor contact and engine failure with the first impact frame. Check both endings, reduced motion, cash-out transitions, frontend tests, lint, types and build.
- [x] T3 Use the supplied clips to tune tracking, canyon parallax, the main meteor, runway roll and climb. Check short and long rounds at desktop and phone sizes, reduced motion, the frontend suite and the local web build.
- [x] T4 Show progressive altitude layers, keep aborted takeoffs on the runway, sequence engine smoke and canopy deployment, and accelerate the runner with synchronized foot contact. Check the three landing paths and sky progression on desktop and mobile, reduced motion, frontend tests, lint, types, build and Docker web.

Acceptance requires a readable multiplier, visible movement early and late in flight, and an unmistakable impact when withdrawal closes. Preserve the server clock, bet controls, cap, SSE and settlement.

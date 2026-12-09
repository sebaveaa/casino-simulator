# 100-mini-games-polish

Issue: [#100](https://github.com/sebaveaa/casino-simulator/issues/100)
Branches, stacked, one per work unit: `feat/100-mini-games-polish` (task file and shared pieces),
`feat/100-mini-games-polish-2-crash` (Crash heading and panel), `feat/100-mini-games-polish-3-plane`
(Despegue scene), `feat/100-mini-games-polish-4-road` (Cruza la Calle).

## Objective

Finish the mini games for the live demo, from the on-screen review of 8 December with the mock API:
one heading and one "how to play" pattern for the three games, a Crash side panel that keeps its
size through every phase, a Despegue scene where the plane and the impact always show, and a
Cruza la Calle screen that works on a phone.

## Scope

Frontend only: `pages/mini-games/*`, `pages/crash/*`, `ChickenRoadPage.tsx`, `pages/chicken-road/*`
(markup and art), and the mini-games and Cruza la Calle sections of `styles.css`. The server still
decides every outcome and balance (README §2.2).

Out of scope: `backend/`, `shared/`, the API clients and mock, the behavior of `useChickenRoad`,
`crashState` and `useLiveMultiplier`, and the `Shell` header (cramped on phones; noted for another
issue). The restrictions of `odd/tasks/archive/mini-games-visuals.md` still hold where they apply:
only tokens and the two road greys, reduced motion stops decorative motion. Blackjack no longer
uses any `cr-*` class, so the base Cruza la Calle rules can change.

## Tasks

- [x] T1 Shared pieces: `MiniGameHeading` (round art badge beside the title) and `HowToPlay` (a
  closed "¿Cómo se juega?" disclosure with numbered steps). Review points 1 and 4.
- [x] T2 Crash heading and panel: the badge with the existing Guacharasaurio and plane art; no
  balance chip (the shell shows it); the multiplier out of the scene; a side panel that keeps the
  form in every phase: the primary button first, the round state in a fixed slot under it, then
  the amount, then the folded instructions. Review points 1–4, 9 and 10.
- [x] T3 Despegue scene: the plane whole on the runway before takeoff; on an impact a burst marks
  where it left and the plane stays in the frame, at any multiplier. Review point 8.
- [x] T4 Cruza la Calle panel: the shared heading and instructions, Empezar on one line, a compact
  pay table that shows whole beside the road on a desktop. Review points 5 and 6.
- [x] T5 Cruza la Calle on a phone: a shorter road that fits the width with the finish in view, and
  the panel's primary button right below it. Review point 7.
- [x] T6 Close-out: lint, typecheck, frontend tests, and screenshots at 1280, 768 and 375 px.

## Acceptance criteria

- From the issue: works at 360 px without page scroll sideways and on wide screens; respects
  `prefers-reduced-motion`; only the tokens of `styles.css`; Spanish copy; no change in `backend/`
  or `shared/`; frontend tests pass.
- From the review: points 1–10 of the task, each described in the PR with how it ended up.

## Checks

```bash
npm run lint
npm run typecheck
cd frontend && npx vitest run --maxWorkers=2
```

Screenshots with the mock API (`npm run dev -w frontend -- --port 5174`) at 1280, 768 and 375 px,
with and without reduced motion.

## Progress

- Planned. Baseline on `origin/main` at e9e6b16.
- T1 done. `MiniGameHeading` and `HowToPlay` with their styles in the mini-games section of
  `styles.css`; tests 2/2.
- T2 done.
  - Heading: `MiniGameHeading` with the Guacharasaurio figure and the plane (now `PlaneFigure`,
    shared with the stage) on the badge. The "Saldo" chip is gone: the shell shows the balance.
  - Stage card: the phase and the outcome on the left and the multiplier plate on the right, above
    the scene, so the plate no longer covers the clouds, the curve or the plane.
  - Side panel: one form in every phase. The main button comes first (Apostar, "Apuestas
    cerradas", "Esperando el despegue", or Retirar in flight, all 64 px high), then a fixed-height
    slot with the round's state (countdown and bar, the bet waiting, the bet in play with the
    keyboard hint, the wait, or the result), then the stake and the quick amounts (locked outside
    the betting window), then "¿Cómo se juega?" folded, then the fairness block.
  - Measured with the mock API: the panel stays 553 px at 1280 and 555 px at 375 through waiting,
    flight and impact; Apostar ends at 769 px on a 375×800 screen (it was at 1,160 px).
  - Tests: crash and mini-games 47/47; six new or rewritten cases (folded steps, badge and no
    balance, multiplier off the scene, the panel parts in flight without a bet, with a bet, and
    after the impact).
- T3 done. The curve starts at (48, 148), so the plane sits whole on the runway, clear of the
  rounded corner. On an impact a sun burst marks the tip and the plane flies away at 70 %: up and
  to the right while there is room, otherwise back down and to the left, turned around; it ends
  inside the frame and clear of the burst at any multiplier (also at 1,01x). With reduced motion
  it is drawn there at once. Tests: `PlaneStage` 7/7 (four new, one checking 1,01x to 19,99x).
- T4 done. Cruza la Calle uses `MiniGameHeading` with its chicken (the old `cr-title-*` rules are
  gone). The bet panel leads with Empezar, which no longer wraps (`nowrap`, 1.1rem), then the
  stake and the quick amounts, then a compact pay table (lane and multiplier on one row of each
  cell), then "¿Cómo se juega?" folded with the 80 % note. At 1280×720 the pay table ends at
  708 px, whole beside the road. Tests: `ChickenRoadPage` and `BlackjackPage` 60/60 (two new).
- T5 done. The road's sidewalk and finish widths and the crosswalk height are CSS variables, used
  by both the stylesheet and `chickenX` in `Road.tsx`. Below 30rem the road is 236 px high and fits
  the card from 330 px wide (64 px sidewalk, 44 px finish, lanes of at least 34 px), so the finish
  shows; the lane pills sit in two staggered rows so each can be wider than its lane; the cars,
  the chicken, the check badges and the flag are smaller; parked cars (reduced motion) scale to the
  shorter road. At 320 px the road scrolls inside its card. `.cr-content` is a grid: the history
  goes under the road on a desktop and under the panel on a phone, so Empezar sits right under
  the road (it ends at 735 px on a 375×800 screen). Tests: `Road.test.ts` 1/1, `ChickenRoadPage`
  28/28.
- Review with fresh eyes (findings fixed in the unit they belong to):
  - Crash on a phone: "Últimas rondas" left the stage card for a grid area of its own, under the
    stage on a desktop and under the panel on a phone, so a long history no longer pushes the main
    button down. The phase or outcome and the plate share one row on phones (down to 360 px with
    the longest outcome), so the stage card keeps its height too. Measured with history at 375×800:
    the main button ends at 769 px in waiting, flight and impact; the stage stays 269 px.
  - Despegue: the plane no longer lands on the burst on high impacts; it turns back down and to
    the left when there is no room ahead (test from 1,01x to 19,99x).
  - "Cargando…" on the main button while the game loads; "despega en 8 s" no longer wraps; the
    how-to summary has its own class (lint: 0 warnings); Cruza la Calle's third step says Retirar
    works from the first lane; three more Crash panel tests.
- T6 done. `npm run lint` clean (0 warnings); `npm run typecheck` clean; frontend tests at the tip
  in the close-out entry of the state file; screenshots at 1280, 768, 375, 360 and 320 px with and
  without reduced motion.
- Follow-up after the screen review: the Guacharasaurio runs, it does not take off. The Crash
  copy that named the start moves to `crash/copy.ts`, one entry per game: "arranca en", "Esperando
  el arranque", "Esta ronda ya arrancó…", "¡En carrera!", its own how-to steps and "antes del
  arranque" in "Ronda verificable"; Despegue keeps its words. Tests: `CrashPage` four cases per game
  (eight new), frontend 475/475.

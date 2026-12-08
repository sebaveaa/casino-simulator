# 100-mini-games-polish

Issue: [#100](https://github.com/sebaveaa/casino-simulator/issues/100)
Branches: `feat/100-mini-games-polish` (Crash games), then `feat/100-mini-games-polish-2-road`
(Cruza la Calle), stacked.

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
issue). The restrictions of `odd/tasks/archive/mini-games-visuals.md` still hold: Blackjack keeps
the base `cr-*` rules, only tokens and the two road greys, reduced motion stops decorative motion.

## Tasks

- [ ] T1 Shared pieces: `MiniGameHeading` (round art badge beside the title) and `HowToPlay` (a
  closed "¿Cómo se juega?" disclosure with numbered steps). Review points 1 and 4.
- [ ] T2 Crash heading and panel: the badge with the existing Guacharasaurio and plane art; no
  balance chip (the shell shows it); the multiplier out of the scene; a side panel that keeps the
  form in every phase with the round state in a fixed slot above it; the primary button first,
  then the amount, then the folded instructions. Review points 1–4, 9 and 10.
- [ ] T3 Despegue scene: the plane whole on the runway before takeoff; on an impact a burst marks
  where it left and the plane stays in the frame, at any multiplier. Review point 8.
- [ ] T4 Cruza la Calle panel: the shared heading and instructions, Empezar on one line, a compact
  pay table that shows whole beside the road on a desktop. Review points 5 and 6.
- [ ] T5 Cruza la Calle on a phone: a shorter road that fits the width with the finish in view, and
  the panel's primary button right below it. Review point 7.
- [ ] T6 Close-out: lint, typecheck, frontend tests, and screenshots at 1280, 768 and 375 px.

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

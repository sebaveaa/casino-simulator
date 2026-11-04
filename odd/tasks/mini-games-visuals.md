# mini-games-visuals

Issue: none yet (requested directly; link one before opening the PR).
Branch: `feat/mini-games-visuals`, from `origin/integration/todo` at 311ee98.
Status: in progress.

## Objective

A visual pass over the mini games: the hub at `/games/mini`, Cruza la Calle, Dino Crash and
Despegue. Richer illustrations, livelier stages with clear win and loss feedback, polished bet,
play and result panels, and layouts that hold from phone width to wide screens. Everything stays
coherent with the lobby: its tokens, `.tone-*` panels, stickers, fonts and offset shadows.

## Why

The mini games work end to end, but their screens still look like first drafts next to the
lobby. This pass makes them look finished before the course demo.

## Scope

In scope: `frontend/src/pages/MiniGamesPage.tsx`, `frontend/src/pages/mini-games/*`,
`frontend/src/pages/ChickenRoadPage.tsx`, `frontend/src/pages/chicken-road/*` (markup and art only),
`frontend/src/pages/crash/*` (markup, art and `crash.css`), and the mini-games and Cruza la Calle
sections of `frontend/src/styles.css`.

Out of scope: `backend/`, `shared/`, the API clients and mocks, and the behavior of the game hooks
(`useChickenRoad`, `crashState`, `useLiveMultiplier`). Blackjack, Roulette, Races, Wallet, the auth
pages, the Lobby and the Shell are restyled on a parallel branch, so their files are not touched.

## Constraints

- The server decides; the screens only animate results they already received. Stage motion driven
  by the multiplier reads the value `useLiveMultiplier` already returns.
- `styles.css` is shared with the parallel branch: only the mini-games and Cruza la Calle sections
  change, the section boundaries stay as they are, and `:root` tokens and shared primitives
  (`.button`, `.hero`, `.back-link`, the shared reduced-motion block) stay untouched.
- Blackjack reuses several `cr-*` panel classes (`cr-panel`, `cr-primary`, `cr-prize`,
  `cr-history*`, `cr-paytable*`, …). Those base rules stay as they are; Cruza la Calle restyles
  them under `.chicken-road`, so Blackjack looks the same.
- `crash.css` loads before `styles.css`, so its rules that must beat a shared class (`.button`)
  are scoped under `.crash`.
- Only the existing tokens, `color-mix()` tints of them, and the two road greys Cruza la Calle
  already uses.
- Texts, accessible names and roles the tests rely on stay the same. UI copy in neutral Spanish.
- `prefers-reduced-motion: reduce` turns every decorative animation off.

## Tasks

TDD: off (no project or session setting turns it on); ordinary functional checks per task.

- [x] T1 Hub: richer card panels (road, dino and plane scenes that idle and liven up on hover or
  focus), staggered entry, clearer card hierarchy, ¡Jugar! button and top-multiplier sticker,
  reduced motion. Route: inline (one writer).
- [ ] T2 Cruza la Calle road: sidewalk and curb, crosswalk, lane states, moving traffic, the
  chicken's shadow and hops, a stronger hit (shake, ¡PAF! burst, feathers) and a win flourish.
  Route: inline.
- [ ] T3 Cruza la Calle page and panels: title badge, stake field and quick amounts, the
  scoreboard multiplier with lane progress, prize row, result cards, history pills and the
  fairness block, all scoped under `.chicken-road`. Route: inline.
- [ ] T4 Crash page and panels: header with live pill and balance chip, the multiplier plate over
  the scene, the betting window bar, bet form, cash-out button, result cards, history and
  fairness; contrast fixes. Route: inline.
- [ ] T5 Dino Crash stage: sky, volcano and parallax hills, a scrolling ground, the running dino
  that advances with the multiplier, the meteor strike and the safe finish. Route: inline.
- [ ] T6 Despegue stage: night sky with stars and grid, the flight curve drawn up to the live
  multiplier with the plane at its tip, the fly-away and the cloud finish. Route: inline.
- [ ] T7 Close-out: lint, typecheck and frontend tests. Route: inline.

## Acceptance criteria

- Hub, Cruza la Calle, Dino Crash and Despegue each look clearly more finished: new art or stage,
  polished panels, distinct win and loss feedback.
- From 320 px to wide screens the pages never scroll sideways; only the road scrolls inside its
  card.
- Every interactive control has a visible hover and focus state.
- With `prefers-reduced-motion: reduce` no decorative animation runs.
- Hooks, API, `shared/` and `backend/` are unchanged; the existing tests pass with their behavioral
  assertions intact.
- Blackjack looks the same, and `styles.css` changes only inside the two mini-games sections.

## Checks

```powershell
npm run lint
npm run typecheck
npm test -w frontend
```

## Progress

- Planned. Branch created from `origin/integration/todo` at 311ee98; `npm ci` done. Baseline: lint clean
  (319 files), typecheck clean, frontend 432/432.
- T1 done.
  - New panel art: the road scene (sidewalk with a striped curb, three lanes with their pills, a
    crosswalk, the flag on the checkered goal) where the chicken hops across on a 7.2 s loop while
    three cars drive by, their delays computed so that no car is on the crosswalk while the chicken
    is in its lane; each lane pill lights up in sun as the chicken lands in it. The dino runs over
    a scrolling ground past rolling hills, with speed lines, under a burning meteor. The plane bobs
    at the tip of the curve over a night grid, with twinkling stars and drifting clouds.
  - Cards: staggered entry, the ¡Jugar! link stretched over the whole card, an arrow that slides
    on hover, the top multiplier as a tilted sun sticker, a pulsing on-air dot on the live games,
    the art zooming slightly on hover or focus, a press state.
  - Layout: one column on phones, two from 40rem with the odd card spanning the row (art beside the
    text), three from 60rem.
  - Reduced motion stops every animation; the cars park below the crosswalk and the chicken waits
    on the curb.
  - Checks: Biome clean on the touched files, `tsc` clean, `MiniGamesPage` and `LobbyPage` tests 13/13.

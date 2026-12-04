# mini-games-visuals

Issue: none yet (requested directly; link one before opening the PR).
Branch: `feat/mini-games-visuals`, from `origin/integration/todo` at 311ee98.
Status: done; merged into `test/visual-polish` via `562265d` (`feat/guacharasaurio`)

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
- The dino figure itself is not redesigned and "Dino Crash" keeps its name: a follow-up branch from
  this tip turns it into the "Guacharasaurio". The figure stays isolated in its own component
  (stage) and SVG group (hub card), so that branch can swap it cleanly.

## Tasks

TDD: off (no project or session setting turns it on); ordinary functional checks per task.

- [x] T1 Hub: richer card panels (road, dino and plane scenes that idle and liven up on hover or
  focus), staggered entry, clearer card hierarchy, ¡Jugar! button and top-multiplier sticker,
  reduced motion. Route: inline (one writer).
- [x] T2 Cruza la Calle road: sidewalk and curb, crosswalk, lane states, moving traffic, the
  chicken's shadow and hops, a stronger hit (shake, ¡PAF! burst, feathers) and a win flourish.
  Route: inline.
- [x] T3 Cruza la Calle page and panels: title badge, stake field and quick amounts, the
  scoreboard multiplier with lane progress, prize row, result cards, history pills and the
  fairness block, all scoped under `.chicken-road`. Route: inline.
- [x] T4 Crash page and panels: header with live pill and balance chip, the multiplier plate over
  the scene, the betting window bar, bet form, cash-out button, result cards, history and
  fairness; contrast fixes. Route: inline.
- [x] T5 Dino Crash stage: sky and parallax hills, a scrolling ground, the existing dino figure
  (isolated, not redrawn) running and advancing with the multiplier, the meteor strike and the
  safe finish. Route: inline.
- [x] T6 Despegue stage: night sky with stars and grid, the flight curve drawn up to the live
  multiplier with the plane at its tip, the fly-away and the cloud finish. Route: inline.
- [x] T7 Close-out: lint, typecheck and frontend tests. Route: inline.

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
- T2 done.
  - `Road`: a lilac sidewalk with a chalk and tomato curb; asphalt lanes with long sun dashes and a
    crosswalk band under the chicken's feet; the next lane glows tomato with a nudging chevron on the
    crosswalk; lane pills with an ink shadow, the next one pulsing; the check badge pops in; a flag
    on a chalk badge at the foot of the finish.
  - Traffic drives: each car not crossed yet loops along its lane (odd lanes down, even lanes up) at
    its own pace, starting from its old parked height. The road clips the cars, so the scroller
    never grows. With reduced motion they stay parked as before.
  - The chicken gets a shadow that shrinks in the air, and squashes on take-off and landing.
  - Hit: a sun starburst spins in behind ¡PAF!, four feathers fly off and the road card shakes once
    the car lands. Win (cash-out or goal): the chicken cheers twice, three sparkles pop around it
    and the card flashes a sun ring.
  - Markup only: the classes, roles and test ids the tests read are kept; `useChickenRoad` is
    untouched.
  - Checks: Biome clean, `ChickenRoadPage` tests 26/26.
- Scope change from the coordinator: the dino figure is not redesigned and the game keeps the name
  "Dino Crash"; a follow-up branch replaces the figure. Recorded under Constraints.
- T3 done.
  - Title row: a sun badge with the chicken next to the heading (outside the `h1`, so its name is
    unchanged), the "Hasta 3,66x" sticker floating like the lobby's.
  - Panel: a top band that tells the state (sun to bet or after a win, tomato in play, ink after a
    hit), from `data-view` and `data-result` on the aside.
  - Apuesta: the stake field and its "créditos" unit as one control with a single focus ring and a
    tomato tint when invalid; quick amounts with lift and press states; a taller Empezar; the pay
    table warming from chalk to sun toward lane 6.
  - En juego: the lane count with a six-segment meter (decorative, the text says the same); the
    multiplier as an ink scoreboard with sun digits that pops on every lane; a sun-tinted prize
    row; Retirar pulsing a tomato ring while it can be pressed.
  - Result: the sticker slaps on when the panel reveals the result; a larger prize.
  - Fairness: a sun shield badge, the hash in a lilac code box, a chevron that turns when the
    details open. Errors in an ink-on-tomato-tint box. History as a card of shadowed pills.
  - Every rule for a class Blackjack shares is scoped under `.chicken-road`; the base rules are
    unchanged, so Blackjack keeps its look.
  - Checks: Biome clean, `tsc` clean, `ChickenRoadPage` and `BlackjackPage` tests 58/58.
- T4 done.
  - Layout: the page uses the shell's full width like Cruza la Calle; the stage first and the bet
    beside it from 56rem.
  - Header: a live pill with an on-air dot, the floating "Hasta 20,00x" sticker, the balance as a
    chip on the right, and "Reconectando…" as a dashed pill only while it shows.
  - Stage card: the phase as a pill with a light (sun while bets are open, tomato in flight), the
    outcome as a sticker (tomato on an impact, sun on the cap), and the card shakes on an impact.
    The multiplier is now a plate over the scene (`.crash-screen`): chalk while it climbs, tomato
    with a shake on an impact, sun with a pop on the cap, muted before takeoff.
  - Side panel: a top band per phase; the how-to with a sun edge; the countdown in a sun pill over
    a bar that drains until takeoff (`TakeoffBar`, measured once per round from the round's own
    `opensAt` and `closesAt`, decorative); the stake and its unit as one control with a single
    focus ring; mono quick amounts; a big sun Retirar with a pulsing tomato ring; the bet summary
    as a ticket; result cards with a chalk sticker; errors in an ink-on-tint box.
  - Fixes: tomato history pills and the loss card used chalk text (about 3:1), now ink;
    `.crash-cashout` and the quick buttons lost to `.button` because `crash.css` loads first, now
    scoped under `.crash`; the fairness top border used `var(--outline)` as a color.
  - Checks: Biome clean, `tsc` clean, crash tests 31/31.
- T5 done.
  - The character moved, unchanged, into its own component `crash/DinoFigure.tsx` (its contract is
    in the doc comment: 200×120 box, feet on y = 100, leg and fill classes). The hub's dino is its
    own `HubDinoFigure` group in `MiniGameArt.tsx`. Neither drawing changed.
  - `DinoStage` (now 320×180): a tomato sky warming to the horizon with a sun, rolling hills and
    cacti that slide at two depths, a sun ground whose dashes run faster from 2.00x and 5.00x
    (`data-pace`), speed lines from 2.00x and dust behind the feet. The scenery holds in place
    outside a flight instead of snapping back.
  - The dino moves ahead with the multiplier the page already shows (`flightProgress` in the new
    pure `stageMotion.ts`), smoothed by a short transition; it breathes before takeoff.
  - Impact: the meteor falls onto the dino's body, a sun star bursts with a chalk ring and the dino
    is knocked back. Cap: a sun sky, a checkered flag rising at the end of the run, confetti, and
    the dino cheers.
  - Reduced motion: nothing slides, falls or bursts; the meteor and the blast show in place.
  - Tests: `stageMotion.test.ts` (progress range, monotony, bounds, pace thresholds) and two
    `DinoStage` tests (the runner advances, the pace rises, the figure stays its own group; the flag
    only on a cap).
  - Checks: Biome clean, `tsc` clean, crash and hub tests 42/42, the new tests 8/8.
- T6 done.
  - `PlaneStage` (now 320×180): a night sky fading to tomato at the horizon, a faint grid, twinkling
    stars, clouds that drift while it flies, and a dashed runway with blinking lights.
  - The flight curve is drawn whole and revealed up to the live multiplier with a dash offset
    (`pathLength` 1, offset from the curve's own arc length); the plane sits on its tip, turned to
    its heading, with a faint area under the curve. A short linear transition on both turns the
    steps between two multiplier values into a smooth climb.
  - Waiting: the plane rumbles on the runway. Impact ("¡Se fue volando!"): it flies off along its
    heading and fades out, leaving streaks. Cap: a cloud swells at the tip over a sun glow and the
    plane climbs into it.
  - The plane drawing is the existing one, now outlined in ink; the background clouds use their own
    class, so `.crash-cloud` still means the cap cloud only.
  - Reduced motion: no transitions or loops; after an impact the plane shows faded at the tip.
  - Test: the plane starts on the runway with no curve drawn, climbs right and up with the
    multiplier, and the whole curve is drawn at the cap.
  - Checks: Biome clean, `tsc` clean, crash tests 38/38.
- T7 done.
  - The multiplier plate's smallest size drops to 1.6rem, so it covers less of the scene at 320 px.
  - `npm run lint`: clean (322 files).
  - `npm run typecheck`: clean.
  - `npm test -w frontend`: 39 files, 439/439 (432 before, plus 7 new).
  - `styles.css` changes only between the mini-games section header and `.mini-scene-art`, and
    inside the Cruza la Calle section; every rule Blackjack shares stays as it was.
  - Not checked in a browser (out of scope for this pass): the hub's car and chicken timing, the
    road and stage geometry at 320 px and at wide screens, and reduced motion need a look.
- Delivery: about 3,300 added lines, mostly CSS, over three areas (hub, Cruza la Calle, Crash). Six
  work-unit commits, one per area task, so the branch can go up as one PR or as stacked PRs.

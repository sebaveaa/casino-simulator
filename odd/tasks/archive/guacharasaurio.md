# guacharasaurio

Issue: none yet (requested directly; link one before opening the PR).
Branch: `feat/guacharasaurio`, from `feat/mini-games-visuals` at 769e5dc.
Status: done; merged into `test/visual-polish` via `562265d` (`feat/guacharasaurio`)

## Objective

Turn the Dino Crash dinosaur into the "Guacharasaurio", a hybrid of a guacharaca (the Colombian
chachalaca, *Ortalis columbiana*) and a running dinosaur, and call the game "Guacharasaurio"
wherever players see its name: the hub card, the crash page, and the course docs.

## Why

A local, recognisable character gives the game its own identity next to Cruza la Calle and
Despegue. `feat/mini-games-visuals` isolated the figure so this branch can swap it cleanly.

## Scope

In scope: `frontend/src/pages/crash/*` (the figure, the stage, `crash.css` rules for the
character, comments), `frontend/src/pages/DinoCrashPage.tsx`, `frontend/src/pages/MiniGamesPage.tsx`
and its test, `frontend/src/pages/mini-games/MiniGameArt.tsx`, the Dino Crash rules of the
mini-games section of `frontend/src/styles.css`, `README.md`.

Out of scope: `backend/`, `shared/`, the API clients and mocks, the game hooks. Blackjack, Roulette,
Races, Wallet, the Lobby, the Shell and the auth pages are restyled on another branch.

## Constraints

- Identifiers that are data or contracts keep their names: the game id `dino-crash`, its route and
  API paths, DB constraints, shared enums and event channels. Like `aviator` for Despegue, the id
  stays internal and never reaches the interface.
- Scene-level names tied to the id (`DinoCrashPage`, `DinoStage`, `.crash-scene-dino`,
  `.crash-dino-runner`, `.mini-dino-*` scenery) stay; only the character is renamed.
- Only the existing tokens and `color-mix()` tints of them: olive-brown is sun mixed into ink,
  chestnut is tomato mixed into ink, the pale tail tips are sun mixed into chalk.
- `styles.css` and `crash.css`: only the character's rules and the renamed copy change; no
  reordering, no `:root` tokens, no shared primitives.
- `prefers-reduced-motion: reduce` turns every decorative animation off.
- UI copy in neutral, professional Spanish; code, comments and commits in English.

## Tasks

TDD: off (no project or session setting turns it on); ordinary functional checks per task.

- [x] T1 Character: one `GuacharasaurioFigure` for both the stage and the hub card, with its colors
  in its own stylesheet; the stage keeps the run cycle, the meteor hit and the cap cheer; the hub
  card keeps its stride and bob; reduced motion. Route: inline (one writer).
- [x] T2 Rename: "Dino Crash" becomes "Guacharasaurio" on the hub card and the crash page, the card
  description no longer says "dino", tests assert the new name and that "Dino" never shows. Route:
  inline.
- [x] T3 Docs: `README.md` §1, §4.6 and §5.2 use the new name, and §4.6 notes that `dino-crash` is
  the internal id. `docs/` has no mention of the game. Route: inline.
- [x] T4 Close-out: lint, typecheck and frontend tests. Route: inline.

## Acceptance criteria

- The stage and the hub card draw the same character: a raptor body plan (running stance, strong
  legs, a short toothy beak-snout, tiny wing-arms) in guacharaca plumage (olive-brown feathers, red
  throat wattle, small crest, dark facial skin, chestnut wing, long dark fanned tail with pale tips).
- It still runs while the round flies, is knocked back by the meteor, and cheers on a cap.
- No player-facing text says "Dino Crash" or "dino"; ids, routes, API paths and data are unchanged.
- With `prefers-reduced-motion: reduce` no decorative animation runs.
- `backend/` and `shared/` are unchanged; the existing tests pass with their behavioral assertions.

## Checks

```powershell
npm run lint
npm run typecheck
npm test -w frontend
```

## Progress

- Planned. Branch created from `feat/mini-games-visuals` at 769e5dc; `npm ci` done. Baseline:
  frontend 439/439.
- T1 done.
  - `crash/DinoFigure.tsx` became `crash/GuacharasaurioFigure.tsx`, the one drawing for both the
    stage and the hub card; the hub's own `HubDinoFigure` is gone. Same 200×120 box facing right,
    feet on y = 100; it now spans x 0–168 and y 2–100.
  - Raptor body plan: a horizontal body with a thick tail base, a strong feathered thigh over a bare
    zig-zag shin and foot on each leg, a thick neck, a short snout open on two teeth, and a tiny
    chestnut wing as the arm. Guacharaca features: olive-brown plumage, a short swept-back crest,
    dark bare skin around a bright eye, a hooked grey beak tip, the red throat wattle, and the tail
    ending in a broad fan of dark feathers with pale tips.
  - Colors live in the new `crash/guacharasaurio.css`, imported by the figure: sun mixed into ink
    for the olive-brown and the darker crest and tail, tomato mixed into ink for the chestnut wing
    and the deeper red wattle, sun mixed into chalk for the pale tips, muted mixed into chalk for the
    grey shins and beak.
  - Classes: `guacha` (pose), `guacha-run` (bob), `guacha-leg` with `is-back` / `is-front`,
    `guacha-tail`. The stage (`crash.css`) and the hub card (`styles.css`, scoped under
    `.mini-guacha`) keep their old motion on the new classes and add a tail flick; the meteor now
    lands on the back (`x + 72`, y 112) since the body sits higher.
  - Hub card: the figure at `translate(59 75) scale(0.95)`, feet on the ground line, the speed lines
    moved left of the tail fan.
  - Reduced motion lists the new classes in both stylesheets.
  - Checked with a rough raster preview of the SVG shapes (not a browser): readable at the phone
    stage size, with the eye, wattle, wing and pale tail tips visible.
  - Tests: the stage tests query the new classes, plus one for the guacharaca parts; the hub test
    checks the card draws the same figure.
  - Checks: Biome clean on the touched files, `tsc` clean, crash and hub tests 47/47.
- T2 done.
  - Player-facing: the crash page title (`h1`) in `DinoCrashPage.tsx`, the hub card title and so its
    "¡Jugar! Guacharasaurio" link name, and the card description ("…mientras el Guacharasaurio
    corre…"). `DinoCrashPage.tsx` notes, like `AviatorPage.tsx`, that `dino-crash` is only the
    internal id. The stage label ("Pista") and the impact and cap copy never named the game.
  - Comments that named the game: `crash.css`, `CrashPage.tsx`, `stageTypes.ts`, `styles.css`.
  - Tests: the hub and crash page tests assert the new name, and both check the word "dino" never
    shows (the hub list, the whole crash page), as the Despegue test does for "aviator".
  - Left as they are, being ids or data: `dino-crash` in the route, API calls, `MiniGameId`, the
    mock, `backend/` and `shared/`. `backend/` and `shared/` hold no display label for the game.
  - Checks: Biome clean, crash and hub tests 48/48.
- T3 done.
  - `README.md`: the §1 scope table, the §4.6 heading and the §5.2 note say "Guacharasaurio"; §4.6
    now says the game is `dino-crash` in the code (next to `aviator` for Despegue), that neither id
    reaches the interface, and that the character mixes a guacharaca with a dinosaur.
  - `docs/` (the races design and plan) never mentions the game; no anchor links pointed at the old
    §4.6 heading.
  - Check: `rg -i dino README.md docs` finds only the `dino-crash` id.
- T4 done.
  - `npm run lint`: clean (323 files).
  - `npm run typecheck`: clean.
  - `npm test -w frontend`: 39 files, 442/442 (439 before, plus 3 new).
  - Not checked in a browser (the user reviews at the end): the character's look at real sizes,
    the run cycle, tail flick, meteor hit and cap cheer on the stage, the hub card's stride, and
    reduced motion.
- Commits: T1 27f90a5, T2 cbff40f, T3 b742df5, T4 this close-out.

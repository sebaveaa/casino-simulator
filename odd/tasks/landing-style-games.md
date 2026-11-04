# landing-style-games

Issue: none yet; requested directly by the user (open one before the PR, AGENTS.md workflow step 1).
Branch: `feat/landing-style-games`, from `origin/integration/todo` at 311ee98 (`main` + Blackjack + the two Crash games).
Status: implemented; not pushed, no PR yet (the user checks the screens in the browser first)

## Objective

Give Blackjack, and then the other non-mini-game screens, the same visual style as the landing (the lobby at `/`). Frontend only: the server still decides every outcome and balance (README §2.2, §4.2).

## Why

The lobby and the mini games hub speak one visual language (Arcade identity with the Candy Box layout, #21 and #43). The game screens grew their own headers: Blackjack borrows the Cruza la Calle title row and panel classes, Roulette and Races show a small plain title with no way back to the lobby, and the wallet, account and not-found screens use bare headings.

## Scope

In scope: `BlackjackPage` and `pages/blackjack/*`, `RoulettePage` and `pages/roulette/*` (markup only), `RacesPage` and `pages/races/*` (markup only), `WalletPage`, `AuthForm`, `NotFoundPage`, a new shared `PageHead`, their tests, and only their sections of `frontend/src/styles.css`.

Out of scope, owned by a parallel branch: the mini games hub (`MiniGamesPage.tsx`, `pages/mini-games/*`), Cruza la Calle (`ChickenRoadPage.tsx`, `pages/chicken-road/*`), the Crash games (`pages/crash/*`, `crash.css`) and their sections of `styles.css`. Also out: `:root` tokens and the shared primitives (`.button`, `.hero`, `.back-link`, ...) keep their rules, so the landing renders as before; `backend/`, `shared/`, API clients and mocks, and the behavior of the game state hooks.

## Landing traits applied

Read from `LobbyPage.tsx`, `Shell.tsx` and the lobby and shared sections of `styles.css`:

1. **Palette.** Lilac ground, ink text and outlines, tomato for the primary action, sun for highlights and credits, chalk for cards, muted for secondary text; nothing new outside the tokens.
2. **Ink outlines and hard shadows.** `--outline` (3px ink) on every card, pill and button; offset shadows with no blur (`--shadow-sm/md/lg`); radii 12/18/22 px and full pills.
3. **Title.** Heavy (800) and tight (-0.04em) with a sun underline (`.underline`) on the word that matters.
4. **Stickers.** Pills with an ink outline and a small shadow, tilted a few degrees; the hero's floats gently (`sticker-float`); `.pick-sticker` heads a card.
5. **Cards.** Chalk, 3px outline, `--radius-lg`, `--shadow-lg`, like `.pick`.
6. **Credits.** The amount in Space Mono; the credits bubble is sun with an uppercase, tracked label.
7. **Buttons and press motion.** `.button` (tomato, chalk for secondary): a hover lifts it up-left and grows the shadow, a press pushes it into the shadow. Round things lift and tilt on hover (`.game-circle`).
8. **Back link.** `.back-link` with the chevron, "Volver al inicio" from a top-level screen.
9. **Entrance.** Blocks rise into place one after another (`card-in`, 90 ms apart).
10. **Reduced motion.** Floating, tilts, lifts and entrances stop under `prefers-reduced-motion`; layouts hold at phone width.

## Design decisions

- One shared `PageHead` (title, kind pill, floating sun sticker, the page's extras at the end of the row) and `BackLink` for every game, wallet and account screen, styled in a new `.page-head` section of `styles.css`. It follows the row the game screens already use (title, kind, top-payout sticker, balance), so it reads the same next to Cruza la Calle and the Crash games.
- Blackjack stops borrowing the Cruza la Calle classes (`cr-*`) for its layout, panel, pay table and history: they move to `bj-*` rules in the Blackjack section, so the parallel rework of Cruza la Calle cannot restyle Blackjack. It still renders the `FairnessBlock` component of `pages/chicken-road/`, which keeps its `cr-fair` styles.
- The felt and the cards stay a card table (greens, card faces, chips); the chrome around them takes the landing's language.
- The not-found page reuses the lobby's `.hero` as is.

## Tasks

- [x] T1 `PageHead` and `BackLink` with their styles, the `rise-in` entrance utility, and tests.
  Route: inline (parent delegated the whole branch to this writer).
- [x] T2 Blackjack: back link and `PageHead`; layout, panel, pay table and history on their own `bj-*` rules instead of `cr-*`; the history test filter follows the new class.
  Route: inline, same writer.
- [x] T3 Blackjack dressing: sticker heads on the panel states, the landing's hover and press on chips, wager buttons, bet tools, Mazos and the sound toggle, the entrance, and reduced motion for all of it.
  Route: inline, same writer.
- [x] T4 Roulette and Races: back link and `PageHead` with kind, sticker and balance; the wheel's fit at 1440x900 accounts for the taller head; the entrance.
  Route: inline, same writer.
- [x] T5 Wallet, sign-in and sign-up, not found: `PageHead`, a sun balance card in the credits bubble's manner, the entrance, and the not-found page on the lobby's hero.
  Route: inline, same writer.

## Acceptance criteria

- Blackjack's back link, head, panel, buttons, chips, result dialog, history, sound toggle and shoe meter use the landing traits above; the felt still reads as a card table.
- Roulette, Races, Wallet, sign-in, sign-up and not found either use the traits or are listed below as already on style.
- No `:root` token or shared primitive changes; the mini games hub, Cruza la Calle and Crash files and sections are untouched.
- Accessible names and roles the tests rely on are kept; no horizontal scroll at 360 px; motion stops under `prefers-reduced-motion`.
- `npm run lint`, `npm run typecheck` and `npm test -w frontend` pass.

## Checks

- `npm run lint`
- `npm run typecheck`
- `npm test -w frontend`

## TDD

Mode: off. Source: carried from the user's choice on earlier tickets (`8-review-fixes.md`). Runner: Vitest. Ordinary functional checks run per task.

## Progress

- Planned: T1-T5.
- T1: `PageHead` and `BackLink` in `pages/PageHead.tsx`, the `.page-head` section and the `rise-in` utility before the Roulette section of `styles.css`. Checks: PageHead tests pass (4); Biome clean on the touched files.
- T2: Blackjack has the back link ("Volver al inicio", was "Lobby") and `PageHead` (underlined title, "Contra la banca", the floating "Blackjack paga 3:2" sticker, the sound toggle at the end). Its layout, panel, pay table, total, stake and history moved from `cr-*` to `bj-*` rules with the same values, so they look as before; the history test filters `bj-history-pill`. Checks: Blackjack tests pass (32); Biome clean; frontend typecheck clean.
- T3: the panel opens with a tilted sticker in each state ("Tu apuesta", "Tu turno", "Mano terminada" in the result's tone: sun, tomato, lilac). Chips on the rack lift and tilt like the lobby's circles; Doblar and Separar, the bet tools, Mazos and the sound toggle lift on hover and press into their shadow. The sound toggle is 44 px and chalk when muted. The felt and the panel rise in, 90 ms apart. Reduced motion drops the lifts, tilts and entrance. Already on style and left as they were: the felt and cards, the result pop-up (chalk card, tilted title pill), the history pills, the shoe meter, Mazos. Checks: Blackjack tests pass (32); Biome clean; frontend typecheck clean.
- T4: Roulette and Races had no way back and a small plain title with "Saldo: …" in running text. Both now open with "Volver al inicio" and `PageHead`: "Ruleta" with "Número, color o docena" and "Hasta x36" (a straight pays 36 per unit, as its felt badge says); "Carreras de animales" with "Rondas en vivo" and "Paga 4,5x" (`racePayout`, and the bet hint). The balance is a chalk pill at the end of the row, beside the races' reconnecting pill. The wheel's height budget grows from 540 to 600 px for the back link and the taller head, so the page still fits 1440x900 (the wheel is 300 px there instead of 360). Both columns rise in. A first sticker read "Ganador paga 4,5x" and broke the races tests that check no "Ganador" shows before the race ends; it is "Paga 4,5x" now, and the tests stay as they were. Already on style and left as they were: the roulette wheel, felt, chips (casino colors), result, summary and controls; the races track, countdown, outcome, bet card and animal cards; both fairness disclosures. Checks: Roulette, Races and App tests pass (78); Biome clean; frontend typecheck clean.
- T5: Wallet: `PageHead` ("Billetera" underlined, "Créditos ficticios" sticker); the balance card is sun like the lobby's credits bubble, with the uppercase tracked label and the amount large in Space Mono (smaller on a phone); the three cards rise in. Sign-in and sign-up: `PageHead` with the lobby's "Créditos ficticios · cero dinero real" sticker; the form card rises in. Not found: the lobby's hero ("Error 404" sticker, "Página no encontrada" with "no encontrada" underlined, the way back as a large button). `PageHead` renders a plain block, not a `<header>`: as a `<header>` the wallet tests found two banners, and the site header is the only one. The head's sticker and balance pill may wrap instead of overflowing at 360 px. Already on style and left as they were: the wallet's deposit and history cards, inputs and rows, the auth card and its fields. Checks: Wallet, AuthForm, App and PageHead tests pass; Biome clean; frontend typecheck clean.
- Full checks on the branch: `npm run lint` clean (321 files); `npm run typecheck` clean in every workspace; `npm test -w frontend` 39 files, 436 tests pass. Not checked in a browser yet: the look at desktop and 360 px, and the roulette fit at 1440x900, are for the user's run.
- Merge with the mini games branch: no file of theirs is touched; in `styles.css` the hunks sit in the wallet, auth, roulette, Blackjack and races sections and in the new `.page-head` section before the Roulette one. The Blackjack section keeps its first comment line, so it leaves an unchanged line after the Cruza la Calle section.

## Next step

The user tries the screens in the browser (desktop and phone width, light motion settings and reduced motion); then open an issue for this work and the PR. The branch is about 710 changed lines without this file (557 added, 150 removed), over the 400-line guideline: either stack it (T1-T3 Blackjack, then T4-T5) or mark it as a size exception.

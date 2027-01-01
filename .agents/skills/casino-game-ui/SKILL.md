---
name: casino-game-ui
description: Build or update Casino Cloud frontend pages, games, backoffice views, and mock/HTTP API clients while preserving shared rules and visual cohesion.
---

# Casino Game UI

Use this guide when changing `frontend/` pages, game components, styles, or `frontend/src/api/`.

## Core Rules

- **Spanish UI copy (`tú` register):** Neutral, friendly, professional Spanish. Never expose internal IDs like `dino-crash` or `aviator` in UI copy (display *Guacharasaurio* and *Despegue*).
- **Server decides:** The frontend sends validated requests and animates results returned by the server. Never compute authoritative outcomes or balances client-side.
- **API & mock parity:** Every new endpoint added to `frontend/src/api/client.ts` must be implemented in both `frontend/src/api/http.ts` and `frontend/src/api/mock.ts` (using `@casino/shared` schemas and pure functions).
- **Provably fair:** Link every game's fairness block to `/verify` with query parameters (`game`, `serverSeedHash`, `serverSeed`, `clientSeed`, `nonce`, `roundId`, `cardOffset`). Verification always runs the exact pure functions from `@casino/shared`.
- **Visual language:** Neo-Brutalist "Candy Box" tokens (`--lilac`, `--ink`, `--tomato`, `--sun`, `--chalk`, `3px solid var(--ink)`, hard offset shadows, `Bricolage Grotesque` + `Space Mono`).
- **Rendering & motion:** PixiJS v8 for roulette wheel and race track (with DOM/text fallbacks); DOM + CSS/SVG for blackjack, chicken road, crash, and backoffice charts. Respect `prefers-reduced-motion`.
- **Accessibility:** One `<header>` banner per page, shared `<BackLink>` and `<PageHead>`, `aria-modal="true"` + focus trap on dialogs, `min-height: 44px` touch targets, and dynamic `document.title` in `Shell.tsx`.

## Verification (Windows PowerShell)

```powershell
npm run lint
npm run typecheck
npm test -w frontend
```

If Vitest hits a worker-pool issue on Windows, run `npx vitest run --pool=threads` inside `frontend/`.

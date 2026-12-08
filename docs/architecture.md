# Arquitectura actual del repositorio

Este documento resume el **estado implementado hoy** en el código fuente (puntos de entrada, módulos activos, canales en tiempo real, contratos y brechas respecto al diseño académico en [`README.md`](../README.md)). Para las invariantes y reglas de trabajo, consulta [`AGENTS.md`](../AGENTS.md).

---

## 1. Workspaces y puntos de entrada

El monorepo usa npm workspaces (`shared`, `backend`, `frontend`):

| Workspace | Paquete | Punto de entrada | Responsabilidad |
|---|---|---|---|
| `shared/` | `@casino/shared` | [`shared/src/index.ts`](../shared/src/index.ts) | Tipos, esquemas Zod, dinero (`Money` en unidades menores), RNG *provably fair*, rutas HTTP (`apiPaths`) y reglas puras de juego. |
| `backend/` | `@casino/backend` | [`backend/main.ts`](../backend/main.ts) | API HTTP Fastify (`PROCESS_ROLE=api`) y proceso worker (`PROCESS_ROLE=worker`), persistencia PostgreSQL (Kysely) y Redis pub/sub. |
| `frontend/` | `@casino/frontend` | [`frontend/src/main.tsx`](../frontend/src/main.tsx) | SPA React + Vite (`react-router`, PixiJS v8 para ruleta/carreras, CSS/SVG para blackjack y minijuegos). Usa mock en memoria salvo que `VITE_API_URL` apunte a la API. |
| `load/` | — | [`load/crash-load.js`](../load/crash-load.js) | Pruebas de carga en k6 para Crash ([`load/README.md`](../load/README.md)). |

---

## 2. Módulos y rutas implementadas en el backend

El servidor HTTP se ensambla en [`buildApp`](../backend/platform/app.ts) y registra únicamente las rutas listadas en [`moduleRoutes`](../backend/platform/routes.ts):

- **Plataforma:** `GET /health` (comprueba PostgreSQL y Redis en [`app.ts`](../backend/platform/app.ts)), configuración de entorno en [`config.ts`](../backend/platform/config.ts) y errores tipados en [`errors.ts`](../backend/platform/errors.ts).
- **Auth (`backend/auth/`):** `POST /auth/register`, `POST /auth/login`, JWT (`jose`) y hash de contraseñas (`bcryptjs`).
- **Wallet / Ledger (`backend/wallet/` + `backend/payments/`):** `GET /wallet/balance`, `POST /wallet/deposits` (simulado vía `PaymentProvider`), `GET /wallet/transactions`. Doble entrada append-only verificada por triggers en PostgreSQL.
- **RNG (`backend/rng/`):** `GET /rng/seed-pair`, cambio de `client_seed` y rotación con revelación del `server_seed` anterior.
- **Juegos (`backend/games/`):**
  - `roulette/`: apuesta inmediata por tirada (`POST /games/roulette/bets`).
  - `races/`: ronda compartida (`GET /races/current`, `GET /races/rounds/:roundId`, `POST /games/races/bets`).
  - `blackjack/`: partida con estado en PostgreSQL y zapato continuo de 6 barajas (`blackjack_shoes`), abandono resuelto a los 10 minutos (`expiry.ts`).
  - `chicken-road/`: partida por pasos con estado en PostgreSQL, abandono resuelto a los 10 minutos (`expiry.ts`).
  - `crash/`: motor compartido para `dino-crash` (Guacharasaurio) y `aviator` (Despegue), con rondas por juego y retiro contra el reloj de PostgreSQL.
- **Tiempo real (`backend/realtime/`):**
  - SSE de carreras (`GET /races/stream`) suscrito al canal Redis `races` ([`redis-race-events.ts`](../backend/realtime/redis-race-events.ts)).
  - SSE de Crash (`GET /games/crash/:game/events`) suscrito al canal Redis `crash` con envolvente `{ game, event }` ([`redis-crash-events.ts`](../backend/realtime/redis-crash-events.ts)).
- **Worker (`backend/worker/main.ts`):** ejecuta el ciclo de rondas de carreras (`advanceRaces`) y un ciclo independiente por cada juego de `CRASH_GAMES` (`advanceCrash`).

---

## 3. Contratos de juegos y `shared/`

No todos los juegos implementan la misma interfaz en `shared/src/games/`:

| Juego | ID en código | Patrón de estado | Contrato en `shared/` |
|---|---|---|---|
| Ruleta | `roulette` | Sin estado entre tiradas | Implementa `Game` (`validateBet`, `resolve`, `payout`) + `validateSpin` / `spinPayouts` ([`roulette.ts`](../shared/src/games/roulette.ts)). |
| Carreras de animalitos | `races` | Ronda compartida (`game_rounds`) + SSE | Implementa `Game` + `resolveRace` ([`races.ts`](../shared/src/games/races.ts)). |
| Blackjack | `blackjack` | Mano y zapato en PostgreSQL (`bets`, `blackjack_shoes`) | Implementa `Game` + máquina de mano/zapato ([`blackjack.ts`](../shared/src/games/blackjack.ts)). |
| Cruza la Calle | `chicken-road` | Partida por pasos en PostgreSQL (`bets`) | Implementa `Game` ([`chicken-road.ts`](../shared/src/games/chicken-road.ts)). |
| Guacharasaurio | `dino-crash` | Ronda compartida (`game_rounds`) + SSE | Usa el motor de curva temporal en [`crash.ts`](../shared/src/games/crash.ts) (`resolveCrash`, `multiplierAtHundredths`, `canCashOut`), **no** implementa `Game`. |
| Despegue | `aviator` | Ronda compartida (`game_rounds`) + SSE | Comparte el motor en [`crash.ts`](../shared/src/games/crash.ts); `"aviator"` es solo ID interno (en UI se llama *Despegue*). |

> **Nota histórica sobre `"slots"`:** el juego de tragamonedas fue descartado y reemplazado por los minijuegos. El valor `"slots"` permanece únicamente en la restricción `bets_game_check` de PostgreSQL ([`0004_mini_games.ts`](../backend/db/migrations/0004_mini_games.ts)) y en el tipo `BetGame` de [`schema.ts`](../backend/db/schema.ts) para mantener compatibilidad con las migraciones ya aplicadas.

---

## 4. Esquema de base de datos y migraciones

Las migraciones viven registradas explícitamente en [`backend/db/migrations/index.ts`](../backend/db/migrations/index.ts) (la `0003` no existe deliberadamente). Tablas principales definidas en [`backend/db/schema.ts`](../backend/db/schema.ts):

- `users`, `wallets` (`player`, `house`, `issuance`), `transactions`, `ledger_entries` (triggers append-only y suma cero por transacción).
- `seed_pairs` (un par activo por usuario vía índice único parcial).
- `game_rounds` (compartida por `races` y los juegos `crash`).
- `bets` (apuestas de todos los juegos; columnas `actions`, `result`, `shoe_id`, `card_offset` según el juego).
- `blackjack_shoes` (zapato continuo por usuario/par de semillas).

---

## 5. Frontend y verificación *provably fair*

- **Rutas ([`frontend/src/app/routes.tsx`](../frontend/src/app/routes.tsx)):** `/`, `/login`, `/register`, `/wallet`, `/verify`, `/games/roulette`, `/games/races`, `/games/mini`, `/games/mini/chicken-road`, `/games/mini/dino-crash`, `/games/mini/aviator`, `/games/blackjack` y, para el personal, `/admin`.
- **Par de semillas ([`frontend/src/pages/fairness/`](../frontend/src/pages/fairness/)):** `SeedPairPanel.tsx` vive en `/wallet` y en `/verify`. Muestra el hash activo, el `client_seed` y el próximo `nonce`; cambia el `client_seed` (`PUT /rng/seed-pair/client-seed`) y rota el par (`POST /rng/seed-pair/rotate`). Si hay una partida de Cruza la Calle o una mano de Blackjack en curso, el backend responde 409 y el panel lo explica en español. `revealedPairs.ts` guarda en `localStorage` los últimos 20 pares revelados. Son datos públicos y solo sirven para completar el `server_seed` en el verificador.
- **Verificador en el navegador ([`frontend/src/pages/verify/`](../frontend/src/pages/verify/)):** la ruta `/verify` cubre ruleta, Cruza la Calle, Blackjack, carreras, Guacharasaurio y Despegue (README §5.3). `verification.ts` comprueba el hash con `hashServerSeed` y recalcula el resultado con las funciones puras de `@casino/shared`, sin llamar a la API. La API solo se usa para leer la ronda compartida ya resuelta: `GET /races/rounds/:roundId` para las carreras y el historial `GET /games/crash/:game/rounds?limit=50` para los Crash. `params.ts` lleva el formulario en la URL. `links.ts` arma el enlace «Verificar» de cada bloque de equidad (`FairnessDetails.tsx`, `FairnessBlock.tsx` en Cruza la Calle y Blackjack, `RaceFairness.tsx` y `CrashFairness.tsx`).

---

## 6. Diferencias respecto a secciones planificadas en `README.md`

Los siguientes elementos descritos en `README.md` corresponden a alcance futuro o aún no están implementados en el código:

- **Módulo Admin y retiros:** no hay rutas ni UI de administración ni endpoints de retiro en `backend/payments/`.
- **Rate limiting en API:** pendiente. Carreras y Crash tienen contadores SSE independientes. Cada uno limita a tres las conexiones simultáneas por usuario y proceso de la API.
- **Infraestructura como código (`infra/`):** Terraform mantiene ECR, S3 y CloudFront y permite crear y retirar ECS Fargate, ALB y ElastiCache entre sesiones. PostgreSQL se administra en Supabase. La [guía de despliegue](../infra/README.md) describe la operación. Para desarrollo local se usa [`docker-compose.yml`](../docker-compose.yml).

# Minijuegos y Cruza la Calle (referencia reconstruida)

Consolidación de los detalles verificados en el código para los documentos externos referenciados como `PLAN-MINI-GAMES.md`, `PLAN-CHICKEN-ROAD.md` y `DISENO-MINIJUEGOS.md`.

> [!NOTE]
> Cada regla, constante, ruta y decisión listada aquí proviene directamente de `shared/`, `backend/`, `frontend/`, `README.md` y los archivos de tareas en `odd/tasks/archive/`.

## 1. Hub de Minijuegos (`/games/mini`)

Fuentes: `frontend/src/pages/MiniGamesPage.tsx`, `frontend/src/app/routes.tsx`, `odd/tasks/archive/43-mini-games-hub.md`, `odd/tasks/archive/mini-games-visuals.md`, `odd/tasks/archive/guacharasaurio.md`.

- **Ubicación en el lobby:** la tarjeta de Tragamonedas fue reemplazada en el lobby por **Minijuegos** (`tone`: chalk, ruta `/games/mini`, etiqueta `"Nuevo"`).
- **Acceso:** protegido por `RequireSession` (`frontend/src/app/routes.tsx`).
- **Tarjetas en `MiniGamesPage` (`miniGames` en `MiniGamesPage.tsx`):**
  1. **Cruza la Calle** (`id: "chicken-road"`, `kind: "Por pasos · individual"`, `max: "Hasta 3,66x"`, `tone: "sun"`, `path: "/games/mini/chicken-road"`).
  2. **Guacharasaurio** (`id: "dino-crash"`, `kind: "Crash · en vivo"`, `max: "Hasta 20,00x"`, `tone: "tomato"`, `live: true`, `path: "/games/mini/dino-crash"`). En la entrega inicial de `43-mini-games-hub.md` se llamaba `"Dino Crash"`; fue renombrado en la interfaz y en `README.md` en `guacharasaurio.md`.
  3. **Despegue** (`id: "aviator"`, `kind: "Crash · en vivo"`, `max: "Hasta 20,00x"`, `tone: "ink"`, `live: true`, `path: "/games/mini/aviator"`).
- **Estilo visual (`DISENO-MINIJUEGOS.md` en `43-mini-games-hub.md`, `46-chicken-road-ui.md`, `styles.css`):**
  - Reutiliza los tokens Arcade de `frontend/src/styles.css` (contornos de 3 px `--outline`, sombras sin desenfoque, paneles `.tone-*`), añadiendo solo los grises de carretera `#2f2f33` y `#4d4a57` en la sección de Cruza la Calle (`frontend/src/styles.css` L2733) y `#3a3a3a` anotado en `43-mini-games-hub.md`.
  - Respeta `prefers-reduced-motion: reduce` y soporta ancho de teléfono (320–360 px sin desbordamiento horizontal de página; la carretera hace scroll interno con `min-width: 620px`).

## 2. Esquema de base de datos para minijuegos

Fuente: `backend/db/migrations/0004_mini_games.ts` (referencia a `PLAN-MINI-GAMES §4`).

- **`bets_game_check`:** ampliado para aceptar `'chicken-road'`, `'dino-crash'` y `'aviator'` además de `'roulette'`, `'slots'`, `'races'` y `'blackjack'`.
- **`bets_one_chicken_road_in_progress_key`:** índice único parcial `on bets (user_id) where game = 'chicken-road' and status = 'in_progress'`, garantizando como máximo una partida de Cruza la Calle en curso por jugador.

## 3. Cruza la Calle (`chicken-road`) — Reglas puras y constantes

Fuentes: `shared/src/games/chicken-road.ts` (referencia a `PLAN-MINI-GAMES §3.2`), `odd/tasks/archive/44-chicken-road-rules.md`.

- **Identificador:** `chickenRoad.id === "chicken-road"`, implementa `Game<ChickenRoadBet, ChickenRoadResult>`.
- **Constantes (`shared/src/games/chicken-road.ts`):**
  - `LANE_COUNT = 6`
  - `SURVIVAL_PERCENT = 80` (probabilidad de cruzar un carril: `rng.int(100) < 80`)
  - `RTP_PERCENT = 96` (retorno esperado del 96 %)
  - `MIN_STAKE = 10n * MINOR_UNITS_PER_CREDIT` (10 créditos)
  - `MAX_STAKE = 500n * MINOR_UNITS_PER_CREDIT` (500 créditos)
- **Multiplicadores en centésimas (`CHICKEN_ROAD_MULTIPLIERS`):**
  - Calculados en aritmética entera (`BigInt`) como `floor(96 * 100^k / 80^k)` para `k = 1..6` (evitando el error de coma flotante que daría `149` en `k = 2`):
    `[120, 150, 187, 234, 292, 366]` (`1,20x`, `1,50x`, `1,87x`, `2,34x`, `2,92x`, `3,66x`).
- **Resolución (`resolve(_bet, rng)`):**
  - Fija la carretera al inicio sin depender de la apuesta: recorre `lane = 1..6` y devuelve `{ hitLane: lane }` en el primer `rng.int(100) >= 80`, o `{ hitLane: null }` si todos los carriles son seguros.
- **Pago (`chickenRoadPayout` / `payout`):**
  - Si `hitLane !== null && hitLane <= bet.cashOutAt`, paga `0n`.
  - En caso contrario paga `floor(stake * mult_k / 100)` como `bigint` (apuesta incluida).

## 4. Contrato API y endpoints

Fuentes: `shared/src/api/chicken-road.ts`, `shared/src/api/paths.ts`, `backend/games/chicken-road/routes.ts`, `odd/tasks/archive/44-chicken-road-rules.md`, `odd/tasks/archive/45-chicken-road-api.md`.

| Método y ruta (`apiPaths`) | Propósito | Notas clave |
|---|---|---|
| `POST /games/chicken-road/games` (`chickenRoadGames`) | Inicia una partida (`201`) | Requiere `Idempotency-Key`. Cuerpo: `{ stake }`. Reintento con la misma clave devuelve el estado `in_progress` actual (o `409` si ya terminó o cambia el `stake`). |
| `GET /games/chicken-road/games` (`chickenRoadGames`) | Historial del jugador (`200`) | Query `?limit=` (`CHICKEN_ROAD_HISTORY_DEFAULT_LIMIT = 5`, `CHICKEN_ROAD_HISTORY_MAX_LIMIT = 20`). Excluye partidas reembolsadas por abandono sin pasos. |
| `GET /games/chicken-road/games/current` (`chickenRoadCurrent`) | Partida en curso o `null` (`200`) | Permite recuperar la partida tras recargar. Nunca expone `hitLane` mientras `status === "in_progress"` (`z.strictObject`). |
| `POST /games/chicken-road/games/current/steps` (`chickenRoadSteps`) | Intenta cruzar el carril `lane` (`200`) | Cuerpo: `{ gameId, lane }` (`lane = lanesCrossed + 1`). Repetir un carril ya jugado devuelve la partida sin avanzar; saltar carril o jugar sobre partida cerrada responde `409`. Al cruzar el carril 6 (`completed`) paga automáticamente. |
| `POST /games/chicken-road/games/current/cashout` (`chickenRoadCashout`) | Retira y cobra lo acumulado (`200`) | Cuerpo: `{ gameId }`. Un segundo cobro devuelve la partida ya liquidada sin pagar dos veces. |

- **Estados de `ChickenRoadGame` (`chickenRoadGameSchema`):** `"in_progress"`, `"lost"`, `"cashed_out"`, `"completed"`. Junto con la ausencia de partida actual (formulario de apuesta) forman los cinco estados de la pantalla en `ChickenRoadPage.tsx` (`odd/tasks/archive/46-chicken-road-ui.md`).

## 5. Persistencia, bloqueos, abandono y semillas

Fuentes: `backend/games/chicken-road/{game,view,expiry,routes}.ts`, `README.md` §4.5, `odd/tasks/archive/45-chicken-road-api.md`.

- **Sin almacenar la carretera durante la partida:** `hitLane` no se guarda en la fila mientras `status = 'in_progress'`; en cada paso se recalcula con `roadOf(row)` a partir de `seed_pair_id` y `nonce`. `selection = {}`; `actions = [{ lane, at }]` con marca de tiempo del servidor.
- **Orden de bloqueos:** siempre `wallets -> bets` (`wallet.lockBalance`, luego `SELECT ... FOR UPDATE` sobre `bets`; en inicio también `users -> seed_pairs`).
- **Pago único:** retiro manual, meta en carril 6 y liquidación por abandono usan `scopedKey("payout", userId, betId)`.
- **Abandono (`CHICKEN_ROAD_ABANDON_MS = 10 * 60 * 1000`):** al iniciar cada petición a los endpoints de Chicken Road (después de validar los parámetros), `settleExpiredGame` corre en su propia transacción usando `now()` de PostgreSQL. Si pasaron ≥ 10 min desde la última actividad: con carriles cruzados cobra lo acumulado; con 0 carriles reembolsa el `stake` (y esa partida reembolsada queda fuera de `current` y del historial).
- **Bloqueo de semillas:** `postgresSeedPairService.rotate` (y el cambio de `client_seed`) responde `409` mientras exista una apuesta `in_progress` vinculada al par activo (`odd/tasks/archive/45-chicken-road-api.md` T6).

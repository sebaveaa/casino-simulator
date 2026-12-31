# Motor Crash: Guacharasaurio y Despegue (referencia reconstruida)

Consolidación de los detalles verificados en el código para el documento externo referenciado como `PLAN-CRASH.md`.

> [!NOTE]
> Cada regla, fórmula, constante, evento, ruta y decisión listada aquí proviene directamente de `shared/`, `backend/`, `frontend/`, `load/README.md`, `README.md` y los archivos de tareas en `odd/tasks/archive/`.

## 1. Dos juegos, un mismo motor (`PLAN-CRASH §1`)

Fuentes: `shared/src/games/crash.ts`, `frontend/src/pages/DinoCrashPage.tsx`, `frontend/src/pages/AviatorPage.tsx`, `odd/tasks/archive/crash-rules.md`, `odd/tasks/archive/guacharasaurio.md`.

- **Juegos soportados (`CRASH_GAMES`):** `["dino-crash", "aviator"]`. Cada juego tiene sus propias rondas y su propia pantalla, sobre exactamente el mismo motor compartido y la misma máquina de estados.
- **Nombres internos vs. interfaz:**
  - `"dino-crash"` se muestra al jugador como **Guacharasaurio** (originalmente `"Dino Crash"` en `crash-dino-ui.md`, renombrado en `guacharasaurio.md`; ruta `/games/mini/dino-crash`, escena `DinoStage`).
  - `"aviator"` es solo un identificador interno y segmento de URL; en la interfaz siempre se llama **Despegue** (ruta `/games/mini/aviator`, escena `PlaneStage`).

## 2. Constantes y reglas matemáticas (`PLAN-CRASH §3`)

Fuentes: `shared/src/games/crash.ts`, `shared/src/api/crash.ts`, `README.md` §4.6, `odd/tasks/archive/crash-rules.md`, `odd/tasks/archive/crash-api.md`.

- **Límites de apuesta:** `CRASH_MIN_STAKE = 10n * MINOR_UNITS_PER_CREDIT` (10 créditos) y `CRASH_MAX_STAKE = 500n * MINOR_UNITS_PER_CREDIT` (500 créditos).
- **Tiempos fijos de ronda (no configurables por entorno):**
  - `CRASH_BETTING_WINDOW_MS = 8000` (8 s de ventana de apuestas antes del despegue; ampliado desde el borrador inicial en `0d35d64`).
  - `CRASH_INTERMISSION_MS = 3000` (3 s tras liquidar la ronda antes de abrir la siguiente).
- **Límites de multiplicador:** `MIN_MULTIPLIER_HUNDREDTHS = 100` (1,00x) a `MAX_MULTIPLIER_HUNDREDTHS = 2000` (20,00x).
- **Punto de impacto (`resolveCrash(rng)`):**
  - Con `CRASH_DRAW_RANGE = 1_000_000` y `CRASH_EDGE_NUMERATOR = 99_000_000n`, sortea `r = rng.int(1_000_000)` y calcula en `BigInt`: `floor(99_000_000 / (1_000_000 - r))`, acotado a `[100, 2000]`.
  - Probabilidad de alcanzar `x`: `P(crash >= x) = 0,99 / x` (~2 % de las rondas terminan en `1.00x` con impacto inmediato; ~1 de cada 20 alcanza el tope `20.00x`).
  - `outcome` es `"cap"` exactamente cuando `crashHundredths === 2000`, y `"impact"` en caso contrario (`crashResultSchema`). Al llegar al tope, todas las apuestas que siguen en vuelo cobran `20.00x`.
- **Curva de crecimiento (`CRASH_GROWTH_PER_MS = 0.000115525`):**
  - `multiplierAtHundredths(elapsedMs) = floor(100 * e^(0.000115525 * elapsedMs))`. El vuelo empieza en 1,00× y, si continúa, llega a 1,50× en 3,51 s, a 2× en 6 s, a 3× en 9,51 s y a 20× en 25,93 s.
  - Inversa: `impactAtMs(crashHundredths) = ceil(ln(crashHundredths / 100) / 0.000115525)` (`0` si `<= 100`).
  - El servidor nunca emite ticks por cada cambio de multiplicador: el navegador anima con `multiplierAtHundredths`.
- **Retiro y ventaja de la casa:**
  - `canCashOut(elapsedMs, crashHundredths)` exige `elapsedMs >= 0 && elapsedMs < impactAtMs(crashHundredths)` (estrictamente antes del impacto).
  - Ventaja efectiva de la casa: `1 - 0,99 * x / (x + 0,01)` (~2 % al retirar en `1.00x`, ~1,5 % en `2x`, ~1,1 % en `10x`, y exactamente `1 %` al sostener hasta el tope `20.00x`).
  - `crashPayout(stake, cashoutHundredths) = (stake * BigInt(cashoutHundredths)) / 100n` (apuesta incluida).
- ***Provably fair* (`verifyCrashRound`):** igual que carreras (`README.md` §5.2), el `serverSeedHash` se publica en el evento `opened` y `computeRoundOutcome(serverSeed, roundId)` usa `HMAC-SHA256(server_seed, round_id)`. `serverSeed` y `result` no aparecen en la API mientras la ronda está `open` o `closed`.

## 3. API REST y reglas transaccionales (`PLAN-CRASH §5.2, §5.3`)

Fuentes: `shared/src/api/paths.ts`, `shared/src/api/crash.ts`, `backend/games/crash/{routes,place-bet,cashout,rounds,selection}.ts`, `odd/tasks/archive/crash-api.md`.

| Método y ruta (`apiPaths`) | Propósito | Notas clave |
|---|---|---|
| `GET /games/crash/:game/rounds/current` (`crashCurrent`) | Estado actual (`200`) | Devuelve `{ round, myBet, now, limits }`, con `now` del reloj de PostgreSQL para sincronizar cuentas regresivas y animación. |
| `GET /games/crash/:game/rounds` (`crashRounds`) | Historial (`200`) | Query `?limit=` (`CRASH_HISTORY_DEFAULT_LIMIT = 20`, `CRASH_HISTORY_MAX_LIMIT = 50`). Solo rondas finalizadas con `serverSeed` y `result` revelados. |
| `POST /games/crash/:game/bets` (`crashBets`) | Apuesta en ronda `open` (`201`) | Requiere `Idempotency-Key` (`scopedKey("crash-bet", userId, key)`). Bloquea la ronda `FOR SHARE`, luego la billetera. Máximo una apuesta por jugador y ronda (`bets_round_user_key`). |
| `POST /games/crash/:game/bets/:betId/cashout` (`crashCashout`) | Retiro manual (`200`) | Sin cuerpo; bloquea la apuesta `FOR UPDATE`, lee la ronda sin bloquearla y mide `elapsedMs = clock_timestamp() - closes_at` en PostgreSQL. Paga con `scopedKey("crash-payout", userId, betId)`. Reintentos sobre apuesta ya cobrada devuelven el cobro original; si la ronda ya chocó responde `400`. |

## 4. Tiempo real y SSE (`PLAN-CRASH §5.4`)

Fuentes: `shared/src/api/crash.ts`, `backend/realtime/{crash-events,redis-crash-events,crash-stream-routes}.ts`, `odd/tasks/archive/crash-realtime.md`.

- **Ruta SSE:** `GET /games/crash/:game/events` (`crashStream`), autenticada (`requireAuth()`). Valida `:game` antes de tomar el socket (`400` si es inválido). Límites: `HEARTBEAT_MS = 15_000`, `MAX_STREAMS_PER_USER = 3` (`429`), `MAX_BUFFERED_BYTES = 64 * 1024`.
- **Bus Redis:** canal pub/sub único `"crash"` con envoltorio `{ game, event }`; cada suscriptor filtra por su `game`. `createCrashStreamRoutes` construye su bus Redis de forma perezosa desde `REDIS_URL` cuando no se inyecta uno (tests).
- **Eventos (`crashEventSchema`, nombres en inglés y estrictos):**
  - `opened` (`{ type: "opened", round }`)
  - `takeoff` (`{ type: "takeoff", roundId, startedAt }`)
  - `impact` (`{ type: "impact", roundId, result, serverSeed }`) — único evento que revela `serverSeed`
  - `settled` (`{ type: "settled", roundId }`)
  - `cashout` (`{ type: "cashout", roundId, count, atHundredths }`) — agregado sin nombres de usuario; presente en el esquema aunque el worker/API actual no lo emite (`crash-worker.md`).

## 5. Worker de rondas (`PLAN-CRASH §5.1`)

Fuentes: `backend/worker/crash-cycle.ts`, `backend/worker/main.ts`, `odd/tasks/archive/crash-worker.md`.

- **Ciclo:** `open -> closed -> resolved -> settled`, ejecutado por `advanceCrash(db, game, deps)` en dos bucles independientes en `backend/worker/main.ts` (uno para `"dino-crash"`, otro para `"aviator"`).
- **Una ronda activa por juego:** garantizada con advisory lock de PostgreSQL por juego (`casino:crash:open:<game>:<schema>`), sin un índice único nuevo.
- **Liquidación por lotes:** `SETTLEMENT_BATCH_SIZE = 100`, usando `SKIP LOCKED` sobre las apuestas `pending` para no bloquearse con retiros concurrentes (`cashout.ts`). Al llegar a `"cap"`, paga `20.00x` con `scopedKey("crash-payout", userId, betId)`, la misma clave del retiro manual.

## 6. Interfaz y prueba de carga (`PLAN-CRASH §6, §7`)

Fuentes: `frontend/src/pages/crash/CrashPage.tsx`, `frontend/src/pages/crash/useLiveMultiplier.ts`, `load/README.md`, `load/crash-load.js`, `odd/tasks/archive/crash-dino-ui.md`, `odd/tasks/archive/crash-aviator-ui.md`, `odd/tasks/archive/crash-load.md`.

- **UI compartida (`CrashPage`):** un único flujo y reductor controla ambos juegos; soporta atajo de teclado (`Enter` / `Espacio`) para retirar mientras vuela una apuesta pendiente, recuperación tras recarga mediante `GET .../rounds/current` + SSE, y modo `prefers-reduced-motion` (actualiza el texto cada `250 ms` en `useLiveMultiplier.ts` y detiene animaciones decorativas).
- Las portadas con forma de boleto y las escenas panorámicas usan las mismas ilustraciones. Cuando el servidor confirma un impacto, una lluvia de meteoritos alcanza al Guacharasaurio. En Despegue, el avión ameriza si el último dígito hexadecimal del identificador de ronda es par y despliega el paracaídas si es impar. Así todos ven el mismo final sin afectar el multiplicador ni los pagos. Al alcanzar 20×, ambos juegos muestran una celebración.
- **Prueba de carga k6 (`PLAN-CRASH §7` letra H):** `load/crash-load.js` y `load/README.md` simulan una multitud de jugadores (`PLAYERS=100` por defecto, `ROUNDS=3`) apostando en la misma ronda y ejecutando doble retiro al despegue para verificar `crash_double_payout == 0`, junto con las 4 consultas SQL de balance del ledger en `load/README.md`.

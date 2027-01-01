# Pruebas de carga con k6

Las dos pruebas registran o inician sesión con todos sus jugadores desde una sola IP, y el límite de
tasa de la API admite 20 registros y 20 inicios de sesión por IP cada minuto (README §8). Para una
corrida local, sube ese límite al levantar la API: con Docker Compose,
`RATE_LIMIT_AUTH_PER_MINUTE=1000 docker compose up -d --build --wait`; desde el código fuente, define
la misma variable en `.env`. Contra AWS, el modo con `ACCOUNTS_FILE` también inicia todas las
sesiones desde una IP: el entorno desplegado usa el límite por defecto, así que una corrida remota
de más de 20 jugadores necesita antes un límite mayor en la configuración de ECS.

## Carreras con SSE

`races-load.js` conecta jugadores distintos a `/races/stream`. Cada jugador apuesta al recibir la
apertura de la ronda elegida y espera los eventos de cierre, resultado y liquidación en ese mismo
stream. La corrida falla si falta una apuesta aceptada o una liquidación observada por jugador.

Levanta la API, el worker, PostgreSQL y Redis con `docker compose up -d --build --wait`. La
combinación verificada para SSE es k6 `1.1.0` con `xk6-sse` `0.1.11`. Desde la raíz del repositorio,
compila el binario en el directorio temporal con Go y ejecuta la prueba en PowerShell. Si el binario
ya existe, empieza en `K6_WEB_DASHBOARD`.

```powershell
$env:GOTOOLCHAIN = 'go1.24.5'
$env:GOTMPDIR = $env:TEMP
Push-Location $env:TEMP
go run go.k6.io/xk6/cmd/xk6@v1.0.0 build v1.1.0 --with github.com/phymbert/xk6-sse@v0.1.11 --output casino-k6-sse.exe
Pop-Location

$env:K6_WEB_DASHBOARD = 'true'
$env:K6_WEB_DASHBOARD_PERIOD = '2s'
& (Join-Path $env:TEMP 'casino-k6-sse.exe') run -e PLAYERS=20 load/races-load.js
```

Abre el [backoffice](http://localhost:8080/admin) con una cuenta de operador y el
[panel de k6](http://localhost:5665) mientras corre la prueba. El backoffice actualiza sus cifras
cada 45 segundos. Los movimientos y los resultados del día quedan en PostgreSQL. Define
`K6_WEB_DASHBOARD_EXPORT` con una ruta fuera del repositorio para guardar el informe HTML.
En el resumen de k6, `race_bet_duration` mide la latencia de las apuestas. Los tiempos HTTP
generales también incluyen la duración de las conexiones SSE.

`PLAYERS` acepta de 1 a 200 jugadores. `STAKE` se expresa en unidades mínimas y vale `1000` por
defecto. En local, el script registra y fondea las cuentas antes de iniciar la fase de carga. Para
un entorno de pruebas remoto, pasa su prefijo de API con `API_URL` y una ruta privada con
`ACCOUNTS_FILE`. El archivo contiene un arreglo de objetos con `email` y `password` de cuentas de
prueba ya fondeadas. Si omites `PLAYERS`, se usa el total de cuentas del archivo o 20 en local.

### Conciliar después de la corrida

Copia el identificador que k6 imprime después de `Race load run`. El script comprueba el ledger y
confirma que todas las apuestas de las cuentas creadas en esa corrida se liquidaron en una sola
ronda. Ejecuta desde la raíz del repositorio.

```powershell
Get-Content -Raw load/reconcile.sql | docker compose exec -T postgres psql -U casino -d casino -v run_id=ID_DE_LA_CORRIDA -v players=20
```

## Crash

`crash-load.js` drives a crowd of players into one Crash round, bets for each, and cashes them all
out at takeoff, to show the engine holds 100 simultaneous cash-outs and that a bet is paid at most
once (PLAN-CRASH §7, letter H). It is **not** part of `npm test`: it needs the running API and the
[k6](https://k6.io) binary.

### Run it

Bring up the backend and databases (see `AGENTS.md`), then:

```bash
# Databases + a migrated schema
docker compose up -d postgres redis
npm run migrate

# The API and the worker (two terminals), from source
npm run dev -w backend                       # PROCESS_ROLE=api by default
PROCESS_ROLE=worker npm run dev -w backend    # opens and settles the rounds

# The load test: 100 players, 3 rounds each
k6 run -e API_URL=http://localhost:3000 -e PLAYERS=100 load/crash-load.js
```

Variables: `API_URL`, `PLAYERS` (default 100), `ROUNDS` (per player, default 3), `CRASH_GAME`
(`dino-crash` or `aviator`), `STAKE` (minor units, default `1000` = 10 credits).

### What it checks

- At least one bet is placed. A run that only registers accounts or waits for a round fails.
- Every bet is either placed (201) or cleanly refused (409 already bet this round, 400 the window
  closed) — never a 5xx.
- Every cash-out is paid (200) or arrives after the crash (400) — both valid.
- A bet cashed out twice returns the **same** payout the second time (the custom metric
  `crash_double_payout` must stay `0`, enforced by a threshold).
- `http_req_failed` stays under 2 % and `checks` over 98 %.

### The ledger must balance (run after the test)

k6 cannot read the database, so confirm the money invariants with SQL against the test database
(README §3.1). All four queries must return **no rows / zero**:

```sql
-- 1. Every transaction's entries sum to zero (double-entry).
select transaction_id from ledger_entries group by transaction_id having sum(amount) <> 0;

-- 2. Every wallet balance equals the sum of its ledger entries (no drift).
select w.id from wallets w
  left join ledger_entries e on e.wallet_id = w.id
  group by w.id, w.balance having w.balance <> coalesce(sum(e.amount), 0);

-- 3. The whole system nets to zero (credits only move, never appear).
select coalesce(sum(balance), 0) as total from wallets;   -- expect 0

-- 4. No bet was ever paid twice.
select bet_id from transactions where type = 'payout' and bet_id is not null
  group by bet_id having count(*) > 1;
```

One-liner against the Docker database:

```bash
docker compose exec -T postgres psql -U casino -d casino -c "select coalesce(sum(balance),0) as total from wallets;"
```

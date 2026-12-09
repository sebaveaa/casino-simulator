# 🎰 Casino Cloud

Plataforma web de casino con **dinero ficticio**, diseñada como proyecto integrador de *Computación en la Nube* (INFO-02028, UCAB).
## Equipo : Sebastian Vera, Claudia Lopez, Santiago de Andrade, Juan Sebastian Zamora, Juan Quintana.
 


> ⚠️ **Aviso:** este proyecto es académico. No procesa dinero real ni criptomonedas reales. Todos los saldos son una moneda ficticia (créditos) y no tienen valor monetario. El dominio funcional fue presentado al profesor para su aprobación, según la sección 1 de la guía del proyecto.

El objetivo no es el casino en sí, sino demostrar cómo diseñar, desplegar y operar una aplicación **nativa de la nube**: contenedores, base de datos administrada, caché, tiempo real, CI/CD, secretos, observabilidad y escalabilidad. Los juegos son el pretexto; lo que importa es lo que hay debajo.

---

## 1. Qué hace la aplicación

Un jugador puede:

1. Registrarse e iniciar sesión.
2. Recibir créditos ficticios mediante un depósito simulado.
3. Apostar en distintos juegos usando esos créditos.
4. Ver el resultado, su saldo actualizado y su historial de apuestas.
5. Seguir en vivo las carreras de animalitos (cuenta regresiva, carrera y resultado).
6. Verificar en el propio navegador que cada resultado fue justo (sistema *provably fair*, ver sección 5).

### Juegos y prioridad

La guía del proyecto establece que la complejidad funcional no es el criterio principal. Por eso el alcance se ordena por **valor arquitectónico**, no por cantidad de juegos:

| Prioridad | Juego | Tipo | Por qué es interesante arquitectónicamente |
|---|---|---|---|
| **Núcleo** | **Ruleta** | Una apuesta → un resultado inmediato | Sin estado entre apuestas. Es el caso más simple y escala fácil. |
| **Núcleo** | **Carreras de animalitos** | Evento compartido entre muchos jugadores | Ventana de apuestas, tiempo real, cierre, carrera y liquidación masiva. Es el juego más exigente en concurrencia. |
| Extra | **Minijuegos**: Cruza la Calle, Guacharasaurio y Despegue | Cruza la Calle: partida por pasos (con estado). Guacharasaurio y Despegue: ronda compartida en vivo | Reutilizan los dos patrones del núcleo sin tablas nuevas: Cruza la Calle guarda la partida entre pasos como el blackjack (4.4), y los dos Crash usan rondas, worker y SSE como los animalitos (4.3). Reemplazan a las tragamonedas. |
| Extra | **Blackjack** | Partida con estado (mano en curso) | Guarda la mano en PostgreSQL entre las decisiones del jugador y la reconstruye desde el par de semillas (4.4). Incluye separar pares, doblar y fichas de casino en la mesa. |

La arquitectura se diseña y se defiende sobre **ruleta** (patrón sin estado) y **animalitos** (patrón de evento compartido en tiempo real). Los demás juegos reutilizan la misma base.

**Fuera de alcance:** apuestas deportivas en vivo, criptomonedas reales, pagos con dinero real, verificación de identidad (KYC).

---

## 2. Arquitectura del software

> 📌 **Estado real del código:** para un mapa actualizado de lo que está implementado hoy frente a lo planificado en este documento, ver [`docs/architecture.md`](docs/architecture.md).

### 2.1 Visión general

Es un **monolito modular**: un solo backend desplegable, dividido internamente en módulos con responsabilidades claras. Se eligió así (y no microservicios) porque el volumen esperado no lo justifica y porque las operaciones con dinero necesitan **transacciones atómicas** en una sola base de datos, algo que se complica mucho con servicios distribuidos.

```mermaid
flowchart LR
    U[👤 Jugador<br/>Navegador] -->|HTTPS| FE[Frontend<br/>React + PixiJS]
    FE -->|API REST<br/>apuestas, saldo, historial| API
    RT -.->|SSE<br/>eventos en vivo| FE

    subgraph BE[Backend - un solo contenedor Docker, N instancias]
        API[Capa API<br/>rutas + validación]
        RT[Módulo Realtime<br/>conexiones SSE]
        AUTH[Módulo Auth]
        WAL[Módulo Wallet / Ledger]
        GAM[Módulo Juegos<br/>ruleta · animalitos<br/>blackjack · minijuegos]
        RNG[Módulo RNG<br/>provably fair]
        API --> AUTH
        API --> GAM
        GAM --> RNG
        GAM --> WAL
        AUTH --> WAL
    end

    W[Worker<br/>ciclo de vida y<br/>liquidación de rondas]

    BE --> PG[(PostgreSQL<br/>fuente de verdad)]
    BE --> RD[(Redis<br/>estado efímero, caché<br/>y pub/sub)]
    W --> PG
    W -->|publica eventos| RD
    RD -.->|pub/sub| RT
```

### 2.2 Capas

| Capa | Responsabilidad |
|---|---|
| **Frontend** | Interfaz del jugador. No contiene lógica de dinero ni de resultados: muestra, envía solicitudes y anima resultados que ya decidió el servidor. |
| **Backend / API** | Valida solicitudes, autentica, ejecuta la lógica de juego y de dinero. Toda decisión importante ocurre aquí, nunca en el cliente. |
| **Tiempo real** | El backend mantiene conexiones SSE con los clientes y les reenvía los eventos de las carreras (ver 2.5). |
| **Persistencia** | PostgreSQL: usuarios, ledger, apuestas, rondas. Es la única fuente de verdad del dinero. |
| **Caché / estado efímero** | Redis: ventanas de apuesta, caché de configuración, límites de tasa y canal pub/sub de eventos. La mano de blackjack no pasa por Redis: se reconstruye desde PostgreSQL (4.4). |
| **Worker** | Proceso aparte que abre, cierra, corre y liquida las carreras, y publica cada cambio de estado. |
| **Servicios externos** | Ninguno obligatorio. El depósito es simulado detrás de un adaptador de pagos (ver 2.4). |

### 2.3 Módulos del backend

- **Auth:** registro, login, sesiones/tokens, roles (jugador, operador, administrador).
- **Wallet / Ledger:** el corazón del sistema. Maneja saldos y movimientos de dinero (ver sección 3).
- **Juegos:** cada juego implementa una interfaz común (o el motor compartido de Crash; ver sección 4). Hoy están implementados: `roulette`, `races`, `blackjack`, `chicken-road` y `crash` (`dino-crash` y `aviator`).
- **RNG:** genera resultados aleatorios verificables (ver sección 5).
- **Realtime:** gestiona las conexiones SSE y se suscribe a los eventos publicados en Redis (`races` y `crash`).
- **Pagos (adaptador):** interfaz `PaymentProvider` con una implementación simulada para depósitos. Si algún día se quisiera integrar otro método de pago (o retiros), solo se cambia o extiende el adaptador.
- **Backoffice:** panel `/admin` de resultados de la casa, movimientos por día y monitoreo de apuestas y rondas. [Operación del backoffice](docs/backoffice.md).

Regla de diseño: **los juegos nunca modifican saldos directamente**. Siempre piden al módulo Wallet que registre un movimiento.

### 2.4 Adaptador de pagos

El flujo de pagos pasa por la interfaz única `PaymentProvider`. Hoy existe una implementación simulada de depósitos que acredita créditos de prueba desde la cuenta de emisión del sistema (ver 3.1); los retiros aún no están expuestos en la API. Esto permite explicar en la defensa cómo se aislaría un proveedor externo sin tocar el resto del sistema.

### 2.5 Tiempo real

Las carreras de animalitos son un evento compartido: todos los jugadores deben ver la misma cuenta regresiva, la misma carrera y el mismo resultado al mismo tiempo. Consultar la API cada segundo (*polling*) multiplicaría la carga por el número de jugadores conectados, así que el servidor **empuja** los eventos.

**Decisión: Server-Sent Events (SSE) en lugar de WebSockets.**

- El flujo en vivo es **unidireccional** (servidor → cliente). El jugador nunca necesita enviar nada por ese canal.
- Las apuestas siguen entrando por **REST**, donde ya están resueltas la autenticación, la validación y la idempotencia (sección 3.3). Mover las apuestas a un socket obligaría a reimplementar todo eso.
- SSE es HTTP normal: atraviesa balanceadores y proxies sin configuración especial.
- El cliente consume el flujo con `fetch` y la cabecera `Authorization: Bearer`, en lugar de `EventSource`, porque `EventSource` no permite enviar cabeceras y el canal exige el mismo token que la API (sección 8). Como `EventSource` no se usa, la **reconexión la implementa el propio cliente**, con espera creciente entre intentos.
- Si en el futuro se necesitara comunicación bidireccional (por ejemplo, un chat), se cambiaría a WebSockets sin tocar el resto del diseño.

**Problema con varias instancias del backend:** cada jugador está conectado a *una* instancia, pero el evento lo genera el worker, que no sabe qué instancia tiene a quién. La solución es **Redis pub/sub**:

```mermaid
sequenceDiagram
    participant W as Worker
    participant R as Redis (pub/sub)
    participant B1 as Backend #1
    participant B2 as Backend #2
    participant J1 as Jugadores en #1
    participant J2 as Jugadores en #2

    W->>R: PUBLISH races "cerrada"
    R-->>B1: mensaje
    R-->>B2: mensaje
    B1-->>J1: evento SSE
    B2-->>J2: evento SSE
```

Las carreras de animalitos viajan por el canal de Redis **`races`** (solo hay una ronda activa a la vez, y cada evento lleva el identificador de su ronda). Los eventos publicados por ronda son `opened`, `closed`, `result` (con el ganador y la semilla revelada) y `settled`. Los dos juegos Crash (4.6) usan su propio canal de Redis, **`crash`**, con la misma mecánica de pub/sub y una envolvente que indica el juego (`dino-crash` o `aviator`), publicando `opened`, `takeoff`, `impact` (con la semilla revelada) y `settled`.

**Reconexión:** los eventos de SSE no son la fuente de verdad. El cliente reconecta por sí mismo cuando se corta el flujo y, **en cada conexión** (la primera incluida), vuelve a pedir el estado actual de la ronda por REST (`GET /races/current`) y luego sigue escuchando. Además, si una fase se alarga más de lo esperado (por ejemplo, una ronda abierta pasa 2 segundos de su `closes_at` sin que llegue el evento `cerrada`), el cliente vuelve a consultar `GET /races/current`, y lo repite cada 5 segundos mientras siga atrasado. Si se pierde un evento, no se pierde nada importante.

**Consecuencia para el diseño:** el backend sigue sin guardar estado de negocio, pero las conexiones SSE abiertas sí son un estado en memoria. Si una instancia cae, sus clientes reconectan a otra y recuperan el estado por REST. Ver sección 6.

---

## 3. Wallet y Ledger (la parte crítica)

Cualquier sistema que mueve dinero necesita garantías fuertes, aunque el dinero sea ficticio. Estas son las reglas que el proyecto cumple:

### 3.1 Ledger de doble entrada

Cada movimiento de dinero es una **transacción** formada por al menos dos **asientos** que suman cero: lo que sale de una cuenta entra en otra.

Además de los wallets de los jugadores, existen dos **cuentas del sistema**:

| Cuenta del sistema | Uso |
|---|---|
| **Emisión** | Origen de los créditos de los depósitos simulados (y destino de los retiros). Su saldo es negativo: representa todo el dinero ficticio en circulación. |
| **Casa** | Recibe las apuestas perdidas y paga los premios. |

Ejemplo, depósito simulado de 1.000 créditos:

| Cuenta | Débito | Crédito |
|---|---|---|
| Emisión | 1.000 | |
| Wallet del jugador | | 1.000 |

Ejemplo, apuesta de 100 créditos que pierde:

| Cuenta | Débito | Crédito |
|---|---|---|
| Wallet del jugador | 100 | |
| Cuenta de la casa | | 100 |

Ejemplo, la misma apuesta si gana con pago 2x (la casa devuelve 200):

| Cuenta | Débito | Crédito |
|---|---|---|
| Cuenta de la casa | 200 | |
| Wallet del jugador | | 200 |

Los asientos **nunca se editan ni se borran**. Una corrección es una nueva transacción. Así el historial es auditable y se puede comprobar en cualquier momento que **la suma de todo el sistema es cero**: lo que muestra la cuenta de emisión en negativo es exactamente lo que suman los jugadores y la casa en positivo.

### 3.2 Atomicidad

Descontar la apuesta, registrar la apuesta, calcular el resultado y acreditar el premio ocurren dentro de **una sola transacción de PostgreSQL**. O todo se guarda o nada se guarda. El saldo del jugador se bloquea durante la operación (`SELECT ... FOR UPDATE`) para evitar que dos apuestas simultáneas gasten el mismo dinero (doble gasto). Una tirada de ruleta con varias selecciones sigue siendo **una sola transacción**: se cobra el total apostado, se resuelve una única vez y se acredita el premio total; si el saldo no alcanza para el total, se rechaza la tirada completa antes de sortear.

### 3.3 Idempotencia

Cada apuesta lleva una **clave de idempotencia** única (cabecera `Idempotency-Key`). Si el cliente reintenta la misma petición por un fallo de red, el sistema devuelve el resultado original y **no cobra dos veces**. En la ruleta la clave es **una por tirada**, no una por selección: reutilizarla con una lista distinta (otra selección, otro monto u otro orden) se rechaza con `409 conflict`.

### 3.4 Modelo de datos (resumen)

```mermaid
erDiagram
    USERS ||--|| WALLETS : tiene
    WALLETS ||--o{ LEDGER_ENTRIES : registra
    TRANSACTIONS ||--|{ LEDGER_ENTRIES : contiene
    USERS ||--o{ BETS : realiza
    USERS ||--o{ SEED_PAIRS : usa
    SEED_PAIRS ||--o{ BETS : "genera resultado de"
    GAME_ROUNDS ||--o{ BETS : incluye
    BETS ||--o{ TRANSACTIONS : "genera"
    USERS ||--o{ BLACKJACK_SHOES : juega
    SEED_PAIRS ||--o{ BLACKJACK_SHOES : "baraja"
    BLACKJACK_SHOES ||--o{ BETS : "reparte"

    USERS { uuid id PK
            string email
            string password_hash
            string role }
    WALLETS { uuid id PK
              uuid user_id FK "null en cuentas del sistema"
              string kind "player | house | issuance"
              bigint balance "cache del saldo" }
    TRANSACTIONS { uuid id PK
                   string idempotency_key UK
                   string type
                   uuid bet_id FK "apuesta que la origina"
                   timestamp created_at }
    LEDGER_ENTRIES { uuid id PK
                     uuid transaction_id FK
                     uuid wallet_id FK
                     bigint amount "con signo"
                     timestamp created_at }
    SEED_PAIRS { uuid id PK
                 uuid user_id FK
                 string server_seed_hash
                 string server_seed "se revela al rotar"
                 string client_seed
                 int next_nonce
                 timestamp revealed_at }
    GAME_ROUNDS { uuid id PK
                  string game
                  string status
                  string server_seed_hash
                  string server_seed "se revela al cerrar"
                  timestamp opens_at
                  timestamp closes_at }
    BETS { uuid id PK
           uuid user_id FK
           string game
           uuid round_id FK "solo animalitos"
           uuid seed_pair_id FK "juegos individuales"
           int nonce
           bigint stake "total apostado"
           jsonb selection "ruleta: lista de {selection, stake}"
           jsonb actions "decisiones de blackjack"
           uuid shoe_id FK "blackjack: su zapato"
           int card_offset "blackjack: su primera carta en el zapato"
           jsonb result "resultado, para reintentos y verificador"
           bigint payout "total pagado"
           string status
           timestamp created_at }
    BLACKJACK_SHOES { uuid id PK
                      uuid user_id FK
                      uuid seed_pair_id FK
                      int nonce "uno por zapato"
                      int cut_card "carta de corte: 234"
                      int next_card "primera carta de la mano siguiente"
                      string status "activo o terminado"
                      string end_reason "corte o rotación de semillas" }
```

Un `amount` positivo aumenta el saldo del wallet y uno negativo lo reduce; por eso la cuenta de emisión queda en negativo por diseño. La base de datos se encarga de hacer cumplir las reglas del ledger: rechaza cualquier `UPDATE` o `DELETE` sobre `ledger_entries` y `transactions`, y rechaza al hacer `COMMIT` toda transacción cuyos asientos no sumen cero o que tenga menos de dos. Una apuesta puede generar varias transacciones (la del cobro y la del premio; las carreras pagan al liquidarse), por eso la relación `BETS` a `TRANSACTIONS` es de uno a muchos. En la ruleta, una fila de `BETS` representa una **tirada**: `selection` guarda la lista de selecciones con su monto, y `stake` y `payout` son los totales de la tirada.

Los montos se guardan como **enteros** (en la unidad mínima), nunca como decimales flotantes, para evitar errores de redondeo. En el backend (TypeScript), el driver de PostgreSQL devuelve las columnas `bigint` como texto; se convierten a `BigInt` en un único punto de la capa de datos y se serializan como texto en la API, para no perder precisión ni mezclar tipos.

---

## 4. Cómo funcionan los juegos

### 4.1 Interfaz común

Los juegos basados en un único resultado por apuesta o partida (`roulette`, `races`, `blackjack` y `chicken-road`) cumplen el mismo contrato `Game` en `shared/src/games/game.ts`, lo que permite añadir juegos sin tocar el ledger (en la ruleta, `bet` es una sola selección con su monto; la tirada con varias selecciones se construye encima, ver 4.2). Los dos juegos Crash (`dino-crash` y `aviator`, ver 4.6) usan su propio contrato compartido de ronda y curva temporal en `shared/src/games/crash.ts`:

```
Game
 ├─ validateBet(bet)     → ¿la apuesta es válida?
 ├─ resolve(bet, seed)   → calcula el resultado a partir del RNG
 └─ payout(bet, result)  → cuánto se paga (0 si pierde)
```

`resolve` es una función pura y vive en un paquete compartido (`shared/`), de modo que el **mismo código** calcula el resultado en el servidor y lo verifica en el navegador (sección 5).

### 4.2 Juegos de resultado inmediato (ruleta)

```mermaid
sequenceDiagram
    participant J as Jugador
    participant A as API
    participant G as Módulo Juego
    participant L as Ledger
    participant DB as PostgreSQL

    J->>A: POST /games/roulette/bets (Idempotency-Key)
    A->>G: validateBet
    A->>DB: BEGIN
    A->>L: debitar apuesta (wallet → casa)
    A->>G: resolve (RNG)
    G-->>A: resultado + premio
    A->>L: acreditar premio (casa → wallet)
    A->>DB: COMMIT
    A-->>J: resultado + saldo nuevo
    Note over J: el frontend anima la rueda<br/>hasta el número ya decidido
```

Todo en una sola petición y una sola transacción. La petición de la ruleta lleva una **lista** de selecciones (`{ bets: [{ stake, selection }] }`, de 1 a 44, sin selecciones repetidas): `resolve` se ejecuta **una vez** por tirada y el `payout` de cada selección se calcula con su propio monto; el premio de la tirada es la suma. La respuesta devuelve el `payout` de cada selección en el orden enviado, más los totales `stake` y `payout`. Las reglas de la tirada (`validateSpin`, `spinPayouts`) también viven en `shared/`. No hay estado entre una apuesta y la siguiente, por eso este patrón escala simplemente añadiendo instancias del backend.

La animación es solo presentación: la rueda se detiene en el resultado que el servidor **ya** devolvió. El cliente nunca simula física ni calcula resultados.

### 4.3 Carreras de animalitos (evento compartido)

Una carrera es una **ronda** con ciclo de vida, controlado por el worker:

```mermaid
stateDiagram-v2
    [*] --> Abierta: worker crea la ronda y publica el hash
    Abierta --> Cerrada: vence la ventana de apuestas
    Cerrada --> Corrida: worker ejecuta la carrera (RNG)
    Corrida --> Liquidada: worker paga a todos los ganadores
    Liquidada --> [*]: pausa entre rondas (RACE_INTERMISSION_SECONDS)
```

1. **Abierta:** el worker crea la ronda, guarda el hash de su semilla y publica el evento `abierta`. Los jugadores apuestan por un animal vía REST. Cada apuesta descuenta el saldo al instante (misma transacción atómica de 3.2) y queda *pendiente*. La API rechaza apuestas si `now() >= closes_at`, comprobado contra PostgreSQL.
2. **Cerrada:** no se aceptan más apuestas. Se publica `cerrada`.
3. **Corrida:** el worker calcula el resultado con el RNG verificable y publica `resultado` con la semilla revelada. El frontend anima la carrera hasta ese orden de llegada.
4. **Liquidada:** el worker espera a que termine la animación de la carrera (`RACE_DURATION_SECONDS` segundos después de publicar el resultado), recorre las apuestas pendientes y acredita los premios por lotes, de forma idempotente (si el worker falla a medias y se reinicia, no paga dos veces). Se publica `liquidada` y cada jugador consulta su saldo actualizado.
5. **Pausa entre rondas:** tras la liquidación, el worker no abre la siguiente ronda hasta que pasen `RACE_INTERMISSION_SECONDS` segundos (por defecto 8). Durante esa pausa la ronda liquidada sigue siendo la "actual" que devuelve `GET /races/current`, de modo que los jugadores ven el resultado y su premio antes de que aparezca la nueva ronda.

**Nombres de los estados.** En el texto y en el diagrama los estados llevan nombres en español; en la base de datos (`game_rounds.status`), en la API y en el código son `open` (abierta), `closed` (cerrada), `resolved` (corrida, con el resultado ya calculado) y `settled` (liquidada).

Este es el punto de mayor carga del sistema: un pico de apuestas justo antes del cierre, la difusión de eventos a todos los conectados y la liquidación masiva simultánea.

### 4.4 Blackjack (partida con estado)

**Reglas:** zapato de 6 barajas; la banca revisa si tiene blackjack al repartir; el blackjack natural paga 3:2; la banca se planta en todo 17; el jugador puede pedir, plantarse, doblar (solo con las dos primeras cartas: recibe una carta y se planta) o **separar** un par (dos primeras cartas del mismo valor, como un 8 y un 8 o una J y un 10, una sola vez: se juegan dos manos, primero la izquierda, con otra apuesta igual; los ases separados reciben una carta cada uno y un 21 tras separar paga 1:1). Se puede doblar después de separar. Al llegar a 21 una mano se planta sola y al pasarse pierde; si todas las manos se pasan, la banca no juega. Apuestas de 10 a 500 créditos. Seguro y rendición quedan fuera de esta versión.

La mano en curso se puede **reconstruir siempre desde PostgreSQL**, así que no necesita Redis:

- **Empezar** (`POST /games/blackjack/hands`, con `Idempotency-Key`): se descuenta la apuesta y se crea la fila en `BETS` con estado `en_curso`, su `seed_pair_id` y su `nonce`. Un jugador tiene como máximo **una mano en curso** (índice único parcial). Si hay blackjack natural de cualquiera de los dos, la mano se liquida en la misma transacción.
- **El zapato está determinado por la semilla** (sección 5): se baraja con Fisher-Yates a partir del par de semillas y el `nonce` en cada operación, así que su orden no se guarda. Zapato + posición + decisiones = estado completo de la mano. La respuesta de una mano en curso solo muestra la carta visible de la banca, nunca la oculta.
- **Zapato continuo**: un zapato dura varias manos del mismo jugador, como en una mesa real. Al abrirse toma **un** `nonce` del par de semillas y se guarda en `BLACKJACK_SHOES` solo su posición (`next_card`). Cada mano guarda su zapato y su **desplazamiento** (`card_offset`, la posición de su primera carta) y comparte el `seed_pair_id` y el `nonce` del zapato. Al liquidarse, la mano mueve el zapato hasta su última carta; cuando pasa la **carta de corte** (la 234 de 312, el 75 %), el zapato termina y la mano siguiente abre uno nuevo, que la pantalla anuncia con la animación de barajar. Una ronda usa como máximo 59 cartas y siempre empieza antes del corte, así que nunca se queda sin cartas. Abrir el zapato, crear la mano y cobrar ocurren en la misma transacción, y un inicio rechazado no abre zapato ni gasta `nonce`. Con el zapato a la vista se pueden contar cartas, como en un casino; los créditos son ficticios.
- **Decidir** (`POST /games/blackjack/hands/current/actions`, `{ handId, action, index }`): cada decisión es una transacción con la billetera y la mano bloqueadas (`SELECT … FOR UPDATE`) y se añade a `BETS.actions`. `index` es la posición de la decisión: repetirla devuelve el mismo estado, sin jugar dos veces. **Separar** y **doblar** cobran la apuesta inicial otra vez: la separación una sola vez por partida y el doble una vez por cada mano, cada uno con su propia clave de idempotencia. `BETS.stake` guarda el total apostado.
- **Pago**: el premio (la suma de lo que paga cada mano) se paga con la clave `payout:<usuario>:<mano>`, la misma para el blackjack natural, la última decisión y el abandono, así que una mano **no puede pagarse dos veces**. Al liquidar se guardan las cartas en `BETS.result` para el historial (`GET /games/blackjack/hands`) y el verificador.
- **Abandono**: tras 10 minutos sin actividad, la mano **no se da por perdida**: en la siguiente petición del jugador a Blackjack el sistema aplica *plantarse* automáticamente en cada mano pendiente y la resuelve con las reglas normales. Un fallo de infraestructura o una desconexión nunca le quita dinero al jugador.
- **Semillas**: mientras haya una mano en curso no se puede rotar el par ni cambiar el `client_seed`, porque revelar el `server_seed` mostraría las cartas que vienen. Rotar **retira el zapato activo**: sus cartas sin repartir quedan públicas, pero ya no se reparten, y la mano siguiente sale de un zapato nuevo del par nuevo.

### 4.5 Cruza la Calle (partida por pasos)

Sigue el mismo patrón que el blackjack: la partida vive en PostgreSQL y se reconstruye desde ahí.

- **Empezar** (con `Idempotency-Key`): se descuenta la apuesta y se crea la fila en `BETS` con estado `en_curso`, su `seed_pair_id` y su `nonce`. Un jugador tiene como máximo **una partida en curso** (índice único parcial). Si la petición se repite con la misma clave, se devuelve la partida en su estado actual y no se cobra de nuevo.
- **El camino está fijado por la semilla**: en qué carril atropellan al pollo se recalcula en cada paso a partir del par de semillas y el `nonce`, así que no se guarda. Cada carril intentado se añade a `BETS.actions`.
- **Paso**: cada paso es una transacción con la billetera y la apuesta bloqueadas (`SELECT … FOR UPDATE`). Repetir un carril ya jugado devuelve el mismo resultado, sin avanzar dos carriles. Si atropellan al pollo, la apuesta queda liquidada con premio 0. Al cruzar el carril 6 se cobra automáticamente.
- **Retirar**: el premio se paga con la clave `payout:<usuario>:<apuesta>`, la misma que usan la meta y el abandono, así que una partida **no puede pagarse dos veces**.
- **Abandono**: tras 10 minutos sin actividad, la partida **no se da por perdida**. En la siguiente petición del jugador a Cruza la Calle se cobra lo acumulado, o se devuelve la apuesta si no cruzó ningún carril.
- **Semillas**: mientras haya una partida en curso no se puede rotar el par ni cambiar el `client_seed`, porque revelar el `server_seed` mostraría dónde está el auto.

### 4.6 Guacharasaurio y Despegue (ronda compartida en vivo)

Los dos juegos usan el mismo motor *Crash* (`shared/src/games/crash.ts`); solo cambia la animación. Cada juego tiene sus propias rondas, con el mismo ciclo de vida que las carreras (4.3). En el código, Guacharasaurio se identifica como `dino-crash` y Despegue como `aviator`, pero esos nombres no aparecen en la interfaz. El personaje del Guacharasaurio mezcla una guacharaca con un dinosaurio.

- **Punto de impacto**: al abrir la ronda queda fijado por la semilla (5.2). Se sortea `r` en `[0, 1 000 000)` y el impacto es `floor(99 000 000 / (1 000 000 − r))` centésimas, acotado entre 1.00x y 20.00x. La probabilidad de que el impacto llegue a `x` es `0,99 / x`.
- **Curva**: tras el despegue, el multiplicador vale `floor(100 · e^(0,000115525 · ms))` centésimas. Si la ronda sigue en vuelo, alcanza 1,50× a los 3,51 s, 2× a los 6 s, 3× a los 9,51 s y el tope de 20× a los 25,93 s. El navegador anima con esa misma función, así que el servidor no envía un evento por cada tick.
- **Retirar**: es válido mientras el multiplicador no haya llegado al punto de impacto, comprobado con el reloj de PostgreSQL. El premio es `floor(apuesta · multiplicador)`, apuesta incluida. Con el tope de 20.00x se les paga 20.00x a todos los que siguen en vuelo.
- **Ventaja de la casa**: para cobrar en `x`, el impacto tiene que ser mayor que `x`, así que la ventaja efectiva es `1 − 0,99·x / (x + 0,01)`. Queda entre ~2 % (retirar en 1.00x) y 1 % exacto (esperar al tope): ~1,5 % en 2x y ~1,1 % en 10x. Alrededor del 2 % de las rondas terminan en 1.00x (impacto inmediato) y una de cada ~20 llega al tope.
- **Apuesta**: de 10 a 500 créditos, con `Idempotency-Key` como en el resto de los juegos.

---

## 5. Resultados verificables (*provably fair*)

Para demostrar que el servidor no manipula los resultados se usan dos variantes, porque los juegos individuales y la carrera compartida tienen necesidades distintas.

### 5.1 Juegos individuales (ruleta, blackjack, Cruza la Calle)

Cada jugador tiene un **par de semillas** activo:

1. El servidor genera un `server_seed` secreto y le muestra al jugador su **hash** (SHA-256) antes de que apueste.
2. El jugador puede elegir su propio `client_seed` (o se genera uno aleatorio).
3. Cada apuesta (en la ruleta, cada tirada, aunque tenga varias selecciones) usa un `nonce` que aumenta en 1. El resultado es `HMAC-SHA256(server_seed, client_seed:nonce)`.
4. Cuando el jugador **rota** su par de semillas, el servidor revela el `server_seed` anterior y crea uno nuevo.
5. El jugador puede comprobar que el hash coincide y recalcular cada apuesta hecha con ese par.

El `client_seed` impide que el servidor elija de antemano una semilla favorable para un jugador concreto, y el `nonce` hace que cada apuesta sea distinta sin cambiar de semilla.

En blackjack el `nonce` cuenta **zapatos**, no manos (4.4): todas las manos de un zapato comparten su `nonce`, y cada una dice en qué carta empieza (`card_offset`). Para verificar una mano se recalcula su zapato y se reparte desde ese desplazamiento. Para verificar que el servidor no se saltó cartas, las manos de un zapato, ordenadas por desplazamiento, empiezan en 0 y cada una empieza donde terminó la anterior, sin huecos; la carta de corte es fija y pública, así que el servidor tampoco elige cuándo barajar.

### 5.2 Carreras de animalitos (resultado compartido)

En una carrera hay **un solo resultado para todos**, así que no puede depender del `client_seed` de un jugador:

1. Al crear la ronda, el worker genera su `server_seed` y publica el hash en el evento `abierta`, **antes** de aceptar apuestas.
2. El resultado es `HMAC-SHA256(server_seed, round_id)`.
3. Al correr la carrera se revela el `server_seed`.

Como el hash se publicó antes de la primera apuesta, el servidor no puede cambiar la semilla después de ver dónde apostó la gente.

Guacharasaurio y Despegue (4.6) usan el mismo esquema: el `server_seed` de la ronda se revela con el evento de impacto, y el punto de impacto se recalcula a partir de `HMAC-SHA256(server_seed, round_id)`.

### 5.3 Verificador en el navegador

La pantalla **`/verify`** (enlace «Verificar» en la cabecera) comprueba un resultado sin pedirle al servidor que lo recalcule. El navegador hace dos cosas con las mismas funciones puras del paquete compartido (`shared/`) que usa el servidor:

1. Calcula el SHA-256 de la semilla revelada con `hashServerSeed` y lo compara con el hash publicado antes de la apuesta.
2. Recalcula el resultado (`roulette.resolve`, `chickenRoad.resolve`, `blackjack.resolve`, `resolveRace` o `resolveCrash`) y dice si coincide con el registrado.

Sirve para los seis juegos:

| Juego | Semilla | Qué pide la pantalla |
|---|---|---|
| Ruleta | Par del jugador (5.1) | `server_seed`, hash, `client_seed`, `nonce` y, si se quiere comparar, el número registrado. Desde el enlace también recalcula lo que pagó cada selección de la tirada. |
| Cruza la Calle | Par del jugador | Lo anterior, el estado de la partida (perdida, retirada o en la meta) y los carriles cruzados. |
| Blackjack | Par del jugador (el `nonce` es el del zapato) | Lo anterior, la posición de la mano en el zapato (`card_offset`) y las acciones en orden (pedir, plantarse, doblar, separar). Compara cada carta de las manos y de la banca. |
| Carreras | Semilla de la ronda (5.2) | Solo el id de la ronda: la pantalla pide la ronda resuelta, que ya trae la semilla revelada, el hash y el orden de llegada. |
| Guacharasaurio y Despegue | Semilla de la ronda | Solo el id de la ronda, que se busca entre las últimas 50 rondas del juego. Si es más antigua, se pegan la semilla y el hash. |

**Cómo se usa.** Cada bloque de equidad de los juegos tiene un enlace **Verificar** que abre `/verify` con los datos ya puestos en la URL, así que no hay que copiar nada a mano. En los juegos del par, el `server_seed` se conoce solo al rotar el par:

```text
Billetera → Par de semillas
  Hash de la semilla del servidor   3f2a…c91e
  Semilla del cliente               mi-semilla
  Próximo nonce                     12
  [Cambiar semilla]  [Rotar semillas]

Rotar semillas → Última semilla revelada
  Semilla del servidor   9b41…07d2
  Hash publicado         3f2a…c91e
```

El navegador guarda los pares revelados, de modo que al abrir el enlace «Verificar» de una apuesta de ese par la semilla se completa sola. Si el par sigue activo, la pantalla lo avisa y muestra el mismo panel para rotarlo ahí mismo. El resultado se ve así:

```text
Resultado de la verificación
  Coincide: el resultado es exactamente el que dictan las semillas.
  Hash de la semilla del servidor   Coincide: SHA-256 de la semilla revelada es el hash publicado.
  Resultado                         Coincide con el registrado.
  Número recalculado                8 (negro)
  Número registrado                 8 (negro)
```

Con un solo carácter distinto en la semilla, el hash deja de coincidir y la pantalla responde «No coincide.». En la ruleta se verifica la tirada completa: un único número decide todas sus selecciones. En blackjack el historial guarda las cartas y no las decisiones; el enlace reconstruye las acciones a partir de las cartas (cada carta extra es un «pedir», o el «doblar» si la mano dobló) y la verificación confirma que esas cartas salen del zapato comprometido en esa posición.

---

## 6. Qué es stateful y qué no

| Componente | ¿Tiene estado? | Detalle |
|---|---|---|
| Frontend | No | Archivos estáticos. |
| Backend (API) | **No de negocio** | Todas las instancias son intercambiables. Solo mantiene conexiones SSE abiertas, que se pueden perder sin consecuencias porque el cliente reconecta y recupera el estado por REST. |
| Worker | No | El estado de cada ronda está en la base de datos. |
| PostgreSQL | **Sí** | Fuente de verdad del dinero y de todo el estado de juego. Es el principal cuello de botella al crecer. |
| Redis | **Sí (efímero)** | Pub/sub de los eventos en vivo, la caché de historiales de rondas (6.1) y los contadores del límite de tasa (§8). Todo se puede reconstruir o perder sin perder dinero. |

### Comportamiento ante fallos

| Si falla... | Qué ocurre |
|---|---|
| **Redis** | El límite de tasa deja pasar las peticiones y registra un aviso. Ruleta sigue funcionando (solo usa PostgreSQL). Blackjack y Cruza la Calle siguen igual, porque sus partidas viven en PostgreSQL. Animalitos, Guacharasaurio y Despegue pausan la apertura de nuevas rondas porque no hay difusión en vivo; las apuestas ya hechas se liquidan igual. Los historiales se leen directamente de PostgreSQL (6.1). No se pierde dinero. |
| **PostgreSQL** | El sistema **no acepta apuestas** (falla cerrado). Es preferible detener el juego que arriesgar la consistencia del dinero. |
| **Una instancia del backend** | El balanceador envía las peticiones a otra instancia. Los clientes con SSE abierto en la instancia caída reconectan por sí mismos a otra y piden el estado actual por REST. |
| **El worker a medias** | Al reiniciar retoma las rondas no liquidadas; la idempotencia evita pagos dobles. |
| **La conexión del jugador** | El cliente SSE (basado en `fetch`) reconecta por sí mismo con espera creciente y vuelve a pedir el estado actual por REST; si aun así se pierde un evento, una consulta de respaldo a `GET /races/current` lo recupera. Si estaba en una mano de blackjack, la retoma desde el estado guardado. |

### 6.1 Qué se cachea

La caché usa el patrón *cache-aside* sobre el mismo Valkey (Redis) del pub/sub: la API busca la clave; si no está, lee PostgreSQL, guarda la respuesta como JSON con un TTL y la devuelve. El módulo está en [`backend/platform/cache.ts`](backend/platform/cache.ts).

| Lectura | Clave | TTL | Invalidación |
|---|---|---|---|
| `GET /games/crash/:game/rounds` (historial de Guacharasaurio o Despegue) | `cache:crash:rounds:<juego>` | 30 s | El worker borra la clave al terminar cada transacción que resuelve o liquida una ronda de ese juego, antes de publicar el evento. |
| `GET /races/rounds/:roundId` (una ronda de carreras) | `cache:races:round:<id>` | 1 h | No hace falta: solo se guarda la ronda ya liquidada (`settled`), que no vuelve a cambiar. |

- **Una clave por juego.** El historial guarda las últimas 50 rondas (el máximo que acepta la API) y cada `limit` se sirve recortando esa lista. Así el worker borra una sola clave conocida y no tiene que buscar una clave por cada límite.
- **Qué se guarda y qué no.** Solo datos públicos y compartidos por todos los jugadores: rondas terminadas, con su semilla ya revelada. Nunca se guardan saldos, apuestas en curso ni datos de un jugador: `GET /races/current` y `GET /games/crash/:game/current` llevan `myBet` y se leen siempre de PostgreSQL. Una ronda de carreras que aún no está liquidada, o que no existe, tampoco se guarda.
- **Por qué estos datos.** El historial lo piden todos los jugadores de un juego al entrar y otra vez al terminar cada ronda, y la respuesta es la misma para todos. Una ronda liquidada se consulta al revisar o verificar un resultado y ya no cambia. Las dos son lecturas repetidas que no mueven dinero.
- **Falla abierta.** Si Valkey da error o tarda más de 100 ms, la API lee de PostgreSQL, deja un aviso (`warn`) en el log y responde normalmente: la caché nunca hace fallar una petición. Si al leer la clave el valor ya no coincide con el esquema de la respuesta (por ejemplo, tras un despliegue que cambió su forma), se descarta y se vuelve a cargar. Los aciertos y fallos (`cache hit`, `cache miss`) se registran en nivel `debug` con la clave.
- **Beneficios.** Quita de PostgreSQL, el principal cuello de botella (sección 10), las consultas que se repiten al mismo tiempo con muchos jugadores conectados: tras cada liquidación todos piden el mismo historial, y solo el primero lo lee de la base de datos.
- **Límites.** La consistencia del historial es eventual: si el borrado del worker falla, el historial puede quedar atrasado hasta 30 s (el TTL). Un lector que cargó la lista justo antes de la liquidación puede volver a guardarla después del borrado; el TTL también acota ese caso. Valkey no persiste estos datos, así que tras levantar el entorno (`up`) la caché empieza vacía y las primeras lecturas van a PostgreSQL.

---

## 7. Solución inicial en la nube (AWS)

La solución se despliega en **AWS**, con una regla de diseño: **evitar vendor lock-in**. Para lograrlo, el código de la aplicación solo depende de tecnologías estándar y portables (contenedores Docker, PostgreSQL, Redis, variables de entorno). Los servicios de AWS son la forma de *alojar* esas piezas, no parte de la lógica.

| Componente | Servicio AWS (inicial) | Equivalente portable |
|---|---|---|
| Frontend (estáticos) | S3 + CloudFront | Vercel, Netlify, cualquier CDN |
| Backend y worker (contenedores) | ECS Fargate | Render, cualquier host de contenedores |
| Balanceador | Application Load Balancer (soporta conexiones SSE de larga duración) | El balanceador del host elegido |
| Registro de imágenes | ECR | Docker Hub, GHCR |
| Base de datos | Supabase Free (PostgreSQL sobre TLS) | RDS PostgreSQL, Neon u otro PostgreSQL administrado |
| Caché / estado efímero / pub/sub | ElastiCache Serverless para Valkey | Upstash u otro Redis administrado |
| Secretos | SSM Parameter Store | Inyectados como variables de entorno |
| Logs y métricas | CloudWatch | Cualquier agregador de logs |
| CI/CD | GitHub Actions | — |
| Infraestructura como código | Terraform | — |

Por qué esto limita el lock-in: la aplicación recibe su configuración y secretos únicamente por **variables de entorno**, se conecta a la base y al caché por **URLs estándar**, y corre en una **imagen Docker** que funciona igual en cualquier proveedor. Migrar implicaría cambiar la infraestructura (Terraform), no el código. La columna "equivalente portable" es, además, el plan B si los costos de AWS se salen de control.

### Diagrama de despliegue

El diagrama muestra el entorno de Ohio (`us-east-2`) tal como lo describen Terraform en [`infra/`](infra/README.md) y la [guía de despliegue](infra/README.md#preparación). Supabase, los parámetros de SSM, el rol de GitHub Actions y el bucket del estado de Terraform se preparan fuera de Terraform. Los recursos del recuadro superior se conservan entre sesiones. Los del recuadro inferior los crea la operación `up` (o `deploy`) y los elimina `down`.

```mermaid
flowchart LR
    NAV([Navegador]) -->|HTTPS| CF

    subgraph KEEP["Se conserva entre sesiones"]
        CF[CloudFront]
        S3[("S3: frontend estático")]
        ECR[("ECR: imágenes ARM64")]
        SSM["SSM Parameter Store:<br/>database-url y jwt-secret"]
    end

    subgraph RUN["Se crea con up y se elimina con down"]
        ALB["Application Load Balancer<br/>solo admite la red de CloudFront"]
        API["ECS Fargate: api"]
        WRK["ECS Fargate: worker"]
        VK[("ElastiCache Serverless<br/>para Valkey")]
        LOGS["CloudWatch Logs<br/>/ecs/casino-cloud, 7 días"]
    end

    SUPA[("Supabase Free:<br/>PostgreSQL")]
    GHA["GitHub Actions<br/>aws-runtime.yml"]

    CF -->|"estáticos"| S3
    CF -->|"/api/* y /health por HTTP"| ALB
    ALB --> API
    API -->|TLS| SUPA
    WRK -->|TLS| SUPA
    API -->|TLS| VK
    WRK -->|TLS| VK
    SSM -.->|"secretos al arrancar"| API
    SSM -.-> WRK
    ECR -.->|imagen| API
    ECR -.-> WRK
    API -.->|logs| LOGS
    WRK -.-> LOGS
    GHA -->|"OIDC, sin llaves:<br/>deploy, up y down"| KEEP
    GHA --> RUN
```

- **CloudFront** sirve el portal desde un bucket S3 privado y reenvía `/api/*` y `/health` al ALB sin caché. Esa ruta hacia la API solo existe mientras el entorno está encendido.
- **ECS Fargate** ejecuta la misma imagen con tres definiciones de tarea: los servicios `api` y `worker`, y `migration`, una tarea única que aplica las migraciones durante `deploy`. Cada servicio arranca con una tarea; la API puede escalar a dos según su uso medio de CPU ([`infra/modules/runtime/ecs.tf`](infra/modules/runtime/ecs.tf)).
- **Supabase** queda fuera de AWS y conserva los datos. La conexión usa TLS con verificación de la CA (`sslmode=verify-full`).
- **SSM Parameter Store** guarda `DATABASE_URL` y `JWT_SECRET`. ECS los inyecta como variables de entorno al arrancar cada tarea. Los parámetros se crean a mano y Terraform solo conoce sus nombres.
- **GitHub Actions** asume un rol de AWS por OIDC, sin llaves guardadas en el repositorio. El estado de Terraform vive en un bucket S3 aparte, que tampoco se elimina.
- El grupo de logs de CloudWatch forma parte de los recursos temporales: `down` lo elimina junto con los logs de la sesión.

### 7.1 Control de costos

El entorno de AWS se enciende para las sesiones de desarrollo, pruebas y evaluación. Fargate, el ALB, las IPv4 públicas y ElastiCache consumen créditos mientras están activos, incluso sin jugadores.

- Configurar una alerta de gasto real en **AWS Budgets al 50 %** del presupuesto antes del primer encendido. Para operar desde el equipo local se usa el perfil AWS CLI `yelou`.
- Empezar con una tarea Fargate por rol. La API se puede autoescalar y el worker mantiene una réplica. El ALB público requiere subredes en dos zonas de disponibilidad.
- Apagar los servicios ECS y retirar el ALB y ElastiCache al terminar cada sesión. PostgreSQL, el estado de Terraform, el frontend en CloudFront y las versiones en ECR quedan disponibles para el próximo encendido. El almacenamiento persistente puede seguir generando cargos.
- Revisar el saldo de créditos y medir el consumo real de las sesiones para el informe técnico.

El [issue #13](https://github.com/sebaveaa/casino-simulator/issues/13) registra los criterios del primer despliegue público y del encendido bajo demanda.

Para la evaluación, ejecuta **AWS runtime → `up`** desde `main` en GitHub Actions. Abre el [portal de Casino Cloud](https://d14ulqzswcq7hi.cloudfront.net/) al terminar y verifica `/health`. Cierra la sesión con **`down`**. La [guía de despliegue](infra/README.md) cubre la operación desde GitHub y Bash, la verificación y la recuperación ante fallos.

### 7.2 Respaldo y recuperación de la base de datos

PostgreSQL vive en Supabase Free, y ese plan tiene dos límites que afectan al proyecto:

- **No hay respaldos automáticos.** Supabase solo respalda a diario los planes de pago y [recomienda](https://supabase.com/docs/guides/platform/backups) que los proyectos gratuitos exporten sus datos con regularidad y guarden la copia fuera de Supabase.
- **El proyecto se pausa** si durante siete días recibe poca actividad en la base de datos ([Supabase: pausa de proyectos](https://supabase.com/docs/guides/platform/pausing)). Con la base pausada, `/health` informa PostgreSQL como caído y la API no acepta apuestas.

**Respaldo.** Antes de cada evaluación y después de cada sesión con datos que convenga conservar, un integrante con acceso a la base exporta el esquema `public`, donde viven todas las tablas del casino, con la URL del pooler de sesión, la misma que guarda `/casino-cloud/database-url`. Esa URL apunta `sslrootcert` a `/app/certs/`, una ruta que solo existe dentro de la imagen; fuera de ella, sustituye ese valor por la ruta local del certificado, `infra/certs/supabase-prod-ca.crt`. La URL se escribe sin eco en una variable de entorno, para que no quede en el historial del shell ni en el repositorio, y el archivo se guarda fuera del repositorio. Usa un `pg_dump` de la misma versión mayor que el PostgreSQL de Supabase, o una más reciente.

```bash
read -rsp 'URL de la base: ' SUPABASE_DB_URL && export SUPABASE_DB_URL
pg_dump "$SUPABASE_DB_URL" --schema=public --no-owner --no-privileges --format=custom \
  --file="casino-$(date +%Y%m%d).dump"
```

**Recuperación.**

1. Si el proyecto está pausado, abre el panel de Supabase, elige la organización y el proyecto, y pulsa **Resume project**. El proyecto vuelve con sus datos y su configuración; Supabase permite reanudarlo hasta un año después de la pausa. Luego ejecuta `up` y confirma que `/health` responde `200`.
2. Si los datos se perdieron, restaura el último respaldo en una base vacía con `pg_restore --no-owner --dbname="$SUPABASE_DB_URL" casino-AAAAMMDD.dump`. El esquema `public` ya existe en una base nueva de Supabase, así que `pg_restore` informa un error al recrearlo que se puede ignorar. Si la base es de un proyecto nuevo, actualiza también el parámetro `/casino-cloud/database-url` en SSM antes del siguiente `up`. El respaldo incluye la tabla de migraciones, así que `deploy` solo aplica las migraciones posteriores. Los movimientos posteriores al respaldo se pierden: por eso conviene respaldar al cerrar cada sesión.

### Flujo de despliegue (CI/CD)

CI se ejecuta solo en los pull requests. Para publicar una versión, inicia **AWS runtime → `deploy`** desde `main`. GitHub Actions ejecuta los pasos del diagrama.

```mermaid
flowchart LR
    CI[Dispatch manual<br/>lint, typecheck y tests] --> IMG[Imagen versionada en ECR]
    IMG --> DB[Tarea ECS de migración]
    DB --> DEP[API y worker<br/>mismo digest]
    DEP --> CHECK[Frontend publicado<br/>y prueba de humo]
```

---

## 8. Seguridad (medidas mínimas)

**Implementado:**

- **Transporte.** HTTPS entre el navegador y CloudFront: redirige a HTTPS las peticiones HTTP al portal y solo acepta HTTPS en la API. El grupo de seguridad del ALB solo admite tráfico desde la red de CloudFront (lista de prefijos administrada por AWS). En AWS, las conexiones a PostgreSQL (`sslmode=verify-full`) y a Valkey (`rediss://`) usan TLS; en Docker Compose local van sin TLS dentro de la red de los contenedores.
- **Contraseñas** con hash bcrypt (`bcryptjs`, costo 10), nunca en texto plano.
- **Autenticación** con JWT firmados con HS256 (`jose`) y con vencimiento; la autorización vive en el backend. Los endpoints del backoffice, además del rol del token, consultan en PostgreSQL el rol vigente en cada solicitud, así que revocar el acceso surte efecto aunque el token no haya vencido.
- El canal SSE exige autenticación igual que la API; un jugador solo recibe eventos públicos de la ronda, nunca datos de otros jugadores. Cada proceso de la API mantiene dos contadores SSE en memoria: cada usuario puede abrir hasta tres conexiones de Carreras y hasta tres de Crash por proceso.
- **CORS** limitado a la lista de orígenes de `ALLOWED_ORIGINS`; en AWS, la URL de CloudFront.
- **Secretos fuera del repositorio:** la aplicación los recibe como variables de entorno; en AWS, ECS los lee de SSM Parameter Store al arrancar cada tarea. El repo incluye `.env.example` sin valores reales.
- **Despliegue sin llaves:** GitHub Actions asume un rol de AWS por OIDC.
- **Límite de tasa** con ventanas fijas de un minuto en Redis (Valkey), compartidas por todas las instancias de la API ([`backend/platform/rate-limit.ts`](backend/platform/rate-limit.ts)): registro e inicio de sesión cuentan por IP, cada uno por separado; las apuestas y los inicios de partida (ruleta, carreras, Guacharasaurio, Despegue, Cruza la Calle y Blackjack) cuentan por usuario, sumando todos los juegos. Por defecto, 20 registros y 20 inicios de sesión por IP y 60 apuestas por usuario cada minuto (§13). Al superarlo, la API responde `429` con el código `too_many_requests` y la cabecera `Retry-After` antes de tocar la base de datos, así que no se mueve dinero.
- **Falla abierto:** si Redis falla o tarda más de 100 ms, la petición sigue y la API registra un aviso. El límite es estado efímero (§6): protege de abusos, pero no debe detener el casino; el dinero sigue protegido por PostgreSQL, la idempotencia y la validación.
- **IP real detrás de los proxies.** En AWS, CloudFront agrega la IP del navegador a `X-Forwarded-For` y el ALB agrega la de CloudFront. Con `TRUST_PROXY_HOPS=2`, la API toma la dirección a dos saltos desde la derecha de esa cabecera: lo que el cliente escriba más a la izquierda no cambia el contador. En local vale `0` y se ignora la cabecera.
- Validación estricta de entradas en la API (esquemas Zod).
- El cliente nunca decide resultados ni saldos.

**Pendiente:**

- El tramo entre CloudFront y el ALB usa HTTP porque el proyecto no tiene dominio propio. Para habilitar HTTPS ahí hacen falta un dominio de origen y su certificado regional de ACM ([guía de despliegue](infra/README.md#estado-del-entorno)).

## 9. Observabilidad

**Implementado:**

- **Logs estructurados.** La API escribe logs JSON con pino, y Fastify agrega a cada línea de una petición su identificador (`reqId`). El worker escribe por consola líneas de texto plano. En AWS, ECS envía la salida de ambos procesos y de la migración a CloudWatch Logs (`/ecs/casino-cloud`), con retención de 7 días; `down` elimina el grupo de logs (§7).
- **Endpoint de salud** (`/health`), que comprueba PostgreSQL y Redis: responde `200` si ambos están sanos y `503` si alguno falla. El ALB lo usa para el chequeo de salud de la API.
- **Monitoreo en el backoffice** (`/admin`, roles `operator` y `admin`): apuestas aceptadas en los últimos cinco minutos y rondas compartidas cerradas o resueltas que esperan liquidación, con las atrasadas marcadas ([`docs/backoffice.md`](docs/backoffice.md)).
- **Conciliación a mano:** [`load/reconcile.sql`](load/reconcile.sql) confirma que cada transacción suma cero, que cada saldo coincide con sus asientos, que la suma de todos los saldos es cero y que no hay pagos duplicados. Se ejecuta después de una prueba de carga ([`load/README.md`](load/README.md#conciliar-después-de-la-corrida)).
- **Alarmas de errores en AWS** (`infra/modules/runtime/alarms.tf`). Cuatro alarmas de CloudWatch avisan por correo, a través de un tópico SNS, cuando la API falla:
  - `casino-cloud-api-5xx`: 5 o más respuestas 5xx de la API en 5 minutos, según el balanceador. Una sola puede ser un tropiezo mientras se reemplaza una tarea; cinco ya son un patrón con el tráfico de un curso.
  - `casino-cloud-lb-5xx`: 5 o más respuestas 5xx que da el propio balanceador en 5 minutos (502, 503 o 504: ninguna tarea sana de la API o una que no respondió a tiempo). Si no queda ninguna tarea, la alarma de tareas no sanas no se activa, porque no hay tareas que contar; esta sí.
  - `casino-cloud-api-unhealthy`: el balanceador ve una tarea de la API no sana durante 5 minutos seguidos. ECS reemplaza sola la tarea que falla, y la nueva tarda uno o dos minutos en arrancar y pasar sus chequeos; si sigue así cinco minutos, el reemplazo también está fallando.
  - `casino-cloud-api-error-logs`: 1 o más líneas de log de la API con nivel 50 o más (error o fatal de pino) en 5 minutos. Con pino, la API solo registra errores por fallos no manejados en una petición o por problemas con PostgreSQL o Redis, que no ocurren en el juego normal. Los fallos al arrancar o apagar la API, el worker y la migración escriben texto plano con `console.error`, y esta alarma no los cuenta.

  Los umbrales son variables del módulo con esos valores por defecto. El aviso llega a la misma dirección del presupuesto (`budget_email`, que se configura fuera del repositorio como `TF_VAR_budget_email` o el secreto `AWS_BUDGET_EMAIL`). AWS envía un correo de confirmación por cada suscripción nueva, y los avisos llegan solo después de confirmarla. Sin `budget_email`, las alarmas se ven en la consola de CloudWatch pero no avisan a nadie. Las alarmas, el tópico y el filtro de logs existen solo con los servicios encendidos: `up` los crea y `down` los borra, así que el entorno apagado no paga por ellos. Por eso cada `up`, y cada `deploy` con el entorno apagado, pide confirmar la suscripción otra vez.

**Planificado:**

- Métricas de latencia, tasa de errores, apuestas por minuto, **conexiones SSE activas** y duración de la liquidación de cada ronda.
- Conciliación periódica y automática del ledger.

## 10. Escalabilidad (análisis inicial)

- **Backend:** sin estado de negocio, escala horizontalmente agregando instancias detrás del balanceador. Redis pub/sub permite que cualquier instancia entregue los eventos a sus clientes.
- **Cuello de botella principal:** escrituras en PostgreSQL, sobre todo en el pico de apuestas antes del cierre y en la liquidación masiva de una carrera.
- **Segundo punto de presión:** el número de conexiones SSE abiertas por instancia (memoria y descriptores de archivo). ECS escala la API según su utilización media de CPU. Las conexiones SSE son una señal adicional para evaluar cuándo ajustar esa política.
- **Estrategias:** índices adecuados, liquidación por lotes y caché en Redis de los historiales de rondas, que ya está implementada (sección 6.1). Las réplicas de lectura para historiales siguen previstas.
- **Validación:** la [prueba de carga con k6](load/README.md#carreras-con-sse) conecta jugadores por SSE a una misma carrera y comprueba al final que sus apuestas se liquidaron y que el ledger cuadra exactamente.

---

## 11. Stack tecnológico

| Área | Decisión | Justificación |
|---|---|---|
| Lenguaje | **TypeScript** en frontend y backend | Un solo lenguaje para todo el equipo; tipos compartidos entre cliente y servidor; el verificador *provably fair* reutiliza el código del servidor. |
| Backend | Node.js + **Fastify** | Ligero, rápido y con buen soporte de SSE y validación por esquemas. |
| Validación | **Zod** | Esquemas compartidos entre frontend y backend. |
| Acceso a datos | **Kysely** (SQL tipado) sobre `pg` | Control explícito de `BEGIN`, `COMMIT` y `SELECT ... FOR UPDATE`, que un ORM tiende a ocultar. |
| Frontend | **React + Vite** | Se compila a archivos estáticos para S3/CloudFront. |
| Renderizado de juegos | **PixiJS v8** para la ruleta y la carrera; **DOM + CSS / SVG** para blackjack y minijuegos | Los juegos no necesitan física ni un motor completo: el servidor decide y el cliente solo anima. PixiJS es solo un renderizador 2D, ligero y fácil de integrar con React. |
| Tiempo real | **SSE** + Redis pub/sub | Ver sección 2.5. |
| Base de datos | PostgreSQL | Transacciones ACID para el dinero. |
| Caché / estado efímero | Redis | Ver sección 6. |
| Contenedores | Docker | — |
| CI/CD | GitHub Actions | — |
| IaC | Terraform | — |
| Pruebas de carga | k6 | Soporta SSE y escenarios con muchos usuarios virtuales. |

---

## 12. Estructura del repositorio

```
/
├── frontend/            # React + Vite + PixiJS
├── shared/              # Tipos, esquemas Zod, apiPaths y lógica pura de juegos
├── backend/
│   ├── auth/            # Registro, login, JWT y guardas de rol
│   ├── backoffice/      # Panel /admin: resultados, movimientos y monitoreo
│   ├── db/              # Esquema Kysely y migraciones explícitas
│   ├── games/           # roulette, races, blackjack, chicken-road y crash
│   ├── payments/        # Adaptador de pagos (simulado)
│   ├── platform/        # Arranque Fastify, config, errores, PostgreSQL y Redis
│   ├── realtime/        # Conexiones SSE y suscripción a Redis (races y crash)
│   ├── rng/             # Provably fair (pares de semillas)
│   ├── wallet/          # Ledger, saldos, idempotencia
│   └── worker/          # Ciclo de vida y liquidación de rondas (races y crash)
├── docs/                # Arquitectura viva, especificaciones y entregables
├── load/                # Scripts k6 (pruebas de carga)
├── odd/tasks/           # Bitácora y archivos de tareas
├── .github/workflows/   # Pipelines de CI/CD
├── Dockerfile
├── docker-compose.yml
├── .env.example
└── README.md
```

La carpeta [`infra/`](infra/README.md) contiene la configuración de Terraform para AWS. El entorno local se ejecuta con Docker Compose.

El backend y el portal se empaquetan en imágenes Docker (`Dockerfile` y `frontend/Dockerfile`). Con `docker compose up -d --build` se levanta todo el sistema en contenedores: PostgreSQL, Redis, las migraciones (`migrate`, que corre una vez y termina), la API (`app`), el `worker` y el portal (`web`). `docker compose ps` muestra `healthy` en cada servicio cuando todo está encendido; el portal queda en http://localhost:8080 y la API en http://localhost:3000.

Para desarrollar es posible usar la interfaz fuera de Compose: `docker compose up -d --build app` levanta la API y sus dependencias, y luego `VITE_API_URL=http://localhost:3000 npm run dev -w frontend` sirve el portal en http://127.0.0.1:5173. Para ejecutar también el backend desde el código fuente (`npm run dev -w backend`), se inicia solo `docker compose up -d postgres redis`, se corre `npm run migrate` y, si el contenedor `app` está activo, se detiene antes con `docker compose stop app`, porque ambos usan el puerto 3000.

---

## 13. Variables de entorno

Las credenciales reales **nunca** se suben al repositorio. Ver `.env.example`.

| Variable | Descripción |
|---|---|
| `DATABASE_URL` | Cadena de conexión a PostgreSQL |
| `REDIS_URL` | Cadena de conexión a Redis |
| `JWT_SECRET` | Clave para firmar tokens de sesión |
| `APP_ENV` | `development` o `production` |
| `PORT` | Puerto del backend dentro del contenedor |
| `ALLOWED_ORIGINS` | Orígenes permitidos para el frontend (CORS) |
| `PROCESS_ROLE` | `api` o `worker`: la misma imagen Docker arranca uno u otro proceso |
| `RACE_BETTING_WINDOW_SECONDS` | Segundos que una ronda de carreras acepta apuestas (por defecto 30) |
| `RACE_DURATION_SECONDS` | Segundos que dura la animación de la carrera; el worker liquida la ronda cuando pasan desde el resultado (por defecto 10) |
| `RACE_INTERMISSION_SECONDS` | Segundos entre la liquidación de una ronda y la apertura de la siguiente; 0 abre la siguiente de inmediato (por defecto 8) |
| `RACE_MIN_STAKE` | Apuesta mínima por ronda, en unidades menores (100 por crédito; por defecto 100 = 1 crédito) |
| `RACE_MAX_STAKE` | Apuesta máxima por ronda, en unidades menores (por defecto 100000 = 1000 créditos); no puede ser menor que la mínima |
| `TRUST_PROXY_HOPS` | Proxies de confianza delante de la API para leer la IP del cliente en `X-Forwarded-For` (por defecto 0; en AWS, 2: CloudFront y el ALB) |
| `RATE_LIMIT_AUTH_PER_MINUTE` | Registros, y por separado inicios de sesión, que una IP puede hacer por minuto (por defecto 20) |
| `RATE_LIMIT_BETS_PER_MINUTE` | Apuestas e inicios de partida que un usuario puede hacer por minuto, sumando todos los juegos (por defecto 60) |

---

## 14. Plan por etapas

| Etapa | Entregable | Estado en `main` |
|---|---|---|
| **1.er corte** (28–30 oct) | Autenticación, wallet/ledger (con cuentas de emisión y casa) y ruleta con *provably fair* funcionando de frontend a API a base de datos. Backend en Docker, primer despliegue público, alertas de presupuesto, diagrama inicial y README. | **Hecho.** Auth con JWT, ledger de doble entrada con emisión y casa, ruleta con varias selecciones por tirada y verificación, backend y portal en Docker Compose, despliegue en AWS con Terraform (§7) y presupuesto mensual con alerta al 50 %, que Terraform crea cuando se configura el correo de aviso. El issue #13, aún abierto, registra los criterios del despliegue público. |
| **2.º corte** (9–11 dic) | Animalitos completo: worker, Redis, SSE con pub/sub y verificador en el navegador. CI/CD, secretos gestionados, logs y monitoreo, medidas de seguridad y análisis de escalabilidad. Minijuegos (*reemplazaron a tragamonedas*, §1). | **Hecho:** Animalitos con worker, Valkey, SSE con pub/sub y verificador en el navegador (`/verify`, §5.3) con su enlace desde cada juego; CI en cada pull request y despliegue por GitHub Actions con OIDC; secretos en SSM; logs en CloudWatch, `/health` y monitoreo en el backoffice (§9); seguridad con límite de tasa (§8); caché de historiales en Valkey (§6.1); autoescalado de la API por CPU (§10); Cruza la Calle, Guacharasaurio y Despegue. **Pendiente:** métricas (§9). Las alarmas de errores (§9) están en Terraform y se crean con el próximo `up`. |
| **Entrega final** (15–16 dic) | Informe técnico, prueba de carga sobre una carrera, demostración en vivo y defensa. Blackjack solo si el resto está terminado y probado. | **Hecho por adelantado:** Blackjack con zapato continuo y separación de pares, y la prueba de carga de una carrera con conciliación del ledger en local ([`load/`](load/README.md)). **Pendiente:** reintento auditado de la liquidación (#88), pulido visual de los minijuegos (#100), informe técnico, demostración y defensa. |

---

## 15. Equipo

Cada integrante es **dueño** de al menos un módulo: lo implementa, lo documenta y responde por él en la defensa. Todos deben poder explicar el ledger y el flujo de una apuesta. [`.github/CODEOWNERS`](.github/CODEOWNERS) asigna a cada dueño la revisión de sus carpetas.

| Integrante | Usuario | Módulos |
|---|---|---|
| Sebastián Vera | `sebaveaa` | Infraestructura, CI/CD, auth, wallet/ledger, RNG, ruleta y backoffice |
| Santiago de Andrade | `PySanti` | Carreras de animalitos, worker y tiempo real |
| Claudia López | `ClaudiaLopezp` | Guacharasaurio y Despegue (motor Crash) |
| Juan Sebastián Zamora | `jszamora12` | Blackjack |
| Juan Quintana | `juandquintanab` | Minijuegos y Cruza la Calle, caché y límite de tasa |

*Proyecto Integrador · Computación en la Nube (INFO-02028) · Facultad de Ingeniería, UCAB · Prof. Jorge Rojas · Semestre sep 2026 – ene 2027*

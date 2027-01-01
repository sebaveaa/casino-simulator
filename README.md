# 🎰 Casino Cloud

Plataforma web de casino **nativa de la nube** construida en TypeScript con ledger de doble entrada en PostgreSQL, eventos en tiempo real con SSE + Redis Pub/Sub, juegos *provably fair* verificables en el navegador e infraestructura bajo demanda en AWS con Terraform.

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![React 19](https://img.shields.io/badge/React_19-61DAFB?style=flat-square&logo=react&logoColor=141414)
![Fastify](https://img.shields.io/badge/Fastify-141414?style=flat-square&logo=fastify&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-DC382D?style=flat-square&logo=redis&logoColor=white)
![Terraform](https://img.shields.io/badge/Terraform-844FBA?style=flat-square&logo=terraform&logoColor=white)
![AWS](https://img.shields.io/badge/AWS-232F3E?style=flat-square&logo=amazonaws&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-6E9F18?style=flat-square&logo=vitest&logoColor=white)
![k6](https://img.shields.io/badge/k6-7D64FF?style=flat-square&logo=k6&logoColor=white)

> **Nota:** proyecto académico con **créditos ficticios** (cero dinero real ni criptomonedas). La arquitectura cloud y las garantías de consistencia son el producto principal; los juegos son el pretexto.

---

## Vista previa

![Portada de Casino Cloud con fichas apiladas y acceso demo](docs/assets/lobby.png)

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/assets/blackjack.png" alt="Mesa de Blackjack con cartas repartidas y zapato continuo" /><br />
      <sub><strong>Blackjack</strong> · zapato continuo y split/doblar</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/assets/minigames.png" alt="Catálogo de minijuegos: Cruza la Calle, Guacharasaurio y Despegue" /><br />
      <sub><strong>Minijuegos</strong> · pasos + Crash en tiempo real</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/assets/backoffice.png" alt="Panel de operaciones con gráfico acumulado horario y balance diario" /><br />
      <sub><strong>Backoffice (/admin)</strong> · P&amp;L horario y monitoreo</sub>
    </td>
  </tr>
</table>

---

## Destacados de ingeniería

- **Ledger de doble entrada *append-only*:** cada movimiento crea asientos que suman cero, protegidos por triggers en PostgreSQL que rechazan `UPDATE`/`DELETE` y transacciones desbalanceadas. Toda apuesta corre en un solo `BEGIN … COMMIT` con bloqueo por fila (`SELECT … FOR UPDATE`), dinero entero (`BigInt` en el backend, strings en la API) e idempotencia mediante `Idempotency-Key`.
- **Tiempo real escalable horizontalmente:** un worker dedicado controla el ciclo de vida y la liquidación de rondas compartidas (Carreras y Crash) publicando eventos en Redis Pub/Sub (`races` y `crash`). Cada instancia de la API reenvía los eventos por **Server-Sent Events (SSE)** y el cliente se reconecta y resincroniza por REST con `fetch` + `Bearer`.
- ***Provably Fair* compartido en navegador:** las reglas puras (`resolve`, `resolveRace`, `resolveCrash`, `shuffleShoe`) viven en [`shared/`](shared/src/index.ts). El servidor y el verificador interactivo `/verify` ejecutan exactamente el mismo código con Web Crypto (`HMAC-SHA256` y `SHA-256`).
- **AWS *on-demand* con bajo *vendor lock-in*:** contenedores portables, variables de entorno y URLs estándar sobre **ECS Fargate**, **ALB**, **ElastiCache Serverless (Valkey)**, **S3 + CloudFront**, **SSM Parameter Store** y **Supabase (PostgreSQL TLS)**. Todo gestionado con Terraform y GitHub Actions OIDC (`up` / `deploy` / `down`) para controlar costos.
- **Pruebas reales y conciliación:** CI ejecuta Biome, TypeScript, migraciones y pruebas de integración reales contra PostgreSQL y Redis; además, [`load/`](load/README.md) incluye pruebas de carga con **k6 + xk6-sse** y conciliación SQL a suma cero (`load/reconcile.sql`).

---

## Arquitectura de un vistazo

```mermaid
flowchart LR
    U[Navegador] -->|HTTPS| FE[Frontend<br/>React 19 + PixiJS]
    FE -->|REST + Idempotency-Key| API[API Fastify<br/>N réplicas stateless]
    RT[SSE Stream] -.->|eventos en vivo| FE

    subgraph BE[Contenedor Backend · PROCESS_ROLE=api]
        API --> AUTH[Auth / JWT]
        API --> GAM[Juegos + RNG]
        API --> BO[Backoffice /admin]
        GAM --> WAL[Wallet / Ledger]
        AUTH --> WAL
        RT
    end

    W[Worker<br/>PROCESS_ROLE=worker] --> PG[(PostgreSQL<br/>fuente de verdad)]
    W -->|PUBLISH| RD[(Redis / Valkey<br/>pub/sub efímero)]
    RD -.->|SUBSCRIBE| RT
    BE --> PG
```

| Capa | Tecnología | Por qué |
|---|---|---|
| Lenguaje | TypeScript (monorepo `npm workspaces`) | Contratos Zod y funciones puras de juego compartidos entre cliente y servidor |
| Backend | Node.js 22 + Fastify + Kysely (`pg`) | Control explícito de transacciones, `FOR UPDATE` y SSE ligero |
| Frontend | React 19 + Vite + PixiJS v8 + CSS/SVG | SPA estática con renderizado 2D en ruleta/carreras y fallback sin WebGL |
| Persistencia | PostgreSQL (Supabase TLS en AWS) | ACID estricto e invariantes de ledger en base de datos |
| Efímero / RT | Redis / Valkey + SSE | Pub/Sub para rondas compartidas sin estado de negocio en las réplicas |
| Cloud / CI | Docker, Terraform, GitHub Actions OIDC | Infra reproducible encendible bajo demanda (`up` / `deploy` / `down`) |

---

## Catálogo de la plataforma

| Ruta | Módulo | Patrón arquitectónico |
|---|---|---|
| `/games/roulette` | **Ruleta** | Sin estado · una apuesta → una transacción atómica (`x2`–`x36`) |
| `/games/races` | **Carreras de animales** | Ronda compartida · Worker + Redis Pub/Sub + SSE (`4,5x`) |
| `/games/blackjack` | **Blackjack** | Con estado en PostgreSQL · zapato continuo de 6 barajas, split y doblar (`3:2`) |
| `/games/mini/chicken-road` | **Cruza la Calle** | Partida por pasos en PostgreSQL con retiro y expiración segura (`3,66x`) |
| `/games/mini/dino-crash` | **Guacharasaurio** | Motor Crash compartido · curva exponencial + retiro contra reloj de PG (`20x`) |
| `/games/mini/aviator` | **Despegue** | Motor Crash compartido · escena aérea sobre el mismo backend (`20x`) |
| `/verify` | **Verificador justo** | Ejecución cliente de `@casino/shared` (`HMAC-SHA256`), rotación de semilla en 1 clic |
| `/admin` | **Backoffice** | Rol `operator`/`admin` · P&amp;L horario (`BigInt` SVG), movimientos y rondas |

---

## Arranque rápido (30 segundos)

### 1. Modo Demo interactivo (sin Docker ni base de datos)

Ejecuta los 6 motores reales de `@casino/shared`, persistencia en `localStorage`, el verificador `/verify` y una vista previa del Backoffice `/admin`:

```bash
npm install
npm run dev -w frontend
```

Abre `http://127.0.0.1:5173` y pulsa **«Probar demo al instante»**.

### 2. Stack completo en local con Docker Compose

```bash
cp .env.example .env
docker compose up -d --build
```

Portal en `http://localhost:8080` · API en `http://localhost:3000` (`docker compose ps` confirma `healthy`).

### 3. Verificación, pruebas y carga

```bash
npm run lint        # Biome (formato y reglas)
npm run typecheck   # TypeScript en shared, backend y frontend
npm run build       # Compila los tres workspaces
npm test            # Vitest (agrega TEST_DATABASE_URL y TEST_REDIS_URL para integración)
```

Para las pruebas de carga con **k6 + SSE** y la conciliación SQL del ledger, sigue [`load/README.md`](load/README.md).

---

## Documentación técnica

| Documento | Contenido |
|---|---|
| [`docs/design.md`](docs/design.md) | Diseño académico completo (§1–§15): ledger, *provably fair*, seguridad, escalabilidad y decisiones |
| [`docs/architecture.md`](docs/architecture.md) | Mapa vivo del código implementado, rutas y brechas pendientes |
| [`docs/backoffice.md`](docs/backoffice.md) | Roles `operator`/`admin`, lectura de resultados P&amp;L y monitoreo operativo |
| [`infra/README.md`](infra/README.md) | Operación AWS (`up` / `deploy` / `down`), Terraform, OIDC y presupuesto |
| [`load/README.md`](load/README.md) | Pruebas de carga k6 para Carreras (SSE) y Crash + verificación SQL |
| [`AGENTS.md`](AGENTS.md) | Invariantes de arquitectura, flujo de trabajo y convenciones del repo |

---

## Contexto académico y equipo

Proyecto Integrador · *Computación en la Nube* (`INFO-02028`) · Facultad de Ingeniería, UCAB · Semestre sep 2026 – ene 2027.

**Equipo:** Sebastian Vera · Claudia Lopez · Santiago de Andrade · Juan Sebastian Zamora · Juan Quintana.

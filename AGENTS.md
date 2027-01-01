# AGENTS.md

Rules for everyone who changes this repository: humans and coding agents alike.

Casino Cloud is a cloud-native casino that runs on fictitious credits, built for a university course. The cloud architecture is the product; the games are the pretext. `docs/design.md` (Spanish) is the detailed design source of truth (with `README.md` as the portfolio overview): read the section an issue touches before changing code there.

## Architecture invariants

Every change preserves these. Each one points to the README section that explains why.

- **Money moves only through the Wallet/Ledger module.** Games ask Wallet to record a movement; balance writes live in Wallet alone. (§2.3)
- **Double-entry, append-only ledger.** The entries of every transaction sum to zero. A correction is a new transaction; existing entries stay as written. (§3.1)
- **One bet, one PostgreSQL transaction.** Debit, record the bet, resolve, and credit inside a single `BEGIN … COMMIT`, with the wallet row locked by `SELECT … FOR UPDATE`. (§3.2)
- **Idempotent bets.** Bet endpoints require an `Idempotency-Key` header; a retry returns the original result and charges once. (§3.3)
- **Integer money.** Amounts are integers in the minimum unit. `bigint` columns become `BigInt` at a single point in the data layer and travel as strings in the API. (§3.4)
- **The server decides.** Outcomes and balances are computed on the server; the frontend animates results it has already received. (§2.2, §4.2)
- **Pure, shared `resolve`.** Each game's `resolve` is a pure function in `shared/`, so the browser verifier runs the exact server code. (§4.1, §5.3)
- **PostgreSQL is the source of truth.** Redis holds only state that can be lost or rebuilt without losing money. (§6)
- **Configuration from the environment.** Settings and secrets arrive as environment variables; `.env.example` lists the names with placeholder values. (§7, §13)

Stack and folder layout: `docs/design.md` §11 and §12. Implemented snapshot and gaps vs. design: `docs/architecture.md`.

## Where things live (entry points)

- **Shared contracts & rules:** `shared/src/index.ts`, `shared/src/api/paths.ts`, `shared/src/games/game.ts` (`roulette`, `races`, `blackjack`, `chicken-road`), and `shared/src/games/crash.ts` (`dino-crash`, `aviator`).
- **Backend API & platform:** `backend/main.ts` → `backend/platform/app.ts` → `backend/platform/routes.ts` (`moduleRoutes`), `backend/platform/config.ts`.
- **Backoffice:** `backend/backoffice/`, `frontend/src/pages/backoffice/`, and `docs/backoffice.md`.
- **Worker & realtime:** `backend/worker/main.ts` (`race-cycle.ts`, `crash-cycle.ts`) and `backend/realtime/` (SSE + Redis channels `races` and `crash`).
- **Database:** `backend/db/schema.ts` and `backend/db/migrations/index.ts` (`0003` is intentionally unused).
- **Frontend:** `frontend/src/main.tsx`, `frontend/src/app/routes.tsx`, `frontend/src/api/client.ts`, `frontend/src/api/mock.ts`, and per-game folders under `frontend/src/pages/`.
- **Load tests & runtime scripts:** `load/README.md`, `load/crash-load.js`, `load/races-load.js`, `load/reconcile.sql`, and `scripts/casino-runtime.sh`.

## Commands

- Node 22 (see `.nvmrc`).
- `npm install`: install all workspaces.
- `npm run lint`: Biome check.
- `npm run format`: Biome check with fixes applied.
- `npm run typecheck`: `tsc` in every workspace.
- `npm run build`: build every workspace (shared, backend, frontend).
- `npm test`: Vitest in every workspace.
- `TEST_DATABASE_URL=postgres://casino:casino@127.0.0.1:5432/casino TEST_REDIS_URL=redis://127.0.0.1:6379 npm test`: also runs the PostgreSQL and Redis integration tests (skipped otherwise; on Windows PowerShell set `$env:TEST_DATABASE_URL=...; $env:TEST_REDIS_URL=...` first). Start the services with `docker compose up -d postgres redis` and run `npm run migrate` first.
- `cp .env.example .env`: local settings (gitignored).
- `docker compose up -d --build`: the whole stack (PostgreSQL, Redis, one-shot `migrate`, `app`, `worker`, `web`); `docker compose ps` shows `healthy` once it is up. Portal at http://localhost:8080, API at http://localhost:3000. If host port 5432 is taken, set `POSTGRES_PORT` in `.env` and match it in `DATABASE_URL`.
- `docker compose up -d postgres redis`: only the databases, for running the backend and UI from source.
- `npm run migrate`: apply pending database migrations to `DATABASE_URL`. The image runs them with `node backend/dist/migrate.js`.
- `npm run dev -w backend`: backend with reload, reads `.env`. It needs port 3000, so run `docker compose stop app` first if the stack is up.
- `npm run dev -w frontend`: Vite dev server at http://127.0.0.1:5173. It uses the in-memory mock API unless `VITE_API_URL` points at a backend, e.g. `VITE_API_URL=http://localhost:3000 npm run dev -w frontend` (PowerShell: `$env:VITE_API_URL="http://localhost:3000"; npm run dev -w frontend`) against the API from `docker compose up -d --build app`.
- `docker build -t casino-cloud .`: the backend image; `PROCESS_ROLE` picks `api` or `worker`.
- `docker build -f frontend/Dockerfile -t casino-cloud-web .`: the frontend image (nginx); the build context is the repo root.

CI runs lint, typecheck, `npm run migrate`, full PostgreSQL/Redis integration tests, and Conventional Commit PR title validation on every PR.

## AWS deployment

- **Deploy, start, stop, or troubleshoot AWS** using the [deployment runbook](infra/README.md). Use `up` to start the last successful release, `deploy` to publish a new revision, and `down` to end a session.
- **GitHub Actions** runs `AWS runtime` from `main` when dispatched. CI runs on PRs and pushes to `main`. The runbook also covers local Bash with the `yelou` AWS profile and how to verify that shutdown removed the runtime resources.
- Do not use CDK, AWS Blocks, or generic cloud-migration skills (such as `launch-with-aws`): all AWS infrastructure is managed exclusively via Terraform in `infra/` and `scripts/casino-runtime.sh`.

## Workflow

1. **Start from an issue.** Every change traces to a GitHub issue, and its acceptance criteria define done. When they are missing or ambiguous, clarify them in the issue before coding.
2. **Branch** from `main` as `<type>/<issue>-<slug>`, for example `feat/12-roulette-bets`.
3. **Write a task file for multi-step work.** Before the first code change, create `odd/tasks/<issue>-<slug>.md` with a link to the issue, the objective, a checklist with stable IDs (`T1`, `T2`, …), the acceptance criteria, and the checks to run. Check an item off only after its checks pass, and commit after each item. The task file is committed with the work: it is the team's progress record.
4. **Commit** in [Conventional Commits](https://www.conventionalcommits.org/) format, with tests and docs in the same commit as the behavior they cover.
5. **Run the checks CI runs** (`.github/workflows/`) before pushing.
6. **Open a pull request** titled as a Conventional Commit. CI enforces the title, and it becomes the squash-merge commit on `main`. Fill in the template, including `Closes #<issue>` (for stacked/chained PRs, use `Part of #<issue>` on intermediate PRs and `Closes #<issue>` only on the final PR). Keep each PR reviewable, around 400 changed lines; split larger work into stacked PRs.
7. **Code reviews** check specs against the GitHub issue and `odd/tasks/<issue>-<slug>.md`, and standards against the invariants in this file plus Biome, TypeScript, and Vitest.

All changes reach `main` through a reviewed pull request.

## Definition of done

- The issue's acceptance criteria are met.
- Tests cover the new behavior, and CI is green.
- Docs are updated where behavior or setup changed (README sections, `.env.example`).
- The architecture invariants above still hold.
- Only placeholder values are committed; real secrets stay in the environment.
- The task file, if any, is fully checked off.

## Language

- English: code, identifiers, comments, test names, commit messages, PR titles, and agent-facing docs such as this file.
- Spanish: user-facing UI copy (neutral, professional register), plus `README.md` and `docs/`, which are course deliverables.
- Issues and PR discussion: either language.

## Ownership

`.github/CODEOWNERS` maps each module to its owner, who reviews changes to it. Every member must be able to explain the ledger and the flow of a bet (README §15).

# Second review documentation

Related issue: [#99](https://github.com/sebaveaa/casino-simulator/issues/99).

## Objective

Make `README.md`, `docs/architecture.md` and `.github/CODEOWNERS` describe the system as `main` implements it for the second review. Every statement must match the code; anything not built yet is written as planned. No code changes and no new documents.

Out of scope: README §5.3 and `docs/architecture.md` §5 (verifier, #15), README §6 and its cache text (#98), and rate limiting beyond what the README already says.

## Work units

- [x] T1. README §7: Mermaid deployment diagram (CloudFront, S3, ALB, ECS `api` and `worker`, ECR, Supabase, Valkey, SSM, CloudWatch Logs, GitHub Actions with OIDC), marking what `up`/`down` keep and what they create and destroy, plus backup and recovery for Supabase Free.
- [x] T2. README §8 and §9: separate implemented security and observability measures from planned ones.
- [x] T3. `docs/architecture.md`: the backoffice exists; list the real migrations and fix other statements that no longer match the code.
- [x] T4. README §14 and §15 and `.github/CODEOWNERS`: stage status and proposed module owners from the history.

## Acceptance criteria

- Each statement in the README and `docs/architecture.md` matches the code on `main`.
- GitHub renders the deployment diagram (Mermaid).
- The Team table lists the five members with their module.

## Verification

- `npm run lint` and `npm run typecheck`.
- Mermaid diagrams parse (rendered preview).
- Cross-check each changed statement against `infra/`, `backend/` and `load/`.
- Result: `npm run lint` and `npm run typecheck` passed. No Mermaid renderer is installed locally (adding one is out of scope), so the diagram had a manual syntax review; the GitHub preview of the pull request confirms that it renders.
- A fresh-eyes review checked each changed statement against `infra/`, `backend/`, `shared/`, `frontend/` and `load/`; its fixes (backup certificate path, restore caveats, TLS scope, task definitions) are in the last commit.

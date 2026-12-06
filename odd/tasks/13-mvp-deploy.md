# Issue 13 · First public MVP deployment

Issue: [AWS budget alerts and first public deploy](https://github.com/sebaveaa/casino-simulator/issues/13)

Objective: publish Casino Cloud with separate API and worker services from the same image, managed data services, a browser-accessible HTTPS endpoint, and budget alerts. Make the environment repeatable and let the team turn it on and off for development sessions and the evaluation without losing the database or published versions.

## Checklist

- [x] T1 — Read the issue, check the AWS account plan and remaining credits, and estimate the proposed architecture using provider rates.
- [x] T2 — Configure and verify one actual-spend alert at 50% on the USD 6 monthly AWS budget before credits. The `casino-cloud-monthly` budget and its single email subscriber were verified through the `yelou` profile. The budget is managed outside Terraform. Leave `budget_email` unset for this environment.
- [x] T3 — Write and validate Terraform for ECR, ECS Fargate API and worker services, API autoscaling, ALB, managed Redis-compatible cache, S3, CloudFront, and secret references. Document PostgreSQL TLS and schema permissions. Live setup is covered by T5.
- [x] T4 — Build the image, run the database migrations once, deploy both services, and publish the frontend against the deployed API. Add the deployment to CI/CD.
- [ ] T5 — Verify public HTTPS, `/health`, real API calls, SSE in two clients, and persisted settlement. Document and rehearse the on, rollout, and off commands, including a second start with the same data and release.

## Acceptance checks

- The public HTTPS URL loads the portal and `/health` returns 200 against both managed dependencies.
- The API scales independently and the worker advances shared rounds from PostgreSQL.
- Secrets are injected at runtime. The repository and Terraform state contain no application credentials.
- `terraform fmt -check -recursive`, `terraform validate`, and a reviewed plan pass before provisioning. Run `npm run lint`, `npm run typecheck`, and `npm test` for changes to the application.

Terraform validation passed with four mocked plans covering the idle environment, migration, public runtime, and the single 50% budget alert. Shell syntax and Actionlint also passed. A live plan confirmed the eight persistent resources before provisioning.

The `yelou` bootstrap is in `us-east-2`. The S3 state bucket is private, encrypted, and versioned. GitHub Actions assumed the deployment role via OIDC from `main`. Initial attempts exposed missing grants for the CloudFront managed prefix list and the ElastiCache private endpoint. The grants were added to the AWS role with project and region scope. The [runbook](../../infra/README.md) records the prerequisites.

Both runtime secrets are stored as standard SecureString parameters in Ohio. The backend image includes the official Supabase CA, and the PostgreSQL connection passed with `sslmode=verify-full`.

## Deployment evidence

- The [first successful deployment](https://github.com/sebaveaa/casino-simulator/actions/runs/47590264875) built the image for `52ccb4f`, ran the migration, and published the portal and API. The portal loaded over HTTPS, `/health` verified PostgreSQL and Redis, and two authenticated SSE clients received settlement for the same race. Retrying the bet with the same idempotency key produced one debit.
- The [restart](https://github.com/sebaveaa/casino-simulator/actions/runs/47591581623) restored the same image digest. A read-only PostgreSQL query confirmed the original settled bet, its debit and the balance after restart. The [final shutdown](https://github.com/sebaveaa/casino-simulator/actions/runs/47598957811) removed ECS, ALB, Valkey and the runtime VPC. The portal returned HTTP 200 and `/health` returned HTTP 503.
- A live Windows Git Bash test used the `yelou` profile and temporary credentials for Terraform. Local `up` restored the published digest and started one API task and one worker task. `/api/health` verified PostgreSQL and Redis. Local `down` removed ECS, ALB, Valkey and the VPC. The portal returned HTTP 200 and `/api/health` returned HTTP 503.
- The remaining T5 check is local `deploy` of a different digest while the runtime is active. Verify that the migration succeeds and both services adopt the new digest before the final `down`.

## Cost preflight

The environment runs on demand for development and evaluation using the existing Free plan credits. There is no fixed session duration. Release the hourly runtime resources between sessions and retain the database, images, and Terraform state. The estimated active cost is USD 0.071/hour before variable usage or residual storage costs.

Assume `us-east-1`, 730 hours/month, two Linux ARM Fargate tasks at 0.25 vCPU and 0.5 GiB each, one internet-facing ALB across two availability zones, and public egress addresses for the tasks to reach Supabase. The fixed monthly baseline is approximately USD 51.57 before traffic, logs, image storage, and credits. It includes USD 6.13 for ElastiCache Serverless for Valkey and assumes Supabase Free. The `yelou` Free plan showed USD 159.13 in credits after reauthentication. No billable infrastructure was provisioned during preflight.

Sources: [Fargate](https://aws.amazon.com/fargate/pricing/), [ELB](https://aws.amazon.com/elasticloadbalancing/pricing/), [VPC](https://aws.amazon.com/vpc/pricing/), [ElastiCache](https://aws.amazon.com/elasticache/pricing/), [Supabase](https://supabase.com/pricing).

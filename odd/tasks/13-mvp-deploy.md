# Issue 13 · First public MVP deployment

Issue: [AWS budget alerts and first public deploy](https://github.com/sebaveaa/casino-simulator/issues/13)

Objective: publish Casino Cloud with separate API and worker services from the same image, managed data services, a browser-accessible HTTPS endpoint, and budget alerts. Make the environment repeatable and let the team turn it on and off for development sessions and the evaluation without losing the database or published versions.

## Checklist

- [x] T1 — Read the issue, check the AWS account plan and remaining credits, and estimate the proposed architecture using provider rates.
- [x] T2 — Configure and verify one actual-spend alert at 50% on the USD 6 monthly AWS budget before credits. The `casino-cloud-monthly` budget and its single email subscriber were verified through the `yelou` profile. The budget is managed outside Terraform. Leave `budget_email` unset for this environment.
- [x] T3 — Write and validate Terraform for ECR, ECS Fargate API and worker services, API autoscaling, ALB, managed Redis-compatible cache, S3, CloudFront, and secret references. Document PostgreSQL TLS and schema permissions. Live setup is covered by T5.
- [ ] T4 — Build the image, run the database migrations once, deploy both services, and publish the frontend against the deployed API. Add the deployment to CI/CD.
- [ ] T5 — Verify public HTTPS, `/health`, real API calls, SSE in two clients, and persisted settlement. Document and rehearse the on, rollout, and off commands, including a second start with the same data and release.

## Acceptance checks

- The public HTTPS URL loads the portal and `/health` returns 200 against both managed dependencies.
- The API scales independently and the worker advances shared rounds from PostgreSQL.
- Secrets are injected at runtime. The repository and Terraform state contain no application credentials.
- `terraform fmt -check -recursive`, `terraform validate`, and a reviewed plan pass before provisioning. Run `npm run lint`, `npm run typecheck`, and `npm test` for changes to the application.

Terraform validation passed with four mocked plans covering the idle environment, migration, public runtime, and the single 50% budget alert. The runtime check against AWS and Supabase remains pending. The Terraform work unit can be reverted independently by removing `infra/` and its references from the README and architecture snapshot, before it has been applied to any environment.

The release workflow passed shell and Actionlint syntax checks. Mocked CLI runs covered `deploy → down → up` with a pinned digest, the missing-release path, and a migration failure before starting the services. The first live run remains pending in T4. The workflow and `scripts/casino-runtime.sh` can be reverted independently of the infrastructure definition.

The `yelou` bootstrap is in `us-east-2`. The S3 state bucket is private, encrypted, and versioned. Terraform initialized the S3 backend successfully after bridging the AWS CLI login to temporary process credentials. The GitHub deployment environment is restricted to `main` and has the state bucket, region, and OIDC role configured. IAM simulation allowed state locking and creation of the ECS execution role with its required permissions boundary. The workflow has yet to exchange a GitHub token for AWS credentials in a live run.

Both runtime secrets are stored as standard SecureString parameters in Ohio. A read-only PostgreSQL probe passed with the official Supabase CA and `sslmode=verify-full`. The backend image copies that CA to the path used by the ECS connection URL.

## Cost preflight

The environment runs on demand for development and evaluation using the existing Free plan credits. There is no fixed session duration. Release the hourly runtime resources between sessions and retain the database, images, and Terraform state. The estimated active cost is USD 0.071/hour before variable usage or residual storage costs.

Assume `us-east-1`, 730 hours/month, two Linux ARM Fargate tasks at 0.25 vCPU and 0.5 GiB each, one internet-facing ALB across two availability zones, and public egress addresses for the tasks to reach Supabase. The fixed monthly baseline is approximately USD 51.57 before traffic, logs, image storage, and credits. It includes USD 6.13 for ElastiCache Serverless for Valkey and assumes Supabase Free. The `yelou` Free plan showed USD 159.13 in credits after reauthentication. No billable infrastructure was provisioned during preflight.

Sources: [Fargate](https://aws.amazon.com/fargate/pricing/), [ELB](https://aws.amazon.com/elasticloadbalancing/pricing/), [VPC](https://aws.amazon.com/vpc/pricing/), [ElastiCache](https://aws.amazon.com/elasticache/pricing/), [Supabase](https://supabase.com/pricing).

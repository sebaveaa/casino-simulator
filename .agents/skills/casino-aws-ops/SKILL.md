---
name: casino-aws-ops
description: Operate Casino Cloud AWS runtime (up, deploy, down) with Terraform and scripts/casino-runtime.sh. Use instead of generic CDK or AWS Blocks skills.
---

# Casino AWS Operations

> **Never use CDK, AWS Blocks, or `launch-with-aws`.** All AWS infrastructure is managed strictly by Terraform in `infra/`, GitHub Actions `aws-runtime.yml`, and `scripts/casino-runtime.sh`.

Follow `infra/README.md` as the source of truth.

## Key Settings

- **Region:** `us-east-2` (Ohio)
- **Local AWS CLI profile:** `yelou`
- **Operations:** `up` (recreate runtime from last digest), `deploy` (build ARM64 image, migrate, roll API/worker, deploy frontend), `down` (destroy ECS, ALB, Valkey, VPC; keep CloudFront, S3, ECR, Supabase).

## GitHub Actions (Preferred)

Dispatch from `main`:

```powershell
gh workflow run aws-runtime.yml --ref main -f operation=up
```

Replace `up` with `deploy` or `down`.

## Local Bash (Windows Git Bash)

Export temporary credentials if Terraform cannot read `aws login`, keep `set -x` off, and set `MSYS2_ARG_CONV_EXCL='*'` if Git Bash rewrites AWS flags/paths:

```bash
export AWS_PROFILE=yelou
export AWS_REGION=us-east-2
export TF_STATE_BUCKET=<state-bucket>
export MSYS2_ARG_CONV_EXCL='*'
bash scripts/casino-runtime.sh up
```

## Verification Checks

- **After `up` / `deploy`:** Portal returns `200`, `/health` returns `200` with healthy PostgreSQL and Redis.
- **After `down`:** Portal returns `200`, `/health` returns `503`, and ECS cluster/services, ALB, and project ElastiCache cluster no longer exist.
- **Budget:** Keep costs bounded; run `down` at the end of every session.

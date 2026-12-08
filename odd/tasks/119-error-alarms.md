# CloudWatch alarms for API errors

Related issue: [#119](https://github.com/sebaveaa/casino-simulator/issues/119). Error monitoring from
README §9, so nobody has to watch the logs to learn that the API is failing.

Branch: `feat/119-error-alarms`.

## Objective

While the runtime is up, CloudWatch alarms email the budget recipient when the API answers with 5xx
responses, when the load balancer sees an unhealthy API task, or when the services log errors. The
alarms live and die with the runtime: `up` creates them and `down` removes them, so they cost
nothing while the environment is off.

## Work units

- [ ] T1. Alarms in `infra/modules/runtime/alarms.tf`: an SNS topic with an email subscription to
  `budget_email` (when it is set), an alarm on the ALB's `HTTPCode_Target_5XX_Count`, an alarm on
  the target group's `UnHealthyHostCount`, and a log metric filter on `/ecs/<name>` that counts pino
  lines with `level >= 50`, with its alarm. Thresholds are module variables with defaults and a
  comment that justifies each. Everything is counted on `start_services`. The module exposes the
  alarm names and whether the email is subscribed, and `infra/tests/lifecycle.tftest.hcl` checks
  them in the online, migration-only and offline plans. README §9 lists the alarms, thresholds,
  recipient and lifecycle.

## Acceptance criteria

- `terraform fmt -check` and `terraform validate` pass.
- No email address or secret lands in the repository: the recipient arrives as `TF_VAR_budget_email`.
- README §9 explains which alarms exist, their thresholds and why.

## Checks

- `terraform fmt -check -recursive infra`, `terraform -chdir=infra init -backend=false`,
  `terraform -chdir=infra validate` and `terraform -chdir=infra test`, where Terraform is installed.
  Nothing runs against AWS from here: no `plan`, `apply` or `aws` commands.
- `npm run lint`.

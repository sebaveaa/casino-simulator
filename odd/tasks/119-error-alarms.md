# CloudWatch alarms for API errors

Related issue: [#119](https://github.com/sebaveaa/casino-simulator/issues/119).
Error monitoring from README §9, so nobody has to watch the logs to learn that the API is failing.

Branch: `feat/119-error-alarms`.

## Objective

While the runtime is up, CloudWatch alarms email the budget recipient when the API or the load
balancer answers with 5xx responses, when the load balancer sees an unhealthy API task, or when the
API logs errors. The alarms live and die with the runtime: `up` creates them and `down` removes
them, so they cost nothing while the environment is off.

## Work units

- [ ] T1. Alarms in `infra/modules/runtime/alarms.tf`: an SNS topic with an email subscription to
  `budget_email` (when it is set), alarms on the ALB's `HTTPCode_Target_5XX_Count` and
  `HTTPCode_ELB_5XX_Count`, an alarm on the target group's `UnHealthyHostCount`, and a log metric
  filter on `/ecs/<name>` that counts pino lines with `level >= 50`, with its alarm. Thresholds are
  module variables with defaults and a comment that justifies each. Everything is counted on
  `start_services`. The module exposes the alarm names and whether the email is subscribed, and
  `infra/tests/lifecycle.tftest.hcl` checks them in the online plan (with and without a recipient)
  and in the migration-only plan. README §9 lists the alarms, thresholds, recipient and lifecycle.

## Acceptance criteria

- `terraform fmt -check` and `terraform validate` pass.
- No email address or secret lands in the repository: the recipient arrives as
  `TF_VAR_budget_email`.
- README §9 explains which alarms exist, their thresholds and why.

## Checks

- `terraform fmt -check -recursive infra`, `terraform -chdir=infra init -backend=false`,
  `terraform -chdir=infra validate` and `terraform -chdir=infra test`, where Terraform is installed.
  Nothing runs against AWS from here: no `plan`, `apply` or `aws` commands.
- `npm run lint`.

## Verification

- T1: `npm run lint` clean. Terraform is not installed on this machine, in WSL or Windows, and the
  task forbids installing it, so `terraform fmt -check`, `validate` and `test` have not run
  yet: T1 stays open until someone with Terraform runs them. A script checked by hand that braces,
  brackets and parentheses balance and that `=` signs line up as `terraform fmt` leaves them.
- Found while writing T1: only the API logs through pino. The worker and the migration task write
  plain text with `console.error`, so the error-log alarm covers the API only (README §9 says so).
  Counting worker errors means moving the worker to the JSON logger, outside this issue.

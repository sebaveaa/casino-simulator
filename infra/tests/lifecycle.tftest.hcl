mock_provider "aws" {
  mock_data "aws_partition" {
    defaults = { partition = "aws" }
  }

  mock_data "aws_caller_identity" {
    defaults = { account_id = "123456789012" }
  }

  mock_data "aws_availability_zones" {
    defaults = { names = ["us-east-2a", "us-east-2b"] }
  }

  mock_resource "aws_ecr_repository" {
    defaults = {
      repository_url = "123456789012.dkr.ecr.us-east-2.amazonaws.com/casino-cloud"
    }
  }
}

run "off_keeps_public_frontend" {
  command = plan

  assert {
    condition     = length(module.runtime) == 0 && aws_cloudfront_distribution.frontend.enabled
    error_message = "The offline plan must keep the frontend and remove the runtime."
  }

  assert {
    condition     = !output.services_started && !output.api_published
    error_message = "The offline plan cannot expose or start the API."
  }
}

run "single_actual_spend_alert" {
  command = plan

  variables {
    budget_email = "notifications@example.com"
  }

  assert {
    condition = (
      length(aws_budgets_budget.monthly[0].notification) == 1 &&
      one(aws_budgets_budget.monthly[0].notification).threshold == 50 &&
      one(aws_budgets_budget.monthly[0].notification).notification_type == "ACTUAL" &&
      !aws_budgets_budget.monthly[0].cost_types[0].include_credit
    )
    error_message = "Budget monitoring must use exactly one actual cost alert at 50% before credits."
  }
}

run "prepare_migration_without_serving_clients" {
  command = plan

  variables {
    enabled        = true
    image_uri      = "123456789012.dkr.ecr.us-east-2.amazonaws.com/casino-cloud@sha256:0000000000000000000000000000000000000000000000000000000000000000"
    start_services = false
  }

  assert {
    condition     = length(module.runtime) == 1 && !output.services_started && !output.api_published
    error_message = "Migration preparation must provision runtime resources without serving clients."
  }
}

run "online_publicly_routes_api" {
  command = plan

  variables {
    enabled   = true
    image_uri = "123456789012.dkr.ecr.us-east-2.amazonaws.com/casino-cloud@sha256:0000000000000000000000000000000000000000000000000000000000000000"
  }

  assert {
    condition     = output.services_started && output.api_published
    error_message = "The online plan must start services and publish the API."
  }
}

run "online_alarms_email_the_budget_recipient" {
  command = plan

  variables {
    enabled      = true
    image_uri    = "123456789012.dkr.ecr.us-east-2.amazonaws.com/casino-cloud@sha256:0000000000000000000000000000000000000000000000000000000000000000"
    budget_email = "notifications@example.com"
  }

  assert {
    condition     = join(",", module.runtime[0].alarm_names) == "casino-cloud-api-5xx,casino-cloud-lb-5xx,casino-cloud-api-unhealthy,casino-cloud-api-error-logs"
    error_message = "The online plan must alarm on API and load balancer 5xx, unhealthy API tasks and API error logs."
  }

  assert {
    condition     = module.runtime[0].alarm_email_subscribed
    error_message = "The alarms must email the budget recipient."
  }
}

run "online_alarms_without_recipient" {
  command = plan

  variables {
    enabled   = true
    image_uri = "123456789012.dkr.ecr.us-east-2.amazonaws.com/casino-cloud@sha256:0000000000000000000000000000000000000000000000000000000000000000"
  }

  assert {
    condition     = length(module.runtime[0].alarm_names) == 4 && !module.runtime[0].alarm_email_subscribed
    error_message = "Without budget_email the alarms stay visible in CloudWatch and email nobody."
  }
}

run "migration_only_has_no_alarms" {
  command = plan

  variables {
    enabled        = true
    image_uri      = "123456789012.dkr.ecr.us-east-2.amazonaws.com/casino-cloud@sha256:0000000000000000000000000000000000000000000000000000000000000000"
    start_services = false
    budget_email   = "notifications@example.com"
  }

  assert {
    condition     = length(module.runtime[0].alarm_names) == 0 && !module.runtime[0].alarm_email_subscribed
    error_message = "Alarms and their email must exist only while the services run."
  }
}

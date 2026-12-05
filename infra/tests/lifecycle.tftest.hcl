mock_provider "aws" {
  mock_data "aws_caller_identity" {
    defaults = { account_id = "123456789012" }
  }
}

run "keeps_public_frontend" {
  command = plan

  assert {
    condition     = aws_cloudfront_distribution.frontend.enabled
    error_message = "The persistent plan must keep the frontend enabled."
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

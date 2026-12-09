# Error alarms (README §9). They exist only while the services run, like the autoscaling policy, so
# `down` removes them and an idle environment pays for no alarm. Every alarm treats missing data as
# fine: no traffic and no error lines are the normal state of a quiet session.

locals {
  alarms_enabled     = var.start_services
  alarm_email_wanted = nonsensitive(var.alarm_email != null)
}

resource "aws_sns_topic" "alarms" {
  count = local.alarms_enabled ? 1 : 0

  name = "${var.name}-alarms"
}

# AWS sends a confirmation email for every new subscription, and alarms reach the inbox only after
# someone opens it. The topic is recreated whenever the services start, so each `up`, or `deploy`
# from an environment that was off, asks again.
resource "aws_sns_topic_subscription" "email" {
  count = local.alarms_enabled && local.alarm_email_wanted ? 1 : 0

  topic_arn = aws_sns_topic.alarms[0].arn
  protocol  = "email"
  endpoint  = var.alarm_email
}

resource "aws_cloudwatch_metric_alarm" "api_5xx" {
  count = local.alarms_enabled ? 1 : 0

  alarm_name          = "${var.name}-api-5xx"
  alarm_description   = "The API answered with ${var.alarm_5xx_threshold} or more 5xx responses in five minutes."
  namespace           = "AWS/ApplicationELB"
  metric_name         = "HTTPCode_Target_5XX_Count"
  statistic           = "Sum"
  period              = 300
  evaluation_periods  = 1
  threshold           = var.alarm_5xx_threshold
  comparison_operator = "GreaterThanOrEqualToThreshold"
  treat_missing_data  = "notBreaching"
  alarm_actions       = [aws_sns_topic.alarms[0].arn]
  ok_actions          = [aws_sns_topic.alarms[0].arn]

  dimensions = {
    LoadBalancer = aws_lb.api.arn_suffix
  }
}

# 502, 503 and 504 that the load balancer answers itself: no healthy API task, or one that timed
# out. When every task is gone, UnHealthyHostCount stays at zero, so this is the alarm that fires.
resource "aws_cloudwatch_metric_alarm" "lb_5xx" {
  count = local.alarms_enabled ? 1 : 0

  alarm_name          = "${var.name}-lb-5xx"
  alarm_description   = "The load balancer answered with ${var.alarm_5xx_threshold} or more 5xx responses of its own in five minutes."
  namespace           = "AWS/ApplicationELB"
  metric_name         = "HTTPCode_ELB_5XX_Count"
  statistic           = "Sum"
  period              = 300
  evaluation_periods  = 1
  threshold           = var.alarm_5xx_threshold
  comparison_operator = "GreaterThanOrEqualToThreshold"
  treat_missing_data  = "notBreaching"
  alarm_actions       = [aws_sns_topic.alarms[0].arn]
  ok_actions          = [aws_sns_topic.alarms[0].arn]

  dimensions = {
    LoadBalancer = aws_lb.api.arn_suffix
  }
}

resource "aws_cloudwatch_metric_alarm" "api_unhealthy" {
  count = local.alarms_enabled ? 1 : 0

  alarm_name          = "${var.name}-api-unhealthy"
  alarm_description   = "The load balancer has seen an unhealthy API task for ${var.alarm_unhealthy_minutes} minutes."
  namespace           = "AWS/ApplicationELB"
  metric_name         = "UnHealthyHostCount"
  statistic           = "Maximum"
  period              = 60
  evaluation_periods  = var.alarm_unhealthy_minutes
  threshold           = 0
  comparison_operator = "GreaterThanThreshold"
  treat_missing_data  = "notBreaching"
  alarm_actions       = [aws_sns_topic.alarms[0].arn]
  ok_actions          = [aws_sns_topic.alarms[0].arn]

  dimensions = {
    LoadBalancer = aws_lb.api.arn_suffix
    TargetGroup  = aws_lb_target_group.api.arn_suffix
  }
}

# The API logs through pino: one JSON object per line with a numeric level, 50 for error and 60 for
# fatal. The worker and the migration task share this group but write plain text with
# `console.error`, which a JSON pattern skips, so the count covers the API only.
resource "aws_cloudwatch_log_metric_filter" "error_logs" {
  count = local.alarms_enabled ? 1 : 0

  name           = "${var.name}-api-error-logs"
  log_group_name = aws_cloudwatch_log_group.runtime.name
  pattern        = "{ $.level >= 50 }"

  metric_transformation {
    name      = "ErrorLogLines"
    namespace = var.name
    value     = "1"
    unit      = "Count"
  }
}

resource "aws_cloudwatch_metric_alarm" "error_logs" {
  count = local.alarms_enabled ? 1 : 0

  alarm_name          = "${var.name}-api-error-logs"
  alarm_description   = "The API logged ${var.alarm_error_log_threshold} or more errors in five minutes."
  namespace           = var.name
  metric_name         = aws_cloudwatch_log_metric_filter.error_logs[0].metric_transformation[0].name
  statistic           = "Sum"
  period              = 300
  evaluation_periods  = 1
  threshold           = var.alarm_error_log_threshold
  comparison_operator = "GreaterThanOrEqualToThreshold"
  treat_missing_data  = "notBreaching"
  alarm_actions       = [aws_sns_topic.alarms[0].arn]
  ok_actions          = [aws_sns_topic.alarms[0].arn]
}

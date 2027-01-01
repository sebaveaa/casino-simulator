output "ecs_cluster_name" {
  value = aws_ecs_cluster.main.name
}

output "api_service_name" {
  value = aws_ecs_service.roles["api"].name
}

output "worker_service_name" {
  value = aws_ecs_service.roles["worker"].name
}

output "api_task_definition_arn" {
  value = aws_ecs_task_definition.roles["api"].arn
}

output "worker_task_definition_arn" {
  value = aws_ecs_task_definition.roles["worker"].arn
}

output "migration_task_definition_arn" {
  value = aws_ecs_task_definition.roles["migration"].arn
}

output "subnet_ids" {
  value = aws_subnet.public[*].id
}

output "security_group_id" {
  value = aws_security_group.tasks.id
}

output "alb_dns_name" {
  value = aws_lb.api.dns_name
}

output "alarm_names" {
  value = concat(
    aws_cloudwatch_metric_alarm.api_5xx[*].alarm_name,
    aws_cloudwatch_metric_alarm.lb_5xx[*].alarm_name,
    aws_cloudwatch_metric_alarm.api_unhealthy[*].alarm_name,
    aws_cloudwatch_metric_alarm.error_logs[*].alarm_name,
  )
}

output "alarm_email_subscribed" {
  value = length(aws_sns_topic_subscription.email) == 1
}

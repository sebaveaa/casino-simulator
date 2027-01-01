locals {
  backend_environment = {
    APP_ENV         = "production"
    PORT            = "3000"
    PGSSLMODE       = "verify-full"
    REDIS_URL       = "rediss://${aws_elasticache_serverless_cache.events.endpoint[0].address}:${aws_elasticache_serverless_cache.events.endpoint[0].port}"
    ALLOWED_ORIGINS = var.public_url
    # CloudFront appends the viewer to X-Forwarded-For and the ALB appends CloudFront (README §8).
    TRUST_PROXY_HOPS = "2"
  }

  roles = toset(["api", "worker", "migration"])
}

resource "aws_cloudwatch_log_group" "runtime" {
  name              = "/ecs/${var.name}"
  retention_in_days = 7
}

resource "aws_ecs_cluster" "main" {
  name = var.name
}

resource "aws_ecs_task_definition" "roles" {
  for_each = local.roles

  family                   = "${var.name}-${each.key}"
  execution_role_arn       = aws_iam_role.execution.arn
  network_mode             = "awsvpc"
  requires_compatibilities = ["FARGATE"]
  cpu                      = 256
  memory                   = 512

  runtime_platform {
    operating_system_family = "LINUX"
    cpu_architecture        = "ARM64"
  }

  lifecycle {
    precondition {
      condition     = var.image_uri != null && startswith(coalesce(var.image_uri, "unset"), "${var.ecr_repository_url}@")
      error_message = "An image digest in the deployed ECR repository is required when enabled is true."
    }
  }

  container_definitions = jsonencode([
    merge(
      {
        name        = "app"
        image       = var.image_uri
        essential   = true
        stopTimeout = 30
        environment = [
          for name, value in merge(local.backend_environment, { PROCESS_ROLE = each.key == "worker" ? "worker" : "api" }) :
          { name = name, value = value }
        ]
        secrets = [
          for name, arn in local.parameters : { name = name, valueFrom = arn }
          if each.key != "migration" || name == "DATABASE_URL"
        ]
        logConfiguration = {
          logDriver = "awslogs"
          options = {
            awslogs-group         = aws_cloudwatch_log_group.runtime.name
            awslogs-region        = var.aws_region
            awslogs-stream-prefix = each.key
          }
        }
      },
      each.key == "api" ? { portMappings = [{ containerPort = 3000, protocol = "tcp" }] } : {},
      each.key == "migration" ? { command = ["node", "backend/dist/migrate.js"] } : {},
    )
  ])
}

resource "aws_ecs_service" "roles" {
  for_each = toset(["api", "worker"])

  name            = "${var.name}-${each.key}"
  cluster         = aws_ecs_cluster.main.id
  task_definition = aws_ecs_task_definition.roles[each.key].arn
  launch_type     = "FARGATE"
  desired_count   = var.start_services ? 1 : 0

  deployment_minimum_healthy_percent = each.key == "api" ? 100 : 0
  deployment_maximum_percent         = each.key == "api" ? 200 : 100
  health_check_grace_period_seconds  = each.key == "api" ? 30 : null
  wait_for_steady_state              = true

  deployment_circuit_breaker {
    enable   = true
    rollback = true
  }

  network_configuration {
    subnets          = aws_subnet.public[*].id
    security_groups  = [aws_security_group.tasks.id]
    assign_public_ip = true
  }

  dynamic "load_balancer" {
    for_each = each.key == "api" ? [aws_lb_target_group.api.arn] : []
    content {
      target_group_arn = load_balancer.value
      container_name   = "app"
      container_port   = 3000
    }
  }

  depends_on = [
    aws_iam_role_policy.execution,
    aws_lb_listener.api,
    aws_route_table_association.public,
    aws_vpc_security_group_ingress_rule.tasks_to_cache,
    aws_vpc_security_group_ingress_rule.alb_to_tasks,
    aws_vpc_security_group_egress_rule.alb_to_tasks,
    aws_vpc_security_group_egress_rule.tasks,
  ]
}

resource "aws_appautoscaling_target" "api" {
  count = var.start_services ? 1 : 0

  min_capacity       = 1
  max_capacity       = 2
  resource_id        = "service/${aws_ecs_cluster.main.name}/${aws_ecs_service.roles["api"].name}"
  scalable_dimension = "ecs:service:DesiredCount"
  service_namespace  = "ecs"
}

resource "aws_appautoscaling_policy" "api_cpu" {
  count = var.start_services ? 1 : 0

  name               = "${var.name}-api-cpu"
  policy_type        = "TargetTrackingScaling"
  resource_id        = aws_appautoscaling_target.api[0].resource_id
  scalable_dimension = aws_appautoscaling_target.api[0].scalable_dimension
  service_namespace  = aws_appautoscaling_target.api[0].service_namespace

  target_tracking_scaling_policy_configuration {
    target_value       = 60
    scale_out_cooldown = 60
    scale_in_cooldown  = 120
    predefined_metric_specification {
      predefined_metric_type = "ECSServiceAverageCPUUtilization"
    }
  }
}

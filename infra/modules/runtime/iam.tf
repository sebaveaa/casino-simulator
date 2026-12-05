data "aws_partition" "current" {}
data "aws_caller_identity" "current" {}

locals {
  arn_prefix = "arn:${data.aws_partition.current.partition}"
  parameters = {
    DATABASE_URL = "${local.arn_prefix}:ssm:${var.aws_region}:${data.aws_caller_identity.current.account_id}:parameter/${var.name}/database-url"
    JWT_SECRET   = "${local.arn_prefix}:ssm:${var.aws_region}:${data.aws_caller_identity.current.account_id}:parameter/${var.name}/jwt-secret"
  }
}

resource "aws_iam_role" "execution" {
  name                 = "${var.name}-task-execution"
  permissions_boundary = "${local.arn_prefix}:iam::${data.aws_caller_identity.current.account_id}:policy/${var.name}-task-execution-boundary"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Action    = "sts:AssumeRole"
      Principal = { Service = "ecs-tasks.amazonaws.com" }
    }]
  })
}

resource "aws_iam_role_policy" "execution" {
  role = aws_iam_role.execution.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect   = "Allow"
        Action   = "ecr:GetAuthorizationToken"
        Resource = "*"
      },
      {
        Effect   = "Allow"
        Action   = ["ecr:BatchCheckLayerAvailability", "ecr:BatchGetImage", "ecr:GetDownloadUrlForLayer"]
        Resource = var.ecr_repository_arn
      },
      {
        Effect   = "Allow"
        Action   = ["logs:CreateLogStream", "logs:PutLogEvents"]
        Resource = "${aws_cloudwatch_log_group.runtime.arn}:*"
      },
      {
        Effect   = "Allow"
        Action   = "ssm:GetParameters"
        Resource = values(local.parameters)
      },
    ]
  })
}

output "ecr_repository_url" {
  value = aws_ecr_repository.backend.repository_url
}

output "frontend_bucket_name" {
  value = aws_s3_bucket.frontend.bucket
}

output "cloudfront_distribution_id" {
  value = aws_cloudfront_distribution.frontend.id
}

output "public_url" {
  value = "https://${aws_cloudfront_distribution.frontend.domain_name}"
}

output "image_uri" {
  value = var.image_uri
}

output "services_started" {
  value = local.services_started
}

output "api_published" {
  value = local.api_published
}

output "ecs_cluster_name" {
  value = one(module.runtime[*].ecs_cluster_name)
}

output "api_service_name" {
  value = one(module.runtime[*].api_service_name)
}

output "worker_service_name" {
  value = one(module.runtime[*].worker_service_name)
}

output "api_task_definition_arn" {
  value = one(module.runtime[*].api_task_definition_arn)
}

output "worker_task_definition_arn" {
  value = one(module.runtime[*].worker_task_definition_arn)
}

output "migration_task_definition_arn" {
  value = one(module.runtime[*].migration_task_definition_arn)
}

output "subnet_ids" {
  value = one(module.runtime[*].subnet_ids)
}

output "security_group_id" {
  value = one(module.runtime[*].security_group_id)
}

output "alb_dns_name" {
  value = one(module.runtime[*].alb_dns_name)
}

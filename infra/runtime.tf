locals {
  api_published    = var.enabled && var.publish_api && var.start_services
  services_started = var.enabled && var.start_services
}

module "runtime" {
  source = "./modules/runtime"
  count  = var.enabled ? 1 : 0

  name                   = var.name
  aws_region             = var.aws_region
  ecr_repository_arn     = aws_ecr_repository.backend.arn
  ecr_repository_url     = aws_ecr_repository.backend.repository_url
  image_uri              = var.image_uri
  start_services         = var.start_services
  public_url             = "https://${aws_cloudfront_distribution.frontend.domain_name}"
  origin_certificate_arn = var.origin_certificate_arn
  alarm_email            = var.budget_email
}

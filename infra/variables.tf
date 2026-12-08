variable "aws_region" {
  type    = string
  default = "us-east-2"
}

variable "name" {
  type    = string
  default = "casino-cloud"

  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{1,19}[a-z0-9]$", var.name))
    error_message = "Use 3–21 lowercase letters, digits, or hyphens, beginning with a letter."
  }
}

variable "enabled" {
  description = "Provision runtime resources. Set false to remove them while retaining the release and frontend."
  type        = bool
  default     = false
}

variable "start_services" {
  description = "Start ECS services and register the initial API scaling target after database migrations."
  type        = bool
  default     = true
}

variable "publish_api" {
  description = "Expose the API through CloudFront. Set false before turning off the runtime."
  type        = bool
  default     = true
}

variable "image_uri" {
  description = "The selected ARM64 ECR image by digest."
  type        = string
  default     = null

  validation {
    condition     = var.image_uri == null || can(regex("@sha256:[0-9a-f]{64}$", var.image_uri))
    error_message = "image_uri must be pinned to a sha256 digest."
  }
}

variable "budget_amount" {
  description = "Monthly gross AWS cost in USD before credits."
  type        = number
  default     = 6

  validation {
    condition     = var.budget_amount > 0
    error_message = "The budget amount must be positive."
  }
}

variable "budget_email" {
  description = "Recipient of the actual-spend alert and of the error alarms. Leave null when the budget is managed outside Terraform."
  type        = string
  default     = null
  sensitive   = true
}

variable "origin_domain" {
  description = "Optional DNS name pointing to the active ALB for TLS from CloudFront to the origin."
  type        = string
  default     = null
}

variable "origin_certificate_arn" {
  description = "Optional regional ACM certificate matching origin_domain."
  type        = string
  default     = null
}

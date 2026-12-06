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
  description = "Recipient of the actual-spend alert. Leave null when the budget is managed outside Terraform."
  type        = string
  default     = null
  sensitive   = true
}

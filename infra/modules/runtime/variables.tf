variable "name" {
  type = string
}

variable "aws_region" {
  type = string
}

variable "ecr_repository_arn" {
  type = string
}

variable "ecr_repository_url" {
  type = string
}

variable "image_uri" {
  type = string
}

variable "start_services" {
  type = bool
}

variable "public_url" {
  type = string
}

variable "origin_certificate_arn" {
  type = string
}

variable "alarm_email" {
  description = "Recipient of the alarm emails. Null keeps the alarms in CloudWatch without emailing anyone."
  type        = string
  default     = null
  sensitive   = true
}

# A lone 5xx can be a blip while a task is replaced; five in five minutes is a pattern for a casino
# that serves a handful of players at a time. The same count applies to the 5xx the load balancer
# answers itself when no API task can take the request.
variable "alarm_5xx_threshold" {
  description = "5xx responses in five minutes, from the API or from the load balancer, that raise each 5xx alarm."
  type        = number
  default     = 5

  validation {
    condition     = var.alarm_5xx_threshold >= 1 && floor(var.alarm_5xx_threshold) == var.alarm_5xx_threshold
    error_message = "The alarm 5xx threshold must be a whole number of at least 1."
  }
}

# The target group marks a task unhealthy after three failed checks, 30 s apart. ECS then starts a
# replacement, which needs a minute or two to boot and pass its own checks. Five minutes covers
# that recovery, so the alarm means the replacement is failing too.
variable "alarm_unhealthy_minutes" {
  description = "Consecutive minutes with an unhealthy API task that raise the alarm."
  type        = number
  default     = 5

  validation {
    condition     = var.alarm_unhealthy_minutes >= 1 && floor(var.alarm_unhealthy_minutes) == var.alarm_unhealthy_minutes
    error_message = "The alarm unhealthy minutes must be a whole number of at least 1."
  }
}

# Through pino, the API logs errors only for unhandled request errors and failed PostgreSQL or Redis
# clients, which never happen in normal play, so one line is worth an email.
variable "alarm_error_log_threshold" {
  description = "API error log lines (pino level 50 or more) in five minutes that raise the alarm."
  type        = number
  default     = 1

  validation {
    condition     = var.alarm_error_log_threshold >= 1 && floor(var.alarm_error_log_threshold) == var.alarm_error_log_threshold
    error_message = "The alarm error log threshold must be a whole number of at least 1."
  }
}

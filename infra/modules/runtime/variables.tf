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

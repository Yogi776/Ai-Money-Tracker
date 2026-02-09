variable "project_name" {
  description = "Name of the project"
  type        = string
}

variable "environment" {
  description = "Environment name (e.g., dev, staging, production)"
  type        = string
}

variable "certificate_arn" {
  description = "ARN of the SSL certificate for CloudFront (required if use_default_certificate is false)"
  type        = string
  default     = null
}

variable "use_default_certificate" {
  description = "Use CloudFront default certificate"
  type        = bool
  default     = true
}

variable "price_class" {
  description = "CloudFront price class"
  type        = string
  default     = "PriceClass_100"
}

variable "rate_limit" {
  description = "Rate limit for WAF (requests per 5 minutes)"
  type        = number
  default     = 2000
}

variable "noncurrent_version_expiration_days" {
  description = "Number of days after which non-current versions expire"
  type        = number
  default     = 90
}

variable "enable_ia_transition" {
  description = "Enable transition to Infrequent Access storage class"
  type        = bool
  default     = false
}

variable "ia_transition_days" {
  description = "Number of days before transitioning to IA"
  type        = number
  default     = 90
}

variable "enable_glacier_transition" {
  description = "Enable transition to Glacier storage class"
  type        = bool
  default     = false
}

variable "glacier_transition_days" {
  description = "Number of days before transitioning to Glacier"
  type        = number
  default     = 180
}

variable "tags" {
  description = "A map of tags to assign to resources"
  type        = map(string)
  default     = {}
}

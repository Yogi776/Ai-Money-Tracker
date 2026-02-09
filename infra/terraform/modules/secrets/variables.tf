variable "project_name" {
  description = "Name of the project"
  type        = string
}

variable "environment" {
  description = "Environment name (e.g., dev, staging, production)"
  type        = string
}

variable "database_url" {
  description = "Database connection URL (if null, placeholder will be used)"
  type        = string
  default     = null
  sensitive   = true
}

variable "redis_url" {
  description = "Redis connection URL (if null, placeholder will be used)"
  type        = string
  default     = null
  sensitive   = true
}

variable "jwt_secret" {
  description = "JWT secret key (if null, random password will be generated)"
  type        = string
  default     = null
  sensitive   = true
}

variable "jwt_refresh_secret" {
  description = "JWT refresh secret key (if null, random password will be generated)"
  type        = string
  default     = null
  sensitive   = true
}

variable "openai_api_key" {
  description = "OpenAI API key (if null, placeholder will be used)"
  type        = string
  default     = null
  sensitive   = true
}

variable "sentry_dsn" {
  description = "Sentry DSN (if null, placeholder will be used)"
  type        = string
  default     = null
  sensitive   = true
}

variable "enable_rotation" {
  description = "Enable automatic secret rotation"
  type        = bool
  default     = false
}

variable "rotation_days" {
  description = "Number of days between secret rotations"
  type        = number
  default     = 30
}

variable "tags" {
  description = "A map of tags to assign to resources"
  type        = map(string)
  default     = {}
}

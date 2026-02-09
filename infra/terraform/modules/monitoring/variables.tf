variable "project_name" {
  description = "Name of the project"
  type        = string
}

variable "environment" {
  description = "Environment name (e.g., dev, staging, production)"
  type        = string
}

variable "cluster_name" {
  description = "Name of the ECS cluster"
  type        = string
}

variable "api_service_name" {
  description = "Name of the API ECS service"
  type        = string
}

variable "worker_service_name" {
  description = "Name of the Worker ECS service"
  type        = string
}

variable "alb_arn_suffix" {
  description = "ARN suffix of the ALB (for CloudWatch metrics)"
  type        = string
}

variable "rds_instance_id" {
  description = "ID of the RDS instance (optional)"
  type        = string
  default     = null
}

variable "alert_email_addresses" {
  description = "List of email addresses to receive alerts"
  type        = list(string)
  default     = []
}

variable "api_cpu_threshold" {
  description = "CPU threshold for API service alarm (percentage)"
  type        = number
  default     = 80
}

variable "api_memory_threshold" {
  description = "Memory threshold for API service alarm (percentage)"
  type        = number
  default     = 80
}

variable "worker_cpu_threshold" {
  description = "CPU threshold for Worker service alarm (percentage)"
  type        = number
  default     = 80
}

variable "worker_memory_threshold" {
  description = "Memory threshold for Worker service alarm (percentage)"
  type        = number
  default     = 80
}

variable "alb_5xx_threshold" {
  description = "Threshold for ALB 5XX error count alarm"
  type        = number
  default     = 10
}

variable "rds_cpu_threshold" {
  description = "CPU threshold for RDS alarm (percentage)"
  type        = number
  default     = 80
}

variable "rds_connections_threshold" {
  description = "Connections threshold for RDS alarm"
  type        = number
  default     = 80
}

variable "tags" {
  description = "A map of tags to assign to resources"
  type        = map(string)
  default     = {}
}

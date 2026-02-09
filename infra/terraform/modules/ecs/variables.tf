variable "project_name" {
  description = "Name of the project"
  type        = string
}

variable "environment" {
  description = "Environment name (e.g., dev, staging, production)"
  type        = string
}

variable "vpc_id" {
  description = "ID of the VPC"
  type        = string
}

variable "public_subnet_ids" {
  description = "IDs of the public subnets"
  type        = list(string)
}

variable "private_subnet_ids" {
  description = "IDs of the private subnets"
  type        = list(string)
}

variable "alb_security_group_id" {
  description = "ID of the ALB security group"
  type        = string
}

variable "api_security_group_id" {
  description = "ID of the API security group"
  type        = string
}

variable "worker_security_group_id" {
  description = "ID of the Worker security group"
  type        = string
}

variable "certificate_arn" {
  description = "ARN of the SSL certificate for HTTPS listener"
  type        = string
}

variable "ecr_repository_url" {
  description = "URL of the ECR repository"
  type        = string
}

variable "api_image_tag" {
  description = "Docker image tag for API service"
  type        = string
  default     = "latest"
}

variable "worker_image_tag" {
  description = "Docker image tag for Worker service"
  type        = string
  default     = "latest"
}

variable "api_cpu" {
  description = "CPU units for API service (1024 = 1 vCPU)"
  type        = number
  default     = 512
}

variable "api_memory" {
  description = "Memory for API service in MB"
  type        = number
  default     = 1024
}

variable "worker_cpu" {
  description = "CPU units for Worker service (1024 = 1 vCPU)"
  type        = number
  default     = 512
}

variable "worker_memory" {
  description = "Memory for Worker service in MB"
  type        = number
  default     = 1024
}

variable "api_min_capacity" {
  description = "Minimum number of API tasks"
  type        = number
  default     = 2
}

variable "api_max_capacity" {
  description = "Maximum number of API tasks"
  type        = number
  default     = 8
}

variable "api_desired_count" {
  description = "Desired number of API tasks"
  type        = number
  default     = 2
}

variable "worker_min_capacity" {
  description = "Minimum number of Worker tasks"
  type        = number
  default     = 1
}

variable "worker_max_capacity" {
  description = "Maximum number of Worker tasks"
  type        = number
  default     = 4
}

variable "worker_desired_count" {
  description = "Desired number of Worker tasks"
  type        = number
  default     = 1
}

variable "api_health_check_path" {
  description = "Health check path for API service"
  type        = string
  default     = "/health"
}

variable "api_environment_variables" {
  description = "Environment variables for API container"
  type        = list(map(string))
  default     = []
}

variable "api_secrets" {
  description = "Secrets for API container (from Secrets Manager)"
  type        = list(map(string))
  default     = []
}

variable "worker_environment_variables" {
  description = "Environment variables for Worker container"
  type        = list(map(string))
  default     = []
}

variable "worker_secrets" {
  description = "Secrets for Worker container (from Secrets Manager)"
  type        = list(map(string))
  default     = []
}

variable "secret_arns" {
  description = "ARNs of secrets in Secrets Manager"
  type        = list(string)
  default     = []
}

variable "enable_container_insights" {
  description = "Enable CloudWatch Container Insights"
  type        = bool
  default     = true
}

variable "tags" {
  description = "A map of tags to assign to resources"
  type        = map(string)
  default     = {}
}

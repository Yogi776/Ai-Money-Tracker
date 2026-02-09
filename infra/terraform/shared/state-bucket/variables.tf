variable "project_name" {
  description = "Name of the project"
  type        = string
  default     = "ai-money-tracker"
}

variable "state_bucket_name" {
  description = "Name of the S3 bucket for Terraform state"
  type        = string
  default     = "ai-money-tracker-terraform-state"
}

variable "dynamodb_table_name" {
  description = "Name of the DynamoDB table for state locking"
  type        = string
  default     = "terraform-state-lock"
}

variable "noncurrent_version_expiration_days" {
  description = "Number of days after which non-current versions expire"
  type        = number
  default     = 90
}

variable "tags" {
  description = "A map of tags to assign to resources"
  type        = map(string)
  default     = {}
}

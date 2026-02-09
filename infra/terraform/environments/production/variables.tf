variable "certificate_arn" {
  description = "ARN of the SSL certificate for HTTPS listener (ACM certificate)"
  type        = string
  default     = ""
}

variable "alert_email_addresses" {
  description = "List of email addresses to receive CloudWatch alarms"
  type        = list(string)
  default     = []
}

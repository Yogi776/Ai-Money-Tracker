output "database_url_secret_arn" {
  description = "ARN of the DATABASE_URL secret"
  value       = aws_secretsmanager_secret.database_url.arn
}

output "redis_url_secret_arn" {
  description = "ARN of the REDIS_URL secret"
  value       = aws_secretsmanager_secret.redis_url.arn
}

output "jwt_secret_arn" {
  description = "ARN of the JWT_SECRET secret"
  value       = aws_secretsmanager_secret.jwt_secret.arn
}

output "jwt_refresh_secret_arn" {
  description = "ARN of the JWT_REFRESH_SECRET secret"
  value       = aws_secretsmanager_secret.jwt_refresh_secret.arn
}

output "openai_api_key_secret_arn" {
  description = "ARN of the OPENAI_API_KEY secret"
  value       = aws_secretsmanager_secret.openai_api_key.arn
}

output "sentry_dsn_secret_arn" {
  description = "ARN of the SENTRY_DSN secret"
  value       = aws_secretsmanager_secret.sentry_dsn.arn
}

output "all_secret_arns" {
  description = "List of all secret ARNs"
  value = [
    aws_secretsmanager_secret.database_url.arn,
    aws_secretsmanager_secret.redis_url.arn,
    aws_secretsmanager_secret.jwt_secret.arn,
    aws_secretsmanager_secret.jwt_refresh_secret.arn,
    aws_secretsmanager_secret.openai_api_key.arn,
    aws_secretsmanager_secret.sentry_dsn.arn
  ]
}

terraform {
  required_version = ">= 1.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.0"
    }
    archive = {
      source  = "hashicorp/archive"
      version = "~> 2.0"
    }
  }
}

# Secret for DATABASE_URL
resource "aws_secretsmanager_secret" "database_url" {
  name        = "${var.project_name}-${var.environment}-database-url"
  description = "Database connection URL for ${var.project_name}-${var.environment}"

  tags = merge(
    var.tags,
    {
      Name = "${var.project_name}-${var.environment}-database-url"
    }
  )
}

resource "aws_secretsmanager_secret_version" "database_url" {
  secret_id     = aws_secretsmanager_secret.database_url.id
  secret_string = var.database_url != null ? var.database_url : "postgresql://user:password@host:5432/dbname"
}

# Secret for REDIS_URL
resource "aws_secretsmanager_secret" "redis_url" {
  name        = "${var.project_name}-${var.environment}-redis-url"
  description = "Redis connection URL for ${var.project_name}-${var.environment}"

  tags = merge(
    var.tags,
    {
      Name = "${var.project_name}-${var.environment}-redis-url"
    }
  )
}

resource "aws_secretsmanager_secret_version" "redis_url" {
  secret_id     = aws_secretsmanager_secret.redis_url.id
  secret_string = var.redis_url != null ? var.redis_url : "redis://host:6379"
}

# Secret for JWT_SECRET
resource "aws_secretsmanager_secret" "jwt_secret" {
  name        = "${var.project_name}-${var.environment}-jwt-secret"
  description = "JWT secret key for ${var.project_name}-${var.environment}"

  tags = merge(
    var.tags,
    {
      Name = "${var.project_name}-${var.environment}-jwt-secret"
    }
  )
}

resource "aws_secretsmanager_secret_version" "jwt_secret" {
  secret_id     = aws_secretsmanager_secret.jwt_secret.id
  secret_string = var.jwt_secret != null ? var.jwt_secret : random_password.jwt_secret.result
}

# Secret for JWT_REFRESH_SECRET
resource "aws_secretsmanager_secret" "jwt_refresh_secret" {
  name        = "${var.project_name}-${var.environment}-jwt-refresh-secret"
  description = "JWT refresh secret key for ${var.project_name}-${var.environment}"

  tags = merge(
    var.tags,
    {
      Name = "${var.project_name}-${var.environment}-jwt-refresh-secret"
    }
  )
}

resource "aws_secretsmanager_secret_version" "jwt_refresh_secret" {
  secret_id     = aws_secretsmanager_secret.jwt_refresh_secret.id
  secret_string = var.jwt_refresh_secret != null ? var.jwt_refresh_secret : random_password.jwt_refresh_secret.result
}

# Secret for OPENAI_API_KEY
resource "aws_secretsmanager_secret" "openai_api_key" {
  name        = "${var.project_name}-${var.environment}-openai-api-key"
  description = "OpenAI API key for ${var.project_name}-${var.environment}"

  tags = merge(
    var.tags,
    {
      Name = "${var.project_name}-${var.environment}-openai-api-key"
    }
  )
}

resource "aws_secretsmanager_secret_version" "openai_api_key" {
  secret_id     = aws_secretsmanager_secret.openai_api_key.id
  secret_string = var.openai_api_key != null ? var.openai_api_key : "sk-placeholder-key"
}

# Secret for SENTRY_DSN
resource "aws_secretsmanager_secret" "sentry_dsn" {
  name        = "${var.project_name}-${var.environment}-sentry-dsn"
  description = "Sentry DSN for ${var.project_name}-${var.environment}"

  tags = merge(
    var.tags,
    {
      Name = "${var.project_name}-${var.environment}-sentry-dsn"
    }
  )
}

resource "aws_secretsmanager_secret_version" "sentry_dsn" {
  secret_id     = aws_secretsmanager_secret.sentry_dsn.id
  secret_string = var.sentry_dsn != null ? var.sentry_dsn : "https://placeholder@sentry.io/placeholder"
}

# Random password for JWT_SECRET (if not provided)
resource "random_password" "jwt_secret" {
  length  = 64
  special = true
}

# Random password for JWT_REFRESH_SECRET (if not provided)
resource "random_password" "jwt_refresh_secret" {
  length  = 64
  special = true
}

# Rotation Lambda (optional)
resource "aws_lambda_function" "secret_rotation" {
  count = var.enable_rotation ? 1 : 0

  filename         = data.archive_file.secret_rotation[0].output_path
  function_name    = "${var.project_name}-${var.environment}-secret-rotation"
  role             = aws_iam_role.secret_rotation[0].arn
  handler          = "index.handler"
  source_code_hash = data.archive_file.secret_rotation[0].output_base64sha256
  runtime          = "python3.11"
  timeout          = 30

  tags = var.tags
}

# IAM Role for Rotation Lambda
resource "aws_iam_role" "secret_rotation" {
  count = var.enable_rotation ? 1 : 0

  name = "${var.project_name}-${var.environment}-secret-rotation-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRole"
        Effect = "Allow"
        Principal = {
          Service = "lambda.amazonaws.com"
        }
      }
    ]
  })

  tags = var.tags
}

# IAM Policy for Rotation Lambda
resource "aws_iam_role_policy_attachment" "secret_rotation" {
  count      = var.enable_rotation ? 1 : 0
  role       = aws_iam_role.secret_rotation[0].name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

# Rotation schedule for secrets (if enabled)
resource "aws_secretsmanager_secret_rotation" "database_url" {
  count     = var.enable_rotation ? 1 : 0
  secret_id = aws_secretsmanager_secret.database_url.id

  rotation_lambda_arn = aws_lambda_function.secret_rotation[0].arn

  rotation_rules {
    automatically_after_days = var.rotation_days
  }
}

# Archive file for Lambda (placeholder - actual rotation logic would be implemented)
data "archive_file" "secret_rotation" {
  count = var.enable_rotation ? 1 : 0

  type        = "zip"
  output_path = "${path.module}/secret_rotation.zip"

  source {
    content = <<EOF
def handler(event, context):
    # Placeholder rotation logic
    return {"statusCode": 200}
EOF
    filename = "index.py"
  }
}

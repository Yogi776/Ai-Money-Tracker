terraform {
  required_version = ">= 1.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

# Local variables
locals {
  project_name = "ai-money-tracker"
  environment  = "production"
  common_tags = {
    Project     = local.project_name
    Environment = local.environment
    ManagedBy   = "Terraform"
  }
}

# Data source for current AWS region
data "aws_region" "current" {}

# Data source for current AWS account
data "aws_caller_identity" "current" {}

# Networking Module
module "networking" {
  source = "../../modules/networking"

  project_name = local.project_name
  environment  = local.environment
  vpc_cidr     = "10.0.0.0/16"
  tags         = local.common_tags
}

# Secrets Module
module "secrets" {
  source = "../../modules/secrets"

  project_name = local.project_name
  environment  = local.environment
  tags         = local.common_tags

  # Secrets will be populated after RDS and Redis are created
  database_url = null
  redis_url    = null
  jwt_secret   = null
  jwt_refresh_secret = null
  openai_api_key    = null
  sentry_dsn        = null

  enable_rotation = false
}

# RDS Module
module "rds" {
  source = "../../modules/rds"

  project_name  = local.project_name
  environment   = local.environment
  private_subnet_ids = module.networking.private_subnet_ids
  security_group_id  = module.networking.rds_security_group_id
  tags          = local.common_tags

  instance_class         = "db.t4g.small"
  allocated_storage      = 20
  max_allocated_storage  = 100
  multi_az               = true
  backup_retention_period = 7
  enable_performance_insights = true
}

# ElastiCache Module
module "elasticache" {
  source = "../../modules/elasticache"

  project_name  = local.project_name
  environment   = local.environment
  private_subnet_ids = module.networking.private_subnet_ids
  security_group_id  = module.networking.redis_security_group_id
  tags          = local.common_tags

  node_type         = "cache.t4g.micro"
  enable_replication = false
  auth_token        = null
}

# S3-CDN Module
module "s3_cdn" {
  source = "../../modules/s3-cdn"

  project_name = local.project_name
  environment  = local.environment
  tags         = local.common_tags

  use_default_certificate = true
  rate_limit              = 2000
}

# ECS Module
module "ecs" {
  source = "../../modules/ecs"

  project_name = local.project_name
  environment  = local.environment
  vpc_id       = module.networking.vpc_id
  public_subnet_ids  = module.networking.public_subnet_ids
  private_subnet_ids = module.networking.private_subnet_ids
  alb_security_group_id = module.networking.alb_security_group_id
  api_security_group_id = module.networking.api_security_group_id
  worker_security_group_id = module.networking.worker_security_group_id
  tags = local.common_tags

  certificate_arn = var.certificate_arn
  ecr_repository_url = "${data.aws_caller_identity.current.account_id}.dkr.ecr.${data.aws_region.current.name}.amazonaws.com/${local.project_name}"

  api_cpu    = 512
  api_memory = 1024
  api_min_capacity = 2
  api_max_capacity = 8
  api_desired_count = 2

  worker_cpu    = 512
  worker_memory = 1024
  worker_min_capacity = 1
  worker_max_capacity = 4
  worker_desired_count = 1

  secret_arns = module.secrets.all_secret_arns

  api_secrets = [
    {
      name      = "DATABASE_URL"
      valueFrom = module.secrets.database_url_secret_arn
    },
    {
      name      = "REDIS_URL"
      valueFrom = module.secrets.redis_url_secret_arn
    },
    {
      name      = "JWT_SECRET"
      valueFrom = module.secrets.jwt_secret_arn
    },
    {
      name      = "JWT_REFRESH_SECRET"
      valueFrom = module.secrets.jwt_refresh_secret_arn
    },
    {
      name      = "OPENAI_API_KEY"
      valueFrom = module.secrets.openai_api_key_secret_arn
    },
    {
      name      = "SENTRY_DSN"
      valueFrom = module.secrets.sentry_dsn_secret_arn
    }
  ]

  worker_secrets = [
    {
      name      = "DATABASE_URL"
      valueFrom = module.secrets.database_url_secret_arn
    },
    {
      name      = "REDIS_URL"
      valueFrom = module.secrets.redis_url_secret_arn
    },
    {
      name      = "JWT_SECRET"
      valueFrom = module.secrets.jwt_secret_arn
    },
    {
      name      = "JWT_REFRESH_SECRET"
      valueFrom = module.secrets.jwt_refresh_secret_arn
    },
    {
      name      = "OPENAI_API_KEY"
      valueFrom = module.secrets.openai_api_key_secret_arn
    },
    {
      name      = "SENTRY_DSN"
      valueFrom = module.secrets.sentry_dsn_secret_arn
    }
  ]
}

# Monitoring Module
module "monitoring" {
  source = "../../modules/monitoring"

  project_name = local.project_name
  environment  = local.environment
  cluster_name = module.ecs.cluster_name
  api_service_name = module.ecs.api_service_name
  worker_service_name = module.ecs.worker_service_name
  alb_arn_suffix = module.ecs.alb_arn_suffix
  rds_instance_id = module.rds.db_instance_id
  tags = local.common_tags

  alert_email_addresses = var.alert_email_addresses
}

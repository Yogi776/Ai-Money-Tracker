---
sidebar_position: 3
title: Infrastructure (Terraform)
---

# Infrastructure as Code

All AWS infrastructure is managed via **Terraform** modules in `infra/terraform/`.

## Module Structure

```
infra/terraform/
├── main.tf              # Root module composition
├── variables.tf         # Input variables
├── outputs.tf           # Output values
├── versions.tf          # Provider versions
├── environments/
│   ├── staging.tfvars   # Staging config
│   └── production.tfvars # Production config
└── modules/
    ├── vpc/             # VPC, subnets, NAT, security groups
    ├── ecs/             # ECS cluster, services, task definitions
    ├── rds/             # PostgreSQL RDS instance
    ├── elasticache/     # Redis ElastiCache cluster
    ├── cdn/             # CloudFront + S3 + WAF
    ├── monitoring/      # CloudWatch dashboards, alarms, SNS
    └── secrets/         # Secrets Manager configuration
```

## VPC Module

Creates an isolated network:

| Resource | Count | Description |
|----------|-------|-------------|
| VPC | 1 | 10.0.0.0/16 CIDR |
| Public Subnets | 2 | For ALB and NAT Gateway |
| Private Subnets | 2 | For ECS tasks |
| Data Subnets | 2 | For RDS and ElastiCache |
| NAT Gateway | 1 | Outbound internet for private subnets |
| Internet Gateway | 1 | Inbound/outbound for public subnets |

## ECS Module

Serverless container orchestration:

| Resource | Description |
|----------|-------------|
| ECS Cluster | Fargate capacity provider |
| API Service | 2 tasks, 512 CPU / 1024 MB |
| Worker Service | 1 task, 256 CPU / 512 MB |
| ALB | Application Load Balancer with HTTPS |
| Target Group | Health-checked targets |
| Auto Scaling | CPU/memory-based scaling policies |

### Task Definition Example

```hcl
resource "aws_ecs_task_definition" "api" {
  family                   = "${var.project}-api"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = 512
  memory                   = 1024

  container_definitions = jsonencode([{
    name  = "api"
    image = "${var.ecr_repository_url}:${var.image_tag}"
    portMappings = [{ containerPort = 4002 }]
    environment = [
      { name = "NODE_ENV", value = var.environment }
    ]
    secrets = [
      { name = "DATABASE_URL", valueFrom = var.db_url_secret_arn }
    ]
    logConfiguration = {
      logDriver = "awslogs"
      options   = { "awslogs-group" = var.log_group_name }
    }
  }])
}
```

## RDS Module

| Setting | Value |
|---------|-------|
| Engine | PostgreSQL 16 |
| Instance | db.t3.medium (staging), db.r6g.large (production) |
| Storage | 20GB gp3, auto-scaling to 100GB |
| Multi-AZ | Production only |
| Backup | 7-day retention, automated snapshots |
| Encryption | AES-256 at rest |

## ElastiCache Module

| Setting | Value |
|---------|-------|
| Engine | Redis 7 |
| Node Type | cache.t3.micro (staging), cache.r6g.large (production) |
| Replicas | 0 (staging), 2 (production) |
| Encryption | In-transit + at-rest |

## CDN Module

CloudFront distribution with:
- S3 origin for static assets
- ALB origin for API
- AWS WAF for request filtering
- Custom cache policies
- HTTPS with ACM certificate

## Monitoring Module

| Resource | Configuration |
|----------|--------------|
| CloudWatch Dashboard | API latency, error rates, CPU, memory |
| CPU Alarm | > 80% for 5 minutes |
| Memory Alarm | > 85% for 5 minutes |
| 5xx Alarm | > 10 errors in 1 minute |
| SNS Topic | Email/Slack notifications |

## Applying Changes

```bash
# Initialize
cd infra/terraform
terraform init

# Plan (staging)
terraform plan -var-file=environments/staging.tfvars

# Apply
terraform apply -var-file=environments/staging.tfvars

# Production
terraform apply -var-file=environments/production.tfvars
```

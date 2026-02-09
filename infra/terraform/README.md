# AI Money Tracker - Terraform Infrastructure

This directory contains Terraform modules and environments for deploying the AI Money Tracker application on AWS.

## Structure

```
terraform/
├── modules/              # Reusable Terraform modules
│   ├── networking/      # VPC, subnets, security groups
│   ├── ecs/             # ECS Fargate cluster, services, ALB
│   ├── rds/             # RDS PostgreSQL database
│   ├── elasticache/     # ElastiCache Redis
│   ├── s3-cdn/          # S3 bucket, CloudFront, WAF
│   ├── monitoring/      # CloudWatch logs, alarms, SNS
│   └── secrets/         # AWS Secrets Manager
├── environments/        # Environment-specific configurations
│   ├── production/      # Production environment
│   └── dev/             # Development environment
└── shared/              # Shared resources
    └── state-bucket/    # Terraform state bucket bootstrap
```

## Prerequisites

1. **AWS CLI** configured with appropriate credentials
2. **Terraform** >= 1.0 installed
3. **Bootstrap state bucket** (see below)

## Getting Started

### 1. Bootstrap State Bucket

First, create the S3 bucket and DynamoDB table for Terraform state:

```bash
cd shared/state-bucket
terraform init
terraform plan
terraform apply
```

This creates:
- S3 bucket: `ai-money-tracker-terraform-state`
- DynamoDB table: `terraform-state-lock`

### 2. Deploy an Environment

Navigate to the desired environment:

```bash
cd environments/production  # or dev
```

Update `terraform.tfvars` with your values:
- `certificate_arn`: ACM certificate ARN for HTTPS
- `alert_email_addresses`: Email addresses for CloudWatch alarms

Initialize and apply:

```bash
terraform init
terraform plan
terraform apply
```

## Modules

### Networking Module

Creates VPC infrastructure:
- VPC with CIDR 10.0.0.0/16
- 2 public subnets (for ALB, NAT Gateway)
- 2 private subnets (for ECS, RDS, Redis)
- Internet Gateway and NAT Gateway
- Security groups for ALB, API, Worker, RDS, Redis

### ECS Module

Creates container infrastructure:
- ECS Fargate cluster
- API service (scalable, 0.5 vCPU, 1GB RAM)
- Worker service (scalable, 0.5 vCPU, 1GB RAM)
- Application Load Balancer with HTTPS
- Auto-scaling policies (CPU-based)
- CloudWatch log groups

### RDS Module

Creates PostgreSQL database:
- PostgreSQL 16.1
- Configurable instance class (default: db.t4g.small)
- Multi-AZ support
- Automated backups
- Performance Insights
- Encrypted storage

### ElastiCache Module

Creates Redis cache:
- Redis 7.0
- Configurable node type (default: cache.t4g.micro)
- Encryption at rest and in transit
- Optional replication support

### S3-CDN Module

Creates content delivery:
- S3 bucket for media/uploads
- CloudFront distribution
- WAF web ACL with rate limiting
- Versioning and lifecycle policies

### Monitoring Module

Creates observability:
- CloudWatch log groups (90-day retention)
- CloudWatch alarms (CPU, memory, errors)
- SNS topic for alerts
- CloudWatch dashboard

### Secrets Module

Creates secrets management:
- DATABASE_URL
- REDIS_URL
- JWT_SECRET
- JWT_REFRESH_SECRET
- OPENAI_API_KEY
- SENTRY_DSN

## Environment Differences

### Production
- Multi-AZ RDS
- 2-8 API tasks (auto-scaling)
- 1-4 Worker tasks (auto-scaling)
- db.t4g.small instance
- WAF enforcing
- Deletion protection enabled

### Dev
- Single-AZ RDS
- 1 API task
- 1 Worker task
- db.t4g.micro instance
- Reduced WAF rate limits
- No deletion protection

## Outputs

Each environment outputs:
- `vpc_id`: VPC ID
- `alb_dns_name`: ALB DNS name
- `cloudfront_url`: CloudFront distribution URL
- `rds_endpoint`: RDS endpoint
- `redis_endpoint`: Redis endpoint
- `sns_topic_arn`: SNS topic ARN for alerts

## Security Considerations

- All resources are tagged appropriately
- Secrets stored in AWS Secrets Manager
- RDS and Redis in private subnets
- Security groups follow least-privilege principle
- WAF protection enabled
- Encryption at rest and in transit

## Cost Optimization

- Use appropriate instance sizes for each environment
- Enable auto-scaling to scale down during low usage
- Use lifecycle policies for S3
- Consider Reserved Instances for production RDS

## Troubleshooting

### State Lock Issues

If Terraform is stuck with a state lock:
```bash
aws dynamodb delete-item \
  --table-name terraform-state-lock \
  --key '{"LockID":{"S":"<lock-id>"}}'
```

### Common Issues

1. **Certificate ARN not found**: Ensure ACM certificate exists in the same region
2. **ECR repository not found**: Create ECR repository before deploying
3. **Subnet capacity**: Ensure subnets have available IP addresses

## Maintenance

- Regularly review CloudWatch alarms
- Update secrets as needed via AWS Secrets Manager console
- Monitor costs via AWS Cost Explorer
- Review and update Terraform modules as AWS services evolve

## Contributing

When adding new modules:
1. Follow the existing module structure
2. Include variables.tf, outputs.tf, and main.tf
3. Add proper descriptions to all variables
4. Tag all resources appropriately
5. Update this README

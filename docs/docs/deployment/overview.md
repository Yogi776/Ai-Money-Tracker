---
sidebar_position: 1
title: Deployment Overview
---

# Deployment Overview

AI Money Tracker supports multiple deployment targets, from local Docker to production AWS infrastructure.

## Deployment Architecture

```mermaid
flowchart TB
    subgraph GitHub["GitHub"]
        Repo["Repository"]
        Actions["GitHub Actions"]
    end

    subgraph AWS["AWS Cloud"]
        subgraph VPC["VPC"]
            subgraph Public["Public Subnets"]
                ALB["Application Load Balancer"]
                NAT["NAT Gateway"]
            end
            subgraph Private["Private Subnets"]
                ECS["ECS Fargate Cluster"]
                subgraph Tasks["ECS Tasks"]
                    API["API Service"]
                    Workers["Worker Service"]
                end
            end
            subgraph Data["Data Subnets"]
                RDS["RDS PostgreSQL"]
                Redis["ElastiCache Redis"]
            end
        end
        CDN["CloudFront CDN"]
        S3["S3 Static Assets"]
        WAF["WAF"]
        Secrets["Secrets Manager"]
        CW["CloudWatch"]
    end

    Repo --> Actions
    Actions -->|"Build & Push"| ECS
    CDN --> ALB
    WAF --> CDN
    ALB --> API
    API --> RDS
    API --> Redis
    Workers --> RDS
    Workers --> Redis
    S3 --> CDN
    Secrets --> ECS
    ECS --> CW
```

## Environments

| Environment | Branch | Trigger | Strategy |
|-------------|--------|---------|----------|
| Local | Any | Manual | Docker Compose |
| Staging | `develop` | Auto on push | Force deploy |
| Production | `main` | Manual dispatch | Blue/green |

## Deployment Stack

| Component | Technology |
|-----------|-----------|
| CI/CD | GitHub Actions (3 workflows) |
| Container Registry | Amazon ECR |
| Compute | ECS Fargate (serverless containers) |
| Database | RDS PostgreSQL 16 (Multi-AZ) |
| Cache | ElastiCache Redis 7 |
| CDN | CloudFront + S3 |
| Firewall | AWS WAF |
| Secrets | AWS Secrets Manager |
| Monitoring | CloudWatch + SNS Alerts |
| IaC | Terraform |

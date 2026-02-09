---
sidebar_position: 1
title: Prerequisites
---

# Prerequisites

Before setting up AI Money Tracker, ensure you have the following installed:

## Required

| Tool | Version | Purpose |
|------|---------|---------|
| **Node.js** | >= 18.18 | JavaScript runtime |
| **pnpm** | >= 9.0 | Package manager |
| **Docker** | Latest | PostgreSQL and Redis containers |
| **Docker Compose** | v2+ | Container orchestration |
| **Git** | Latest | Version control |

## Optional

| Tool | Version | Purpose |
|------|---------|---------|
| **Make** | Any | Makefile shortcuts |
| **Terraform** | >= 1.5 | Infrastructure as Code (production) |
| **k6** | Latest | Load testing |

## Install Node.js

Recommended: use **nvm** (Node Version Manager).

```bash
# Install nvm
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.0/install.sh | bash

# Install Node.js
nvm install 18
nvm use 18
```

## Install pnpm

```bash
# Using corepack (recommended)
corepack enable
corepack prepare pnpm@latest --activate

# Or using npm
npm install -g pnpm
```

## Install Docker

- **macOS**: [Docker Desktop](https://docs.docker.com/desktop/install/mac-install/)
- **Linux**: [Docker Engine](https://docs.docker.com/engine/install/)
- **Windows**: [Docker Desktop with WSL 2](https://docs.docker.com/desktop/install/windows-install/)

## External Services (Optional)

For full functionality, you need API keys for:

| Service | Purpose | Free Tier |
|---------|---------|-----------|
| OpenAI | AI assistant and smart chat | Pay-per-use |
| Neon / Supabase | Managed PostgreSQL (alternative to Docker) | Free tier available |
| Upstash | Managed Redis (alternative to Docker) | Free tier available |
| Sentry | Error reporting | Free for 5K events/month |

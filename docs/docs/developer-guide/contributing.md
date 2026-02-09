---
sidebar_position: 1
title: Contributing
---

# Contributing

## Git Workflow

The project uses **trunk-based development** with two long-lived branches:

| Branch | Purpose |
|--------|---------|
| `main` | Production-ready code |
| `develop` | Integration branch (auto-deploys to staging) |

### Feature Branch Flow

```mermaid
gitgraph
    commit id: "main"
    branch develop
    commit id: "develop"
    branch feature/add-reports
    commit id: "implement"
    commit id: "tests"
    checkout develop
    merge feature/add-reports id: "PR merge"
    checkout main
    merge develop id: "release"
```

1. Create a feature branch from `develop`: `git checkout -b feature/my-feature develop`
2. Implement changes with meaningful commits
3. Open a PR targeting `develop`
4. Pass CI checks (lint, typecheck, tests, security)
5. Get code review approval
6. Squash-merge into `develop`
7. Changes auto-deploy to staging
8. Periodically merge `develop` into `main` for production releases

## Commit Conventions

The project enforces **Conventional Commits** via commitlint and Husky:

```
<type>(<scope>): <description>

[optional body]

[optional footer]
```

### Types

| Type | When to Use |
|------|------------|
| `feat` | New feature |
| `fix` | Bug fix |
| `docs` | Documentation only |
| `style` | Formatting, semicolons, etc. |
| `refactor` | Code change that neither fixes nor adds |
| `perf` | Performance improvement |
| `test` | Adding or updating tests |
| `build` | Build system or dependencies |
| `ci` | CI configuration |
| `chore` | Maintenance tasks |

### Scopes

| Scope | Description |
|-------|------------|
| `api` | NestJS API changes |
| `api-legacy` | Legacy Express API |
| `web` | Frontend changes |
| `workers` | Background worker changes |
| `db` | Database schema or migrations |
| `contracts` | Shared schemas |
| `infra` | Infrastructure changes |
| `docs` | Documentation |

### Examples

```bash
feat(api): add loan optimization calculator
fix(web): correct CSRF token extraction on Safari
docs(api-reference): document forecast endpoints
refactor(db): optimize transaction query indexes
ci: add Trivy container scanning to CI pipeline
```

## Pull Request Process

1. **Title**: Use conventional commit format
2. **Description**: Explain what and why (not how)
3. **Tests**: Add/update tests for all changes
4. **Docs**: Update documentation if behavior changes
5. **Self-review**: Review your own diff before requesting review
6. **Screenshots**: For UI changes, include before/after

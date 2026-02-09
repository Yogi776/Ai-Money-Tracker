# ============================================================================
# AI Money Tracker - Monorepo Makefile
# ============================================================================
# Usage: make <target>
# Run 'make help' to see all available commands
# ============================================================================

.PHONY: help install dev dev-api dev-api-legacy dev-web build test lint format \
        docker-up docker-down docker-logs db-migrate db-push db-seed db-studio \
        clean clean-all stop stop-ports stop-all all check-docker status

# Colors for output
BLUE := \033[0;34m
GREEN := \033[0;32m
YELLOW := \033[0;33m
RED := \033[0;31m
NC := \033[0m # No Color

.DEFAULT_GOAL := help

# ============================================================================
# HELPER FUNCTIONS
# ============================================================================

define check_docker
	@if ! docker info > /dev/null 2>&1; then \
		echo "$(RED)ERROR: Docker is not running!$(NC)"; \
		exit 1; \
	fi
endef

define kill_port
	@-lsof -ti :$(1) | xargs kill -9 2>/dev/null || true
endef

# ============================================================================
# HELP
# ============================================================================

help: ## Show this help message
	@echo ""
	@echo "$(BLUE)╔══════════════════════════════════════════════════════════════╗$(NC)"
	@echo "$(BLUE)║     AI Money Tracker - Monorepo Development Commands        ║$(NC)"
	@echo "$(BLUE)╚══════════════════════════════════════════════════════════════╝$(NC)"
	@echo ""
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "  $(GREEN)%-24s$(NC) %s\n", $$1, $$2}'
	@echo ""

# ============================================================================
# INSTALLATION
# ============================================================================

install: ## Install all dependencies (pnpm)
	@echo "$(BLUE)Installing dependencies...$(NC)"
	@pnpm install
	@echo "$(GREEN)All dependencies installed$(NC)"

# ============================================================================
# DEVELOPMENT
# ============================================================================

dev: stop-ports ## Run API (legacy) + Web in development mode
	@echo "$(BLUE)Starting development servers...$(NC)"
	@pnpm turbo dev --filter=@money-tracker/api-legacy --filter=@money-tracker/web

dev-api-legacy: ## Run legacy API in development mode (port 4001)
	@echo "$(BLUE)Starting legacy API server...$(NC)"
	@cd apps/api-legacy && pnpm run dev

dev-api: ## Run new NestJS API in development mode (port 4002)
	@echo "$(BLUE)Starting NestJS API server...$(NC)"
	@cd apps/api && pnpm run start:dev

dev-web: ## Run frontend in development mode (port 3000)
	@echo "$(BLUE)Starting frontend server...$(NC)"
	@cd apps/web && pnpm run dev

dev-workers: ## Run background workers
	@echo "$(BLUE)Starting workers...$(NC)"
	@cd apps/workers && pnpm run start:dev

all: ## Start everything: Docker, push DB, and run dev servers
	@make docker-up || (echo "$(YELLOW)Docker not available, continuing...$(NC)" && true)
	@make db-push || true
	@make dev

# ============================================================================
# BUILD
# ============================================================================

build: ## Build all packages and apps
	@echo "$(BLUE)Building...$(NC)"
	@pnpm turbo build
	@echo "$(GREEN)Build complete$(NC)"

# ============================================================================
# TESTING
# ============================================================================

test: ## Run all tests
	@echo "$(BLUE)Running tests...$(NC)"
	@pnpm turbo test
	@echo "$(GREEN)All tests complete$(NC)"

test-api: ## Run API tests
	@cd apps/api-legacy && pnpm test

test-web: ## Run frontend tests
	@cd apps/web && pnpm test

test-e2e: ## Run end-to-end tests (Playwright)
	@echo "$(BLUE)Running E2E tests...$(NC)"
	@cd apps/web && pnpm run test:e2e

test-integration: ## Run integration tests
	@pnpm turbo test:integration

# ============================================================================
# LINTING & FORMATTING
# ============================================================================

lint: ## Run linters on all packages
	@echo "$(BLUE)Linting...$(NC)"
	@pnpm turbo lint
	@echo "$(GREEN)Linting complete$(NC)"

typecheck: ## Run TypeScript type checking
	@pnpm turbo typecheck

format: ## Format code with Prettier
	@echo "$(BLUE)Formatting code...$(NC)"
	@pnpm format
	@echo "$(GREEN)Formatting complete$(NC)"

# ============================================================================
# DOCKER
# ============================================================================

check-docker: ## Check if Docker daemon is running
	$(call check_docker)

docker-up: ## Start Docker containers (PostgreSQL + Redis)
	$(call check_docker)
	@echo "$(BLUE)Checking for port conflicts...$(NC)"
	$(call kill_port,5432)
	$(call kill_port,6379)
	@echo "$(BLUE)Starting Docker containers...$(NC)"
	@cd infra && docker-compose up -d postgres redis
	@echo "$(GREEN)Docker containers started$(NC)"
	@echo "  PostgreSQL: localhost:5432"
	@echo "  Redis: localhost:6379"

docker-down: ## Stop Docker containers
	@echo "$(YELLOW)Stopping Docker containers...$(NC)"
	@-cd infra && docker-compose down 2>/dev/null || true
	@echo "$(GREEN)Docker containers stopped$(NC)"

docker-logs: ## View Docker container logs
	$(call check_docker)
	@cd infra && docker-compose logs -f

docker-clean: ## Stop and remove containers, volumes, networks
	@echo "$(RED)Cleaning Docker resources...$(NC)"
	@-cd infra && docker-compose down -v --remove-orphans 2>/dev/null || true
	@echo "$(GREEN)Docker resources cleaned$(NC)"

# ============================================================================
# DATABASE
# ============================================================================

db-generate: ## Generate Prisma client
	@echo "$(BLUE)Generating Prisma client...$(NC)"
	@pnpm --filter @money-tracker/db db:generate

db-migrate: ## Run database migrations (development)
	@echo "$(BLUE)Running database migrations...$(NC)"
	@pnpm --filter @money-tracker/db db:migrate

db-migrate-prod: ## Run database migrations (production)
	@echo "$(BLUE)Running production migrations...$(NC)"
	@pnpm --filter @money-tracker/db db:migrate:deploy

db-push: ## Push schema changes to database
	@echo "$(BLUE)Pushing schema to database...$(NC)"
	@cd apps/api-legacy && pnpm run db:push

db-seed: ## Seed the database with sample data
	@echo "$(BLUE)Seeding database...$(NC)"
	@cd apps/api-legacy && pnpm run db:seed
	@echo "$(GREEN)Database seeded$(NC)"

db-studio: ## Open Prisma Studio (database GUI)
	@echo "$(BLUE)Opening Prisma Studio...$(NC)"
	@cd apps/api-legacy && pnpm run db:studio

# ============================================================================
# UTILITIES
# ============================================================================

stop-ports: ## Stop processes on dev ports (3000, 4001, 4002)
	@echo "$(YELLOW)Freeing up ports...$(NC)"
	$(call kill_port,3000)
	$(call kill_port,4001)
	$(call kill_port,4002)
	@echo "$(GREEN)Ports freed$(NC)"

stop: ## Stop all running processes and Docker containers
	@echo "$(YELLOW)Stopping all services...$(NC)"
	$(call kill_port,3000)
	$(call kill_port,4001)
	$(call kill_port,4002)
	$(call kill_port,5432)
	$(call kill_port,6379)
	@-cd infra && docker-compose down 2>/dev/null || true
	@echo "$(GREEN)All services stopped$(NC)"

stop-all: stop

clean: ## Clean all node_modules and build artifacts
	@echo "$(RED)Cleaning project...$(NC)"
	@rm -rf node_modules .turbo
	@rm -rf apps/api-legacy/node_modules apps/api-legacy/dist
	@rm -rf apps/api/node_modules apps/api/dist
	@rm -rf apps/web/node_modules apps/web/.next apps/web/out
	@rm -rf apps/workers/node_modules apps/workers/dist
	@rm -rf packages/*/node_modules packages/*/dist
	@echo "$(GREEN)Project cleaned$(NC)"

clean-all: stop clean docker-clean

status: ## Show status of all services
	@echo ""
	@echo "$(BLUE)Service Status$(NC)"
	@echo ""
	@if docker info > /dev/null 2>&1; then echo "  Docker: $(GREEN)Running$(NC)"; else echo "  Docker: $(RED)Not running$(NC)"; fi
	@if lsof -i :3000 > /dev/null 2>&1; then echo "  Port 3000 (Web):        $(GREEN)In use$(NC)"; else echo "  Port 3000 (Web):        $(YELLOW)Available$(NC)"; fi
	@if lsof -i :4001 > /dev/null 2>&1; then echo "  Port 4001 (Legacy API): $(GREEN)In use$(NC)"; else echo "  Port 4001 (Legacy API): $(YELLOW)Available$(NC)"; fi
	@if lsof -i :4002 > /dev/null 2>&1; then echo "  Port 4002 (NestJS API): $(GREEN)In use$(NC)"; else echo "  Port 4002 (NestJS API): $(YELLOW)Available$(NC)"; fi
	@if lsof -i :5432 > /dev/null 2>&1; then echo "  Port 5432 (Postgres):   $(GREEN)In use$(NC)"; else echo "  Port 5432 (Postgres):   $(YELLOW)Available$(NC)"; fi
	@if lsof -i :6379 > /dev/null 2>&1; then echo "  Port 6379 (Redis):      $(GREEN)In use$(NC)"; else echo "  Port 6379 (Redis):      $(YELLOW)Available$(NC)"; fi
	@echo ""

# ============================================================================
# QUICK START
# ============================================================================

setup: install ## First-time setup: install deps, start Docker, setup DB
	@echo "$(BLUE)Setting up project...$(NC)"
	@if docker info > /dev/null 2>&1; then \
		make docker-up; \
		sleep 3; \
		make db-push; \
		make db-seed; \
	else \
		echo "$(YELLOW)Docker not running. Make sure PostgreSQL is configured.$(NC)"; \
	fi
	@echo "$(GREEN)Setup Complete!$(NC)"
	@echo "  Run $(BLUE)make dev$(NC) to start development servers"

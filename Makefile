# ============================================================================
# AI Money Tracker - Makefile
# ============================================================================
# Usage: make <target>
# Run 'make help' to see all available commands
# ============================================================================

.PHONY: help install dev dev-backend dev-frontend build test test-backend test-frontend test-e2e \
        lint lint-backend lint-frontend format docker-up docker-up-all docker-down docker-logs db-migrate db-seed \
        db-studio db-push db-reset clean clean-all stop stop-ports stop-all all check-docker status dev-clean

# Colors for output
BLUE := \033[0;34m
GREEN := \033[0;32m
YELLOW := \033[0;33m
RED := \033[0;31m
NC := \033[0m # No Color

# Default target
.DEFAULT_GOAL := help

# ============================================================================
# HELPER FUNCTIONS
# ============================================================================

# Check if Docker is running
define check_docker
	@if ! docker info > /dev/null 2>&1; then \
		echo "$(RED)╔══════════════════════════════════════════════════════════════╗$(NC)"; \
		echo "$(RED)║  ERROR: Docker is not running!                               ║$(NC)"; \
		echo "$(RED)╚══════════════════════════════════════════════════════════════╝$(NC)"; \
		echo ""; \
		echo "  Please start Docker Desktop and try again."; \
		echo ""; \
		echo "  $(YELLOW)Alternative:$(NC) Run without Docker using your local PostgreSQL:"; \
		echo "    make dev"; \
		echo ""; \
		exit 1; \
	fi
endef

# Kill process on a specific port
define kill_port
	@-lsof -ti :$(1) | xargs kill -9 2>/dev/null || true
endef

# ============================================================================
# HELP
# ============================================================================

help: ## Show this help message
	@echo ""
	@echo "$(BLUE)╔══════════════════════════════════════════════════════════════╗$(NC)"
	@echo "$(BLUE)║         AI Money Tracker - Development Commands              ║$(NC)"
	@echo "$(BLUE)╚══════════════════════════════════════════════════════════════╝$(NC)"
	@echo ""
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "  $(GREEN)%-20s$(NC) %s\n", $$1, $$2}'
	@echo ""

# ============================================================================
# INSTALLATION
# ============================================================================

install: ## Install all dependencies (backend + frontend)
	@echo "$(BLUE)Installing dependencies...$(NC)"
	@cd backend && npm install
	@cd frontend && npm install
	@echo "$(GREEN)✓ All dependencies installed$(NC)"

install-backend: ## Install backend dependencies only
	@cd backend && npm install

install-frontend: ## Install frontend dependencies only
	@cd frontend && npm install

# ============================================================================
# DEVELOPMENT
# ============================================================================

dev: stop-ports ## Run both backend and frontend in development mode
	@echo "$(BLUE)Starting development servers...$(NC)"
	@make -j2 dev-backend dev-frontend

dev-backend: ## Run backend in development mode (port 4001)
	@echo "$(BLUE)Starting backend server...$(NC)"
	@cd backend && npm run dev

dev-frontend: ## Run frontend in development mode (port 3000)
	@echo "$(BLUE)Starting frontend server...$(NC)"
	@cd frontend && npm run dev

dev-clean: stop docker-up db-push dev ## Clean start: stop all, start Docker, push DB, run dev

all: ## Start everything: Docker, migrate DB, seed, and run dev servers
	@make docker-up || (echo "$(YELLOW)Docker not available, continuing without it...$(NC)" && true)
	@make db-push || true
	@make dev

# ============================================================================
# BUILD
# ============================================================================

build: build-backend build-frontend ## Build both backend and frontend
	@echo "$(GREEN)✓ Build complete$(NC)"

build-backend: ## Build backend for production
	@echo "$(BLUE)Building backend...$(NC)"
	@cd backend && npm run build

build-frontend: ## Build frontend for production
	@echo "$(BLUE)Building frontend...$(NC)"
	@cd frontend && npm run build

# ============================================================================
# TESTING
# ============================================================================

test: test-backend ## Run all tests
	@echo "$(GREEN)✓ All tests complete$(NC)"

test-backend: ## Run backend tests
	@echo "$(BLUE)Running backend tests...$(NC)"
	@cd backend && npm test

test-backend-watch: ## Run backend tests in watch mode
	@cd backend && npm run test:watch

test-backend-coverage: ## Run backend tests with coverage
	@cd backend && npm run test:coverage

test-e2e: ## Run end-to-end tests (Playwright)
	@echo "$(BLUE)Running E2E tests...$(NC)"
	@cd frontend && npm run test:e2e

test-e2e-ui: ## Run E2E tests with Playwright UI
	@cd frontend && npx playwright test --ui

# ============================================================================
# LINTING & FORMATTING
# ============================================================================

lint: lint-backend lint-frontend ## Run linters on both backend and frontend
	@echo "$(GREEN)✓ Linting complete$(NC)"

lint-backend: ## Run ESLint on backend
	@echo "$(BLUE)Linting backend...$(NC)"
	@cd backend && npm run lint

lint-frontend: ## Run ESLint on frontend
	@echo "$(BLUE)Linting frontend...$(NC)"
	@cd frontend && npm run lint

lint-fix: ## Fix lint issues automatically
	@cd backend && npm run lint:fix
	@cd frontend && npm run lint -- --fix

format: ## Format code with Prettier
	@echo "$(BLUE)Formatting code...$(NC)"
	@cd backend && npm run format
	@echo "$(GREEN)✓ Formatting complete$(NC)"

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
	$(call kill_port,4000)
	@echo "$(BLUE)Stopping any existing containers...$(NC)"
	@-cd infra && docker-compose down 2>/dev/null || true
	@echo "$(BLUE)Starting Docker containers...$(NC)"
	@cd infra && docker-compose up -d postgres redis
	@echo "$(GREEN)✓ Docker containers started$(NC)"
	@echo "  PostgreSQL: localhost:5432"
	@echo "  Redis: localhost:6379"

docker-up-all: ## Start all Docker containers including backend (auto-setup)
	$(call check_docker)
	@echo "$(BLUE)Checking for port conflicts...$(NC)"
	$(call kill_port,5432)
	$(call kill_port,6379)
	$(call kill_port,4000)
	@echo "$(BLUE)Stopping any existing containers...$(NC)"
	@-cd infra && docker-compose down 2>/dev/null || true
	@echo "$(BLUE)Starting all Docker containers (with auto-setup)...$(NC)"
	@cd infra && docker-compose up -d
	@echo "$(GREEN)✓ All Docker containers started$(NC)"
	@echo "  PostgreSQL: localhost:5432"
	@echo "  Redis: localhost:6379"
	@echo "  Backend: localhost:4000"
	@echo ""
	@echo "$(YELLOW)Note: Backend auto-runs migrations and RLS setup on startup$(NC)"

docker-up-seed: ## Start all Docker containers with database seeding
	$(call check_docker)
	@echo "$(BLUE)Checking for port conflicts...$(NC)"
	$(call kill_port,5432)
	$(call kill_port,6379)
	$(call kill_port,4000)
	@echo "$(BLUE)Stopping any existing containers...$(NC)"
	@-cd infra && docker-compose down 2>/dev/null || true
	@echo "$(BLUE)Starting all containers with database seeding...$(NC)"
	@cd infra && SEED_DATABASE=true docker-compose up -d
	@echo "$(GREEN)✓ All Docker containers started with seeding enabled$(NC)"
	@echo "  PostgreSQL: localhost:5432"
	@echo "  Redis: localhost:6379"
	@echo "  Backend: localhost:4000"
	@echo ""
	@echo "$(YELLOW)Demo Account:$(NC)"
	@echo "  Email: demo@moneytracker.com"
	@echo "  Password: DemoPass123!"

docker-build: ## Build Docker images
	$(call check_docker)
	@echo "$(BLUE)Building Docker images...$(NC)"
	@cd infra && docker-compose build
	@echo "$(GREEN)✓ Docker images built$(NC)"

docker-rebuild: ## Rebuild Docker images without cache
	$(call check_docker)
	@echo "$(BLUE)Rebuilding Docker images (no cache)...$(NC)"
	@cd infra && docker-compose build --no-cache
	@echo "$(GREEN)✓ Docker images rebuilt$(NC)"

docker-down: ## Stop Docker containers
	@echo "$(YELLOW)Stopping Docker containers...$(NC)"
	@-cd infra && docker-compose down 2>/dev/null || true
	@echo "$(GREEN)✓ Docker containers stopped$(NC)"

docker-logs: ## View Docker container logs
	$(call check_docker)
	@cd infra && docker-compose logs -f

docker-ps: ## Show running Docker containers
	$(call check_docker)
	@cd infra && docker-compose ps

docker-restart: ## Restart Docker containers
	@make docker-down
	@make docker-up

docker-clean: ## Stop and remove Docker containers, volumes, and networks
	@echo "$(RED)Cleaning Docker resources...$(NC)"
	@-cd infra && docker-compose down -v --remove-orphans 2>/dev/null || true
	@echo "$(GREEN)✓ Docker resources cleaned$(NC)"

# ============================================================================
# DATABASE
# ============================================================================

db-generate: ## Generate Prisma client
	@echo "$(BLUE)Generating Prisma client...$(NC)"
	@cd backend && npm run db:generate

db-migrate: ## Run database migrations (development)
	@echo "$(BLUE)Running database migrations...$(NC)"
	@cd backend && npm run db:migrate

db-migrate-prod: ## Run database migrations (production)
	@echo "$(BLUE)Running production migrations...$(NC)"
	@cd backend && npm run db:migrate:prod

db-push: ## Push schema changes to database
	@echo "$(BLUE)Pushing schema to database...$(NC)"
	@cd backend && npm run db:push

db-seed: ## Seed the database with sample data
	@echo "$(BLUE)Seeding database...$(NC)"
	@cd backend && npm run db:seed
	@echo "$(GREEN)✓ Database seeded$(NC)"

db-studio: ## Open Prisma Studio (database GUI)
	@echo "$(BLUE)Opening Prisma Studio...$(NC)"
	@cd backend && npm run db:studio

db-setup-rls: ## Setup Row Level Security policies
	@echo "$(BLUE)Setting up RLS policies...$(NC)"
	@cd backend && npm run db:setup-rls

db-reset: ## Reset database (drop all data and re-migrate)
	@echo "$(RED)Resetting database...$(NC)"
	@cd backend && npx prisma migrate reset --force
	@echo "$(GREEN)✓ Database reset complete$(NC)"

# ============================================================================
# UTILITIES
# ============================================================================

stop-ports: ## Stop processes on dev ports (3000, 4001)
	@echo "$(YELLOW)Freeing up ports 3000 and 4001...$(NC)"
	$(call kill_port,3000)
	$(call kill_port,4001)
	@echo "$(GREEN)✓ Ports freed$(NC)"

stop: ## Stop all running processes and Docker containers
	@echo "$(YELLOW)Stopping all services...$(NC)"
	$(call kill_port,3000)
	$(call kill_port,4001)
	$(call kill_port,4000)
	$(call kill_port,5432)
	$(call kill_port,6379)
	@-cd infra && docker-compose down 2>/dev/null || true
	@echo "$(GREEN)✓ All services stopped$(NC)"

stop-all: stop ## Alias for stop

clean: ## Clean all node_modules and build artifacts
	@echo "$(RED)Cleaning project...$(NC)"
	@rm -rf backend/node_modules backend/dist
	@rm -rf frontend/node_modules frontend/.next frontend/out
	@echo "$(GREEN)✓ Project cleaned$(NC)"

clean-all: stop clean docker-clean ## Stop everything, clean project, and remove Docker volumes
	@echo "$(GREEN)✓ Full cleanup complete$(NC)"

logs-backend: ## Tail backend logs (if using pino-pretty)
	@cd backend && npm run dev 2>&1 | npx pino-pretty

check: lint test ## Run linters and tests (CI check)
	@echo "$(GREEN)✓ All checks passed$(NC)"

status: ## Show status of all services
	@echo ""
	@echo "$(BLUE)╔══════════════════════════════════════════════════════════════╗$(NC)"
	@echo "$(BLUE)║                    Service Status                            ║$(NC)"
	@echo "$(BLUE)╚══════════════════════════════════════════════════════════════╝$(NC)"
	@echo ""
	@echo "  $(YELLOW)Docker:$(NC)"
	@if docker info > /dev/null 2>&1; then \
		echo "    Docker daemon: $(GREEN)Running$(NC)"; \
	else \
		echo "    Docker daemon: $(RED)Not running$(NC)"; \
	fi
	@echo ""
	@echo "  $(YELLOW)Ports:$(NC)"
	@if lsof -i :3000 > /dev/null 2>&1; then \
		echo "    Port 3000 (Frontend): $(GREEN)In use$(NC)"; \
	else \
		echo "    Port 3000 (Frontend): $(YELLOW)Available$(NC)"; \
	fi
	@if lsof -i :4001 > /dev/null 2>&1; then \
		echo "    Port 4001 (Backend):  $(GREEN)In use$(NC)"; \
	else \
		echo "    Port 4001 (Backend):  $(YELLOW)Available$(NC)"; \
	fi
	@if lsof -i :5432 > /dev/null 2>&1; then \
		echo "    Port 5432 (Postgres): $(GREEN)In use$(NC)"; \
	else \
		echo "    Port 5432 (Postgres): $(YELLOW)Available$(NC)"; \
	fi
	@if lsof -i :6379 > /dev/null 2>&1; then \
		echo "    Port 6379 (Redis):    $(GREEN)In use$(NC)"; \
	else \
		echo "    Port 6379 (Redis):    $(YELLOW)Available$(NC)"; \
	fi
	@echo ""

# ============================================================================
# QUICK START
# ============================================================================

setup: install ## First-time setup: install deps, start Docker, setup DB
	@echo "$(BLUE)Setting up project...$(NC)"
	@if docker info > /dev/null 2>&1; then \
		echo "$(BLUE)Docker detected, starting containers...$(NC)"; \
		make docker-up; \
		sleep 3; \
		make db-push; \
		make db-seed; \
	else \
		echo "$(YELLOW)Docker not running. Skipping Docker setup.$(NC)"; \
		echo "$(YELLOW)Make sure PostgreSQL is running and configured in backend/.env$(NC)"; \
	fi
	@echo ""
	@echo "$(GREEN)╔══════════════════════════════════════════════════════════════╗$(NC)"
	@echo "$(GREEN)║                    Setup Complete!                           ║$(NC)"
	@echo "$(GREEN)╚══════════════════════════════════════════════════════════════╝$(NC)"
	@echo ""
	@echo "  Run $(BLUE)make dev$(NC) to start development servers"
	@echo ""
	@echo "  $(YELLOW)URLs:$(NC)"
	@echo "    Frontend: http://localhost:3000"
	@echo "    Backend:  http://localhost:4001"
	@echo "    API Docs: http://localhost:4001/api-docs"
	@echo ""

# ============================================================================
# PRODUCTION
# ============================================================================

prod-build: build ## Build for production
	@echo "$(GREEN)✓ Production build complete$(NC)"

prod-start: ## Start production servers
	@echo "$(BLUE)Starting production servers...$(NC)"
	@cd backend && npm start &
	@cd frontend && npm start

# ============================================================================
# INFO
# ============================================================================

info: ## Show project information
	@echo ""
	@echo "$(BLUE)╔══════════════════════════════════════════════════════════════╗$(NC)"
	@echo "$(BLUE)║              AI Money Tracker - Project Info                 ║$(NC)"
	@echo "$(BLUE)╚══════════════════════════════════════════════════════════════╝$(NC)"
	@echo ""
	@echo "  $(YELLOW)Backend:$(NC)"
	@echo "    - Framework: Express.js + TypeScript"
	@echo "    - Database:  PostgreSQL (pgvector)"
	@echo "    - ORM:       Prisma"
	@echo "    - Port:      4001"
	@echo ""
	@echo "  $(YELLOW)Frontend:$(NC)"
	@echo "    - Framework: Next.js 15 + React 18"
	@echo "    - Styling:   Tailwind CSS"
	@echo "    - Port:      3000"
	@echo ""
	@echo "  $(YELLOW)Infrastructure:$(NC)"
	@echo "    - PostgreSQL: localhost:5432"
	@echo "    - Redis:      localhost:6379"
	@echo ""

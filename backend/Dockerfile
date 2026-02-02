# Build stage
FROM node:20-alpine AS builder

WORKDIR /app

# Copy all source files first
COPY package*.json ./
COPY prisma ./prisma/
COPY tsconfig.json ./
COPY src ./src/
COPY scripts ./scripts/

# Install dependencies (skip postinstall for Docker build)
RUN npm ci --ignore-scripts

# Generate Prisma client
RUN npx prisma generate

# Build TypeScript
RUN npx tsc

# Production stage
FROM node:20-alpine AS production

WORKDIR /app

# Install PostgreSQL client and Redis CLI for health checks and setup
RUN apk add --no-cache postgresql-client redis

# Create non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

# Copy necessary files
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/scripts ./scripts
COPY --from=builder /app/package*.json ./

# Copy entrypoint script
COPY docker-entrypoint.sh /usr/local/bin/
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

# Copy infra files for init.sql
COPY --from=builder /app/../infra/init.sql ./infra/init.sql 2>/dev/null || true

# Set ownership
RUN chown -R nodejs:nodejs /app

USER nodejs

EXPOSE 4000

ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["node", "dist/index.js"]

# Development stage
FROM node:20-alpine AS development

WORKDIR /app

# Install PostgreSQL client and Redis CLI for health checks and setup
RUN apk add --no-cache postgresql-client redis

# Install dependencies (skip postinstall to avoid build before source is copied)
COPY package*.json ./
COPY prisma ./prisma/
COPY scripts ./scripts/

RUN npm ci --ignore-scripts

# Generate Prisma client
RUN npx prisma generate

# Copy source code
COPY . .

# Copy entrypoint script
COPY docker-entrypoint.sh /usr/local/bin/
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

EXPOSE 4000

ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["npm", "run", "dev"]

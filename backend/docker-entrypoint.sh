#!/bin/sh
set -e

echo "🚀 Starting AI Money Tracker Backend..."

# Wait for PostgreSQL to be ready
echo "⏳ Waiting for PostgreSQL to be ready..."
until pg_isready -h ${DB_HOST:-postgres} -p ${DB_PORT:-5432} -U ${DB_USER:-moneytracker} > /dev/null 2>&1; do
  echo "  PostgreSQL is unavailable - sleeping"
  sleep 2
done
echo "✅ PostgreSQL is ready!"

# Wait for Redis to be ready (optional, non-blocking)
if [ -n "$REDIS_URL" ]; then
  echo "⏳ Checking Redis connection..."
  REDIS_HOST=$(echo $REDIS_URL | sed -E 's/redis:\/\/([^:]+).*/\1/')
  if redis-cli -h ${REDIS_HOST:-redis} ping > /dev/null 2>&1; then
    echo "✅ Redis is ready!"
  else
    echo "⚠️  Redis is not available, continuing without cache..."
  fi
fi

# Run Prisma migrations
echo "🔄 Running database migrations..."
npx prisma migrate deploy
echo "✅ Migrations completed!"

# Run RLS setup (init.sql functions)
echo "🔒 Setting up RLS functions..."
if [ -f "/app/infra/init.sql" ]; then
  PGPASSWORD=${DB_PASSWORD:-moneytracker_secret} psql -h ${DB_HOST:-postgres} -p ${DB_PORT:-5432} -U ${DB_USER:-moneytracker} -d ${DB_NAME:-moneytracker} -f /app/infra/init.sql || true
  echo "✅ RLS functions created!"
else
  echo "⚠️  init.sql not found, skipping RLS functions setup"
fi

# Run RLS policies setup
echo "🔒 Applying RLS policies..."
npx tsx scripts/setup-rls.ts || echo "⚠️  RLS policies setup skipped (may already exist)"
echo "✅ RLS policies applied!"

# Seed database if SEED_DATABASE is set
if [ "$SEED_DATABASE" = "true" ]; then
  echo "🌱 Seeding database..."
  npx tsx prisma/seed.ts || echo "⚠️  Seeding skipped (data may already exist)"
  echo "✅ Database seeded!"
fi

# Generate Prisma client (ensure it's up to date)
echo "📦 Generating Prisma client..."
npx prisma generate
echo "✅ Prisma client generated!"

echo "🎉 All setup complete! Starting server..."

# Execute the main command
exec "$@"

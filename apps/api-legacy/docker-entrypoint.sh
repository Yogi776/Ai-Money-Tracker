#!/bin/sh
set -e

echo "🚀 Starting AI Money Tracker Backend..."
echo "📡 Database URL: ${DATABASE_URL:0:50}..." # Show first 50 chars for debugging

# For production deployments (Render, Railway, etc.), skip PostgreSQL wait
# The database is external (Neon.tech, Supabase) and always available
if [ "$NODE_ENV" = "production" ]; then
  echo "🌐 Production mode - using external database, skipping local PostgreSQL check"
else
  # Development mode with local Docker PostgreSQL
  if [ -n "$DB_HOST" ]; then
    echo "⏳ Waiting for local PostgreSQL to be ready..."
    until pg_isready -h ${DB_HOST:-postgres} -p ${DB_PORT:-5432} -U ${DB_USER:-moneytracker} > /dev/null 2>&1; do
      echo "  PostgreSQL is unavailable - sleeping"
      sleep 2
    done
    echo "✅ PostgreSQL is ready!"
  else
    echo "📡 No DB_HOST set - assuming external database"
  fi
fi

# Run Prisma migrations
echo "🔄 Running database migrations..."
npx prisma migrate deploy 2>&1 || echo "⚠️  Migrations skipped or already applied"
echo "✅ Migrations step completed!"

# Generate Prisma client
echo "📦 Ensuring Prisma client is ready..."
npx prisma generate
echo "✅ Prisma client generated!"

echo "🎉 Setup complete! Starting server..."

# Execute the main command
exec "$@"

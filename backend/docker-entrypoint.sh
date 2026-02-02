#!/bin/sh
set -e

echo "🚀 Starting AI Money Tracker Backend..."

# Check if using external database (Neon.tech, Supabase, etc.)
# External databases don't need pg_isready check
if echo "$DATABASE_URL" | grep -qE "(neon\.tech|supabase|render\.com|railway\.app)"; then
  echo "📡 Using external database, skipping local PostgreSQL check..."
else
  # Wait for local PostgreSQL to be ready (Docker Compose only)
  echo "⏳ Waiting for PostgreSQL to be ready..."
  until pg_isready -h ${DB_HOST:-postgres} -p ${DB_PORT:-5432} -U ${DB_USER:-moneytracker} > /dev/null 2>&1; do
    echo "  PostgreSQL is unavailable - sleeping"
    sleep 2
  done
  echo "✅ PostgreSQL is ready!"
fi

# Run Prisma migrations (works with any database)
echo "🔄 Running database migrations..."
npx prisma migrate deploy || echo "⚠️  Migrations skipped (may need manual migration)"
echo "✅ Migrations step completed!"

# Generate Prisma client (ensure it's up to date)
echo "📦 Ensuring Prisma client is ready..."
npx prisma generate
echo "✅ Prisma client generated!"

echo "🎉 Setup complete! Starting server..."

# Execute the main command
exec "$@"

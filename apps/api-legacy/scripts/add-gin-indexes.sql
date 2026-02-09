-- Performance Optimization: GIN Indexes for PostgreSQL
-- Run this script after Prisma migrations to add specialized indexes

-- GIN index for tags array search (enables fast array containment queries)
CREATE INDEX IF NOT EXISTS idx_transactions_tags_gin 
  ON transactions USING GIN(tags);

-- GIN index for full-text search on searchTsv column
-- This enables efficient tsvector searches using @@ operator
CREATE INDEX IF NOT EXISTS idx_transactions_search_tsv 
  ON transactions USING GIN(search_tsv);

-- Trigram index for fuzzy text search on merchant field (if pg_trgm extension is enabled)
-- This enables efficient ILIKE '%pattern%' queries
CREATE INDEX IF NOT EXISTS idx_transactions_merchant_trgm 
  ON transactions USING GIN(merchant gin_trgm_ops);

-- Trigram index for notes field
CREATE INDEX IF NOT EXISTS idx_transactions_notes_trgm 
  ON transactions USING GIN(notes gin_trgm_ops);

-- Verify indexes were created
SELECT indexname, indexdef 
FROM pg_indexes 
WHERE tablename = 'transactions' 
  AND indexname LIKE '%gin%' OR indexname LIKE '%trgm%';

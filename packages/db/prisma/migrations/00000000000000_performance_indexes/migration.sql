-- Performance Optimization: Additional Indexes
-- Part of 90-day optimization checklist (Section 15)

-- ===========================================================================
-- Composite indexes for common query patterns
-- ===========================================================================

-- Transaction queries by user + date (most common query)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_tx_user_occurred_desc
  ON transactions ("user_id", "occurred_at" DESC);

-- Transaction queries by user + category + date
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_tx_user_category_occurred
  ON transactions ("user_id", "category_id", "occurred_at" DESC);

-- Transaction queries by user + type + date
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_tx_user_type_occurred
  ON transactions ("user_id", "type", "occurred_at" DESC);

-- ===========================================================================
-- Partial indexes for active records (smaller, faster)
-- ===========================================================================

-- Active recurring rules ready to execute
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_recurring_active_next_run
  ON recurring_rules ("next_run_at")
  WHERE "is_active" = true;

-- Active budgets for a user
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_budget_active_user
  ON category_budgets ("user_id")
  WHERE "is_active" = true;

-- Active loans for a user
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_loans_active_user
  ON loans ("user_id")
  WHERE status = 'active' AND "deleted_at" IS NULL;

-- ===========================================================================
-- GIN indexes for array/text search operations
-- ===========================================================================

-- Tags array search
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_tx_tags_gin
  ON transactions USING GIN (tags);

-- Full-text search vector
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_tx_search_tsv_gin
  ON transactions USING GIN (search_tsv);

-- ===========================================================================
-- Outbox event processing
-- ===========================================================================

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_outbox_unprocessed
  ON outbox_events ("created_at")
  WHERE "processed_at" IS NULL;

-- ===========================================================================
-- Audit log queries
-- ===========================================================================

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_user_action
  ON audit_logs ("user_id", "action", "created_at" DESC);

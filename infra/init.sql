-- AI Money Tracker - Database Initialization
-- Enable required extensions

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "vector";

-- Create custom types
DO $$ BEGIN
    CREATE TYPE transaction_type AS ENUM ('expense', 'income');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE frequency_type AS ENUM ('daily', 'weekly', 'monthly', 'quarterly', 'yearly');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE message_role AS ENUM ('user', 'assistant', 'system', 'tool');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Function to set RLS context
CREATE OR REPLACE FUNCTION set_current_user_id(user_id UUID)
RETURNS void AS $$
BEGIN
    PERFORM set_config('app.current_user_id', user_id::text, false);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get current user ID (with fallback for migrations)
CREATE OR REPLACE FUNCTION get_current_user_id()
RETURNS UUID AS $$
BEGIN
    RETURN NULLIF(current_setting('app.current_user_id', true), '')::UUID;
EXCEPTION
    WHEN others THEN
        RETURN NULL;
END;
$$ LANGUAGE plpgsql STABLE;

-- Create tables (Prisma will manage these, but we define RLS policies here)

-- Users table (no RLS - managed by auth)
-- Note: Actual table creation is handled by Prisma migrations

-- Function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function to generate search vector for transactions
CREATE OR REPLACE FUNCTION generate_transaction_search_vector()
RETURNS TRIGGER AS $$
BEGIN
    NEW.search_tsv := setweight(to_tsvector('english', COALESCE(NEW.merchant, '')), 'A') ||
                      setweight(to_tsvector('english', COALESCE(NEW.notes, '')), 'B') ||
                      setweight(to_tsvector('english', COALESCE(array_to_string(NEW.tags, ' '), '')), 'C');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- RLS Policies (applied after Prisma creates tables)
-- These will be created by a post-migration script

-- Policy creation function (called after migrations)
CREATE OR REPLACE FUNCTION setup_rls_policies()
RETURNS void AS $$
BEGIN
    -- Categories RLS
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'categories') THEN
        ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
        
        DROP POLICY IF EXISTS categories_isolation ON categories;
        CREATE POLICY categories_isolation ON categories
            USING (user_id = get_current_user_id() OR get_current_user_id() IS NULL);
        
        DROP POLICY IF EXISTS categories_insert ON categories;
        CREATE POLICY categories_insert ON categories
            FOR INSERT WITH CHECK (user_id = get_current_user_id() OR get_current_user_id() IS NULL);
    END IF;

    -- Transactions RLS
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'transactions') THEN
        ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
        
        DROP POLICY IF EXISTS transactions_isolation ON transactions;
        CREATE POLICY transactions_isolation ON transactions
            USING (user_id = get_current_user_id() OR get_current_user_id() IS NULL);
        
        DROP POLICY IF EXISTS transactions_insert ON transactions;
        CREATE POLICY transactions_insert ON transactions
            FOR INSERT WITH CHECK (user_id = get_current_user_id() OR get_current_user_id() IS NULL);
    END IF;

    -- Recurring Rules RLS
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'recurring_rules') THEN
        ALTER TABLE recurring_rules ENABLE ROW LEVEL SECURITY;
        
        DROP POLICY IF EXISTS recurring_rules_isolation ON recurring_rules;
        CREATE POLICY recurring_rules_isolation ON recurring_rules
            USING (user_id = get_current_user_id() OR get_current_user_id() IS NULL);
        
        DROP POLICY IF EXISTS recurring_rules_insert ON recurring_rules;
        CREATE POLICY recurring_rules_insert ON recurring_rules
            FOR INSERT WITH CHECK (user_id = get_current_user_id() OR get_current_user_id() IS NULL);
    END IF;

    -- Assistant Conversations RLS
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'assistant_conversations') THEN
        ALTER TABLE assistant_conversations ENABLE ROW LEVEL SECURITY;
        
        DROP POLICY IF EXISTS conversations_isolation ON assistant_conversations;
        CREATE POLICY conversations_isolation ON assistant_conversations
            USING (user_id = get_current_user_id() OR get_current_user_id() IS NULL);
        
        DROP POLICY IF EXISTS conversations_insert ON assistant_conversations;
        CREATE POLICY conversations_insert ON assistant_conversations
            FOR INSERT WITH CHECK (user_id = get_current_user_id() OR get_current_user_id() IS NULL);
    END IF;

    -- Forecasts RLS
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'forecasts') THEN
        ALTER TABLE forecasts ENABLE ROW LEVEL SECURITY;
        
        DROP POLICY IF EXISTS forecasts_isolation ON forecasts;
        CREATE POLICY forecasts_isolation ON forecasts
            USING (user_id = get_current_user_id() OR get_current_user_id() IS NULL);
        
        DROP POLICY IF EXISTS forecasts_insert ON forecasts;
        CREATE POLICY forecasts_insert ON forecasts
            FOR INSERT WITH CHECK (user_id = get_current_user_id() OR get_current_user_id() IS NULL);
    END IF;

    -- User Financial Profiles RLS
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'user_financial_profiles') THEN
        ALTER TABLE user_financial_profiles ENABLE ROW LEVEL SECURITY;
        
        DROP POLICY IF EXISTS profiles_isolation ON user_financial_profiles;
        CREATE POLICY profiles_isolation ON user_financial_profiles
            USING (user_id = get_current_user_id() OR get_current_user_id() IS NULL);
        
        DROP POLICY IF EXISTS profiles_insert ON user_financial_profiles;
        CREATE POLICY profiles_insert ON user_financial_profiles
            FOR INSERT WITH CHECK (user_id = get_current_user_id() OR get_current_user_id() IS NULL);
    END IF;

    -- Financial Goals RLS
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'financial_goals') THEN
        ALTER TABLE financial_goals ENABLE ROW LEVEL SECURITY;
        
        DROP POLICY IF EXISTS goals_isolation ON financial_goals;
        CREATE POLICY goals_isolation ON financial_goals
            USING (user_id = get_current_user_id() OR get_current_user_id() IS NULL);
        
        DROP POLICY IF EXISTS goals_insert ON financial_goals;
        CREATE POLICY goals_insert ON financial_goals
            FOR INSERT WITH CHECK (user_id = get_current_user_id() OR get_current_user_id() IS NULL);
    END IF;

    -- Saved Searches RLS
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'saved_searches') THEN
        ALTER TABLE saved_searches ENABLE ROW LEVEL SECURITY;
        
        DROP POLICY IF EXISTS saved_searches_isolation ON saved_searches;
        CREATE POLICY saved_searches_isolation ON saved_searches
            USING (user_id = get_current_user_id() OR get_current_user_id() IS NULL);
        
        DROP POLICY IF EXISTS saved_searches_insert ON saved_searches;
        CREATE POLICY saved_searches_insert ON saved_searches
            FOR INSERT WITH CHECK (user_id = get_current_user_id() OR get_current_user_id() IS NULL);
    END IF;

    -- Forecast Accuracy RLS (via forecast_id relation)
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'forecast_accuracy') THEN
        ALTER TABLE forecast_accuracy ENABLE ROW LEVEL SECURITY;
        
        DROP POLICY IF EXISTS forecast_accuracy_isolation ON forecast_accuracy;
        CREATE POLICY forecast_accuracy_isolation ON forecast_accuracy
            USING (
                forecast_id IN (
                    SELECT id FROM forecasts 
                    WHERE user_id = get_current_user_id() OR get_current_user_id() IS NULL
                )
            );
        
        DROP POLICY IF EXISTS forecast_accuracy_insert ON forecast_accuracy;
        CREATE POLICY forecast_accuracy_insert ON forecast_accuracy
            FOR INSERT WITH CHECK (
                forecast_id IN (
                    SELECT id FROM forecasts 
                    WHERE user_id = get_current_user_id() OR get_current_user_id() IS NULL
                )
            );
    END IF;

    -- Category Budgets RLS (SECURITY FIX: previously missing)
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'category_budgets') THEN
        ALTER TABLE category_budgets ENABLE ROW LEVEL SECURITY;
        
        DROP POLICY IF EXISTS category_budgets_isolation ON category_budgets;
        CREATE POLICY category_budgets_isolation ON category_budgets
            USING (user_id = get_current_user_id() OR get_current_user_id() IS NULL);
        
        DROP POLICY IF EXISTS category_budgets_insert ON category_budgets;
        CREATE POLICY category_budgets_insert ON category_budgets
            FOR INSERT WITH CHECK (user_id = get_current_user_id() OR get_current_user_id() IS NULL);
    END IF;

    -- User Streaks RLS (SECURITY FIX: previously missing)
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'user_streaks') THEN
        ALTER TABLE user_streaks ENABLE ROW LEVEL SECURITY;
        
        DROP POLICY IF EXISTS user_streaks_isolation ON user_streaks;
        CREATE POLICY user_streaks_isolation ON user_streaks
            USING (user_id = get_current_user_id() OR get_current_user_id() IS NULL);
        
        DROP POLICY IF EXISTS user_streaks_insert ON user_streaks;
        CREATE POLICY user_streaks_insert ON user_streaks
            FOR INSERT WITH CHECK (user_id = get_current_user_id() OR get_current_user_id() IS NULL);
    END IF;

    -- User Badges RLS (SECURITY FIX: previously missing)
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'user_badges') THEN
        ALTER TABLE user_badges ENABLE ROW LEVEL SECURITY;
        
        DROP POLICY IF EXISTS user_badges_isolation ON user_badges;
        CREATE POLICY user_badges_isolation ON user_badges
            USING (user_id = get_current_user_id() OR get_current_user_id() IS NULL);
        
        DROP POLICY IF EXISTS user_badges_insert ON user_badges;
        CREATE POLICY user_badges_insert ON user_badges
            FOR INSERT WITH CHECK (user_id = get_current_user_id() OR get_current_user_id() IS NULL);
    END IF;

    -- Assistant Messages RLS via conversation subquery (SECURITY FIX: previously missing)
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'assistant_messages') THEN
        ALTER TABLE assistant_messages ENABLE ROW LEVEL SECURITY;
        
        DROP POLICY IF EXISTS assistant_messages_isolation ON assistant_messages;
        CREATE POLICY assistant_messages_isolation ON assistant_messages
            USING (
                conversation_id IN (
                    SELECT id FROM assistant_conversations
                    WHERE user_id = get_current_user_id() OR get_current_user_id() IS NULL
                )
            );
        
        DROP POLICY IF EXISTS assistant_messages_insert ON assistant_messages;
        CREATE POLICY assistant_messages_insert ON assistant_messages
            FOR INSERT WITH CHECK (
                conversation_id IN (
                    SELECT id FROM assistant_conversations
                    WHERE user_id = get_current_user_id() OR get_current_user_id() IS NULL
                )
            );
    END IF;

    RAISE NOTICE 'RLS policies have been set up successfully';
END;
$$ LANGUAGE plpgsql;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION set_current_user_id(UUID) TO PUBLIC;
GRANT EXECUTE ON FUNCTION get_current_user_id() TO PUBLIC;
GRANT EXECUTE ON FUNCTION setup_rls_policies() TO PUBLIC;

-- ==============================================================================
-- SALES AGENT — Migration: Make Referral Code Optional on sales_agents
-- ==============================================================================

ALTER TABLE "sales_agents" ALTER COLUMN "referral_code" DROP NOT NULL;

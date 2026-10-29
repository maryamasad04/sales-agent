-- ==============================================================================
-- SALES AGENT — Migration: Phase 1 Foundations
-- 1. Product Master (Enum & Table)
-- 2. SalesTeam: team_lead_id optional foreign key to sales_agents
-- 3. SalesTarget: optional agent_id and nullable team_id
-- ==============================================================================

-- 1. Product Master
CREATE TYPE "ProductStatus" AS ENUM ('ACTIVE', 'INACTIVE');

CREATE TABLE "products" (
    "id" UUID NOT NULL,
    "product_code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "unit_price" DECIMAL(14,2) NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'INR',
    "status" "ProductStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "products_product_code_key" ON "products"("product_code");
CREATE INDEX "products_status_idx" ON "products"("status");
CREATE INDEX "products_product_code_idx" ON "products"("product_code");

-- 2. SalesTeam team_lead_id
ALTER TABLE "sales_teams" ADD COLUMN "team_lead_id" UUID;
CREATE INDEX "sales_teams_team_lead_id_idx" ON "sales_teams"("team_lead_id");
ALTER TABLE "sales_teams" ADD CONSTRAINT "sales_teams_team_lead_id_fkey" FOREIGN KEY ("team_lead_id") REFERENCES "sales_agents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 3. SalesTarget agent_id and optional team_id
ALTER TABLE "sales_targets" ALTER COLUMN "team_id" DROP NOT NULL;
ALTER TABLE "sales_targets" ADD COLUMN "agent_id" UUID;
CREATE UNIQUE INDEX "sales_targets_agent_id_period_key" ON "sales_targets"("agent_id", "period");
CREATE INDEX "sales_targets_agent_id_idx" ON "sales_targets"("agent_id");
ALTER TABLE "sales_targets" ADD CONSTRAINT "sales_targets_agent_id_fkey" FOREIGN KEY ("agent_id") REFERENCES "sales_agents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

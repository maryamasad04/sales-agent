-- ==============================================================================
-- SALES AGENT — Migration: Phase 2 Commission Matrix
-- Adds MatrixTierStatus enum and commission_matrix_tiers table
-- ==============================================================================

CREATE TYPE "MatrixTierStatus" AS ENUM ('ACTIVE', 'INACTIVE');

CREATE TABLE "commission_matrix_tiers" (
    "id" UUID NOT NULL,
    "tier_name" TEXT,
    "min_sales" DECIMAL(14,2) NOT NULL,
    "max_sales" DECIMAL(14,2) NOT NULL,
    "commission_rate_pct" DECIMAL(5,2) NOT NULL,
    "status" "MatrixTierStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "commission_matrix_tiers_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "commission_matrix_tiers_status_idx" ON "commission_matrix_tiers"("status");
CREATE INDEX "commission_matrix_tiers_min_sales_max_sales_idx" ON "commission_matrix_tiers"("min_sales", "max_sales");

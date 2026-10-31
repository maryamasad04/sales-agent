-- ==============================================================================
-- SALES AGENT — Migration: Phase 0 Core Models
-- Initial baseline schema for identity, agents, calculations, rules, payouts, audit
-- ==============================================================================

-- CreateEnum
CREATE TYPE "AdminRole" AS ENUM ('ADMIN', 'APPROVER', 'PREPARER', 'VIEWER');

-- CreateEnum
CREATE TYPE "AdminStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'INACTIVE');

-- CreateEnum
CREATE TYPE "AgentStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "TeamStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "SaleStatus" AS ENUM ('CAPTURED', 'VALIDATED', 'PENDING_ATTRIBUTION', 'QUALIFYING', 'CANCELLED', 'REFUNDED', 'ADJUSTED', 'REJECTED');

-- CreateEnum
CREATE TYPE "SaleChannel" AS ENUM ('REFERRAL', 'MANUAL', 'OFFLINE', 'INTEGRATION');

-- CreateEnum
CREATE TYPE "AttributionMethod" AS ENUM ('REFERRAL_CODE', 'MANUAL_ASSIGNMENT', 'ADMIN_OVERRIDE');

-- CreateEnum
CREATE TYPE "TargetStatus" AS ENUM ('ACTIVE', 'REVISED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PoolFormulaType" AS ENUM ('PERCENTAGE_OF_ELIGIBLE_SALES', 'PERCENTAGE_OF_FIXED_BUDGET', 'CUSTOM_APPROVED_BASE');

-- CreateEnum
CREATE TYPE "ValueBasis" AS ENUM ('NET', 'GROSS');

-- CreateEnum
CREATE TYPE "RuleStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'SUPERSEDED', 'RETIRED');

-- CreateEnum
CREATE TYPE "AllocationMethod" AS ENUM ('SALES_CONTRIBUTION', 'EQUAL', 'WEIGHTED', 'MANUAL');

-- CreateEnum
CREATE TYPE "CalculationStatus" AS ENUM ('DRAFT', 'READY', 'APPROVED', 'REJECTED', 'LOCKED');

-- CreateEnum
CREATE TYPE "AllocationStatus" AS ENUM ('PROPOSED', 'APPROVED', 'PART_PAID', 'PAID', 'ADJUSTED');

-- CreateEnum
CREATE TYPE "ApprovalDecision" AS ENUM ('APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "PayoutStatus" AS ENUM ('RECORDED', 'REVERSED');

-- CreateEnum
CREATE TYPE "AdjustmentType" AS ENUM ('REVERSAL', 'CLAWBACK', 'CARRY_FORWARD', 'ALLOCATION_CORRECTION');

-- CreateEnum
CREATE TYPE "PeriodState" AS ENUM ('OPEN', 'IN_REVIEW', 'APPROVED', 'CLOSED');

-- CreateEnum
CREATE TYPE "NotificationSeverity" AS ENUM ('INFO', 'WARNING', 'ERROR', 'CRITICAL');

-- CreateEnum
CREATE TYPE "IntegrationEventStatus" AS ENUM ('RECEIVED', 'PROCESSED', 'FAILED', 'DEAD_LETTER');

-- CreateTable
CREATE TABLE "administrators" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "first_name" TEXT NOT NULL,
    "last_name" TEXT NOT NULL,
    "role" "AdminRole" NOT NULL DEFAULT 'ADMIN',
    "status" "AdminStatus" NOT NULL DEFAULT 'ACTIVE',
    "totp_secret_encrypted" TEXT,
    "totp_enabled" BOOLEAN NOT NULL DEFAULT false,
    "failed_login_attempts" INTEGER NOT NULL DEFAULT 0,
    "lockout_until" TIMESTAMPTZ(6),
    "last_login_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "administrators_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth_sessions" (
    "id" UUID NOT NULL,
    "admin_id" UUID NOT NULL,
    "session_token_hash" TEXT NOT NULL,
    "user_agent_summary" TEXT,
    "ip_address" TEXT,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "is_revoked" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auth_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "password_reset_tokens" (
    "id" UUID NOT NULL,
    "admin_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "used_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales_agents" (
    "id" UUID NOT NULL,
    "agent_code" TEXT NOT NULL,
    "first_name" TEXT NOT NULL,
    "last_name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "referral_code" TEXT NOT NULL,
    "status" "AgentStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "sales_agents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales_teams" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" "TeamStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "sales_teams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales_team_memberships" (
    "id" UUID NOT NULL,
    "team_id" UUID NOT NULL,
    "agent_id" UUID NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "sales_team_memberships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales_records" (
    "id" UUID NOT NULL,
    "source_system" TEXT NOT NULL,
    "source_transaction_id" TEXT NOT NULL,
    "business_owner_ref" TEXT,
    "sale_date" TIMESTAMPTZ(6) NOT NULL,
    "gross_amount" DECIMAL(14,2) NOT NULL,
    "eligible_amount" DECIMAL(14,2) NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'INR',
    "status" "SaleStatus" NOT NULL DEFAULT 'CAPTURED',
    "channel" "SaleChannel" NOT NULL DEFAULT 'REFERRAL',
    "notes" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "sales_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales_attributions" (
    "id" UUID NOT NULL,
    "sale_id" UUID NOT NULL,
    "agent_id" UUID NOT NULL,
    "method" "AttributionMethod" NOT NULL DEFAULT 'REFERRAL_CODE',
    "referral_code" TEXT,
    "assigned_by" UUID,
    "reason" TEXT,
    "is_current" BOOLEAN NOT NULL DEFAULT true,
    "assigned_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sales_attributions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "referral_events" (
    "id" UUID NOT NULL,
    "referral_code" TEXT NOT NULL,
    "agent_id" UUID,
    "business_owner_ref" TEXT,
    "occurred_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "source_url" TEXT,
    "metadata" JSONB,

    CONSTRAINT "referral_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales_targets" (
    "id" UUID NOT NULL,
    "team_id" UUID NOT NULL,
    "period" CHAR(7) NOT NULL,
    "target_amount" DECIMAL(14,2) NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'INR',
    "status" "TargetStatus" NOT NULL DEFAULT 'ACTIVE',
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "sales_targets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "incentive_rule_versions" (
    "id" UUID NOT NULL,
    "rule_name" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "formula_type" "PoolFormulaType" NOT NULL DEFAULT 'PERCENTAGE_OF_ELIGIBLE_SALES',
    "value_basis" "ValueBasis" NOT NULL DEFAULT 'NET',
    "below_target_rate" DECIMAL(7,4) NOT NULL,
    "target_met_rate" DECIMAL(7,4) NOT NULL,
    "fixed_budget_amount" DECIMAL(14,2),
    "cap_amount" DECIMAL(14,2),
    "floor_amount" DECIMAL(14,2),
    "tier_threshold_pct" DECIMAL(7,4) NOT NULL DEFAULT 100.0000,
    "effective_from" DATE NOT NULL,
    "effective_to" DATE,
    "status" "RuleStatus" NOT NULL DEFAULT 'DRAFT',
    "created_by" UUID,
    "published_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "incentive_rule_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "incentive_calculations" (
    "id" UUID NOT NULL,
    "team_id" UUID NOT NULL,
    "period" CHAR(7) NOT NULL,
    "draft_number" INTEGER NOT NULL DEFAULT 1,
    "target_id" UUID,
    "target_amount" DECIMAL(14,2),
    "eligible_sales" DECIMAL(14,2) NOT NULL,
    "eligible_sale_count" INTEGER NOT NULL DEFAULT 0,
    "source_hash" TEXT NOT NULL,
    "achievement_pct" DECIMAL(10,4) NOT NULL,
    "rule_version_id" UUID NOT NULL,
    "rule_tier" TEXT NOT NULL,
    "pool_basis_type" TEXT NOT NULL,
    "pool_basis_amount" DECIMAL(14,2) NOT NULL,
    "rate" DECIMAL(7,4) NOT NULL,
    "pool_unrounded" DECIMAL(18,6) NOT NULL,
    "pool_amount" DECIMAL(14,2) NOT NULL,
    "allocation_method" "AllocationMethod" NOT NULL DEFAULT 'SALES_CONTRIBUTION',
    "status" "CalculationStatus" NOT NULL DEFAULT 'DRAFT',
    "calculated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approved_at" TIMESTAMPTZ(6),
    "approved_by" UUID,
    "rejection_reason" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "incentive_calculations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "incentive_allocations" (
    "id" UUID NOT NULL,
    "calculation_id" UUID NOT NULL,
    "agent_id" UUID NOT NULL,
    "attributed_sales_amount" DECIMAL(14,2) NOT NULL DEFAULT 0.00,
    "weight" DECIMAL(8,4),
    "raw_share_amount" DECIMAL(18,6) NOT NULL,
    "truncated_amount" DECIMAL(14,2) NOT NULL,
    "rounding_adjustment" DECIMAL(4,2) NOT NULL DEFAULT 0.00,
    "amount" DECIMAL(14,2) NOT NULL,
    "status" "AllocationStatus" NOT NULL DEFAULT 'PROPOSED',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "incentive_allocations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "incentive_approvals" (
    "id" UUID NOT NULL,
    "calculation_id" UUID NOT NULL,
    "decision" "ApprovalDecision" NOT NULL,
    "actor_id" UUID NOT NULL,
    "reason" TEXT,
    "decided_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "incentive_approvals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payouts" (
    "id" UUID NOT NULL,
    "allocation_id" UUID NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "paid_on" DATE NOT NULL,
    "payment_reference" TEXT,
    "status" "PayoutStatus" NOT NULL DEFAULT 'RECORDED',
    "recorded_by" UUID NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "payouts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payout_adjustments" (
    "id" UUID NOT NULL,
    "payout_id" UUID,
    "allocation_id" UUID,
    "adjustment_type" "AdjustmentType" NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "reason" TEXT NOT NULL,
    "recorded_by" UUID NOT NULL,
    "effective_period" CHAR(7) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payout_adjustments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "period_states" (
    "id" UUID NOT NULL,
    "period" CHAR(7) NOT NULL,
    "state" "PeriodState" NOT NULL DEFAULT 'OPEN',
    "changed_by" UUID,
    "reason" TEXT,
    "opened_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "period_states_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "actor_id" UUID,
    "actor_email" TEXT,
    "action" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "request_id" TEXT,
    "ip_address" TEXT,
    "before_state" JSONB,
    "after_state" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "severity" "NotificationSeverity" NOT NULL DEFAULT 'INFO',
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "is_dismissed" BOOLEAN NOT NULL DEFAULT false,
    "entity_type" TEXT,
    "entity_id" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_settings" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "description" TEXT,
    "updated_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "application_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "system_info" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "system_info_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "integration_events" (
    "id" UUID NOT NULL,
    "event_id" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "event_type" TEXT NOT NULL,
    "payload_hash" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "status" "IntegrationEventStatus" NOT NULL DEFAULT 'RECEIVED',
    "retry_count" INTEGER NOT NULL DEFAULT 0,
    "error_message" TEXT,
    "received_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processed_at" TIMESTAMPTZ(6),

    CONSTRAINT "integration_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "idempotency_records" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "request_hash" TEXT NOT NULL,
    "response_status" INTEGER NOT NULL,
    "response_body" JSONB NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "idempotency_records_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "administrators_email_key" ON "administrators"("email");

-- CreateIndex
CREATE UNIQUE INDEX "auth_sessions_session_token_hash_key" ON "auth_sessions"("session_token_hash");

-- CreateIndex
CREATE INDEX "auth_sessions_admin_id_idx" ON "auth_sessions"("admin_id");

-- CreateIndex
CREATE INDEX "auth_sessions_expires_at_idx" ON "auth_sessions"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "password_reset_tokens_token_hash_key" ON "password_reset_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "password_reset_tokens_admin_id_idx" ON "password_reset_tokens"("admin_id");

-- CreateIndex
CREATE UNIQUE INDEX "sales_agents_agent_code_key" ON "sales_agents"("agent_code");

-- CreateIndex
CREATE UNIQUE INDEX "sales_agents_email_key" ON "sales_agents"("email");

-- CreateIndex
CREATE UNIQUE INDEX "sales_agents_referral_code_key" ON "sales_agents"("referral_code");

-- CreateIndex
CREATE INDEX "sales_agents_status_idx" ON "sales_agents"("status");

-- CreateIndex
CREATE UNIQUE INDEX "sales_teams_name_key" ON "sales_teams"("name");

-- CreateIndex
CREATE INDEX "sales_teams_status_idx" ON "sales_teams"("status");

-- CreateIndex
CREATE INDEX "sales_team_memberships_agent_id_start_date_end_date_idx" ON "sales_team_memberships"("agent_id", "start_date", "end_date");

-- CreateIndex
CREATE INDEX "sales_team_memberships_team_id_idx" ON "sales_team_memberships"("team_id");

-- CreateIndex
CREATE INDEX "sales_records_sale_date_idx" ON "sales_records"("sale_date");

-- CreateIndex
CREATE INDEX "sales_records_status_idx" ON "sales_records"("status");

-- CreateIndex
CREATE INDEX "sales_records_business_owner_ref_idx" ON "sales_records"("business_owner_ref");

-- CreateIndex
CREATE UNIQUE INDEX "sales_records_source_system_source_transaction_id_key" ON "sales_records"("source_system", "source_transaction_id");

-- CreateIndex
CREATE INDEX "sales_attributions_sale_id_is_current_idx" ON "sales_attributions"("sale_id", "is_current");

-- CreateIndex
CREATE INDEX "sales_attributions_agent_id_idx" ON "sales_attributions"("agent_id");

-- CreateIndex
CREATE INDEX "referral_events_referral_code_idx" ON "referral_events"("referral_code");

-- CreateIndex
CREATE INDEX "referral_events_agent_id_idx" ON "referral_events"("agent_id");

-- CreateIndex
CREATE INDEX "referral_events_occurred_at_idx" ON "referral_events"("occurred_at");

-- CreateIndex
CREATE INDEX "sales_targets_period_idx" ON "sales_targets"("period");

-- CreateIndex
CREATE INDEX "sales_targets_team_id_idx" ON "sales_targets"("team_id");

-- CreateIndex
CREATE UNIQUE INDEX "sales_targets_team_id_period_key" ON "sales_targets"("team_id", "period");

-- CreateIndex
CREATE INDEX "incentive_rule_versions_status_idx" ON "incentive_rule_versions"("status");

-- CreateIndex
CREATE INDEX "incentive_rule_versions_effective_from_effective_to_idx" ON "incentive_rule_versions"("effective_from", "effective_to");

-- CreateIndex
CREATE UNIQUE INDEX "incentive_rule_versions_rule_name_version_key" ON "incentive_rule_versions"("rule_name", "version");

-- CreateIndex
CREATE INDEX "incentive_calculations_team_id_period_idx" ON "incentive_calculations"("team_id", "period");

-- CreateIndex
CREATE INDEX "incentive_calculations_status_idx" ON "incentive_calculations"("status");

-- CreateIndex
CREATE INDEX "incentive_calculations_period_idx" ON "incentive_calculations"("period");

-- CreateIndex
CREATE INDEX "incentive_allocations_agent_id_idx" ON "incentive_allocations"("agent_id");

-- CreateIndex
CREATE INDEX "incentive_allocations_status_idx" ON "incentive_allocations"("status");

-- CreateIndex
CREATE UNIQUE INDEX "incentive_allocations_calculation_id_agent_id_key" ON "incentive_allocations"("calculation_id", "agent_id");

-- CreateIndex
CREATE INDEX "incentive_approvals_calculation_id_idx" ON "incentive_approvals"("calculation_id");

-- CreateIndex
CREATE INDEX "incentive_approvals_actor_id_idx" ON "incentive_approvals"("actor_id");

-- CreateIndex
CREATE INDEX "payouts_allocation_id_idx" ON "payouts"("allocation_id");

-- CreateIndex
CREATE INDEX "payouts_status_idx" ON "payouts"("status");

-- CreateIndex
CREATE INDEX "payouts_paid_on_idx" ON "payouts"("paid_on");

-- CreateIndex
CREATE INDEX "payout_adjustments_payout_id_idx" ON "payout_adjustments"("payout_id");

-- CreateIndex
CREATE INDEX "payout_adjustments_allocation_id_idx" ON "payout_adjustments"("allocation_id");

-- CreateIndex
CREATE INDEX "payout_adjustments_effective_period_idx" ON "payout_adjustments"("effective_period");

-- CreateIndex
CREATE UNIQUE INDEX "period_states_period_key" ON "period_states"("period");

-- CreateIndex
CREATE INDEX "audit_logs_entity_type_entity_id_created_at_idx" ON "audit_logs"("entity_type", "entity_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_actor_id_idx" ON "audit_logs"("actor_id");

-- CreateIndex
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs"("created_at");

-- CreateIndex
CREATE INDEX "notifications_is_read_created_at_idx" ON "notifications"("is_read", "created_at");

-- CreateIndex
CREATE INDEX "notifications_severity_idx" ON "notifications"("severity");

-- CreateIndex
CREATE UNIQUE INDEX "application_settings_key_key" ON "application_settings"("key");

-- CreateIndex
CREATE UNIQUE INDEX "system_info_key_key" ON "system_info"("key");

-- CreateIndex
CREATE UNIQUE INDEX "integration_events_event_id_key" ON "integration_events"("event_id");

-- CreateIndex
CREATE INDEX "integration_events_event_id_idx" ON "integration_events"("event_id");

-- CreateIndex
CREATE INDEX "integration_events_status_idx" ON "integration_events"("status");

-- CreateIndex
CREATE INDEX "integration_events_received_at_idx" ON "integration_events"("received_at");

-- CreateIndex
CREATE INDEX "idempotency_records_expires_at_idx" ON "idempotency_records"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "idempotency_records_key_scope_key" ON "idempotency_records"("key", "scope");

-- AddForeignKey
ALTER TABLE "auth_sessions" ADD CONSTRAINT "auth_sessions_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "administrators"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "administrators"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_team_memberships" ADD CONSTRAINT "sales_team_memberships_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "sales_teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_team_memberships" ADD CONSTRAINT "sales_team_memberships_agent_id_fkey" FOREIGN KEY ("agent_id") REFERENCES "sales_agents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_attributions" ADD CONSTRAINT "sales_attributions_sale_id_fkey" FOREIGN KEY ("sale_id") REFERENCES "sales_records"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_attributions" ADD CONSTRAINT "sales_attributions_agent_id_fkey" FOREIGN KEY ("agent_id") REFERENCES "sales_agents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_attributions" ADD CONSTRAINT "sales_attributions_assigned_by_fkey" FOREIGN KEY ("assigned_by") REFERENCES "administrators"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "referral_events" ADD CONSTRAINT "referral_events_agent_id_fkey" FOREIGN KEY ("agent_id") REFERENCES "sales_agents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_targets" ADD CONSTRAINT "sales_targets_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "sales_teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incentive_rule_versions" ADD CONSTRAINT "incentive_rule_versions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "administrators"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incentive_calculations" ADD CONSTRAINT "incentive_calculations_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "sales_teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incentive_calculations" ADD CONSTRAINT "incentive_calculations_target_id_fkey" FOREIGN KEY ("target_id") REFERENCES "sales_targets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incentive_calculations" ADD CONSTRAINT "incentive_calculations_rule_version_id_fkey" FOREIGN KEY ("rule_version_id") REFERENCES "incentive_rule_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incentive_calculations" ADD CONSTRAINT "incentive_calculations_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "administrators"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incentive_allocations" ADD CONSTRAINT "incentive_allocations_calculation_id_fkey" FOREIGN KEY ("calculation_id") REFERENCES "incentive_calculations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incentive_allocations" ADD CONSTRAINT "incentive_allocations_agent_id_fkey" FOREIGN KEY ("agent_id") REFERENCES "sales_agents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incentive_approvals" ADD CONSTRAINT "incentive_approvals_calculation_id_fkey" FOREIGN KEY ("calculation_id") REFERENCES "incentive_calculations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incentive_approvals" ADD CONSTRAINT "incentive_approvals_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "administrators"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payouts" ADD CONSTRAINT "payouts_allocation_id_fkey" FOREIGN KEY ("allocation_id") REFERENCES "incentive_allocations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payouts" ADD CONSTRAINT "payouts_recorded_by_fkey" FOREIGN KEY ("recorded_by") REFERENCES "administrators"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payout_adjustments" ADD CONSTRAINT "payout_adjustments_payout_id_fkey" FOREIGN KEY ("payout_id") REFERENCES "payouts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payout_adjustments" ADD CONSTRAINT "payout_adjustments_allocation_id_fkey" FOREIGN KEY ("allocation_id") REFERENCES "incentive_allocations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payout_adjustments" ADD CONSTRAINT "payout_adjustments_recorded_by_fkey" FOREIGN KEY ("recorded_by") REFERENCES "administrators"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "period_states" ADD CONSTRAINT "period_states_changed_by_fkey" FOREIGN KEY ("changed_by") REFERENCES "administrators"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_settings" ADD CONSTRAINT "application_settings_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "administrators"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

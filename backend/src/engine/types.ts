import Decimal from 'decimal.js';

export type DecimalLike = string | number | Decimal;

/**
 * Supported pool formula patterns (Document 02 §5.1, Document 03 §10.1)
 */
export enum PoolFormulaType {
  PERCENTAGE_OF_ELIGIBLE_SALES = 'PERCENTAGE_OF_ELIGIBLE_SALES',
  PERCENTAGE_OF_FIXED_BUDGET = 'PERCENTAGE_OF_FIXED_BUDGET',
  CUSTOM_APPROVED_BASE = 'CUSTOM_APPROVED_BASE',
}

/**
 * Value basis (Document 02 §2.3, §4.2)
 */
export enum ValueBasis {
  NET = 'NET',
  GROSS = 'GROSS',
}

/**
 * Allocation methods (Document 02 §6.1)
 */
export enum AllocationMethod {
  SALES_CONTRIBUTION = 'SALES_CONTRIBUTION',
  EQUAL = 'EQUAL',
  WEIGHTED = 'WEIGHTED',
  MANUAL = 'MANUAL',
}

/**
 * Calculation tier names (Document 02 §4)
 */
export type RuleTier = 'BELOW_TARGET' | 'TARGET_MET' | string;

/**
 * Inputs for Achievement Calculation
 */
export interface AchievementInput {
  eligibleSales: DecimalLike;
  targetAmount: DecimalLike;
}

/**
 * Output of Achievement Calculation
 */
export interface AchievementResult {
  eligibleSales: Decimal;
  targetAmount: Decimal;
  achievementPct: Decimal;       // Exact achievement percentage (e.g. 112.0000 or 99.9996)
  achievementPctDisplay: string; // Formatted 2 decimal display (e.g. "112.00%" or "100.00%")
  gapToTarget: Decimal;          // max(target - sales, 0)
  surplusOverTarget: Decimal;    // max(sales - target, 0)
  isTargetMet: boolean;          // Exact comparison: eligibleSales >= targetAmount
}

/**
 * Configuration for Incentive Rate Selection
 */
export interface RateSelectionRule {
  ruleVersionId?: string;
  ruleName?: string;
  tierThresholdPct?: DecimalLike; // Default 100.0 (%)
  belowTargetRate: DecimalLike;   // e.g. 0.1000 (10%)
  targetMetRate: DecimalLike;     // e.g. 0.2400 (24%)
}

/**
 * Output of Rate Selection
 */
export interface RateSelectionResult {
  ruleTier: RuleTier;
  applicableRate: Decimal;        // Rate in decimal form (e.g. 0.2400)
  thresholdPct: Decimal;
  isThresholdMet: boolean;
}

/**
 * Inputs for Incentive Pool Calculation
 */
export interface PoolCalculationInput {
  formulaType: PoolFormulaType | string;
  applicableRate: DecimalLike;
  eligibleSales?: DecimalLike;
  fixedBudgetAmount?: DecimalLike;
  customBaseAmount?: DecimalLike;
  capAmount?: DecimalLike;
  floorAmount?: DecimalLike;
}

/**
 * Output of Incentive Pool Calculation
 */
export interface PoolCalculationResult {
  formulaType: PoolFormulaType | string;
  poolBasisType: string;
  poolBasisAmount: Decimal;
  applicableRate: Decimal;
  poolUnrounded: Decimal;         // Exact 6-decimal or higher precision
  poolAmount: Decimal;            // Rounded half-up to 2 decimals
  isCapApplied: boolean;
  isFloorApplied: boolean;
  capAmount?: Decimal;
  floorAmount?: Decimal;
}

/**
 * Agent input for allocation distribution
 */
export interface AgentAllocationInput {
  agentId: string;
  agentCode: string;              // Deterministic tie-breaker (ascending)
  eligibleSalesAmount?: DecimalLike;
  weight?: DecimalLike;           // Required for WEIGHTED allocation
  manualShareAmount?: DecimalLike;// Required for MANUAL allocation
  manualReason?: string;          // Mandatory for MANUAL allocation
}

/**
 * Allocated share result for an individual agent
 */
export interface AgentAllocationShare {
  agentId: string;
  agentCode: string;
  attributedSalesAmount: Decimal;
  weight?: Decimal;
  rawShareAmount: Decimal;        // Unrounded exact share
  truncatedAmount: Decimal;       // Truncated to 2 decimal places
  roundingAdjustment: Decimal;    // Remainder paisa added (0.00 or +0.01)
  finalAmount: Decimal;           // Final allocated amount (truncated + adjustment)
}

/**
 * Output of Incentive Allocation
 */
export interface AllocationResult {
  method: AllocationMethod | string;
  poolAmount: Decimal;
  totalAllocated: Decimal;
  remainderDistributedPaise: number;
  shares: AgentAllocationShare[];
  isReconciled: boolean;
}

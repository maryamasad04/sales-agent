import Decimal from 'decimal.js';
import { calculateAchievement } from './achievement';
import { calculateAllocation } from './allocation';
import { CalculationError, CalculationErrorCode } from './errors';
import { calculateIncentivePool } from './pool';
import { selectIncentiveRate } from './rate';
import {
  AchievementInput,
  AchievementResult,
  AgentAllocationInput,
  AllocationMethod,
  AllocationResult,
  DecimalLike,
  PoolCalculationInput,
  PoolCalculationResult,
  PoolFormulaType,
  RateSelectionResult,
  RateSelectionRule,
  ValueBasis,
} from './types';

export * from './types';
export * from './errors';
export * from './achievement';
export * from './rate';
export * from './pool';
export * from './allocation';

/**
 * Composite input for the full period incentive calculation pipeline.
 */
export interface FullIncentiveCalculationInput {
  targetAmount: DecimalLike;
  eligibleSales: DecimalLike;
  rule: RateSelectionRule & {
    formulaType: PoolFormulaType | string;
    fixedBudgetAmount?: DecimalLike;
    customBaseAmount?: DecimalLike;
    capAmount?: DecimalLike;
    floorAmount?: DecimalLike;
  };
  allocation?: {
    method: AllocationMethod | string;
    agents: AgentAllocationInput[];
  };
}

/**
 * Composite result from the full period incentive calculation pipeline.
 */
export interface FullIncentiveCalculationResult {
  achievement: AchievementResult;
  rateSelection: RateSelectionResult;
  pool: PoolCalculationResult;
  allocation?: AllocationResult;
}

/**
 * Pure orchestration pipeline executing:
 * 1. Target achievement calculation
 * 2. Tier rate selection
 * 3. Incentive pool calculation
 * 4. (Optional) Agent distribution allocation with largest-remainder rounding
 *
 * Traceability:
 * - Document 02 §1–§7
 * - Document 03 §4.1 (Pure calculation engine module)
 * - Document 03 §8.1 (End-to-end period calculation)
 */
export function calculatePeriodIncentive(
  input: FullIncentiveCalculationInput
): FullIncentiveCalculationResult {
  if (!input) {
    throw new CalculationError(
      CalculationErrorCode.INVALID_INPUT,
      'Calculation input parameters are required.'
    );
  }

  if (!input.rule) {
    throw new CalculationError(
      CalculationErrorCode.INVALID_INPUT,
      'Rule configuration is required.'
    );
  }

  // Step 1: Calculate achievement
  const achievement = calculateAchievement({
    eligibleSales: input.eligibleSales,
    targetAmount: input.targetAmount,
  });

  // Step 2: Select rate based on achievement
  const rateSelection = selectIncentiveRate(achievement, input.rule);

  // Step 3: Calculate pool based on rule formula and selected rate
  const pool = calculateIncentivePool({
    formulaType: input.rule.formulaType,
    applicableRate: rateSelection.applicableRate,
    eligibleSales: input.eligibleSales,
    fixedBudgetAmount: input.rule.fixedBudgetAmount,
    customBaseAmount: input.rule.customBaseAmount,
    capAmount: input.rule.capAmount,
    floorAmount: input.rule.floorAmount,
  });

  // Step 4: Allocate if agent distribution parameters are provided
  let allocation: AllocationResult | undefined;
  if (input.allocation) {
    allocation = calculateAllocation(
      pool.poolAmount,
      input.allocation.method,
      input.allocation.agents
    );
  }

  return {
    achievement,
    rateSelection,
    pool,
    allocation,
  };
}

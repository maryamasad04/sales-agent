import Decimal from 'decimal.js';
import { CalculationError, CalculationErrorCode } from './errors';
import { AchievementInput, AchievementResult } from './types';

/**
 * Calculates monthly team target achievement metrics.
 *
 * Traceability:
 * - Document 02 §3 (Monthly target logic, Formulas, Edge Cases)
 * - Document 02 §11 BR-004 (Monthly achievement formula)
 * - Document 02 §11 BR-014 (Exact decimal comparison vs display rounding)
 * - Document 03 §8.1 (Example API calculation payload)
 */
export function calculateAchievement(input: AchievementInput): AchievementResult {
  if (input.targetAmount === null || input.targetAmount === undefined) {
    throw new CalculationError(
      CalculationErrorCode.TARGET_NOT_CONFIGURED,
      'Monthly target is not configured or missing.'
    );
  }

  let target: Decimal;
  let sales: Decimal;

  try {
    target = new Decimal(input.targetAmount);
  } catch {
    throw new CalculationError(
      CalculationErrorCode.TARGET_NOT_CONFIGURED,
      'Invalid target amount format.'
    );
  }

  if (target.isNaN() || target.lessThanOrEqualTo(0)) {
    throw new CalculationError(
      CalculationErrorCode.TARGET_NOT_CONFIGURED,
      'Monthly target must be a positive monetary value greater than zero.'
    );
  }

  if (input.eligibleSales === null || input.eligibleSales === undefined) {
    throw new CalculationError(
      CalculationErrorCode.INVALID_INPUT,
      'Eligible sales amount is required.'
    );
  }

  try {
    sales = new Decimal(input.eligibleSales);
  } catch {
    throw new CalculationError(
      CalculationErrorCode.INVALID_INPUT,
      'Invalid eligible sales amount format.'
    );
  }

  if (sales.isNaN() || sales.isNegative()) {
    throw new CalculationError(
      CalculationErrorCode.INVALID_INPUT,
      'Eligible sales cannot be negative.'
    );
  }

  // Exact calculation: (sales / target) * 100
  const achievementPct = sales.dividedBy(target).times(100);

  // Exact comparison per BR-014 (display rounding does not change qualification)
  const isTargetMet = sales.greaterThanOrEqualTo(target);

  const gapToTarget = target.greaterThan(sales) ? target.minus(sales) : new Decimal(0);
  const surplusOverTarget = sales.greaterThan(target) ? sales.minus(target) : new Decimal(0);

  return {
    eligibleSales: sales,
    targetAmount: target,
    achievementPct,
    achievementPctDisplay: `${achievementPct.toFixed(2)}%`,
    gapToTarget,
    surplusOverTarget,
    isTargetMet,
  };
}

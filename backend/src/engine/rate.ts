import Decimal from 'decimal.js';
import { CalculationError, CalculationErrorCode } from './errors';
import { AchievementResult, RateSelectionResult, RateSelectionRule } from './types';

/**
 * Selects the applicable incentive rate based on target achievement and configured rule tiers.
 *
 * Traceability:
 * - Document 02 §4 (Incentive rate selection, Rule versioning)
 * - Document 02 §11 BR-006 (Rates are configurable and versioned)
 * - Document 02 §11 BR-014 (Exact decimal comparison for rate selection)
 */
export function selectIncentiveRate(
  achievement: AchievementResult | { achievementPct: Decimal | string | number; isTargetMet?: boolean },
  rule: RateSelectionRule
): RateSelectionResult {
  if (!rule) {
    throw new CalculationError(
      CalculationErrorCode.INVALID_INPUT,
      'Rate selection rule configuration is required.'
    );
  }

  let belowRate: Decimal;
  let targetMetRate: Decimal;
  let threshold: Decimal;

  try {
    belowRate = new Decimal(rule.belowTargetRate);
    targetMetRate = new Decimal(rule.targetMetRate);
  } catch {
    throw new CalculationError(
      CalculationErrorCode.INVALID_INPUT,
      'Invalid rate format in rule configuration.'
    );
  }

  if (belowRate.isNaN() || targetMetRate.isNaN() || belowRate.isNegative() || targetMetRate.isNegative()) {
    throw new CalculationError(
      CalculationErrorCode.INVALID_INPUT,
      'Incentive rates cannot be negative or invalid.'
    );
  }

  if (rule.tierThresholdPct !== undefined && rule.tierThresholdPct !== null) {
    try {
      threshold = new Decimal(rule.tierThresholdPct);
    } catch {
      throw new CalculationError(
        CalculationErrorCode.INVALID_INPUT,
        'Invalid tier threshold percentage format.'
      );
    }
  } else {
    threshold = new Decimal(100.0);
  }

  if (threshold.isNaN() || threshold.lessThanOrEqualTo(0)) {
    throw new CalculationError(
      CalculationErrorCode.INVALID_INPUT,
      'Tier threshold percentage must be a positive number greater than zero.'
    );
  }

  let achievementPct: Decimal;
  if ('achievementPct' in achievement && achievement.achievementPct instanceof Decimal) {
    achievementPct = achievement.achievementPct;
  } else {
    try {
      achievementPct = new Decimal(achievement.achievementPct);
    } catch {
      throw new CalculationError(
        CalculationErrorCode.INVALID_INPUT,
        'Invalid achievement percentage format.'
      );
    }
  }

  if (achievementPct.isNaN() || achievementPct.isNegative()) {
    throw new CalculationError(
      CalculationErrorCode.INVALID_INPUT,
      'Achievement percentage cannot be negative or invalid.'
    );
  }

  // Exact comparison per BR-014
  // If threshold is 100% and achievement has exact isTargetMet boolean flag, respect it
  let isMet: boolean;
  if (threshold.equals(100.0) && 'isTargetMet' in achievement && typeof achievement.isTargetMet === 'boolean') {
    isMet = achievement.isTargetMet;
  } else {
    isMet = achievementPct.greaterThanOrEqualTo(threshold);
  }

  if (isMet) {
    return {
      ruleTier: 'TARGET_MET',
      applicableRate: targetMetRate,
      thresholdPct: threshold,
      isThresholdMet: true,
    };
  } else {
    return {
      ruleTier: 'BELOW_TARGET',
      applicableRate: belowRate,
      thresholdPct: threshold,
      isThresholdMet: false,
    };
  }
}

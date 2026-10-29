import Decimal from 'decimal.js';
import { describe, expect, it } from 'vitest';
import { calculateAchievement } from '../../src/engine/achievement';
import { CalculationError, CalculationErrorCode } from '../../src/engine/errors';
import { selectIncentiveRate } from '../../src/engine/rate';
import { RateSelectionRule } from '../../src/engine/types';

describe('Engine: selectIncentiveRate', () => {
  const standardRule: RateSelectionRule = {
    belowTargetRate: '0.1000', // 10%
    targetMetRate: '0.2400',   // 24%
    tierThresholdPct: '100.0',
  };

  it('selects below-target rate (10%) when achievement < 100%', () => {
    const achievement = calculateAchievement({
      eligibleSales: '200000.00',
      targetAmount: '250000.00',
    });

    const result = selectIncentiveRate(achievement, standardRule);

    expect(result.ruleTier).toBe('BELOW_TARGET');
    expect(result.applicableRate.toString()).toBe('0.1');
    expect(result.isThresholdMet).toBe(false);
  });

  it('selects target-met rate (24%) when achievement == 100%', () => {
    const achievement = calculateAchievement({
      eligibleSales: '250000.00',
      targetAmount: '250000.00',
    });

    const result = selectIncentiveRate(achievement, standardRule);

    expect(result.ruleTier).toBe('TARGET_MET');
    expect(result.applicableRate.toString()).toBe('0.24');
    expect(result.isThresholdMet).toBe(true);
  });

  it('selects target-met rate (24%) when achievement > 100%', () => {
    const achievement = calculateAchievement({
      eligibleSales: '300000.00',
      targetAmount: '250000.00',
    });

    const result = selectIncentiveRate(achievement, standardRule);

    expect(result.ruleTier).toBe('TARGET_MET');
    expect(result.applicableRate.toString()).toBe('0.24');
    expect(result.isThresholdMet).toBe(true);
  });

  it('T04: selects below-target rate for boundary "one rupee short" (249,999 / 250,000)', () => {
    const achievement = calculateAchievement({
      eligibleSales: '249999.00',
      targetAmount: '250000.00',
    });

    const result = selectIncentiveRate(achievement, standardRule);

    expect(result.ruleTier).toBe('BELOW_TARGET');
    expect(result.applicableRate.toString()).toBe('0.1');
    expect(result.isThresholdMet).toBe(false);
  });

  it('T18: selects below-target rate even when achievement displays as 100.00% (99.996%)', () => {
    const achievement = calculateAchievement({
      eligibleSales: '249990.00',
      targetAmount: '250000.00',
    });

    const result = selectIncentiveRate(achievement, standardRule);

    expect(result.ruleTier).toBe('BELOW_TARGET');
    expect(result.applicableRate.toString()).toBe('0.1');
    expect(result.isThresholdMet).toBe(false);
  });

  it('supports custom configured threshold percentage (e.g. 110%)', () => {
    const ruleWithHighThreshold: RateSelectionRule = {
      belowTargetRate: '0.1000',
      targetMetRate: '0.2400',
      tierThresholdPct: '110.0',
    };

    // 105% achievement: meets 100% standard but does not meet 110%
    const achievement = calculateAchievement({
      eligibleSales: '262500.00',
      targetAmount: '250000.00',
    });

    const result = selectIncentiveRate(achievement, ruleWithHighThreshold);

    expect(result.ruleTier).toBe('BELOW_TARGET');
    expect(result.applicableRate.toString()).toBe('0.1');
    expect(result.isThresholdMet).toBe(false);
  });

  it('rejects invalid or non-positive tier threshold percentage', () => {
    expect(() =>
      selectIncentiveRate(
        { achievementPct: new Decimal(100), isTargetMet: true },
        { belowTargetRate: '0.10', targetMetRate: '0.24', tierThresholdPct: '0' }
      )
    ).toThrowError(CalculationError);

    expect(() =>
      selectIncentiveRate(
        { achievementPct: new Decimal(100), isTargetMet: true },
        { belowTargetRate: '0.10', targetMetRate: '0.24', tierThresholdPct: '-50' }
      )
    ).toThrowError(CalculationError);
  });

  it('rejects negative rates in rule configuration', () => {
    expect(() =>
      selectIncentiveRate(
        { achievementPct: new Decimal(100), isTargetMet: true },
        { belowTargetRate: '-0.10', targetMetRate: '0.24' }
      )
    ).toThrowError(CalculationError);
  });
});

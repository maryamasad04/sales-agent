import Decimal from 'decimal.js';
import { describe, expect, it } from 'vitest';
import { calculateAchievement } from '../../src/engine/achievement';
import { CalculationError, CalculationErrorCode } from '../../src/engine/errors';

describe('Engine: calculateAchievement', () => {
  it('T01: calculates below-target achievement correctly (sales ₹2,00,000, target ₹2,50,000)', () => {
    const result = calculateAchievement({
      eligibleSales: '200000.00',
      targetAmount: '250000.00',
    });

    expect(result.achievementPct.toString()).toBe('80');
    expect(result.achievementPctDisplay).toBe('80.00%');
    expect(result.gapToTarget.toString()).toBe('50000');
    expect(result.surplusOverTarget.toString()).toBe('0');
    expect(result.isTargetMet).toBe(false);
  });

  it('T02: calculates exact target achievement (sales ₹2,50,000, target ₹2,50,000)', () => {
    const result = calculateAchievement({
      eligibleSales: '250000.00',
      targetAmount: '250000.00',
    });

    expect(result.achievementPct.toString()).toBe('100');
    expect(result.achievementPctDisplay).toBe('100.00%');
    expect(result.gapToTarget.toString()).toBe('0');
    expect(result.surplusOverTarget.toString()).toBe('0');
    expect(result.isTargetMet).toBe(true);
  });

  it('T03: calculates above-target achievement (sales ₹3,00,000, target ₹2,50,000)', () => {
    const result = calculateAchievement({
      eligibleSales: '300000.00',
      targetAmount: '250000.00',
    });

    expect(result.achievementPct.toString()).toBe('120');
    expect(result.achievementPctDisplay).toBe('120.00%');
    expect(result.gapToTarget.toString()).toBe('0');
    expect(result.surplusOverTarget.toString()).toBe('50000');
    expect(result.isTargetMet).toBe(true);
  });

  it('T04: handles threshold boundary "one rupee short" (sales ₹2,49,999, target ₹2,50,000)', () => {
    const result = calculateAchievement({
      eligibleSales: '249999.00',
      targetAmount: '250000.00',
    });

    expect(result.achievementPct.toString()).toBe('99.9996');
    expect(result.gapToTarget.toString()).toBe('1');
    expect(result.isTargetMet).toBe(false);
  });

  it('T18: verifies BR-014: display rounding never changes qualification (99.996% displays as 100.00% but isTargetMet is false)', () => {
    // 249,990 / 250,000 = 0.99996 = 99.996%
    const result = calculateAchievement({
      eligibleSales: '249990.00',
      targetAmount: '250000.00',
    });

    expect(result.achievementPct.toString()).toBe('99.996');
    expect(result.achievementPctDisplay).toBe('100.00%');
    expect(result.isTargetMet).toBe(false);
  });

  it('handles zero eligible sales with a valid target', () => {
    const result = calculateAchievement({
      eligibleSales: '0.00',
      targetAmount: '250000.00',
    });

    expect(result.achievementPct.toString()).toBe('0');
    expect(result.achievementPctDisplay).toBe('0.00%');
    expect(result.gapToTarget.toString()).toBe('250000');
    expect(result.surplusOverTarget.toString()).toBe('0');
    expect(result.isTargetMet).toBe(false);
  });

  it('T05: blocks calculation and throws TARGET_NOT_CONFIGURED when target is missing or null', () => {
    expect(() =>
      calculateAchievement({
        eligibleSales: '200000.00',
        targetAmount: null as unknown as string,
      })
    ).toThrowError(CalculationError);

    try {
      calculateAchievement({
        eligibleSales: '200000.00',
        targetAmount: null as unknown as string,
      });
    } catch (err: unknown) {
      expect((err as CalculationError).code).toBe(CalculationErrorCode.TARGET_NOT_CONFIGURED);
    }
  });

  it('blocks calculation when target is zero or negative', () => {
    expect(() =>
      calculateAchievement({
        eligibleSales: '200000.00',
        targetAmount: '0.00',
      })
    ).toThrowError(CalculationError);

    expect(() =>
      calculateAchievement({
        eligibleSales: '200000.00',
        targetAmount: '-250000.00',
      })
    ).toThrowError(CalculationError);
  });

  it('rejects negative eligible sales with INVALID_INPUT', () => {
    try {
      calculateAchievement({
        eligibleSales: '-1000.00',
        targetAmount: '250000.00',
      });
      expect.fail('Expected error to be thrown');
    } catch (err: unknown) {
      expect((err as CalculationError).code).toBe(CalculationErrorCode.INVALID_INPUT);
    }
  });

  it('accepts Decimal instances as inputs without loss of precision', () => {
    const result = calculateAchievement({
      eligibleSales: new Decimal('280000.00'),
      targetAmount: new Decimal('250000.00'),
    });

    expect(result.achievementPct.toString()).toBe('112');
    expect(result.isTargetMet).toBe(true);
  });
});

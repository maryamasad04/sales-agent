import { describe, expect, it } from 'vitest';
import { CalculationError, CalculationErrorCode } from '../../src/engine/errors';
import { calculateIncentivePool } from '../../src/engine/pool';
import { PoolFormulaType } from '../../src/engine/types';

describe('Engine: calculateIncentivePool', () => {
  it('calculates Pattern B (percentage of eligible sales): sales ₹2,80,000 at 24% -> ₹67,200.00', () => {
    const result = calculateIncentivePool({
      formulaType: PoolFormulaType.PERCENTAGE_OF_ELIGIBLE_SALES,
      applicableRate: '0.2400',
      eligibleSales: '280000.00',
    });

    expect(result.poolBasisType).toBe('ELIGIBLE_SALES');
    expect(result.poolBasisAmount.toString()).toBe('280000');
    expect(result.poolUnrounded.toString()).toBe('67200');
    expect(result.poolAmount.toString()).toBe('67200');
    expect(result.isCapApplied).toBe(false);
    expect(result.isFloorApplied).toBe(false);
  });

  it('calculates Pattern B: sales ₹2,00,000 at 10% -> ₹20,000.00', () => {
    const result = calculateIncentivePool({
      formulaType: PoolFormulaType.PERCENTAGE_OF_ELIGIBLE_SALES,
      applicableRate: '0.1000',
      eligibleSales: '200000.00',
    });

    expect(result.poolAmount.toString()).toBe('20000');
  });

  it('Option A confirmed decision: applies applicable rate to entire eligible sales amount (₹2,50,000 at 20% -> ₹50,000.00)', () => {
    const result = calculateIncentivePool({
      formulaType: PoolFormulaType.PERCENTAGE_OF_ELIGIBLE_SALES,
      applicableRate: '0.2000',
      eligibleSales: '250000.00',
    });

    expect(result.poolBasisType).toBe('ELIGIBLE_SALES');
    expect(result.poolBasisAmount.toString()).toBe('250000');
    expect(result.applicableRate.toString()).toBe('0.2');
    expect(result.poolUnrounded.toString()).toBe('50000');
    expect(result.poolAmount.toString()).toBe('50000');
    expect(result.isCapApplied).toBe(false);
    expect(result.isFloorApplied).toBe(false);
  });

  it('Option A benchmarks: sales ₹3,00,000 at 25% -> ₹75,000.00', () => {
    const result = calculateIncentivePool({
      formulaType: PoolFormulaType.PERCENTAGE_OF_ELIGIBLE_SALES,
      applicableRate: '0.2500',
      eligibleSales: '300000.00',
    });

    expect(result.poolBasisAmount.toString()).toBe('300000');
    expect(result.poolAmount.toString()).toBe('75000');
  });

  it('calculates Pattern A (percentage of fixed budget): budget ₹1,00,000 at 24% -> ₹24,000.00', () => {
    const result = calculateIncentivePool({
      formulaType: PoolFormulaType.PERCENTAGE_OF_FIXED_BUDGET,
      applicableRate: '0.2400',
      fixedBudgetAmount: '100000.00',
    });

    expect(result.poolBasisType).toBe('FIXED_BUDGET');
    expect(result.poolAmount.toString()).toBe('24000');
  });

  it('calculates Pattern C (custom approved base): base ₹50,000 at 15% -> ₹7,500.00', () => {
    const result = calculateIncentivePool({
      formulaType: PoolFormulaType.CUSTOM_APPROVED_BASE,
      applicableRate: '0.1500',
      customBaseAmount: '50000.00',
    });

    expect(result.poolBasisType).toBe('CUSTOM_BASE');
    expect(result.poolAmount.toString()).toBe('7500');
  });

  it('T06: throws POOL_BASIS_NOT_CONFIGURED when required base amount is missing', () => {
    try {
      calculateIncentivePool({
        formulaType: PoolFormulaType.PERCENTAGE_OF_ELIGIBLE_SALES,
        applicableRate: '0.2400',
        eligibleSales: undefined,
      });
      expect.fail('Expected error to be thrown');
    } catch (err: unknown) {
      expect((err as CalculationError).code).toBe(CalculationErrorCode.POOL_BASIS_NOT_CONFIGURED);
    }
  });

  it('T21: applies cap when calculated pool exceeds cap amount', () => {
    // Sales 3,00,000 * 24% = 72,000; cap is 60,000
    const result = calculateIncentivePool({
      formulaType: PoolFormulaType.PERCENTAGE_OF_ELIGIBLE_SALES,
      applicableRate: '0.2400',
      eligibleSales: '300000.00',
      capAmount: '60000.00',
    });

    expect(result.isCapApplied).toBe(true);
    expect(result.poolAmount.toString()).toBe('60000');
    expect(result.capAmount?.toString()).toBe('60000');
  });

  it('applies floor when calculated pool is less than floor amount', () => {
    // Sales 1,00,000 * 10% = 10,000; floor is 15,000
    const result = calculateIncentivePool({
      formulaType: PoolFormulaType.PERCENTAGE_OF_ELIGIBLE_SALES,
      applicableRate: '0.1000',
      eligibleSales: '100000.00',
      floorAmount: '15000.00',
    });

    expect(result.isFloorApplied).toBe(true);
    expect(result.poolAmount.toString()).toBe('15000');
    expect(result.floorAmount?.toString()).toBe('15000');
  });

  it('rejects invalid configuration where capAmount is less than floorAmount', () => {
    expect(() =>
      calculateIncentivePool({
        formulaType: PoolFormulaType.PERCENTAGE_OF_ELIGIBLE_SALES,
        applicableRate: '0.2400',
        eligibleSales: '200000.00',
        capAmount: '20000.00',   // cap 20k
        floorAmount: '30000.00', // floor 30k -> contradictory!
      })
    ).toThrowError(CalculationError);

    try {
      calculateIncentivePool({
        formulaType: PoolFormulaType.PERCENTAGE_OF_ELIGIBLE_SALES,
        applicableRate: '0.2400',
        eligibleSales: '200000.00',
        capAmount: '20000.00',
        floorAmount: '30000.00',
      });
    } catch (err: unknown) {
      expect((err as CalculationError).code).toBe(CalculationErrorCode.INVALID_INPUT);
      expect((err as CalculationError).message).toContain('Cap amount');
    }
  });

  it('rounds half-up to 2 decimal places (paise)', () => {
    // Base 12,345.67 * 0.1234 = 1523.455678 -> rounds half up to 1523.46
    const result = calculateIncentivePool({
      formulaType: PoolFormulaType.CUSTOM_APPROVED_BASE,
      applicableRate: '0.1234',
      customBaseAmount: '12345.67',
    });

    expect(result.poolUnrounded.toString()).toBe('1523.455678');
    expect(result.poolAmount.toString()).toBe('1523.46');
  });

  it('throws UNSUPPORTED_BUSINESS_RULE for unknown formula types', () => {
    try {
      calculateIncentivePool({
        formulaType: 'NON_EXISTENT_FORMULA',
        applicableRate: '0.2400',
        eligibleSales: '100000.00',
      });
      expect.fail('Expected error to be thrown');
    } catch (err: unknown) {
      expect((err as CalculationError).code).toBe(CalculationErrorCode.UNSUPPORTED_BUSINESS_RULE);
    }
  });

  it('rejects negative rates and negative base amounts', () => {
    expect(() =>
      calculateIncentivePool({
        formulaType: PoolFormulaType.PERCENTAGE_OF_ELIGIBLE_SALES,
        applicableRate: '-0.10',
        eligibleSales: '100000.00',
      })
    ).toThrowError(CalculationError);

    expect(() =>
      calculateIncentivePool({
        formulaType: PoolFormulaType.PERCENTAGE_OF_ELIGIBLE_SALES,
        applicableRate: '0.10',
        eligibleSales: '-100000.00',
      })
    ).toThrowError(CalculationError);
  });
});

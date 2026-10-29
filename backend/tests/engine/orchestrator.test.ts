import { describe, expect, it } from 'vitest';
import { calculatePeriodIncentive } from '../../src/engine';
import { AllocationMethod, PoolFormulaType } from '../../src/engine/types';

describe('Engine: calculatePeriodIncentive (Full Pipeline)', () => {
  it('executes full pipeline for target met scenario (Pattern B with sales contribution)', () => {
    const input = {
      targetAmount: '250000.00',
      eligibleSales: '280000.00',
      rule: {
        formulaType: PoolFormulaType.PERCENTAGE_OF_ELIGIBLE_SALES,
        belowTargetRate: '0.1000',
        targetMetRate: '0.2400',
        tierThresholdPct: '100.0',
      },
      allocation: {
        method: AllocationMethod.SALES_CONTRIBUTION,
        agents: [
          { agentId: 'ag-1', agentCode: 'AG-0003', eligibleSalesAmount: '110000.00' },
          { agentId: 'ag-2', agentCode: 'AG-0007', eligibleSalesAmount: '80000.00' },
          { agentId: 'ag-3', agentCode: 'AG-0011', eligibleSalesAmount: '60000.00' },
          { agentId: 'ag-4', agentCode: 'AG-0014', eligibleSalesAmount: '30000.00' },
        ],
      },
    };

    const result = calculatePeriodIncentive(input);

    // 1. Achievement
    expect(result.achievement.achievementPct.toString()).toBe('112');
    expect(result.achievement.isTargetMet).toBe(true);

    // 2. Rate
    expect(result.rateSelection.ruleTier).toBe('TARGET_MET');
    expect(result.rateSelection.applicableRate.toString()).toBe('0.24');

    // 3. Pool
    expect(result.pool.poolAmount.toString()).toBe('67200');

    // 4. Allocation
    expect(result.allocation).toBeDefined();
    expect(result.allocation?.totalAllocated.toString()).toBe('67200');
    expect(result.allocation?.isReconciled).toBe(true);

    const shareMap = new Map(result.allocation?.shares.map((s) => [s.agentCode, s.finalAmount.toString()]));
    expect(shareMap.get('AG-0003')).toBe('26400');
    expect(shareMap.get('AG-0007')).toBe('19200');
    expect(shareMap.get('AG-0011')).toBe('14400');
    expect(shareMap.get('AG-0014')).toBe('7200');
  });

  it('executes full pipeline for below target scenario (Pattern B with equal allocation & remainder distribution)', () => {
    const input = {
      targetAmount: '250000.00',
      eligibleSales: '200000.00',
      rule: {
        formulaType: PoolFormulaType.PERCENTAGE_OF_ELIGIBLE_SALES,
        belowTargetRate: '0.1000',
        targetMetRate: '0.2400',
      },
      allocation: {
        method: AllocationMethod.EQUAL,
        agents: [
          { agentId: 'ag-1', agentCode: 'AG-0003' },
          { agentId: 'ag-2', agentCode: 'AG-0007' },
          { agentId: 'ag-3', agentCode: 'AG-0011' },
        ],
      },
    };

    const result = calculatePeriodIncentive(input);

    expect(result.achievement.achievementPct.toString()).toBe('80');
    expect(result.achievement.isTargetMet).toBe(false);
    expect(result.rateSelection.ruleTier).toBe('BELOW_TARGET');
    expect(result.rateSelection.applicableRate.toString()).toBe('0.1');
    expect(result.pool.poolAmount.toString()).toBe('20000');

    expect(result.allocation?.totalAllocated.toString()).toBe('20000');
    expect(result.allocation?.remainderDistributedPaise).toBe(2);
  });

  it('guarantees purity and determinism over multiple runs with immutable inputs', () => {
    const input = {
      targetAmount: '250000.00',
      eligibleSales: '280000.00',
      rule: {
        formulaType: PoolFormulaType.PERCENTAGE_OF_ELIGIBLE_SALES,
        belowTargetRate: '0.1000',
        targetMetRate: '0.2400',
      },
    };

    const run1 = calculatePeriodIncentive(input);
    const run2 = calculatePeriodIncentive(input);

    expect(run1.achievement.achievementPct.toString()).toBe(run2.achievement.achievementPct.toString());
    expect(run1.pool.poolAmount.toString()).toBe(run2.pool.poolAmount.toString());
    expect(run1.rateSelection.applicableRate.toString()).toBe(run2.rateSelection.applicableRate.toString());
  });
});

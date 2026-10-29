import { describe, expect, it } from 'vitest';
import { calculateAllocation } from '../../src/engine/allocation';
import { CalculationError, CalculationErrorCode } from '../../src/engine/errors';
import { AllocationMethod } from '../../src/engine/types';

describe('Engine: calculateAllocation', () => {
  it('T11: calculates sales contribution allocation exactly (Document 02 §6.1 worked example)', () => {
    // Pool ₹67,200.00 with 4 agents having sales ₹1,10,000, ₹80,000, ₹60,000, ₹30,000 (total ₹2,80,000)
    const result = calculateAllocation('67200.00', AllocationMethod.SALES_CONTRIBUTION, [
      { agentId: 'id-1', agentCode: 'AG-0003', eligibleSalesAmount: '110000.00' },
      { agentId: 'id-2', agentCode: 'AG-0007', eligibleSalesAmount: '80000.00' },
      { agentId: 'id-3', agentCode: 'AG-0011', eligibleSalesAmount: '60000.00' },
      { agentId: 'id-4', agentCode: 'AG-0014', eligibleSalesAmount: '30000.00' },
    ]);

    expect(result.poolAmount.toString()).toBe('67200');
    expect(result.totalAllocated.toString()).toBe('67200');
    expect(result.isReconciled).toBe(true);

    const shareMap = new Map(result.shares.map((s) => [s.agentCode, s.finalAmount.toString()]));
    expect(shareMap.get('AG-0003')).toBe('26400');
    expect(shareMap.get('AG-0007')).toBe('19200');
    expect(shareMap.get('AG-0011')).toBe('14400');
    expect(shareMap.get('AG-0014')).toBe('7200');
  });

  it('T10: executes largest-remainder algorithm with deterministic agentCode tie-breaker (Document 02 §7 worked example)', () => {
    // Pool ₹20,000.00 split equally across 3 agents:
    // Truncated: 6,666.66 each = 19,999.98. Remainder: 2 paise.
    // Fractions tie (0.6666...). Sorted by ascending agentCode:
    // AG-0003 -> +0.01 (6,666.67)
    // AG-0007 -> +0.01 (6,666.67)
    // AG-0011 -> +0.00 (6,666.66)
    // Total sum = 20,000.00
    const result = calculateAllocation('20000.00', AllocationMethod.EQUAL, [
      { agentId: 'id-3', agentCode: 'AG-0011' }, // deliberately out of order
      { agentId: 'id-1', agentCode: 'AG-0003' },
      { agentId: 'id-2', agentCode: 'AG-0007' },
    ]);

    expect(result.poolAmount.toString()).toBe('20000');
    expect(result.totalAllocated.toString()).toBe('20000');
    expect(result.remainderDistributedPaise).toBe(2);
    expect(result.isReconciled).toBe(true);

    const shareMap = new Map(result.shares.map((s) => [s.agentCode, s]));
    const s1 = shareMap.get('AG-0003')!;
    const s2 = shareMap.get('AG-0007')!;
    const s3 = shareMap.get('AG-0011')!;

    expect(s1.truncatedAmount.toString()).toBe('6666.66');
    expect(s1.roundingAdjustment.toString()).toBe('0.01');
    expect(s1.finalAmount.toString()).toBe('6666.67');

    expect(s2.truncatedAmount.toString()).toBe('6666.66');
    expect(s2.roundingAdjustment.toString()).toBe('0.01');
    expect(s2.finalAmount.toString()).toBe('6666.67');

    expect(s3.truncatedAmount.toString()).toBe('6666.66');
    expect(s3.roundingAdjustment.toString()).toBe('0');
    expect(s3.finalAmount.toString()).toBe('6666.66');

    // Sum assertion
    expect(s1.finalAmount.plus(s2.finalAmount).plus(s3.finalAmount).toString()).toBe('20000');
  });

  it('proves invariant: no agent receives more than 1 paisa (0.01) adjustment', () => {
    // ₹10.01 split across 3 agents:
    // 10.01 / 3 = 3.336666...
    // Truncated: 3.33 each (sum 9.99). Remainder: 2 paise.
    const result = calculateAllocation('10.01', AllocationMethod.EQUAL, [
      { agentId: 'id-1', agentCode: 'AG-0001' },
      { agentId: 'id-2', agentCode: 'AG-0002' },
      { agentId: 'id-3', agentCode: 'AG-0003' },
    ]);

    expect(result.totalAllocated.toString()).toBe('10.01');
    expect(result.remainderDistributedPaise).toBe(2);

    for (const share of result.shares) {
      expect(['0', '0.01']).toContain(share.roundingAdjustment.toString());
    }
  });

  it('allocates extreme micro-pool (₹0.01) across 4 agents without awarding excess paise', () => {
    // 0.01 / 4 = 0.0025. Truncated = 0.00. Remainder = 1 paisa.
    const result = calculateAllocation('0.01', AllocationMethod.EQUAL, [
      { agentId: 'id-1', agentCode: 'AG-0001' },
      { agentId: 'id-2', agentCode: 'AG-0002' },
      { agentId: 'id-3', agentCode: 'AG-0003' },
      { agentId: 'id-4', agentCode: 'AG-0004' },
    ]);

    expect(result.totalAllocated.toString()).toBe('0.01');
    expect(result.remainderDistributedPaise).toBe(1);

    const shareMap = new Map(result.shares.map((s) => [s.agentCode, s.finalAmount.toString()]));
    expect(shareMap.get('AG-0001')).toBe('0.01'); // First in tie-breaker
    expect(shareMap.get('AG-0002')).toBe('0');
    expect(shareMap.get('AG-0003')).toBe('0');
    expect(shareMap.get('AG-0004')).toBe('0');
  });

  it('rejects duplicate agent IDs in the allocation list', () => {
    expect(() =>
      calculateAllocation('10000.00', AllocationMethod.EQUAL, [
        { agentId: 'id-1', agentCode: 'AG-0001' },
        { agentId: 'id-1', agentCode: 'AG-0002' }, // duplicate agentId!
      ])
    ).toThrowError(CalculationError);

    try {
      calculateAllocation('10000.00', AllocationMethod.EQUAL, [
        { agentId: 'id-1', agentCode: 'AG-0001' },
        { agentId: 'id-1', agentCode: 'AG-0002' },
      ]);
    } catch (err: unknown) {
      expect((err as CalculationError).code).toBe(CalculationErrorCode.INVALID_INPUT);
      expect((err as CalculationError).message).toContain('Duplicate agent ID');
    }
  });

  it('rejects duplicate agent codes in the allocation list', () => {
    expect(() =>
      calculateAllocation('10000.00', AllocationMethod.EQUAL, [
        { agentId: 'id-1', agentCode: 'AG-0001' },
        { agentId: 'id-2', agentCode: 'AG-0001' }, // duplicate agentCode!
      ])
    ).toThrowError(CalculationError);

    try {
      calculateAllocation('10000.00', AllocationMethod.EQUAL, [
        { agentId: 'id-1', agentCode: 'AG-0001' },
        { agentId: 'id-2', agentCode: 'AG-0001' },
      ]);
    } catch (err: unknown) {
      expect((err as CalculationError).code).toBe(CalculationErrorCode.INVALID_INPUT);
      expect((err as CalculationError).message).toContain('Duplicate agent code');
    }
  });

  it('calculates weighted allocation with weights [3, 2, 2, 1] for pool ₹67,200', () => {
    const result = calculateAllocation('67200.00', AllocationMethod.WEIGHTED, [
      { agentId: 'id-1', agentCode: 'AG-0003', weight: '3' },
      { agentId: 'id-2', agentCode: 'AG-0007', weight: '2' },
      { agentId: 'id-3', agentCode: 'AG-0011', weight: '2' },
      { agentId: 'id-4', agentCode: 'AG-0014', weight: '1' },
    ]);

    expect(result.totalAllocated.toString()).toBe('67200');
    const shareMap = new Map(result.shares.map((s) => [s.agentCode, s.finalAmount.toString()]));
    expect(shareMap.get('AG-0003')).toBe('25200');
    expect(shareMap.get('AG-0007')).toBe('16800');
    expect(shareMap.get('AG-0011')).toBe('16800');
    expect(shareMap.get('AG-0014')).toBe('8400');
  });

  it('calculates valid manual allocation when sum reconciles and reasons are provided', () => {
    const result = calculateAllocation('15000.00', AllocationMethod.MANUAL, [
      {
        agentId: 'id-1',
        agentCode: 'AG-0001',
        manualShareAmount: '10000.00',
        manualReason: 'Performance reward',
      },
      {
        agentId: 'id-2',
        agentCode: 'AG-0002',
        manualShareAmount: '5000.00',
        manualReason: 'Support bonus',
      },
    ]);

    expect(result.totalAllocated.toString()).toBe('15000');
    expect(result.isReconciled).toBe(true);
  });

  it('rejects manual allocation when a mandatory reason is missing (Document 03 §8.2 REASON_REQUIRED)', () => {
    try {
      calculateAllocation('15000.00', AllocationMethod.MANUAL, [
        {
          agentId: 'id-1',
          agentCode: 'AG-0001',
          manualShareAmount: '10000.00',
          manualReason: '', // missing reason!
        },
        {
          agentId: 'id-2',
          agentCode: 'AG-0002',
          manualShareAmount: '5000.00',
          manualReason: 'Support bonus',
        },
      ]);
      expect.fail('Expected REASON_REQUIRED error to be thrown');
    } catch (err: unknown) {
      expect((err as CalculationError).code).toBe(CalculationErrorCode.REASON_REQUIRED);
    }
  });

  it('rejects manual allocation when sum does not equal approved pool (ALLOCATION_NOT_RECONCILED)', () => {
    try {
      calculateAllocation('15000.00', AllocationMethod.MANUAL, [
        {
          agentId: 'id-1',
          agentCode: 'AG-0001',
          manualShareAmount: '10000.00',
          manualReason: 'Reward',
        },
        {
          agentId: 'id-2',
          agentCode: 'AG-0002',
          manualShareAmount: '4000.00', // sum is 14000 != 15000
          manualReason: 'Bonus',
        },
      ]);
      expect.fail('Expected ALLOCATION_NOT_RECONCILED error');
    } catch (err: unknown) {
      expect((err as CalculationError).code).toBe(CalculationErrorCode.ALLOCATION_NOT_RECONCILED);
    }
  });

  it('rejects sales contribution when total sales is 0 and pool > 0', () => {
    try {
      calculateAllocation('10000.00', AllocationMethod.SALES_CONTRIBUTION, [
        { agentId: 'id-1', agentCode: 'AG-0001', eligibleSalesAmount: '0.00' },
        { agentId: 'id-2', agentCode: 'AG-0002', eligibleSalesAmount: '0.00' },
      ]);
      expect.fail('Expected INVALID_INPUT error');
    } catch (err: unknown) {
      expect((err as CalculationError).code).toBe(CalculationErrorCode.INVALID_INPUT);
    }
  });

  it('handles zero pool gracefully with zero allocated shares', () => {
    const result = calculateAllocation('0.00', AllocationMethod.EQUAL, [
      { agentId: 'id-1', agentCode: 'AG-0001' },
      { agentId: 'id-2', agentCode: 'AG-0002' },
    ]);

    expect(result.totalAllocated.toString()).toBe('0');
    expect(result.shares[0].finalAmount.toString()).toBe('0');
    expect(result.shares[1].finalAmount.toString()).toBe('0');
  });

  it('rejects negative agent sales or negative weights', () => {
    expect(() =>
      calculateAllocation('10000.00', AllocationMethod.SALES_CONTRIBUTION, [
        { agentId: 'id-1', agentCode: 'AG-0001', eligibleSalesAmount: '-500.00' },
      ])
    ).toThrowError(CalculationError);

    expect(() =>
      calculateAllocation('10000.00', AllocationMethod.WEIGHTED, [
        { agentId: 'id-1', agentCode: 'AG-0001', weight: '-1' },
      ])
    ).toThrowError(CalculationError);
  });
});

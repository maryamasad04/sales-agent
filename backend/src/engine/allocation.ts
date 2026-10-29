import Decimal from 'decimal.js';
import { CalculationError, CalculationErrorCode } from './errors';
import {
  AgentAllocationInput,
  AgentAllocationShare,
  AllocationMethod,
  AllocationResult,
  DecimalLike,
} from './types';

/**
 * Calculates agent incentive allocations using the approved distribution method
 * and deterministic largest-remainder rounding algorithm.
 *
 * Traceability:
 * - Document 02 §6 (Incentive distribution, Methods A/B/C/D)
 * - Document 02 §7 & §11 BR-017 (Deterministic largest-remainder algorithm with agent_code tie-breaker)
 * - Document 02 §11 BR-009 (Allocation totals must reconcile to approved pool)
 * - Document 03 §8.2 (ALLOCATION_NOT_RECONCILED, REASON_REQUIRED error codes)
 */
export function calculateAllocation(
  poolAmountInput: DecimalLike,
  method: AllocationMethod | string,
  agents: AgentAllocationInput[]
): AllocationResult {
  let poolAmount: Decimal;
  try {
    poolAmount = new Decimal(poolAmountInput).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  } catch {
    throw new CalculationError(
      CalculationErrorCode.INVALID_INPUT,
      'Invalid pool amount for allocation.'
    );
  }

  if (poolAmount.isNegative()) {
    throw new CalculationError(
      CalculationErrorCode.INVALID_INPUT,
      'Allocation pool amount cannot be negative.'
    );
  }

  if (!agents || !Array.isArray(agents) || agents.length === 0) {
    if (poolAmount.equals(0)) {
      return {
        method,
        poolAmount,
        totalAllocated: new Decimal(0),
        remainderDistributedPaise: 0,
        shares: [],
        isReconciled: true,
      };
    }
    throw new CalculationError(
      CalculationErrorCode.INVALID_INPUT,
      'At least one eligible agent is required for allocation.'
    );
  }

  // Validate agent identity presence and reject duplicate agents
  const seenAgentIds = new Set<string>();
  const seenAgentCodes = new Set<string>();

  for (const ag of agents) {
    if (!ag.agentId || typeof ag.agentId !== 'string' || ag.agentId.trim().length === 0) {
      throw new CalculationError(
        CalculationErrorCode.INVALID_INPUT,
        'Agent ID is required for each eligible agent.'
      );
    }
    if (!ag.agentCode || typeof ag.agentCode !== 'string' || ag.agentCode.trim().length === 0) {
      throw new CalculationError(
        CalculationErrorCode.INVALID_INPUT,
        `Unique Agent Code is required for agent ID: ${ag.agentId}.`
      );
    }
    if (seenAgentIds.has(ag.agentId)) {
      throw new CalculationError(
        CalculationErrorCode.INVALID_INPUT,
        `Duplicate agent ID detected in allocation list: ${ag.agentId}. Each agent must appear at most once.`
      );
    }
    if (seenAgentCodes.has(ag.agentCode)) {
      throw new CalculationError(
        CalculationErrorCode.INVALID_INPUT,
        `Duplicate agent code detected in allocation list: ${ag.agentCode}. Each agent code must be unique.`
      );
    }
    seenAgentIds.add(ag.agentId);
    seenAgentCodes.add(ag.agentCode);
  }

  // Handle MANUAL allocation separately
  if (method === AllocationMethod.MANUAL) {
    return handleManualAllocation(poolAmount, agents);
  }

  // Determine weights for proportional methods
  const weights: { agent: AgentAllocationInput; weight: Decimal }[] = [];

  switch (method) {
    case AllocationMethod.SALES_CONTRIBUTION: {
      for (const ag of agents) {
        let salesVal = new Decimal(0);
        if (ag.eligibleSalesAmount !== undefined && ag.eligibleSalesAmount !== null) {
          try {
            salesVal = new Decimal(ag.eligibleSalesAmount);
          } catch {
            throw new CalculationError(
              CalculationErrorCode.INVALID_INPUT,
              `Invalid sales amount for agent ${ag.agentCode}.`
            );
          }
        }
        if (salesVal.isNaN()) {
          throw new CalculationError(
            CalculationErrorCode.INVALID_INPUT,
            `Sales amount for agent ${ag.agentCode} is not a valid number.`
          );
        }
        if (salesVal.isNegative()) {
          throw new CalculationError(
            CalculationErrorCode.INVALID_INPUT,
            `Attributed sales for agent ${ag.agentCode} cannot be negative.`
          );
        }
        weights.push({ agent: ag, weight: salesVal });
      }

      const totalSales = weights.reduce((acc, item) => acc.plus(item.weight), new Decimal(0));
      if (totalSales.lessThanOrEqualTo(0)) {
        if (poolAmount.equals(0)) {
          // Zero pool with zero sales produces zero shares
          return generateZeroShares(poolAmount, method, agents);
        }
        throw new CalculationError(
          CalculationErrorCode.INVALID_INPUT,
          'Total eligible attributed sales must be greater than zero to allocate via sales contribution.'
        );
      }
      break;
    }

    case AllocationMethod.EQUAL: {
      for (const ag of agents) {
        weights.push({ agent: ag, weight: new Decimal(1) });
      }
      break;
    }

    case AllocationMethod.WEIGHTED: {
      for (const ag of agents) {
        if (ag.weight === undefined || ag.weight === null) {
          throw new CalculationError(
            CalculationErrorCode.INVALID_INPUT,
            `Weight is missing for agent ${ag.agentCode}.`
          );
        }
        let w: Decimal;
        try {
          w = new Decimal(ag.weight);
        } catch {
          throw new CalculationError(
            CalculationErrorCode.INVALID_INPUT,
            `Invalid weight format for agent ${ag.agentCode}.`
          );
        }
        if (w.isNaN() || w.isNegative()) {
          throw new CalculationError(
            CalculationErrorCode.INVALID_INPUT,
            `Weight for agent ${ag.agentCode} cannot be negative or invalid.`
          );
        }
        weights.push({ agent: ag, weight: w });
      }

      const totalWeight = weights.reduce((acc, item) => acc.plus(item.weight), new Decimal(0));
      if (totalWeight.lessThanOrEqualTo(0)) {
        throw new CalculationError(
          CalculationErrorCode.INVALID_INPUT,
          'Sum of weights must be greater than zero for weighted allocation.'
        );
      }
      break;
    }

    default: {
      throw new CalculationError(
        CalculationErrorCode.UNSUPPORTED_BUSINESS_RULE,
        `Unsupported allocation method: ${method}. Supported methods are: ${Object.values(AllocationMethod).join(', ')}.`
      );
    }
  }

  // ============================================================================
  // Largest-Remainder Rounding Algorithm (Document 02 §7)
  // ============================================================================
  const sumWeights = weights.reduce((acc, item) => acc.plus(item.weight), new Decimal(0));

  interface InterimShare {
    agentId: string;
    agentCode: string;
    attributedSalesAmount: Decimal;
    weight: Decimal;
    rawShare: Decimal;
    truncated: Decimal;
    remainderFraction: Decimal; // Exact fractional paisa
    roundingAdjustment: Decimal;
    finalAmount: Decimal;
  }

  const interimShares: InterimShare[] = [];

  for (const item of weights) {
    const rawShare = sumWeights.isZero()
      ? new Decimal(0)
      : poolAmount.times(item.weight).dividedBy(sumWeights);

    // Truncate to 2 decimal places (paise floor)
    const truncated = rawShare.toDecimalPlaces(2, Decimal.ROUND_DOWN);
    const remainderFraction = rawShare.minus(truncated);

    let salesAmount = new Decimal(0);
    if (item.agent.eligibleSalesAmount !== undefined && item.agent.eligibleSalesAmount !== null) {
      salesAmount = new Decimal(item.agent.eligibleSalesAmount);
    }

    interimShares.push({
      agentId: item.agent.agentId,
      agentCode: item.agent.agentCode,
      attributedSalesAmount: salesAmount,
      weight: item.weight,
      rawShare,
      truncated,
      remainderFraction,
      roundingAdjustment: new Decimal(0),
      finalAmount: truncated,
    });
  }

  const sumTruncated = interimShares.reduce((acc, item) => acc.plus(item.truncated), new Decimal(0));
  // Remaining paise = round((pool - sum(truncated)) * 100) per Document 02 §7 line 384
  const paisaCount = poolAmount.minus(sumTruncated).times(100).round().toNumber();

  // Invariant verification: 0 <= paisa < n (Document 02 §7 line 384)
  if (paisaCount < 0) {
    throw new CalculationError(
      CalculationErrorCode.ALLOCATION_NOT_RECONCILED,
      'Internal calculation error: sum of truncated shares exceeds pool amount.'
    );
  }

  if (paisaCount > interimShares.length) {
    throw new CalculationError(
      CalculationErrorCode.ALLOCATION_NOT_RECONCILED,
      `Internal calculation error: remainder paise (${paisaCount}) exceeds number of eligible agents (${interimShares.length}).`
    );
  }

  // Sort agents by:
  // 1. Remainder fraction descending (largest remainder gets paisa first)
  // 2. Tie-breaker: agent_code ascending (Document 02 §7 line 356 & line 385)
  const sortedIndices = interimShares
    .map((item, index) => ({ index, remainderFraction: item.remainderFraction, agentCode: item.agentCode }))
    .sort((a, b) => {
      const cmp = b.remainderFraction.comparedTo(a.remainderFraction);
      if (cmp !== 0) return cmp;
      return a.agentCode.localeCompare(b.agentCode);
    });

  // Distribute exactly one paisa (0.01) at a time to the top paisaCount agents
  // per Document 02 §7 line 386: for i in 0..paisa-1: share[order[i]] = trunc[order[i]] + 0.01
  for (let i = 0; i < paisaCount; i++) {
    const targetIdx = sortedIndices[i].index;
    interimShares[targetIdx].roundingAdjustment = new Decimal('0.01');
    interimShares[targetIdx].finalAmount = interimShares[targetIdx].truncated.plus('0.01');
  }

  const finalShares: AgentAllocationShare[] = interimShares.map((item) => ({
    agentId: item.agentId,
    agentCode: item.agentCode,
    attributedSalesAmount: item.attributedSalesAmount,
    weight: method === AllocationMethod.WEIGHTED ? item.weight : undefined,
    rawShareAmount: item.rawShare,
    truncatedAmount: item.truncated,
    roundingAdjustment: item.roundingAdjustment,
    finalAmount: item.finalAmount,
  }));

  const totalAllocated = finalShares.reduce((acc, item) => acc.plus(item.finalAmount), new Decimal(0));

  // Strict reconciliation assert per BR-009 & Document 02 §7 line 387
  if (!totalAllocated.equals(poolAmount)) {
    throw new CalculationError(
      CalculationErrorCode.ALLOCATION_NOT_RECONCILED,
      `Allocation total (${totalAllocated.toFixed(2)}) differs from approved pool (${poolAmount.toFixed(2)}).`
    );
  }

  return {
    method,
    poolAmount,
    totalAllocated,
    remainderDistributedPaise: paisaCount,
    shares: finalShares,
    isReconciled: true,
  };
}

/**
 * Handles manual allocation mode where amounts and mandatory reasons are provided per agent.
 */
function handleManualAllocation(
  poolAmount: Decimal,
  agents: AgentAllocationInput[]
): AllocationResult {
  const shares: AgentAllocationShare[] = [];
  let totalAllocated = new Decimal(0);

  for (const ag of agents) {
    if (ag.manualShareAmount === undefined || ag.manualShareAmount === null) {
      throw new CalculationError(
        CalculationErrorCode.INVALID_INPUT,
        `Manual share amount is missing for agent ${ag.agentCode}.`
      );
    }
    if (!ag.manualReason || ag.manualReason.trim().length === 0) {
      throw new CalculationError(
        CalculationErrorCode.REASON_REQUIRED,
        `A mandatory reason is required for manual allocation to agent ${ag.agentCode}.`
      );
    }

    let share: Decimal;
    try {
      share = new Decimal(ag.manualShareAmount).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    } catch {
      throw new CalculationError(
        CalculationErrorCode.INVALID_INPUT,
        `Invalid manual share format for agent ${ag.agentCode}.`
      );
    }

    if (share.isNaN() || share.isNegative()) {
      throw new CalculationError(
        CalculationErrorCode.INVALID_INPUT,
        `Manual share for agent ${ag.agentCode} cannot be negative or invalid.`
      );
    }

    let salesVal = new Decimal(0);
    if (ag.eligibleSalesAmount !== undefined && ag.eligibleSalesAmount !== null) {
      salesVal = new Decimal(ag.eligibleSalesAmount);
    }

    totalAllocated = totalAllocated.plus(share);

    shares.push({
      agentId: ag.agentId,
      agentCode: ag.agentCode,
      attributedSalesAmount: salesVal,
      rawShareAmount: share,
      truncatedAmount: share,
      roundingAdjustment: new Decimal(0),
      finalAmount: share,
    });
  }

  // Document 02 §6.1 line 316: Sum must equal pool (or reject)
  if (!totalAllocated.equals(poolAmount)) {
    throw new CalculationError(
      CalculationErrorCode.ALLOCATION_NOT_RECONCILED,
      `Manual allocation sum (${totalAllocated.toFixed(2)}) must exactly equal the approved pool amount (${poolAmount.toFixed(2)}).`
    );
  }

  return {
    method: AllocationMethod.MANUAL,
    poolAmount,
    totalAllocated,
    remainderDistributedPaise: 0,
    shares,
    isReconciled: true,
  };
}

function generateZeroShares(
  poolAmount: Decimal,
  method: string,
  agents: AgentAllocationInput[]
): AllocationResult {
  const shares: AgentAllocationShare[] = agents.map((ag) => ({
    agentId: ag.agentId,
    agentCode: ag.agentCode,
    attributedSalesAmount: new Decimal(ag.eligibleSalesAmount || 0),
    rawShareAmount: new Decimal(0),
    truncatedAmount: new Decimal(0),
    roundingAdjustment: new Decimal(0),
    finalAmount: new Decimal(0),
  }));

  return {
    method,
    poolAmount,
    totalAllocated: new Decimal(0),
    remainderDistributedPaise: 0,
    shares,
    isReconciled: true,
  };
}

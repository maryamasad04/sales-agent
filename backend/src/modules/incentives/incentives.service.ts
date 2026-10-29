import { calculatePeriodIncentive, FullIncentiveCalculationResult } from '../../engine';
import { PreviewIncentiveDto } from './incentives.validation';

export interface FormattedPreviewResponse {
  currency: string;
  achievement: {
    eligibleSales: string;
    targetAmount: string;
    achievementPercent: string;
    achievementPercentDisplay: string;
    gapToTarget: string;
    surplusOverTarget: string;
    isTargetMet: boolean;
  };
  rateSelection: {
    ruleTier: string;
    applicableRate: string;
    thresholdPercent: string;
    isThresholdMet: boolean;
  };
  pool: {
    formulaType: string;
    poolBasisType: string;
    poolBasisAmount: string;
    poolUnrounded: string;
    poolAmount: string;
    isCapApplied: boolean;
    isFloorApplied: boolean;
    capAmount?: string;
    floorAmount?: string;
  };
  allocation?: {
    method: string;
    poolAmount: string;
    totalAllocated: string;
    remainderDistributedPaise: number;
    isReconciled: boolean;
    shares: Array<{
      agentId: string;
      agentCode: string;
      attributedSalesAmount: string;
      rawShareAmount: string;
      truncatedAmount: string;
      roundingAdjustment: string;
      finalAmount: string;
      weight?: string;
    }>;
  };
}

export class IncentivesService {
  /**
   * Generates a preview calculation using the pure calculation engine without persisting state.
   */
  public previewCalculation(dto: PreviewIncentiveDto): FormattedPreviewResponse {
    const rawResult: FullIncentiveCalculationResult = calculatePeriodIncentive({
      targetAmount: dto.targetAmount,
      eligibleSales: dto.eligibleSales,
      rule: {
        formulaType: dto.rule.formulaType,
        belowTargetRate: dto.rule.belowTargetRate,
        targetMetRate: dto.rule.targetMetRate,
        tierThresholdPct: dto.rule.tierThresholdPct,
        fixedBudgetAmount: dto.rule.fixedBudgetAmount,
        customBaseAmount: dto.rule.customBaseAmount,
        capAmount: dto.rule.capAmount,
        floorAmount: dto.rule.floorAmount,
      },
      allocation: dto.allocation
        ? {
            method: dto.allocation.method,
            agents: dto.allocation.agents.map((ag) => ({
              agentId: ag.agentId,
              agentCode: ag.agentCode,
              eligibleSalesAmount: ag.eligibleSalesAmount,
              weight: ag.weight,
              manualShareAmount: ag.manualShareAmount,
              manualReason: ag.manualReason,
            })),
          }
        : undefined,
    });

    return {
      currency: 'INR',
      achievement: {
        eligibleSales: rawResult.achievement.eligibleSales.toFixed(2),
        targetAmount: rawResult.achievement.targetAmount.toFixed(2),
        achievementPercent: rawResult.achievement.achievementPct.toFixed(4),
        achievementPercentDisplay: rawResult.achievement.achievementPctDisplay,
        gapToTarget: rawResult.achievement.gapToTarget.toFixed(2),
        surplusOverTarget: rawResult.achievement.surplusOverTarget.toFixed(2),
        isTargetMet: rawResult.achievement.isTargetMet,
      },
      rateSelection: {
        ruleTier: rawResult.rateSelection.ruleTier,
        applicableRate: rawResult.rateSelection.applicableRate.toFixed(4),
        thresholdPercent: rawResult.rateSelection.thresholdPct.toFixed(4),
        isThresholdMet: rawResult.rateSelection.isThresholdMet,
      },
      pool: {
        formulaType: rawResult.pool.formulaType,
        poolBasisType: rawResult.pool.poolBasisType,
        poolBasisAmount: rawResult.pool.poolBasisAmount.toFixed(2),
        poolUnrounded: rawResult.pool.poolUnrounded.toFixed(6),
        poolAmount: rawResult.pool.poolAmount.toFixed(2),
        isCapApplied: rawResult.pool.isCapApplied,
        isFloorApplied: rawResult.pool.isFloorApplied,
        capAmount: rawResult.pool.capAmount?.toFixed(2),
        floorAmount: rawResult.pool.floorAmount?.toFixed(2),
      },
      allocation: rawResult.allocation
        ? {
            method: rawResult.allocation.method,
            poolAmount: rawResult.allocation.poolAmount.toFixed(2),
            totalAllocated: rawResult.allocation.totalAllocated.toFixed(2),
            remainderDistributedPaise: rawResult.allocation.remainderDistributedPaise,
            isReconciled: rawResult.allocation.isReconciled,
            shares: rawResult.allocation.shares.map((s) => ({
              agentId: s.agentId,
              agentCode: s.agentCode,
              attributedSalesAmount: s.attributedSalesAmount.toFixed(2),
              rawShareAmount: s.rawShareAmount.toFixed(6),
              truncatedAmount: s.truncatedAmount.toFixed(2),
              roundingAdjustment: s.roundingAdjustment.toFixed(2),
              finalAmount: s.finalAmount.toFixed(2),
              weight: s.weight ? s.weight.toFixed(4) : undefined,
            })),
          }
        : undefined,
    };
  }
}

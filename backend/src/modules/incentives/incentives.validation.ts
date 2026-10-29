import { z } from 'zod';
import { AllocationMethod, PoolFormulaType } from '../../engine/types';

const decimalStringRegex = /^\d+(\.\d{1,6})?$/;

export const previewIncentiveSchema = z.object({
  targetAmount: z
    .string()
    .regex(decimalStringRegex, 'Target amount must be a valid positive monetary string'),
  eligibleSales: z
    .string()
    .regex(decimalStringRegex, 'Eligible sales must be a valid positive monetary string'),
  rule: z.object({
    formulaType: z.nativeEnum(PoolFormulaType),
    belowTargetRate: z.string().regex(/^\d+(\.\d{1,4})?$/, 'Below-target rate must be a valid decimal string'),
    targetMetRate: z.string().regex(/^\d+(\.\d{1,4})?$/, 'Target-met rate must be a valid decimal string'),
    tierThresholdPct: z.string().regex(/^\d+(\.\d{1,4})?$/).optional(),
    fixedBudgetAmount: z.string().regex(decimalStringRegex).optional(),
    customBaseAmount: z.string().regex(decimalStringRegex).optional(),
    capAmount: z.string().regex(decimalStringRegex).optional(),
    floorAmount: z.string().regex(decimalStringRegex).optional(),
  }),
  allocation: z
    .object({
      method: z.nativeEnum(AllocationMethod),
      agents: z
        .array(
          z.object({
            agentId: z.string().min(1, 'Agent ID is required'),
            agentCode: z.string().min(1, 'Agent Code is required'),
            eligibleSalesAmount: z.string().regex(decimalStringRegex).optional(),
            weight: z.string().regex(/^\d+(\.\d{1,4})?$/).optional(),
            manualShareAmount: z.string().regex(decimalStringRegex).optional(),
            manualReason: z.string().optional(),
          })
        )
        .min(1, 'At least one eligible agent is required for allocation'),
    })
    .optional(),
});

export type PreviewIncentiveDto = z.infer<typeof previewIncentiveSchema>;

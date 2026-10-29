import { z } from 'zod';
import { PoolFormulaType, ValueBasis, RuleStatus } from '@prisma/client';

export const rateRegex = /^(0(\.\d{1,4})?|1(\.0{1,4})?)$/;
export const moneyRegex = /^\d+(\.\d{1,2})?$/;
export const dateRegex = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
export const periodRegex = /^\d{4}-(0[1-9]|1[0-2])$/;

export const createRuleSchema = z
  .object({
    ruleName: z.string().trim().min(1, 'Rule name is required').max(100),
    formulaType: z.nativeEnum(PoolFormulaType).default(PoolFormulaType.PERCENTAGE_OF_ELIGIBLE_SALES),
    valueBasis: z.nativeEnum(ValueBasis).default(ValueBasis.NET),
    belowTargetRate: z
      .string()
      .regex(rateRegex, 'Below-target rate must be a valid rate between 0.0000 and 1.0000'),
    targetMetRate: z
      .string()
      .regex(rateRegex, 'Target-met rate must be a valid rate between 0.0000 and 1.0000'),
    tierThresholdPct: z
      .string()
      .regex(/^\d{1,3}(\.\d{1,4})?$/, 'Tier threshold percentage must be between 0 and 999.9999')
      .default('100.0000'),
    effectiveFrom: z.string().regex(dateRegex, 'effectiveFrom must be in YYYY-MM-DD format'),
    effectiveTo: z.string().regex(dateRegex, 'effectiveTo must be in YYYY-MM-DD format').optional().nullable(),
    fixedBudgetAmount: z.string().regex(moneyRegex, 'Fixed budget amount must be a decimal string').optional().nullable(),
    capAmount: z.string().regex(moneyRegex, 'Cap amount must be a decimal string').optional().nullable(),
    floorAmount: z.string().regex(moneyRegex, 'Floor amount must be a decimal string').optional().nullable(),
  })
  .refine(
    (data) => {
      if (!data.effectiveTo) return true;
      return new Date(data.effectiveTo) >= new Date(data.effectiveFrom);
    },
    {
      message: 'effectiveTo cannot be earlier than effectiveFrom',
      path: ['effectiveTo'],
    }
  )
  .refine(
    (data) => {
      if (data.capAmount && data.floorAmount) {
        return parseFloat(data.capAmount) >= parseFloat(data.floorAmount);
      }
      return true;
    },
    {
      message: 'capAmount cannot be less than floorAmount',
      path: ['capAmount'],
    }
  );

export const updateDraftRuleSchema = z
  .object({
    formulaType: z.nativeEnum(PoolFormulaType).optional(),
    valueBasis: z.nativeEnum(ValueBasis).optional(),
    belowTargetRate: z.string().regex(rateRegex).optional(),
    targetMetRate: z.string().regex(rateRegex).optional(),
    tierThresholdPct: z.string().regex(/^\d{1,3}(\.\d{1,4})?$/).optional(),
    effectiveFrom: z.string().regex(dateRegex).optional(),
    effectiveTo: z.string().regex(dateRegex).optional().nullable(),
    fixedBudgetAmount: z.string().regex(moneyRegex).optional().nullable(),
    capAmount: z.string().regex(moneyRegex).optional().nullable(),
    floorAmount: z.string().regex(moneyRegex).optional().nullable(),
  })
  .refine(
    (data) => {
      if (data.effectiveFrom && data.effectiveTo) {
        return new Date(data.effectiveTo) >= new Date(data.effectiveFrom);
      }
      return true;
    },
    {
      message: 'effectiveTo cannot be earlier than effectiveFrom',
      path: ['effectiveTo'],
    }
  )
  .refine(
    (data) => {
      if (data.capAmount && data.floorAmount) {
        return parseFloat(data.capAmount) >= parseFloat(data.floorAmount);
      }
      return true;
    },
    {
      message: 'capAmount cannot be less than floorAmount',
      path: ['capAmount'],
    }
  );

export const ruleIdParamSchema = z.object({
  ruleId: z.string().uuid('Invalid rule ID format'),
});

export const listRulesQuerySchema = z.object({
  status: z.nativeEnum(RuleStatus).optional(),
  ruleName: z.string().optional(),
  period: z.string().regex(periodRegex).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const applicableRuleQuerySchema = z.object({
  period: z.string().regex(periodRegex, 'Period must be in YYYY-MM format (e.g. 2026-10)'),
  ruleName: z.string().optional(),
});

export type CreateRuleDto = z.infer<typeof createRuleSchema>;
export type UpdateDraftRuleDto = z.infer<typeof updateDraftRuleSchema>;
export type ListRulesQueryDto = z.infer<typeof listRulesQuerySchema>;
export type ApplicableRuleQueryDto = z.infer<typeof applicableRuleQuerySchema>;

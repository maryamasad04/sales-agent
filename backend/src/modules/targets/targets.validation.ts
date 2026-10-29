import { z } from 'zod';
import { TargetStatus } from '@prisma/client';

export const periodRegex = /^\d{4}-(0[1-9]|1[0-2])$/;
export const moneyRegex = /^\d+(\.\d{1,2})?$/;

export const createTargetSchema = z
  .object({
    teamId: z.string().uuid('Invalid team ID format').optional().nullable(),
    agentId: z.string().uuid('Invalid agent ID format').optional().nullable(),
    period: z.string().regex(periodRegex, 'Period must be in YYYY-MM format (e.g. 2026-10)'),
    targetAmount: z
      .string()
      .regex(moneyRegex, 'Target amount must be a positive decimal string with up to 2 decimal places')
      .refine((val) => parseFloat(val) > 0, 'Target amount must be greater than zero'),
    currency: z.string().length(3).default('INR'),
  })
  .refine(
    (data) => Boolean(data.teamId || data.agentId),
    { message: 'Either teamId or agentId must be provided', path: ['teamId'] }
  );

export const updateTargetSchema = z.object({
  targetAmount: z
    .string()
    .regex(moneyRegex, 'Target amount must be a positive decimal string')
    .refine((val) => parseFloat(val) > 0, 'Target amount must be greater than zero')
    .optional(),
  status: z.nativeEnum(TargetStatus).optional(),
});

export const targetIdParamSchema = z.object({
  targetId: z.string().uuid('Invalid target ID format'),
});

export const listTargetsQuerySchema = z.object({
  teamId: z.string().uuid().optional(),
  agentId: z.string().uuid().optional(),
  period: z.string().regex(periodRegex).optional(),
});

export type CreateTargetDto = z.infer<typeof createTargetSchema>;
export type UpdateTargetDto = z.infer<typeof updateTargetSchema>;
export type ListTargetsQueryDto = z.infer<typeof listTargetsQuerySchema>;

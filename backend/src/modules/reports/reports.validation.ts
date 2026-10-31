import { z } from 'zod';
import { InvoiceStatus } from '@prisma/client';
import { dateRegex, periodRegex } from '../tracking/tracking.validation';

export const getAgentReportQuerySchema = z
  .object({
    agentId: z.string().uuid('Invalid agent ID format (must be UUID)').optional(),
    period: z.string().regex(periodRegex, 'Period must be in YYYY-MM format').optional(),
    startDate: z.string().regex(dateRegex, 'Start date must be in YYYY-MM-DD format').optional(),
    endDate: z.string().regex(dateRegex, 'End date must be in YYYY-MM-DD format').optional(),
    status: z.nativeEnum(InvoiceStatus).optional(),
  })
  .superRefine((data, ctx) => {
    // 1. Must supply either period OR (startDate AND endDate)
    if (!data.period && (!data.startDate || !data.endDate)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Must provide either a reporting period (YYYY-MM) or both startDate and endDate (YYYY-MM-DD).',
        path: ['period'],
      });
    }

    // 2. If startDate and endDate are provided, startDate must be <= endDate
    if (data.startDate && data.endDate) {
      if (data.startDate > data.endDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Start date '${data.startDate}' cannot be after end date '${data.endDate}'.`,
          path: ['startDate'],
        });
      }
    }
  });

export const agentReportParamSchema = z.object({
  agentId: z.string().uuid('Invalid agent ID format (must be UUID)'),
});

export type GetAgentReportQueryDto = z.infer<typeof getAgentReportQuerySchema>;
export type AgentReportParamDto = z.infer<typeof agentReportParamSchema>;

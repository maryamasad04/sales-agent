import { z } from 'zod';
import { InvoiceStatus } from '@prisma/client';
import {
  dateRegex,
  detectCalendarMonthPeriod,
  getMonthDateRange,
  periodRegex,
} from '../tracking/tracking.validation';

export const getDashboardQuerySchema = z
  .object({
    period: z.string().regex(periodRegex, 'Period must be in YYYY-MM format').optional(),
    startDate: z.string().regex(dateRegex, 'Start date must be in YYYY-MM-DD format').optional(),
    endDate: z.string().regex(dateRegex, 'End date must be in YYYY-MM-DD format').optional(),
    teamId: z.string().uuid('Invalid team ID format (must be UUID)').optional(),
    teamLeadId: z.string().uuid('Invalid team lead ID format (must be UUID)').optional(),
    agentId: z.string().uuid('Invalid agent ID format (must be UUID)').optional(),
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

export type GetDashboardQueryDto = z.infer<typeof getDashboardQuerySchema>;
export { getMonthDateRange, detectCalendarMonthPeriod };

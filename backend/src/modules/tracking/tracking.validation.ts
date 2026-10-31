import { z } from 'zod';
import { InvoiceStatus } from '@prisma/client';

export const dateRegex = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
export const periodRegex = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * Computes the first and last day of a calendar month given "YYYY-MM".
 */
export function getMonthDateRange(period: string): { startDate: string; endDate: string } {
  const [yearStr, monthStr] = period.split('-');
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10);
  const lastDay = new Date(year, month, 0).getDate();
  const startDate = `${period}-01`;
  const endDate = `${period}-${String(lastDay).padStart(2, '0')}`;
  return { startDate, endDate };
}

/**
 * Checks if a given [startDate, endDate] range exactly matches a full calendar month.
 * If yes, returns the "YYYY-MM" period string; otherwise returns null.
 */
export function detectCalendarMonthPeriod(startDate: string, endDate: string): string | null {
  if (!startDate.endsWith('-01')) return null;
  const period = startDate.substring(0, 7);
  if (!periodRegex.test(period)) return null;
  const { endDate: expectedEndDate } = getMonthDateRange(period);
  if (endDate === expectedEndDate) {
    return period;
  }
  return null;
}

export const getTrackingQuerySchema = z
  .object({
    period: z.string().regex(periodRegex, 'Period must be in YYYY-MM format').optional(),
    startDate: z.string().regex(dateRegex, 'Start date must be in YYYY-MM-DD format').optional(),
    endDate: z.string().regex(dateRegex, 'End date must be in YYYY-MM-DD format').optional(),
    agentId: z.string().uuid('Invalid agent ID format (must be UUID)').optional(),
    teamId: z.string().uuid('Invalid team ID format (must be UUID)').optional(),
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

export const trackingAgentParamSchema = z.object({
  agentId: z.string().uuid('Invalid agent ID format (must be UUID)'),
});

export type GetTrackingQueryDto = z.infer<typeof getTrackingQuerySchema>;
export type TrackingAgentParamDto = z.infer<typeof trackingAgentParamSchema>;

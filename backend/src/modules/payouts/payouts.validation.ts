import { z } from 'zod';
import { PayoutStatus } from '@prisma/client';

export const moneyRegex = /^\d+(\.\d{1,2})?$/;
export const dateRegex = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
export const periodRegex = /^\d{4}-(0[1-9]|1[0-2])$/;

export const recordPayoutSchema = z.object({
  allocationId: z.string().uuid('Invalid allocation ID format'),
  amount: z
    .string()
    .regex(moneyRegex, 'Amount must be a positive decimal string with up to 2 decimal places')
    .refine((val) => parseFloat(val) > 0, 'Payout amount must be greater than zero'),
  paidOn: z.string().regex(dateRegex, 'paidOn must be in YYYY-MM-DD format'),
  paymentReference: z.string().trim().max(100).optional(),
  recordedBy: z.string().uuid('Invalid recordedBy UUID format').optional(),
  notes: z.string().max(1000).optional(),
});

export const reversePayoutSchema = z.object({
  reason: z.string().trim().min(1, 'Reversal reason is mandatory'),
  effectivePeriod: z.string().regex(periodRegex, 'effectivePeriod must be in YYYY-MM format'),
  recordedBy: z.string().uuid('Invalid recordedBy UUID format').optional(),
});

export const payoutIdParamSchema = z.object({
  payoutId: z.string().uuid('Invalid payout ID format'),
});

export const allocationIdParamSchema = z.object({
  allocationId: z.string().uuid('Invalid allocation ID format'),
});

export const listPayoutsQuerySchema = z.object({
  allocationId: z.string().uuid().optional(),
  status: z.nativeEnum(PayoutStatus).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type RecordPayoutDto = z.infer<typeof recordPayoutSchema>;
export type ReversePayoutDto = z.infer<typeof reversePayoutSchema>;
export type ListPayoutsQueryDto = z.infer<typeof listPayoutsQuerySchema>;

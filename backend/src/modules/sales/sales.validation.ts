import { z } from 'zod';
import { SaleStatus, SaleChannel, AttributionMethod } from '@prisma/client';

export const moneyRegex = /^\d+(\.\d{1,2})?$/;

export const createSaleSchema = z
  .object({
    sourceSystem: z.string().min(1, 'Source system is required').max(100),
    sourceTransactionId: z.string().min(1, 'Source transaction ID is required').max(100),
    businessOwnerRef: z.string().max(100).optional(),
    saleDate: z.string().datetime({ message: 'Sale date must be an ISO 8601 string' }),
    grossAmount: z
      .string()
      .regex(moneyRegex, 'Gross amount must be a positive decimal string with up to 2 decimal places')
      .refine((val) => parseFloat(val) > 0, 'Gross amount must be greater than zero'),
    eligibleAmount: z
      .string()
      .regex(moneyRegex, 'Eligible amount must be a decimal string with up to 2 decimal places')
      .refine((val) => parseFloat(val) >= 0, 'Eligible amount must be non-negative'),
    currency: z.string().length(3).default('INR'),
    channel: z.nativeEnum(SaleChannel).default(SaleChannel.REFERRAL),
    referralCode: z.string().trim().optional(),
    notes: z.string().max(1000).optional(),
  })
  .refine(
    (data) => parseFloat(data.eligibleAmount) <= parseFloat(data.grossAmount),
    { message: 'Eligible amount cannot exceed gross amount', path: ['eligibleAmount'] }
  );

export const manualAttributeSchema = z.object({
  agentId: z.string().uuid('Invalid agent ID format'),
  reason: z.string().trim().min(1, 'Reason is mandatory for manual attribution'),
  assignedBy: z.string().uuid('Invalid assignedBy ID format').optional(),
  method: z.nativeEnum(AttributionMethod).default(AttributionMethod.MANUAL_ASSIGNMENT),
});

export const saleIdParamSchema = z.object({
  saleId: z.string().uuid('Invalid sale ID format'),
});

export const listSalesQuerySchema = z.object({
  status: z.nativeEnum(SaleStatus).optional(),
  agentId: z.string().uuid('Invalid agent ID format').optional(),
  channel: z.nativeEnum(SaleChannel).optional(),
  sourceSystem: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type CreateSaleDto = z.infer<typeof createSaleSchema>;
export type ManualAttributeDto = z.infer<typeof manualAttributeSchema>;
export type ListSalesQueryDto = z.infer<typeof listSalesQuerySchema>;

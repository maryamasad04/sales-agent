import { z } from 'zod';
import { MatrixTierStatus } from '@prisma/client';

export const moneyRegex = /^\d+(\.\d{1,2})?$/;
export const ratePctRegex = /^\d+(\.\d{1,2})?$/;

export const createMatrixTierSchema = z
  .object({
    tierName: z.string().max(100).optional().nullable(),
    minSales: z
      .string()
      .regex(moneyRegex, 'Minimum sales must be a non-negative decimal string with up to 2 decimal places')
      .refine((val) => parseFloat(val) >= 0, 'Minimum sales cannot be negative'),
    maxSales: z
      .string()
      .regex(moneyRegex, 'Maximum sales must be a positive decimal string with up to 2 decimal places')
      .refine((val) => parseFloat(val) > 0, 'Maximum sales must be greater than zero'),
    commissionRatePct: z
      .string()
      .regex(ratePctRegex, 'Commission rate percentage must be a decimal string between 0.01 and 100.00')
      .refine((val) => {
        const num = parseFloat(val);
        return num > 0 && num <= 100;
      }, 'Commission rate percentage must be between 0.01% and 100.00%'),
    status: z.nativeEnum(MatrixTierStatus).optional().default(MatrixTierStatus.ACTIVE),
  })
  .refine(
    (data) => parseFloat(data.maxSales) > parseFloat(data.minSales),
    { message: 'Maximum sales must be strictly greater than minimum sales', path: ['maxSales'] }
  );

export const updateMatrixTierSchema = z
  .object({
    tierName: z.string().max(100).optional().nullable(),
    minSales: z
      .string()
      .regex(moneyRegex, 'Minimum sales must be a non-negative decimal string')
      .refine((val) => parseFloat(val) >= 0, 'Minimum sales cannot be negative')
      .optional(),
    maxSales: z
      .string()
      .regex(moneyRegex, 'Maximum sales must be a positive decimal string')
      .refine((val) => parseFloat(val) > 0, 'Maximum sales must be greater than zero')
      .optional(),
    commissionRatePct: z
      .string()
      .regex(ratePctRegex, 'Commission rate percentage must be between 0.01 and 100.00')
      .refine((val) => {
        const num = parseFloat(val);
        return num > 0 && num <= 100;
      }, 'Commission rate percentage must be between 0.01% and 100.00%')
      .optional(),
    status: z.nativeEnum(MatrixTierStatus).optional(),
  })
  .refine(
    (data) => {
      if (data.minSales && data.maxSales) {
        return parseFloat(data.maxSales) > parseFloat(data.minSales);
      }
      return true;
    },
    { message: 'Maximum sales must be strictly greater than minimum sales', path: ['maxSales'] }
  );

export const tierIdParamSchema = z.object({
  tierId: z.string().uuid('Invalid tier ID format (must be UUID)'),
});

export const listMatrixTiersQuerySchema = z.object({
  status: z.nativeEnum(MatrixTierStatus).optional(),
});

export const rateLookupQuerySchema = z.object({
  salesAmount: z
    .string()
    .regex(moneyRegex, 'Sales amount must be a non-negative decimal string')
    .refine((val) => parseFloat(val) >= 0, 'Sales amount cannot be negative'),
});

export type CreateMatrixTierDto = z.infer<typeof createMatrixTierSchema>;
export type UpdateMatrixTierDto = z.infer<typeof updateMatrixTierSchema>;
export type ListMatrixTiersQueryDto = z.infer<typeof listMatrixTiersQuerySchema>;
export type RateLookupQueryDto = z.infer<typeof rateLookupQuerySchema>;

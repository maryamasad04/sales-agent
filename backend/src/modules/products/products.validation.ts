import { z } from 'zod';
import { ProductStatus } from '@prisma/client';

export const moneyRegex = /^\d+(\.\d{1,2})?$/;

export const createProductSchema = z.object({
  productCode: z
    .string()
    .min(2, 'Product code must be at least 2 characters')
    .max(30, 'Product code must be at most 30 characters')
    .regex(/^[A-Za-z0-9-_]+$/, 'Product code must be alphanumeric and may contain hyphens or underscores'),
  name: z.string().min(1, 'Product name is required').max(150),
  description: z.string().max(500).optional().nullable(),
  unitPrice: z
    .string()
    .regex(moneyRegex, 'Unit price must be a valid decimal string with up to 2 decimal places')
    .refine((val) => parseFloat(val) > 0, 'Unit price must be greater than zero'),
  currency: z.string().length(3).default('INR'),
});

export const updateProductSchema = z.object({
  name: z.string().min(1).max(150).optional(),
  description: z.string().max(500).optional().nullable(),
  unitPrice: z
    .string()
    .regex(moneyRegex, 'Unit price must be a valid decimal string with up to 2 decimal places')
    .refine((val) => parseFloat(val) > 0, 'Unit price must be greater than zero')
    .optional(),
  currency: z.string().length(3).optional(),
  status: z.nativeEnum(ProductStatus).optional(),
});

export const productIdParamSchema = z.object({
  productId: z.string().uuid('Invalid product ID format (must be UUID)'),
});

export const listProductsQuerySchema = z.object({
  search: z.string().optional(),
  status: z.nativeEnum(ProductStatus).optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
});

export type CreateProductDto = z.infer<typeof createProductSchema>;
export type UpdateProductDto = z.infer<typeof updateProductSchema>;
export type ListProductsQueryDto = z.infer<typeof listProductsQuerySchema>;

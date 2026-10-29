import { z } from 'zod';
import { InvoiceStatus } from '@prisma/client';

export const moneyRegex = /^\d+(\.\d{1,2})?$/;
export const quantityRegex = /^\d+(\.\d{1,2})?$/;
export const ratePctRegex = /^\d+(\.\d{1,2})?$/;
export const dateRegex = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export const createInvoiceItemSchema = z.object({
  productId: z.string().uuid('Invalid product ID format (must be UUID)').optional().nullable(),
  productName: z.string().min(1, 'Product or item name is required').max(150),
  quantity: z
    .string()
    .regex(quantityRegex, 'Quantity must be a positive decimal string with up to 2 decimal places')
    .refine((val) => parseFloat(val) > 0, 'Quantity must be greater than zero'),
  unit: z.string().max(20).optional().default('unit'),
  unitPrice: z
    .string()
    .regex(moneyRegex, 'Unit price must be a positive decimal string with up to 2 decimal places')
    .refine((val) => parseFloat(val) > 0, 'Unit price must be greater than zero'),
  taxRatePct: z
    .string()
    .regex(ratePctRegex, 'Tax rate percentage must be between 0.00 and 100.00')
    .refine((val) => {
      const num = parseFloat(val);
      return num >= 0 && num <= 100;
    }, 'Tax rate percentage must be between 0.00% and 100.00%')
    .optional()
    .default('0.00'),
});

export const createInvoiceSchema = z.object({
  invoiceNumber: z
    .string()
    .min(2, 'Invoice number must be at least 2 characters')
    .max(50, 'Invoice number must be at most 50 characters')
    .regex(/^[A-Za-z0-9-_/]+$/, 'Invoice number may only contain alphanumeric characters, hyphens, underscores, or slashes')
    .optional()
    .nullable(),
  invoiceDate: z.string().regex(dateRegex, 'Invoice date must be in YYYY-MM-DD format'),
  customerName: z.string().min(1, 'Customer name is required').max(150),
  customerEmail: z.string().email('Invalid customer email address').optional().nullable(),
  customerPhone: z.string().max(25).optional().nullable(),
  agentId: z.string().uuid('Invalid agent ID format (must be UUID)'),
  currency: z.string().length(3).optional().default('INR'),
  notes: z.string().max(500).optional().nullable(),
  items: z.array(createInvoiceItemSchema).min(1, 'Invoice must have at least one line item'),
});

export const listInvoicesQuerySchema = z.object({
  agentId: z.string().uuid().optional(),
  startDate: z.string().regex(dateRegex).optional(),
  endDate: z.string().regex(dateRegex).optional(),
  search: z.string().optional(),
  status: z.nativeEnum(InvoiceStatus).optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
});

export const invoiceIdParamSchema = z.object({
  invoiceId: z.string().uuid('Invalid invoice ID format (must be UUID)'),
});

export const invoiceNumberParamSchema = z.object({
  invoiceNumber: z.string().min(1),
});

export type CreateInvoiceItemDto = z.infer<typeof createInvoiceItemSchema>;
export type CreateInvoiceDto = z.infer<typeof createInvoiceSchema>;
export type ListInvoicesQueryDto = z.infer<typeof listInvoicesQuerySchema>;

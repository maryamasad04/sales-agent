import { z } from 'zod';
import { CalculationStatus } from '@prisma/client';

export const periodRegex = /^\d{4}-(0[1-9]|1[0-2])$/;

export const createCalculationDraftSchema = z.object({
  teamId: z.string().uuid('Invalid team ID format'),
  period: z.string().regex(periodRegex, 'Period must be in YYYY-MM format (e.g. 2026-10)'),
  ruleVersionId: z.string().uuid('Invalid rule version ID format').optional(),
});

export const previewCalculationSchema = z.object({
  teamId: z.string().uuid('Invalid team ID format'),
  period: z.string().regex(periodRegex, 'Period must be in YYYY-MM format (e.g. 2026-10)'),
  ruleVersionId: z.string().uuid('Invalid rule version ID format').optional(),
});

export const approveCalculationSchema = z.object({
  actorId: z.string().uuid('Invalid actor ID format').optional(),
  ignorePendingAttributions: z.boolean().default(false),
  reason: z.string().optional(),
});

export const rejectCalculationSchema = z.object({
  reason: z.string().trim().min(1, 'Rejection reason is required'),
  actorId: z.string().uuid('Invalid actor ID format').optional(),
});

export const calculationIdParamSchema = z.object({
  calculationId: z.string().uuid('Invalid calculation ID format'),
});

export const listCalculationsQuerySchema = z.object({
  teamId: z.string().uuid().optional(),
  period: z.string().regex(periodRegex).optional(),
  status: z.nativeEnum(CalculationStatus).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type CreateCalculationDraftDto = z.infer<typeof createCalculationDraftSchema>;
export type PreviewCalculationDto = z.infer<typeof previewCalculationSchema>;
export type ApproveCalculationDto = z.infer<typeof approveCalculationSchema>;
export type RejectCalculationDto = z.infer<typeof rejectCalculationSchema>;
export type ListCalculationsQueryDto = z.infer<typeof listCalculationsQuerySchema>;

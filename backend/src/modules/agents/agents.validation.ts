import { z } from 'zod';
import { AgentStatus } from '@prisma/client';

export const createAgentSchema = z.object({
  agentCode: z
    .string()
    .min(2, 'Agent code must be at least 2 characters')
    .max(30, 'Agent code must be at most 30 characters')
    .regex(/^[A-Za-z0-9-_]+$/, 'Agent code must be alphanumeric and may contain hyphens or underscores'),
  firstName: z.string().min(1, 'First name is required').max(100),
  lastName: z.string().min(1, 'Last name is required').max(100),
  email: z.string().email('Invalid email address'),
  phone: z.string().max(20).optional().nullable(),
  referralCode: z
    .preprocess(
      (val) => {
        if (val === undefined || val === null) return null;
        if (typeof val === 'string' && val.trim() === '') return null;
        return typeof val === 'string' ? val.trim() : val;
      },
      z
        .string()
        .min(2, 'Referral code must be at least 2 characters')
        .max(30, 'Referral code must be at most 30 characters')
        .regex(/^[A-Za-z0-9-_]+$/, 'Referral code must be alphanumeric and may contain hyphens or underscores')
        .nullable()
        .optional()
    )
    .optional()
    .nullable(),
});

export const updateAgentSchema = z.object({
  firstName: z.string().min(1).max(100).optional(),
  lastName: z.string().min(1).max(100).optional(),
  phone: z.string().max(20).optional().nullable(),
  status: z.nativeEnum(AgentStatus).optional(),
});

export const agentIdParamSchema = z.object({
  agentId: z.string().uuid('Invalid agent ID format (must be UUID)'),
});

export const listAgentsQuerySchema = z.object({
  search: z.string().optional(),
  status: z.nativeEnum(AgentStatus).optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
});

export type CreateAgentDto = z.infer<typeof createAgentSchema>;
export type UpdateAgentDto = z.infer<typeof updateAgentSchema>;
export type ListAgentsQueryDto = z.infer<typeof listAgentsQuerySchema>;

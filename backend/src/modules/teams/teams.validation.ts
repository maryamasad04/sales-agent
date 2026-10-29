import { z } from 'zod';
import { TeamStatus } from '@prisma/client';

export const createTeamSchema = z.object({
  name: z.string().min(2, 'Team name must be at least 2 characters').max(100),
  description: z.string().max(500).optional().nullable(),
  teamLeadId: z.string().uuid('Invalid team lead ID format (must be UUID)').optional().nullable(),
});

export const updateTeamSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  description: z.string().max(500).optional().nullable(),
  teamLeadId: z.string().uuid('Invalid team lead ID format (must be UUID)').optional().nullable(),
  status: z.nativeEnum(TeamStatus).optional(),
});

export const teamIdParamSchema = z.object({
  teamId: z.string().uuid('Invalid team ID format (must be UUID)'),
});

export const assignMemberSchema = z
  .object({
    agentId: z.string().uuid('Invalid agent ID format (must be UUID)'),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date must be in YYYY-MM-DD format'),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'End date must be in YYYY-MM-DD format').optional().nullable(),
  })
  .refine(
    (data) => !data.endDate || data.endDate > data.startDate,
    { message: 'End date must be strictly after start date', path: ['endDate'] }
  );

export const membershipParamSchema = z.object({
  teamId: z.string().uuid('Invalid team ID format'),
  membershipId: z.string().uuid('Invalid membership ID format'),
});

export type CreateTeamDto = z.infer<typeof createTeamSchema>;
export type UpdateTeamDto = z.infer<typeof updateTeamSchema>;
export type AssignMemberDto = z.infer<typeof assignMemberSchema>;

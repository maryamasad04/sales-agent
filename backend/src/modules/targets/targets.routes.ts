import { Router } from 'express';
import { TargetsController } from './targets.controller';
import { ITargetRepository, PrismaTargetRepository } from './targets.repository';
import { IAgentRepository, PrismaAgentRepository } from '../agents/agents.repository';
import { ITeamRepository, PrismaTeamRepository } from '../teams/teams.repository';
import { TargetsService } from './targets.service';
import {
  createTargetSchema,
  listTargetsQuerySchema,
  targetIdParamSchema,
  updateTargetSchema,
} from './targets.validation';
import { validateRequest } from '../../shared/middleware/validate.middleware';
import { allowAllRoles, allowWriteRoles } from '../auth/auth.middleware';

export function createTargetsRouter(
  targetRepo?: ITargetRepository,
  teamRepo?: ITeamRepository,
  agentRepo?: IAgentRepository
): Router {
  const router = Router();
  const repository = targetRepo || new PrismaTargetRepository();
  const teamRepository = teamRepo || new PrismaTeamRepository();
  const agentRepository = agentRepo || new PrismaAgentRepository();
  const service = new TargetsService(repository, teamRepository, agentRepository);
  const controller = new TargetsController(service);

  router.post(
    '/',
    allowWriteRoles,
    validateRequest({ body: createTargetSchema }),
    controller.create
  );

  router.get(
    '/',
    allowAllRoles,
    validateRequest({ query: listTargetsQuerySchema }),
    controller.list
  );

  router.get(
    '/:targetId',
    allowAllRoles,
    validateRequest({ params: targetIdParamSchema }),
    controller.getById
  );

  router.patch(
    '/:targetId',
    allowWriteRoles,
    validateRequest({ params: targetIdParamSchema, body: updateTargetSchema }),
    controller.update
  );

  return router;
}

export default createTargetsRouter();

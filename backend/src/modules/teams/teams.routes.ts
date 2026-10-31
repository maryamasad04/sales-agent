import { Router } from 'express';
import { TeamsController } from './teams.controller';
import { ITeamRepository, PrismaTeamRepository } from './teams.repository';
import { IAgentRepository, PrismaAgentRepository } from '../agents/agents.repository';
import { TeamsService } from './teams.service';
import {
  assignMemberSchema,
  createTeamSchema,
  membershipParamSchema,
  teamIdParamSchema,
  updateTeamSchema,
} from './teams.validation';
import { validateRequest } from '../../shared/middleware/validate.middleware';
import { allowAllRoles, allowWriteRoles } from '../auth/auth.middleware';

export function createTeamsRouter(teamRepo?: ITeamRepository, agentRepo?: IAgentRepository): Router {
  const router = Router();
  const repository = teamRepo || new PrismaTeamRepository();
  const agentRepository = agentRepo || new PrismaAgentRepository();
  const service = new TeamsService(repository, agentRepository);
  const controller = new TeamsController(service);

  router.post(
    '/',
    allowWriteRoles,
    validateRequest({ body: createTeamSchema }),
    controller.create
  );

  router.get('/', allowAllRoles, controller.list);

  router.get(
    '/:teamId',
    allowAllRoles,
    validateRequest({ params: teamIdParamSchema }),
    controller.getById
  );

  router.patch(
    '/:teamId',
    allowWriteRoles,
    validateRequest({ params: teamIdParamSchema, body: updateTeamSchema }),
    controller.update
  );

  router.post(
    '/:teamId/members',
    allowWriteRoles,
    validateRequest({ params: teamIdParamSchema, body: assignMemberSchema }),
    controller.assignMember
  );

  router.delete(
    '/:teamId/members/:membershipId',
    allowWriteRoles,
    validateRequest({ params: membershipParamSchema }),
    controller.endMembership
  );

  router.get(
    '/:teamId/members',
    allowAllRoles,
    validateRequest({ params: teamIdParamSchema }),
    controller.listMembers
  );

  return router;
}

export default createTeamsRouter();

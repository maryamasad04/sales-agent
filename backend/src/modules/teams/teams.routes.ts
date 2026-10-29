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

export function createTeamsRouter(teamRepo?: ITeamRepository, agentRepo?: IAgentRepository): Router {
  const router = Router();
  const repository = teamRepo || new PrismaTeamRepository();
  const agentRepository = agentRepo || new PrismaAgentRepository();
  const service = new TeamsService(repository, agentRepository);
  const controller = new TeamsController(service);

  router.post(
    '/',
    validateRequest({ body: createTeamSchema }),
    controller.create
  );

  router.get('/', controller.list);

  router.get(
    '/:teamId',
    validateRequest({ params: teamIdParamSchema }),
    controller.getById
  );

  router.patch(
    '/:teamId',
    validateRequest({ params: teamIdParamSchema, body: updateTeamSchema }),
    controller.update
  );

  router.post(
    '/:teamId/members',
    validateRequest({ params: teamIdParamSchema, body: assignMemberSchema }),
    controller.assignMember
  );

  router.delete(
    '/:teamId/members/:membershipId',
    validateRequest({ params: membershipParamSchema }),
    controller.endMembership
  );

  router.get(
    '/:teamId/members',
    validateRequest({ params: teamIdParamSchema }),
    controller.listMembers
  );

  return router;
}

export default createTeamsRouter();

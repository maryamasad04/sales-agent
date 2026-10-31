import { Router } from 'express';
import { AgentsController } from './agents.controller';
import { IAgentRepository, PrismaAgentRepository } from './agents.repository';
import { AgentsService } from './agents.service';
import {
  agentIdParamSchema,
  createAgentSchema,
  listAgentsQuerySchema,
  updateAgentSchema,
} from './agents.validation';
import { validateRequest } from '../../shared/middleware/validate.middleware';
import { allowAdminOnly, allowAllRoles, allowWriteRoles } from '../auth/auth.middleware';

export function createAgentsRouter(repo?: IAgentRepository): Router {
  const router = Router();
  const repository = repo || new PrismaAgentRepository();
  const service = new AgentsService(repository);
  const controller = new AgentsController(service);

  router.post(
    '/',
    allowWriteRoles,
    validateRequest({ body: createAgentSchema }),
    controller.create
  );

  router.get(
    '/',
    allowAllRoles,
    validateRequest({ query: listAgentsQuerySchema }),
    controller.list
  );

  router.get(
    '/:agentId',
    allowAllRoles,
    validateRequest({ params: agentIdParamSchema }),
    controller.getById
  );

  router.patch(
    '/:agentId',
    allowWriteRoles,
    validateRequest({ params: agentIdParamSchema, body: updateAgentSchema }),
    controller.update
  );

  router.post(
    '/:agentId/deactivate',
    allowAdminOnly,
    validateRequest({ params: agentIdParamSchema }),
    controller.deactivate
  );

  router.post(
    '/:agentId/activate',
    allowAdminOnly,
    validateRequest({ params: agentIdParamSchema }),
    controller.activate
  );

  return router;
}

export default createAgentsRouter();

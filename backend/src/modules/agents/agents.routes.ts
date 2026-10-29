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

export function createAgentsRouter(repo?: IAgentRepository): Router {
  const router = Router();
  const repository = repo || new PrismaAgentRepository();
  const service = new AgentsService(repository);
  const controller = new AgentsController(service);

  router.post(
    '/',
    validateRequest({ body: createAgentSchema }),
    controller.create
  );

  router.get(
    '/',
    validateRequest({ query: listAgentsQuerySchema }),
    controller.list
  );

  router.get(
    '/:agentId',
    validateRequest({ params: agentIdParamSchema }),
    controller.getById
  );

  router.patch(
    '/:agentId',
    validateRequest({ params: agentIdParamSchema, body: updateAgentSchema }),
    controller.update
  );

  router.post(
    '/:agentId/deactivate',
    validateRequest({ params: agentIdParamSchema }),
    controller.deactivate
  );

  router.post(
    '/:agentId/activate',
    validateRequest({ params: agentIdParamSchema }),
    controller.activate
  );

  return router;
}

export default createAgentsRouter();

import { Router } from 'express';
import { validateRequest } from '../../shared/middleware/validate.middleware';
import { allowAllRoles, allowWriteRoles } from '../auth/auth.middleware';
import { IAgentRepository, PrismaAgentRepository } from '../agents/agents.repository';
import { SalesController } from './sales.controller';
import { ISalesRepository, PrismaSalesRepository } from './sales.repository';
import { SalesService } from './sales.service';
import {
  createSaleSchema,
  listSalesQuerySchema,
  manualAttributeSchema,
  saleIdParamSchema,
} from './sales.validation';

export function createSalesRouter(
  salesRepo?: ISalesRepository,
  agentRepo?: IAgentRepository
): Router {
  const router = Router();
  const sRepo = salesRepo || new PrismaSalesRepository();
  const aRepo = agentRepo || new PrismaAgentRepository();
  const service = new SalesService(sRepo, aRepo);
  const controller = new SalesController(service);

  // Ingest / Record Sale
  router.post('/', allowWriteRoles, validateRequest({ body: createSaleSchema }), controller.create);
  router.post('/manual', allowWriteRoles, validateRequest({ body: createSaleSchema }), controller.create);

  // Resolution Queue (must be before /:saleId)
  router.get('/pending-attribution', allowAllRoles, controller.listPendingAttribution);

  // List & Filter Sales
  router.get('/', allowAllRoles, validateRequest({ query: listSalesQuerySchema }), controller.list);

  // Sale Details
  router.get('/:saleId', allowAllRoles, validateRequest({ params: saleIdParamSchema }), controller.getById);

  // Attribution Correction / Manual Assignment (Document 03 §8.1 PATCH /api/v1/sales/:saleId/attribution)
  router.patch(
    '/:saleId/attribution',
    allowWriteRoles,
    validateRequest({ params: saleIdParamSchema, body: manualAttributeSchema }),
    controller.attribute
  );
  router.post(
    '/:saleId/attribute',
    allowWriteRoles,
    validateRequest({ params: saleIdParamSchema, body: manualAttributeSchema }),
    controller.attribute
  );

  return router;
}

export default createSalesRouter();

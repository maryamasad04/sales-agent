import { Router } from 'express';
import { validateRequest } from '../../shared/middleware/validate.middleware';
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
  router.post('/', validateRequest({ body: createSaleSchema }), controller.create);
  router.post('/manual', validateRequest({ body: createSaleSchema }), controller.create);

  // Resolution Queue (must be before /:saleId)
  router.get('/pending-attribution', controller.listPendingAttribution);

  // List & Filter Sales
  router.get('/', validateRequest({ query: listSalesQuerySchema }), controller.list);

  // Sale Details
  router.get('/:saleId', validateRequest({ params: saleIdParamSchema }), controller.getById);

  // Attribution Correction / Manual Assignment (Document 03 §8.1 PATCH /api/v1/sales/:saleId/attribution)
  router.patch(
    '/:saleId/attribution',
    validateRequest({ params: saleIdParamSchema, body: manualAttributeSchema }),
    controller.attribute
  );
  router.post(
    '/:saleId/attribute',
    validateRequest({ params: saleIdParamSchema, body: manualAttributeSchema }),
    controller.attribute
  );

  return router;
}

export default createSalesRouter();

import { Router } from 'express';
import { validateRequest } from '../../shared/middleware/validate.middleware';
import { IAuditRepository, PrismaAuditRepository } from '../audit/audit.repository';
import { ProductsController } from './products.controller';
import { IProductRepository, PrismaProductRepository } from './products.repository';
import { ProductsService } from './products.service';
import {
  createProductSchema,
  listProductsQuerySchema,
  productIdParamSchema,
  updateProductSchema,
} from './products.validation';

export function createProductsRouter(
  productRepo?: IProductRepository,
  auditRepo?: IAuditRepository
): Router {
  const router = Router();
  const repository = productRepo || new PrismaProductRepository();
  const auditRepository = auditRepo || new PrismaAuditRepository();
  const service = new ProductsService(repository, auditRepository);
  const controller = new ProductsController(service);

  router.post(
    '/',
    validateRequest({ body: createProductSchema }),
    controller.create
  );

  router.get(
    '/',
    validateRequest({ query: listProductsQuerySchema }),
    controller.list
  );

  router.get(
    '/:productId',
    validateRequest({ params: productIdParamSchema }),
    controller.getById
  );

  router.patch(
    '/:productId',
    validateRequest({ params: productIdParamSchema, body: updateProductSchema }),
    controller.update
  );

  router.post(
    '/:productId/deactivate',
    validateRequest({ params: productIdParamSchema }),
    controller.deactivate
  );

  router.post(
    '/:productId/activate',
    validateRequest({ params: productIdParamSchema }),
    controller.activate
  );

  return router;
}

export default createProductsRouter();

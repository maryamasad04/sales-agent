import { Router } from 'express';
import { validateRequest } from '../../shared/middleware/validate.middleware';
import { allowAdminOnly, allowAllRoles, allowWriteRoles } from '../auth/auth.middleware';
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
    allowWriteRoles,
    validateRequest({ body: createProductSchema }),
    controller.create
  );

  router.get(
    '/',
    allowAllRoles,
    validateRequest({ query: listProductsQuerySchema }),
    controller.list
  );

  router.get(
    '/:productId',
    allowAllRoles,
    validateRequest({ params: productIdParamSchema }),
    controller.getById
  );

  router.patch(
    '/:productId',
    allowWriteRoles,
    validateRequest({ params: productIdParamSchema, body: updateProductSchema }),
    controller.update
  );

  router.post(
    '/:productId/deactivate',
    allowAdminOnly,
    validateRequest({ params: productIdParamSchema }),
    controller.deactivate
  );

  router.post(
    '/:productId/activate',
    allowAdminOnly,
    validateRequest({ params: productIdParamSchema }),
    controller.activate
  );

  return router;
}

export default createProductsRouter();

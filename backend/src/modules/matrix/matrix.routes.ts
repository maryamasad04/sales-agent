import { Router } from 'express';
import { validateRequest } from '../../shared/middleware/validate.middleware';
import { IAuditRepository, PrismaAuditRepository } from '../audit/audit.repository';
import { MatrixController } from './matrix.controller';
import { IMatrixRepository, PrismaMatrixRepository } from './matrix.repository';
import { MatrixService } from './matrix.service';
import {
  createMatrixTierSchema,
  listMatrixTiersQuerySchema,
  rateLookupQuerySchema,
  tierIdParamSchema,
  updateMatrixTierSchema,
} from './matrix.validation';

export function createMatrixRouter(
  matrixRepo?: IMatrixRepository,
  auditRepo?: IAuditRepository
): Router {
  const router = Router();
  const repository = matrixRepo || new PrismaMatrixRepository();
  const auditRepository = auditRepo || new PrismaAuditRepository();
  const service = new MatrixService(repository, auditRepository);
  const controller = new MatrixController(service);

  // Rate lookup route (MUST be placed before /:tierId)
  router.get(
    '/rate-lookup',
    validateRequest({ query: rateLookupQuerySchema }),
    controller.lookupRate
  );

  router.post(
    '/',
    validateRequest({ body: createMatrixTierSchema }),
    controller.create
  );

  router.get(
    '/',
    validateRequest({ query: listMatrixTiersQuerySchema }),
    controller.list
  );

  router.get(
    '/:tierId',
    validateRequest({ params: tierIdParamSchema }),
    controller.getById
  );

  router.patch(
    '/:tierId',
    validateRequest({ params: tierIdParamSchema, body: updateMatrixTierSchema }),
    controller.update
  );

  router.post(
    '/:tierId/deactivate',
    validateRequest({ params: tierIdParamSchema }),
    controller.deactivate
  );

  router.post(
    '/:tierId/activate',
    validateRequest({ params: tierIdParamSchema }),
    controller.activate
  );

  router.delete(
    '/:tierId',
    validateRequest({ params: tierIdParamSchema }),
    controller.delete
  );

  return router;
}

export default createMatrixRouter();

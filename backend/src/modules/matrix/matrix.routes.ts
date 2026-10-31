import { Router } from 'express';
import { validateRequest } from '../../shared/middleware/validate.middleware';
import { allowAdminOnly, allowAllRoles, allowWriteRoles } from '../auth/auth.middleware';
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
    allowAllRoles,
    validateRequest({ query: rateLookupQuerySchema }),
    controller.lookupRate
  );

  // Coverage and gap analysis route (MUST be placed before /:tierId)
  router.get(
    '/coverage',
    allowAllRoles,
    controller.getCoverage
  );

  router.post(
    '/',
    allowWriteRoles,
    validateRequest({ body: createMatrixTierSchema }),
    controller.create
  );

  router.get(
    '/',
    allowAllRoles,
    validateRequest({ query: listMatrixTiersQuerySchema }),
    controller.list
  );

  router.get(
    '/:tierId',
    allowAllRoles,
    validateRequest({ params: tierIdParamSchema }),
    controller.getById
  );

  router.patch(
    '/:tierId',
    allowWriteRoles,
    validateRequest({ params: tierIdParamSchema, body: updateMatrixTierSchema }),
    controller.update
  );

  router.post(
    '/:tierId/deactivate',
    allowAdminOnly,
    validateRequest({ params: tierIdParamSchema }),
    controller.deactivate
  );

  router.post(
    '/:tierId/activate',
    allowAdminOnly,
    validateRequest({ params: tierIdParamSchema }),
    controller.activate
  );

  router.delete(
    '/:tierId',
    allowAdminOnly,
    validateRequest({ params: tierIdParamSchema }),
    controller.delete
  );

  return router;
}

export default createMatrixRouter();

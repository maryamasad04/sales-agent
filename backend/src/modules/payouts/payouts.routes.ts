import { Router } from 'express';
import { validateRequest } from '../../shared/middleware/validate.middleware';
import { allowAllRoles, allowApprovalRoles } from '../auth/auth.middleware';
import { PayoutsController } from './payouts.controller';
import { IPayoutRepository, PrismaPayoutRepository } from './payouts.repository';
import { PayoutsService } from './payouts.service';
import {
  allocationIdParamSchema,
  listPayoutsQuerySchema,
  payoutIdParamSchema,
  recordPayoutSchema,
  reversePayoutSchema,
} from './payouts.validation';

export function createPayoutsRouter(payoutRepo?: IPayoutRepository): Router {
  const router = Router();
  const repo = payoutRepo || new PrismaPayoutRepository();
  const service = new PayoutsService(repo);
  const controller = new PayoutsController(service);

  // Record payout against allocation (Document 03 §7 line 293)
  router.post(
    '/',
    allowApprovalRoles,
    validateRequest({ body: recordPayoutSchema }),
    controller.record
  );

  // List payouts
  router.get(
    '/',
    allowAllRoles,
    validateRequest({ query: listPayoutsQuerySchema }),
    controller.list
  );

  // Allocation balance breakdown (must be before /:payoutId)
  router.get(
    '/allocation/:allocationId/balance',
    allowAllRoles,
    validateRequest({ params: allocationIdParamSchema }),
    controller.getAllocationBalance
  );

  // Get payout details
  router.get(
    '/:payoutId',
    allowAllRoles,
    validateRequest({ params: payoutIdParamSchema }),
    controller.getById
  );

  // Reverse payout (Document 03 §7 line 296)
  router.post(
    '/:payoutId/reverse',
    allowApprovalRoles,
    validateRequest({ params: payoutIdParamSchema, body: reversePayoutSchema }),
    controller.reverse
  );

  return router;
}

export default createPayoutsRouter();

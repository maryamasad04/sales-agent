import { Router } from 'express';
import { validateRequest } from '../../shared/middleware/validate.middleware';
import {
  allowAllRoles,
  allowApprovalRoles,
  allowPreviewRoles,
  allowWriteRoles,
} from '../auth/auth.middleware';
import { IAgentRepository, PrismaAgentRepository } from '../agents/agents.repository';
import { IRulesRepository, PrismaRulesRepository } from '../incentives/rules.repository';
import { ISalesRepository, PrismaSalesRepository } from '../sales/sales.repository';
import { ITargetRepository, PrismaTargetRepository } from '../targets/targets.repository';
import { ITeamRepository, PrismaTeamRepository } from '../teams/teams.repository';
import { CalculationsController } from './calculations.controller';
import { ICalculationRepository, PrismaCalculationRepository } from './calculations.repository';
import { CalculationsService } from './calculations.service';
import {
  approveCalculationSchema,
  calculationIdParamSchema,
  createCalculationDraftSchema,
  listCalculationsQuerySchema,
  previewCalculationSchema,
  rejectCalculationSchema,
} from './calculations.validation';

export function createCalculationsRouter(deps?: {
  calcRepo?: ICalculationRepository;
  teamRepo?: ITeamRepository;
  targetRepo?: ITargetRepository;
  rulesRepo?: IRulesRepository;
  salesRepo?: ISalesRepository;
  agentRepo?: IAgentRepository;
}): Router {
  const router = Router();

  const calcRepo = deps?.calcRepo || new PrismaCalculationRepository();
  const teamRepo = deps?.teamRepo || new PrismaTeamRepository();
  const targetRepo = deps?.targetRepo || new PrismaTargetRepository();
  const rulesRepo = deps?.rulesRepo || new PrismaRulesRepository();
  const salesRepo = deps?.salesRepo || new PrismaSalesRepository();
  const agentRepo = deps?.agentRepo || new PrismaAgentRepository();

  const service = new CalculationsService(
    calcRepo,
    teamRepo,
    targetRepo,
    rulesRepo,
    salesRepo,
    agentRepo
  );
  const controller = new CalculationsController(service);

  // Preview endpoint (runs calculation without persisting)
  router.post(
    '/preview',
    allowPreviewRoles,
    validateRequest({ body: previewCalculationSchema }),
    controller.preview
  );

  // Create Draft Calculation
  router.post(
    '/',
    allowWriteRoles,
    validateRequest({ body: createCalculationDraftSchema }),
    controller.createDraft
  );

  // List calculations
  router.get(
    '/',
    allowAllRoles,
    validateRequest({ query: listCalculationsQuerySchema }),
    controller.list
  );

  // Get calculation details
  router.get(
    '/:calculationId',
    allowAllRoles,
    validateRequest({ params: calculationIdParamSchema }),
    controller.getById
  );

  // Approve calculation snapshot (immutable record)
  router.post(
    '/:calculationId/approve',
    allowApprovalRoles,
    validateRequest({ params: calculationIdParamSchema, body: approveCalculationSchema }),
    controller.approve
  );

  // Reject calculation draft with reason
  router.post(
    '/:calculationId/reject',
    allowApprovalRoles,
    validateRequest({ params: calculationIdParamSchema, body: rejectCalculationSchema }),
    controller.reject
  );

  return router;
}

export default createCalculationsRouter();

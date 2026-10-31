import { Router } from 'express';
import { validateRequest } from '../../shared/middleware/validate.middleware';
import { allowAllRoles } from '../auth/auth.middleware';
import { IAgentRepository, PrismaAgentRepository } from '../agents/agents.repository';
import { IMatrixRepository, PrismaMatrixRepository } from '../matrix/matrix.repository';
import { MatrixService } from '../matrix/matrix.service';
import { ITargetRepository, PrismaTargetRepository } from '../targets/targets.repository';
import { ITeamRepository, PrismaTeamRepository } from '../teams/teams.repository';
import { TrackingController } from './tracking.controller';
import { InMemoryTrackingRepository, ITrackingRepository, PrismaTrackingRepository } from './tracking.repository';
import { TrackingService } from './tracking.service';
import {
  getTrackingQuerySchema,
  trackingAgentParamSchema,
} from './tracking.validation';
import { IInvoiceRepository } from '../invoices/invoices.repository';

export interface TrackingRouterDependencies {
  trackingRepo?: ITrackingRepository;
  agentRepo?: IAgentRepository;
  teamRepo?: ITeamRepository;
  targetRepo?: ITargetRepository;
  matrixRepo?: IMatrixRepository;
  invoiceRepo?: IInvoiceRepository;
}

export function createTrackingRouter(deps?: TrackingRouterDependencies): Router {
  const router = Router();

  let repository: ITrackingRepository;
  if (deps?.trackingRepo) {
    repository = deps.trackingRepo;
  } else if (deps?.invoiceRepo) {
    repository = new InMemoryTrackingRepository(deps.invoiceRepo);
  } else {
    repository = new PrismaTrackingRepository();
  }

  const agentRepository = deps?.agentRepo || new PrismaAgentRepository();
  const teamRepository = deps?.teamRepo || new PrismaTeamRepository();
  const targetRepository = deps?.targetRepo || new PrismaTargetRepository();
  const matrixRepository = deps?.matrixRepo || new PrismaMatrixRepository();
  const matrixService = new MatrixService(matrixRepository);

  const service = new TrackingService(
    repository,
    agentRepository,
    teamRepository,
    targetRepository,
    matrixService
  );

  const controller = new TrackingController(service);

  // GET /api/v1/tracking - Main sales tracking endpoint
  router.get(
    '/',
    allowAllRoles,
    validateRequest({ query: getTrackingQuerySchema }),
    controller.getTracking
  );

  // GET /api/v1/tracking/summary - Aggregated summary for reporting period
  router.get(
    '/summary',
    allowAllRoles,
    validateRequest({ query: getTrackingQuerySchema }),
    controller.getSummary
  );

  // GET /api/v1/tracking/agent/:agentId - Individual agent sales tracking
  router.get(
    '/agent/:agentId',
    allowAllRoles,
    validateRequest({ params: trackingAgentParamSchema, query: getTrackingQuerySchema }),
    controller.getAgentTracking
  );

  return router;
}

export default createTrackingRouter();

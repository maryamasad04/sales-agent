import { Router } from 'express';
import { validateRequest } from '../../shared/middleware/validate.middleware';
import { allowAllRoles } from '../auth/auth.middleware';
import { IAgentRepository, PrismaAgentRepository } from '../agents/agents.repository';
import { IInvoiceRepository } from '../invoices/invoices.repository';
import { IMatrixRepository, PrismaMatrixRepository } from '../matrix/matrix.repository';
import { MatrixService } from '../matrix/matrix.service';
import { ITargetRepository, PrismaTargetRepository } from '../targets/targets.repository';
import { ITeamRepository, PrismaTeamRepository } from '../teams/teams.repository';
import {
  InMemoryTrackingRepository,
  ITrackingRepository,
  PrismaTrackingRepository,
} from '../tracking/tracking.repository';
import { TrackingService } from '../tracking/tracking.service';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';
import { getDashboardQuerySchema } from './dashboard.validation';

export interface DashboardRouterDependencies {
  dashboardService?: DashboardService;
  trackingService?: TrackingService;
  trackingRepo?: ITrackingRepository;
  agentRepo?: IAgentRepository;
  teamRepo?: ITeamRepository;
  targetRepo?: ITargetRepository;
  matrixRepo?: IMatrixRepository;
  invoiceRepo?: IInvoiceRepository;
}

export function createDashboardRouter(deps?: DashboardRouterDependencies): Router {
  const router = Router();

  let service = deps?.dashboardService;

  if (!service) {
    let trackingService = deps?.trackingService;

    if (!trackingService) {
      let trackingRepository: ITrackingRepository;
      if (deps?.trackingRepo) {
        trackingRepository = deps.trackingRepo;
      } else if (deps?.invoiceRepo) {
        trackingRepository = new InMemoryTrackingRepository(deps.invoiceRepo);
      } else {
        trackingRepository = new PrismaTrackingRepository();
      }

      const agentRepository = deps?.agentRepo || new PrismaAgentRepository();
      const teamRepository = deps?.teamRepo || new PrismaTeamRepository();
      const targetRepository = deps?.targetRepo || new PrismaTargetRepository();
      const matrixRepository = deps?.matrixRepo || new PrismaMatrixRepository();
      const matrixService = new MatrixService(matrixRepository);

      trackingService = new TrackingService(
        trackingRepository,
        agentRepository,
        teamRepository,
        targetRepository,
        matrixService
      );
    }

    const agentRepo = deps?.agentRepo || new PrismaAgentRepository();
    const teamRepo = deps?.teamRepo || new PrismaTeamRepository();
    const targetRepo = deps?.targetRepo || new PrismaTargetRepository();

    service = new DashboardService(trackingService, agentRepo, teamRepo, targetRepo);
  }

  const controller = new DashboardController(service);

  // GET /api/v1/dashboard/sales-manager
  router.get(
    '/sales-manager',
    allowAllRoles,
    validateRequest({ query: getDashboardQuerySchema }),
    controller.getManagerDashboard
  );

  // GET /api/v1/dashboard
  router.get(
    '/',
    allowAllRoles,
    validateRequest({ query: getDashboardQuerySchema }),
    controller.getManagerDashboard
  );

  return router;
}

export default createDashboardRouter();

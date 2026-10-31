import { Router } from 'express';
import { validateRequest } from '../../shared/middleware/validate.middleware';
import { allowAllRoles } from '../auth/auth.middleware';
import { IAgentRepository, PrismaAgentRepository } from '../agents/agents.repository';
import { IInvoiceRepository, PrismaInvoiceRepository } from '../invoices/invoices.repository';
import { IMatrixRepository, PrismaMatrixRepository } from '../matrix/matrix.repository';
import { MatrixService } from '../matrix/matrix.service';
import { ITargetRepository, PrismaTargetRepository } from '../targets/targets.repository';
import { ITeamRepository, PrismaTeamRepository } from '../teams/teams.repository';
import { InMemoryTrackingRepository, ITrackingRepository, PrismaTrackingRepository } from '../tracking/tracking.repository';
import { TrackingService } from '../tracking/tracking.service';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';
import { agentReportParamSchema, getAgentReportQuerySchema } from './reports.validation';

export interface ReportsRouterDependencies {
  reportsService?: ReportsService;
  trackingService?: TrackingService;
  trackingRepo?: ITrackingRepository;
  agentRepo?: IAgentRepository;
  teamRepo?: ITeamRepository;
  targetRepo?: ITargetRepository;
  matrixRepo?: IMatrixRepository;
  invoiceRepo?: IInvoiceRepository;
}

export function createReportsRouter(deps?: ReportsRouterDependencies): Router {
  const router = Router();

  let service = deps?.reportsService;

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
    const invoiceRepo = deps?.invoiceRepo || new PrismaInvoiceRepository();

    service = new ReportsService(trackingService, agentRepo, invoiceRepo);
  }

  const controller = new ReportsController(service);

  // GET /api/v1/reports/sales-agent/:agentId - Individual sales agent report by path parameter
  router.get(
    '/sales-agent/:agentId',
    allowAllRoles,
    validateRequest({ params: agentReportParamSchema, query: getAgentReportQuerySchema }),
    controller.getAgentReport
  );

  // GET /api/v1/reports/sales-agent - Individual sales agent report by query parameter
  router.get(
    '/sales-agent',
    allowAllRoles,
    validateRequest({ query: getAgentReportQuerySchema }),
    controller.getAgentReport
  );

  return router;
}

export default createReportsRouter();

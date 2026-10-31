import { Router } from 'express';
import { createAgentsRouter } from '../modules/agents/agents.routes';
import { IAgentRepository } from '../modules/agents/agents.repository';
import { createIncentivesRouter } from '../modules/incentives/incentives.routes';
import { IRulesRepository } from '../modules/incentives/rules.repository';
import { createTargetsRouter } from '../modules/targets/targets.routes';
import { ITargetRepository } from '../modules/targets/targets.repository';
import { createTeamsRouter } from '../modules/teams/teams.routes';
import { ITeamRepository } from '../modules/teams/teams.repository';
import { createSalesRouter } from '../modules/sales/sales.routes';
import { ISalesRepository } from '../modules/sales/sales.repository';
import { createCalculationsRouter } from '../modules/calculations/calculations.routes';
import { ICalculationRepository } from '../modules/calculations/calculations.repository';
import { createPayoutsRouter } from '../modules/payouts/payouts.routes';
import { IPayoutRepository } from '../modules/payouts/payouts.repository';
import { createAuditRouter } from '../modules/audit/audit.routes';
import { IAuditRepository } from '../modules/audit/audit.repository';
import { createAuthRouter } from '../modules/auth/auth.routes';
import { IAuthRepository, InMemoryAuthRepository, PrismaAuthRepository } from '../modules/auth/auth.repository';
import { AuthService } from '../modules/auth/auth.service';
import { createAuthMiddleware } from '../modules/auth/auth.middleware';

import { createProductsRouter } from '../modules/products/products.routes';
import { IProductRepository } from '../modules/products/products.repository';
import { createMatrixRouter } from '../modules/matrix/matrix.routes';
import { IMatrixRepository } from '../modules/matrix/matrix.repository';
import { createInvoicesRouter } from '../modules/invoices/invoices.routes';
import { IInvoiceRepository } from '../modules/invoices/invoices.repository';
import { createTrackingRouter } from '../modules/tracking/tracking.routes';
import { ITrackingRepository } from '../modules/tracking/tracking.repository';
import { createReportsRouter } from '../modules/reports/reports.routes';
import { ReportsService } from '../modules/reports/reports.service';
import { createDashboardRouter } from '../modules/dashboard/dashboard.routes';
import { DashboardService } from '../modules/dashboard/dashboard.service';

export interface V1RouterDependencies {
  agentRepo?: IAgentRepository;
  teamRepo?: ITeamRepository;
  targetRepo?: ITargetRepository;
  salesRepo?: ISalesRepository;
  rulesRepo?: IRulesRepository;
  calcRepo?: ICalculationRepository;
  payoutRepo?: IPayoutRepository;
  auditRepo?: IAuditRepository;
  authRepo?: IAuthRepository;
  authService?: AuthService;
  productRepo?: IProductRepository;
  matrixRepo?: IMatrixRepository;
  invoiceRepo?: IInvoiceRepository;
  trackingRepo?: ITrackingRepository;
  reportsService?: ReportsService;
  dashboardService?: DashboardService;
}

export function createV1Router(deps?: V1RouterDependencies): Router {
  const router = Router();
  const authRepo = deps?.authRepo || (deps ? new InMemoryAuthRepository() : new PrismaAuthRepository());
  const authService = deps?.authService || new AuthService(authRepo);
  const requireAuth = createAuthMiddleware(authService);

  // Authentication endpoints (/login is public, /logout, /me)
  router.use('/auth', createAuthRouter(authRepo));

  // Protected business routes requiring valid authenticated session
  router.use('/incentive-rules', requireAuth, createIncentivesRouter(deps?.rulesRepo));
  router.use('/agents', requireAuth, createAgentsRouter(deps?.agentRepo));
  router.use('/teams', requireAuth, createTeamsRouter(deps?.teamRepo, deps?.agentRepo));
  router.use('/targets', requireAuth, createTargetsRouter(deps?.targetRepo, deps?.teamRepo, deps?.agentRepo));
  router.use('/products', requireAuth, createProductsRouter(deps?.productRepo, deps?.auditRepo));
  router.use('/commission-matrix', requireAuth, createMatrixRouter(deps?.matrixRepo, deps?.auditRepo));
  router.use(
    '/invoices',
    requireAuth,
    createInvoicesRouter(deps?.invoiceRepo, deps?.agentRepo, deps?.productRepo, deps?.auditRepo)
  );
  router.use(
    '/tracking',
    requireAuth,
    createTrackingRouter({
      trackingRepo: deps?.trackingRepo,
      agentRepo: deps?.agentRepo,
      teamRepo: deps?.teamRepo,
      targetRepo: deps?.targetRepo,
      matrixRepo: deps?.matrixRepo,
      invoiceRepo: deps?.invoiceRepo,
    })
  );
  router.use(
    '/sales-tracking',
    requireAuth,
    createTrackingRouter({
      trackingRepo: deps?.trackingRepo,
      agentRepo: deps?.agentRepo,
      teamRepo: deps?.teamRepo,
      targetRepo: deps?.targetRepo,
      matrixRepo: deps?.matrixRepo,
      invoiceRepo: deps?.invoiceRepo,
    })
  );
  router.use(
    '/reports',
    requireAuth,
    createReportsRouter({
      reportsService: deps?.reportsService,
      trackingRepo: deps?.trackingRepo,
      agentRepo: deps?.agentRepo,
      teamRepo: deps?.teamRepo,
      targetRepo: deps?.targetRepo,
      matrixRepo: deps?.matrixRepo,
      invoiceRepo: deps?.invoiceRepo,
    })
  );
  router.use(
    '/dashboard',
    requireAuth,
    createDashboardRouter({
      dashboardService: deps?.dashboardService,
      trackingRepo: deps?.trackingRepo,
      agentRepo: deps?.agentRepo,
      teamRepo: deps?.teamRepo,
      targetRepo: deps?.targetRepo,
      matrixRepo: deps?.matrixRepo,
      invoiceRepo: deps?.invoiceRepo,
    })
  );
  router.use(
    '/sales-manager-dashboard',
    requireAuth,
    createDashboardRouter({
      dashboardService: deps?.dashboardService,
      trackingRepo: deps?.trackingRepo,
      agentRepo: deps?.agentRepo,
      teamRepo: deps?.teamRepo,
      targetRepo: deps?.targetRepo,
      matrixRepo: deps?.matrixRepo,
      invoiceRepo: deps?.invoiceRepo,
    })
  );
  router.use('/sales', requireAuth, createSalesRouter(deps?.salesRepo, deps?.agentRepo));
  router.use(
    '/incentive-calculations',
    requireAuth,
    createCalculationsRouter({
      calcRepo: deps?.calcRepo,
      teamRepo: deps?.teamRepo,
      targetRepo: deps?.targetRepo,
      rulesRepo: deps?.rulesRepo,
      salesRepo: deps?.salesRepo,
      agentRepo: deps?.agentRepo,
    })
  );
  router.use('/payouts', requireAuth, createPayoutsRouter(deps?.payoutRepo));
  router.use('/audit-logs', requireAuth, createAuditRouter(deps?.auditRepo));
  return router;
}

const v1Router = createV1Router();
export default v1Router;


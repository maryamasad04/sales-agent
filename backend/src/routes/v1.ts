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
import { IAuthRepository } from '../modules/auth/auth.repository';

import { createProductsRouter } from '../modules/products/products.routes';
import { IProductRepository } from '../modules/products/products.repository';
import { createMatrixRouter } from '../modules/matrix/matrix.routes';
import { IMatrixRepository } from '../modules/matrix/matrix.repository';
import { createInvoicesRouter } from '../modules/invoices/invoices.routes';
import { IInvoiceRepository } from '../modules/invoices/invoices.repository';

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
  productRepo?: IProductRepository;
  matrixRepo?: IMatrixRepository;
  invoiceRepo?: IInvoiceRepository;
}

export function createV1Router(deps?: V1RouterDependencies): Router {
  const router = Router();
  router.use('/auth', createAuthRouter(deps?.authRepo));
  router.use('/incentive-rules', createIncentivesRouter(deps?.rulesRepo));
  router.use('/agents', createAgentsRouter(deps?.agentRepo));
  router.use('/teams', createTeamsRouter(deps?.teamRepo, deps?.agentRepo));
  router.use('/targets', createTargetsRouter(deps?.targetRepo, deps?.teamRepo, deps?.agentRepo));
  router.use('/products', createProductsRouter(deps?.productRepo, deps?.auditRepo));
  router.use('/commission-matrix', createMatrixRouter(deps?.matrixRepo, deps?.auditRepo));
  router.use(
    '/invoices',
    createInvoicesRouter(deps?.invoiceRepo, deps?.agentRepo, deps?.productRepo, deps?.auditRepo)
  );
  router.use('/sales', createSalesRouter(deps?.salesRepo, deps?.agentRepo));
  router.use(
    '/incentive-calculations',
    createCalculationsRouter({
      calcRepo: deps?.calcRepo,
      teamRepo: deps?.teamRepo,
      targetRepo: deps?.targetRepo,
      rulesRepo: deps?.rulesRepo,
      salesRepo: deps?.salesRepo,
      agentRepo: deps?.agentRepo,
    })
  );
  router.use('/payouts', createPayoutsRouter(deps?.payoutRepo));
  router.use('/audit-logs', createAuditRouter(deps?.auditRepo));
  return router;
}

const v1Router = createV1Router();
export default v1Router;

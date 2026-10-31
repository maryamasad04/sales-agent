import { Router } from 'express';
import { validateRequest } from '../../shared/middleware/validate.middleware';
import { allowAllRoles, allowWriteRoles } from '../auth/auth.middleware';
import { IAgentRepository, PrismaAgentRepository } from '../agents/agents.repository';
import { IAuditRepository, PrismaAuditRepository } from '../audit/audit.repository';
import { IProductRepository, PrismaProductRepository } from '../products/products.repository';
import { InvoicesController } from './invoices.controller';
import { IInvoiceRepository, PrismaInvoiceRepository } from './invoices.repository';
import { InvoicesService } from './invoices.service';
import {
  createInvoiceSchema,
  invoiceIdParamSchema,
  invoiceNumberParamSchema,
  listInvoicesQuerySchema,
} from './invoices.validation';

export function createInvoicesRouter(
  invoiceRepo?: IInvoiceRepository,
  agentRepo?: IAgentRepository,
  productRepo?: IProductRepository,
  auditRepo?: IAuditRepository
): Router {
  const router = Router();
  const repository = invoiceRepo || new PrismaInvoiceRepository();
  const agentRepository = agentRepo || new PrismaAgentRepository();
  const productRepository = productRepo || new PrismaProductRepository();
  const auditRepository = auditRepo || new PrismaAuditRepository();

  const service = new InvoicesService(repository, agentRepository, productRepository, auditRepository);
  const controller = new InvoicesController(service);

  router.post(
    '/',
    allowWriteRoles,
    validateRequest({ body: createInvoiceSchema }),
    controller.create
  );

  router.get(
    '/',
    allowAllRoles,
    validateRequest({ query: listInvoicesQuerySchema }),
    controller.list
  );

  router.get(
    '/by-number/:invoiceNumber',
    allowAllRoles,
    validateRequest({ params: invoiceNumberParamSchema }),
    controller.getByNumber
  );

  router.get(
    '/:invoiceId',
    allowAllRoles,
    validateRequest({ params: invoiceIdParamSchema }),
    controller.getById
  );

  return router;
}

export default createInvoicesRouter();

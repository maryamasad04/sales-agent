import { Router } from 'express';
import { validateRequest } from '../../shared/middleware/validate.middleware';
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
    validateRequest({ body: createInvoiceSchema }),
    controller.create
  );

  router.get(
    '/',
    validateRequest({ query: listInvoicesQuerySchema }),
    controller.list
  );

  router.get(
    '/by-number/:invoiceNumber',
    validateRequest({ params: invoiceNumberParamSchema }),
    controller.getByNumber
  );

  router.get(
    '/:invoiceId',
    validateRequest({ params: invoiceIdParamSchema }),
    controller.getById
  );

  return router;
}

export default createInvoicesRouter();

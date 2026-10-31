import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'crypto';
import { AdminRole, AgentStatus, ProductStatus } from '@prisma/client';
import { createApp } from '../../src/app';
import { InMemoryInvoiceRepository } from '../../src/modules/invoices/invoices.repository';
import { InMemoryAgentRepository } from '../../src/modules/agents/agents.repository';
import { InMemoryProductRepository } from '../../src/modules/products/products.repository';
import { InMemoryAuditRepository } from '../../src/modules/audit/audit.repository';
import { InMemoryAuthRepository } from '../../src/modules/auth/auth.repository';
import { authenticatedRequest, createTestSession } from '../helpers/auth.helper';

describe('Sales Invoice API (/api/v1/invoices)', () => {
  let appInstance: ReturnType<typeof createApp>;
  let invoiceRepo: InMemoryInvoiceRepository;
  let agentRepo: InMemoryAgentRepository;
  let productRepo: InMemoryProductRepository;
  let auditRepo: InMemoryAuditRepository;
  let authRepo: InMemoryAuthRepository;
  let req: ReturnType<typeof authenticatedRequest>;

  let activeAgentId: string;
  let inactiveAgentId: string;
  let activeProductId1: string;
  let activeProductId2: string;
  let inactiveProductId: string;

  beforeEach(async () => {
    invoiceRepo = new InMemoryInvoiceRepository();
    agentRepo = new InMemoryAgentRepository();
    productRepo = new InMemoryProductRepository();
    auditRepo = new InMemoryAuditRepository();
    authRepo = new InMemoryAuthRepository();

    const session = await createTestSession(authRepo, { role: AdminRole.ADMIN });

    appInstance = createApp({
      invoiceRepo,
      agentRepo,
      productRepo,
      auditRepo,
      authRepo,
    });
    req = authenticatedRequest(appInstance, session.authHeader);

    // Seed Active Agent
    const agent = await agentRepo.create({
      agentCode: 'AGT-INV-001',
      firstName: 'Vikram',
      lastName: 'Malhotra',
      email: 'vikram.inv@example.com',
      phone: '+919876543210',
    });
    activeAgentId = agent.id;

    // Seed Inactive Agent
    const inactiveAgent = await agentRepo.create({
      agentCode: 'AGT-INV-002',
      firstName: 'Siddharth',
      lastName: 'Rao',
      email: 'siddharth.inv@example.com',
    });
    await agentRepo.update(inactiveAgent.id, { status: AgentStatus.INACTIVE });
    inactiveAgentId = inactiveAgent.id;

    // Seed Products
    const prod1 = await productRepo.create({
      productCode: 'PRD-SW-01',
      name: 'Sales Acceleration Suite',
      unitPrice: '15000.00',
      currency: 'INR',
    });
    activeProductId1 = prod1.id;

    const prod2 = await productRepo.create({
      productCode: 'PRD-HW-02',
      name: 'Biometric Access Terminal',
      unitPrice: '25000.00',
      currency: 'INR',
    });
    activeProductId2 = prod2.id;

    const prodInactive = await productRepo.create({
      productCode: 'PRD-DISC-03',
      name: 'Deprecated License',
      unitPrice: '5000.00',
    });
    await productRepo.update(prodInactive.id, { status: ProductStatus.INACTIVE });
    inactiveProductId = prodInactive.id;
  });

  describe('Invoice Creation', () => {
    it('creates an invoice with multiple line items, calculates tax and totals, and logs audit', async () => {
      const payload = {
        invoiceNumber: 'INV-2026-0001',
        invoiceDate: '2026-10-29',
        customerName: 'Acme Corporation Ltd',
        customerEmail: 'finance@acme.corp',
        customerPhone: '+919988776655',
        agentId: activeAgentId,
        currency: 'INR',
        notes: 'Annual contract with hardware setup',
        items: [
          {
            productId: activeProductId1,
            productName: 'Sales Acceleration Suite',
            quantity: '2.00',
            unit: 'license',
            unitPrice: '15000.00',
            taxRatePct: '18.00',
          },
          {
            productId: activeProductId2,
            productName: 'Biometric Access Terminal',
            quantity: '1.00',
            unit: 'device',
            unitPrice: '25000.00',
            taxRatePct: '18.00',
          },
        ],
      };

      const res = await req
        .post('/api/v1/invoices')
        .send(payload);

      expect(res.status).toBe(201);
      expect(res.body.id).toBeDefined();
      expect(res.body.invoiceNumber).toBe('INV-2026-0001');
      expect(res.body.invoiceDate).toBe('2026-10-29');
      expect(res.body.customerName).toBe('Acme Corporation Ltd');
      expect(res.body.agentId).toBe(activeAgentId);
      expect(res.body.status).toBe('ISSUED');

      // Check item 1 calculation: 2 * 15000 = 30000; tax = 30000 * 0.18 = 5400; lineTotal = 35400
      expect(res.body.items[0]).toMatchObject({
        productId: activeProductId1,
        productName: 'Sales Acceleration Suite',
        quantity: '2.00',
        unit: 'license',
        unitPrice: '15000.00',
        lineSubtotal: '30000.00',
        taxRatePct: '18.00',
        taxAmount: '5400.00',
        lineTotal: '35400.00',
      });

      // Check item 2 calculation: 1 * 25000 = 25000; tax = 25000 * 0.18 = 4500; lineTotal = 29500
      expect(res.body.items[1]).toMatchObject({
        productId: activeProductId2,
        productName: 'Biometric Access Terminal',
        quantity: '1.00',
        unit: 'device',
        unitPrice: '25000.00',
        lineSubtotal: '25000.00',
        taxRatePct: '18.00',
        taxAmount: '4500.00',
        lineTotal: '29500.00',
      });

      // Header totals:
      // subtotalBeforeTax: 30000 + 25000 = 55000.00
      // taxTotal: 5400 + 4500 = 9900.00
      // grandTotal: 55000 + 9900 = 64900.00
      expect(res.body.subtotalBeforeTax).toBe('55000.00');
      expect(res.body.taxTotal).toBe('9900.00');
      expect(res.body.grandTotal).toBe('64900.00');
      expect(res.body.itemCount).toBe(2);

      // Verify audit log
      const { items: logs } = await auditRepo.findMany({ entityType: 'SalesInvoice' });
      expect(logs.length).toBe(1);
      expect(logs[0].action).toBe('SALES_INVOICE_CREATED');
      expect(logs[0].entityId).toBe(res.body.id);
    });

    it('auto-generates a unique invoice number when invoiceNumber is omitted', async () => {
      const payload = {
        invoiceDate: '2026-10-29',
        customerName: 'Globex Industries',
        agentId: activeAgentId,
        items: [
          {
            productName: 'Custom Integration Consulting',
            quantity: '10.00',
            unit: 'hours',
            unitPrice: '2000.00',
            taxRatePct: '18.00',
          },
        ],
      };

      const res = await req
        .post('/api/v1/invoices')
        .send(payload);

      expect(res.status).toBe(201);
      expect(res.body.invoiceNumber).toMatch(/^INV-202610-\d{5}$/);
      expect(res.body.subtotalBeforeTax).toBe('20000.00');
      expect(res.body.taxTotal).toBe('3600.00');
      expect(res.body.grandTotal).toBe('23600.00');
      expect(res.body.items[0].productId).toBeNull();
    });

    it('rejects duplicate invoice numbers with 409 DUPLICATE_RESOURCE', async () => {
      const payload = {
        invoiceNumber: 'INV-DUP-999',
        invoiceDate: '2026-10-29',
        customerName: 'Customer One',
        agentId: activeAgentId,
        items: [
          {
            productName: 'Consulting',
            quantity: '1.00',
            unitPrice: '1000.00',
          },
        ],
      };

      const res1 = await req.post('/api/v1/invoices').send(payload);
      expect(res1.status).toBe(201);

      const res2 = await req.post('/api/v1/invoices').send(payload);
      expect(res2.status).toBe(409);
      expect(res2.body.error).toMatchObject({
        code: 'DUPLICATE_RESOURCE',
        message: "Invoice number 'INV-DUP-999' already exists.",
      });
    });

    it('calculates monetary totals with Decimal half-up precision', async () => {
      const payload = {
        invoiceDate: '2026-10-29',
        customerName: 'Precision Test Corp',
        agentId: activeAgentId,
        items: [
          {
            productName: 'Fractional License',
            quantity: '3.33',
            unitPrice: '33.33',
            taxRatePct: '18.00',
          },
        ],
      };

      // 3.33 * 33.33 = 110.9889 -> rounded to 110.99
      // 110.99 * 0.18 = 19.9782 -> rounded to 19.98
      // lineTotal = 110.99 + 19.98 = 130.97
      const res = await req.post('/api/v1/invoices').send(payload);
      expect(res.status).toBe(201);
      expect(res.body.subtotalBeforeTax).toBe('110.99');
      expect(res.body.taxTotal).toBe('19.98');
      expect(res.body.grandTotal).toBe('130.97');
      expect(res.body.items[0].lineSubtotal).toBe('110.99');
      expect(res.body.items[0].taxAmount).toBe('19.98');
      expect(res.body.items[0].lineTotal).toBe('130.97');
    });

    it('rejects non-existent agent with 404 NOT_FOUND', async () => {
      const fakeAgentId = randomUUID();
      const payload = {
        invoiceDate: '2026-10-29',
        customerName: 'No Agent Corp',
        agentId: fakeAgentId,
        items: [{ productName: 'Item', quantity: '1.00', unitPrice: '100.00' }],
      };

      const res = await req.post('/api/v1/invoices').send(payload);
      expect(res.status).toBe(404);
      expect(res.body.error).toMatchObject({
        code: 'NOT_FOUND',
        message: `Sales agent with ID '${fakeAgentId}' was not found.`,
      });
    });

    it('rejects inactive agent with 400 VALIDATION_FAILED', async () => {
      const payload = {
        invoiceDate: '2026-10-29',
        customerName: 'Inactive Agent Corp',
        agentId: inactiveAgentId,
        items: [{ productName: 'Item', quantity: '1.00', unitPrice: '100.00' }],
      };

      const res = await req.post('/api/v1/invoices').send(payload);
      expect(res.status).toBe(400);
      expect(res.body.error).toMatchObject({
        code: 'VALIDATION_FAILED',
        message: `Sales agent with ID '${inactiveAgentId}' is not active and cannot be assigned to an invoice.`,
      });
    });

    it('rejects non-existent product with 404 NOT_FOUND', async () => {
      const fakeProductId = randomUUID();
      const payload = {
        invoiceDate: '2026-10-29',
        customerName: 'No Product Corp',
        agentId: activeAgentId,
        items: [{ productId: fakeProductId, productName: 'Item', quantity: '1.00', unitPrice: '100.00' }],
      };

      const res = await req.post('/api/v1/invoices').send(payload);
      expect(res.status).toBe(404);
      expect(res.body.error).toMatchObject({
        code: 'NOT_FOUND',
        message: `Product with ID '${fakeProductId}' was not found.`,
      });
    });

    it('rejects inactive product with 400 VALIDATION_FAILED', async () => {
      const payload = {
        invoiceDate: '2026-10-29',
        customerName: 'Inactive Product Corp',
        agentId: activeAgentId,
        items: [{ productId: inactiveProductId, productName: 'Item', quantity: '1.00', unitPrice: '100.00' }],
      };

      const res = await req.post('/api/v1/invoices').send(payload);
      expect(res.status).toBe(400);
      expect(res.body.error).toMatchObject({
        code: 'VALIDATION_FAILED',
        message: "Product 'Deprecated License' is inactive and cannot be added to an invoice.",
      });
    });

    it('rejects invalid quantities, unit prices, and tax rates via validation schema', async () => {
      // Quantity <= 0
      const resZeroQty = await req.post('/api/v1/invoices').send({
        invoiceDate: '2026-10-29',
        customerName: 'Zero Qty Corp',
        agentId: activeAgentId,
        items: [{ productName: 'Item', quantity: '0.00', unitPrice: '100.00' }],
      });
      expect(resZeroQty.status).toBe(400);

      // Price <= 0
      const resZeroPrice = await req.post('/api/v1/invoices').send({
        invoiceDate: '2026-10-29',
        customerName: 'Zero Price Corp',
        agentId: activeAgentId,
        items: [{ productName: 'Item', quantity: '1.00', unitPrice: '0.00' }],
      });
      expect(resZeroPrice.status).toBe(400);

      // Tax rate > 100
      const resHighTax = await req.post('/api/v1/invoices').send({
        invoiceDate: '2026-10-29',
        customerName: 'High Tax Corp',
        agentId: activeAgentId,
        items: [{ productName: 'Item', quantity: '1.00', unitPrice: '100.00', taxRatePct: '150.00' }],
      });
      expect(resHighTax.status).toBe(400);

      // Empty items array
      const resEmptyItems = await req.post('/api/v1/invoices').send({
        invoiceDate: '2026-10-29',
        customerName: 'Empty Items Corp',
        agentId: activeAgentId,
        items: [],
      });
      expect(resEmptyItems.status).toBe(400);
    });
  });

  describe('Invoice Retrieval', () => {
    let createdInvoiceId: string;
    const testInvoiceNumber = 'INV-RETRIEVE-001';

    beforeEach(async () => {
      const res = await req
        .post('/api/v1/invoices')
        .send({
          invoiceNumber: testInvoiceNumber,
          invoiceDate: '2026-10-29',
          customerName: 'Retrieve Test Corp',
          customerEmail: 'retrieval@testcorp.com',
          agentId: activeAgentId,
          items: [
            {
              productId: activeProductId1,
              productName: 'Sales Acceleration Suite',
              quantity: '3.00',
              unit: 'unit',
              unitPrice: '15000.00',
              taxRatePct: '18.00',
            },
          ],
        });
      createdInvoiceId = res.body.id;
    });

    it('retrieves an invoice by ID with nested line items', async () => {
      const res = await req.get(`/api/v1/invoices/${createdInvoiceId}`);
      expect(res.status).toBe(200);
      expect(res.body.id).toBe(createdInvoiceId);
      expect(res.body.invoiceNumber).toBe(testInvoiceNumber);
      expect(res.body.subtotalBeforeTax).toBe('45000.00');
      expect(res.body.taxTotal).toBe('8100.00');
      expect(res.body.grandTotal).toBe('53100.00');
      expect(res.body.items.length).toBe(1);
      expect(res.body.items[0].productName).toBe('Sales Acceleration Suite');
    });

    it('returns 404 when retrieving a non-existent invoice ID', async () => {
      const res = await req.get(`/api/v1/invoices/${randomUUID()}`);
      expect(res.status).toBe(404);
      expect(res.body.error).toMatchObject({
        code: 'NOT_FOUND',
      });
    });

    it('retrieves an invoice by invoice number with nested line items', async () => {
      const res = await req.get(`/api/v1/invoices/by-number/${testInvoiceNumber}`);
      expect(res.status).toBe(200);
      expect(res.body.id).toBe(createdInvoiceId);
      expect(res.body.invoiceNumber).toBe(testInvoiceNumber);
      expect(res.body.items.length).toBe(1);
    });

    it('returns 404 when retrieving a non-existent invoice number', async () => {
      const res = await req.get('/api/v1/invoices/by-number/INV-NONEXISTENT-999');
      expect(res.status).toBe(404);
      expect(res.body.error).toMatchObject({
        code: 'NOT_FOUND',
        message: "Sales invoice with number 'INV-NONEXISTENT-999' was not found.",
      });
    });

    it('lists invoices with filtering by agent and pagination', async () => {
      const res = await req
        .get('/api/v1/invoices')
        .query({ agentId: activeAgentId, page: 1, pageSize: 10 });

      expect(res.status).toBe(200);
      expect(res.body.total).toBe(1);
      expect(res.body.items.length).toBe(1);
      expect(res.body.items[0].invoiceNumber).toBe(testInvoiceNumber);
    });
  });
});


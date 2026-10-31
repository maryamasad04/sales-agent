import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'crypto';
import { AdminRole } from '@prisma/client';
import { createApp } from '../../src/app';
import { InMemoryProductRepository } from '../../src/modules/products/products.repository';
import { InMemoryAuditRepository } from '../../src/modules/audit/audit.repository';
import { InMemoryAuthRepository } from '../../src/modules/auth/auth.repository';
import { authenticatedRequest, createTestSession } from '../helpers/auth.helper';

describe('Product Master API (/api/v1/products)', () => {
  let appInstance: ReturnType<typeof createApp>;
  let productRepo: InMemoryProductRepository;
  let auditRepo: InMemoryAuditRepository;
  let authRepo: InMemoryAuthRepository;
  let req: ReturnType<typeof authenticatedRequest>;

  beforeEach(async () => {
    productRepo = new InMemoryProductRepository();
    auditRepo = new InMemoryAuditRepository();
    authRepo = new InMemoryAuthRepository();

    const session = await createTestSession(authRepo, { role: AdminRole.ADMIN });

    appInstance = createApp({ productRepo, auditRepo, authRepo });
    req = authenticatedRequest(appInstance, session.authHeader);
  });

  describe('Product Creation', () => {
    it('creates a product with 201 Created, default ACTIVE status and decimal-safe price', async () => {
      const payload = {
        productCode: 'PRD-SUBS-01',
        name: 'Enterprise Cloud Subscription',
        description: 'Annual enterprise tier license',
        unitPrice: '120000.00',
        currency: 'INR',
      };

      const res = await req
        .post('/api/v1/products')
        .send(payload);

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        productCode: 'PRD-SUBS-01',
        name: 'Enterprise Cloud Subscription',
        description: 'Annual enterprise tier license',
        unitPrice: '120000.00',
        currency: 'INR',
        status: 'ACTIVE',
      });
      expect(res.body.id).toBeDefined();
      expect(res.body.createdAt).toBeDefined();

      // Verify audit logging
      const { items: logs } = await auditRepo.findMany({ entityType: 'Product' });
      expect(logs.length).toBe(1);
      expect(logs[0].action).toBe('PRODUCT_CREATED');
      expect(logs[0].entityId).toBe(res.body.id);
    });

    it('rejects duplicate product code with 409 DUPLICATE_RESOURCE', async () => {
      await req.post('/api/v1/products').send({
        productCode: 'PRD-DUP-01',
        name: 'Initial Product',
        unitPrice: '5000.00',
      });

      const res = await req.post('/api/v1/products').send({
        productCode: 'PRD-DUP-01',
        name: 'Duplicate Product Attempt',
        unitPrice: '7500.00',
      });

      expect(res.status).toBe(409);
      expect(res.body.error).toMatchObject({
        code: 'DUPLICATE_RESOURCE',
        message: "Product code 'PRD-DUP-01' is already registered.",
      });
    });

    it('rejects invalid product code format with 400 VALIDATION_FAILED', async () => {
      const res = await req.post('/api/v1/products').send({
        productCode: 'INVALID CODE with spaces!',
        name: 'Test Product',
        unitPrice: '1000.00',
      });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
    });

    it('rejects non-positive unit price with 400 VALIDATION_FAILED', async () => {
      const res = await req.post('/api/v1/products').send({
        productCode: 'PRD-ZERO',
        name: 'Zero Price Product',
        unitPrice: '0.00',
      });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
    });

    it('rejects unit price with more than 2 decimal places with 400 VALIDATION_FAILED', async () => {
      const res = await req.post('/api/v1/products').send({
        productCode: 'PRD-DEC',
        name: 'Invalid Decimal Product',
        unitPrice: '99.999',
      });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
    });
  });

  describe('Product Retrieval', () => {
    it('retrieves product by ID with 200 OK', async () => {
      const created = await req.post('/api/v1/products').send({
        productCode: 'PRD-GET-01',
        name: 'Retrievable Product',
        unitPrice: '15000.00',
      });

      const res = await req.get(`/api/v1/products/${created.body.id}`);
      expect(res.status).toBe(200);
      expect(res.body.id).toBe(created.body.id);
      expect(res.body.productCode).toBe('PRD-GET-01');
      expect(res.body.unitPrice).toBe('15000.00');
    });

    it('returns 404 NOT_FOUND for non-existent product ID', async () => {
      const nonExistentId = randomUUID();
      const res = await req.get(`/api/v1/products/${nonExistentId}`);
      expect(res.status).toBe(404);
      expect(res.body.error).toMatchObject({
        code: 'NOT_FOUND',
        message: `Product with ID '${nonExistentId}' was not found.`,
      });
    });

    it('lists products with search and status filters and pagination metadata', async () => {
      await req.post('/api/v1/products').send({
        productCode: 'PRD-SRCH-A',
        name: 'Database Connector Pro',
        unitPrice: '20000.00',
      });
      await req.post('/api/v1/products').send({
        productCode: 'PRD-SRCH-B',
        name: 'API Gateway Standard',
        unitPrice: '35000.00',
      });

      const searchRes = await req.get('/api/v1/products?search=Gateway');
      expect(searchRes.status).toBe(200);
      expect(searchRes.body.items).toHaveLength(1);
      expect(searchRes.body.items[0].productCode).toBe('PRD-SRCH-B');
      expect(searchRes.body.total).toBe(1);

      const allRes = await req.get('/api/v1/products?page=1&pageSize=10');
      expect(allRes.status).toBe(200);
      expect(allRes.body.items.length).toBeGreaterThanOrEqual(2);
      expect(allRes.body.page).toBe(1);
      expect(allRes.body.pageSize).toBe(10);
    });
  });

  describe('Product Updates and Lifecycle', () => {
    it('updates product details successfully and logs audit', async () => {
      const created = await req.post('/api/v1/products').send({
        productCode: 'PRD-UPD-01',
        name: 'Original Name',
        unitPrice: '10000.00',
      });

      const patchRes = await req
        .patch(`/api/v1/products/${created.body.id}`)
        .send({
          name: 'Updated Name',
          unitPrice: '12500.00',
          description: 'Added detailed description',
        });

      expect(patchRes.status).toBe(200);
      expect(patchRes.body.name).toBe('Updated Name');
      expect(patchRes.body.unitPrice).toBe('12500.00');
      expect(patchRes.body.description).toBe('Added detailed description');

      // Verify audit log for update
      const { items: logs } = await auditRepo.findMany({ entityType: 'Product' });
      const updateLog = logs.find((l) => l.action === 'PRODUCT_UPDATED');
      expect(updateLog).toBeDefined();
    });

    it('deactivates and activates product status', async () => {
      const created = await req.post('/api/v1/products').send({
        productCode: 'PRD-LIFE-01',
        name: 'Lifecycle Product',
        unitPrice: '8000.00',
      });

      // Deactivate
      const deactRes = await req.post(`/api/v1/products/${created.body.id}/deactivate`);
      expect(deactRes.status).toBe(200);
      expect(deactRes.body.status).toBe('INACTIVE');

      // Activate
      const actRes = await req.post(`/api/v1/products/${created.body.id}/activate`);
      expect(actRes.status).toBe(200);
      expect(actRes.body.status).toBe('ACTIVE');
    });
  });
});


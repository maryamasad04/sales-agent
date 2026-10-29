import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'crypto';
import { createApp } from '../../src/app';
import { InMemoryMatrixRepository } from '../../src/modules/matrix/matrix.repository';
import { InMemoryAuditRepository } from '../../src/modules/audit/audit.repository';

describe('Sales Commission Matrix API (/api/v1/commission-matrix)', () => {
  let appInstance: ReturnType<typeof createApp>;
  let matrixRepo: InMemoryMatrixRepository;
  let auditRepo: InMemoryAuditRepository;

  beforeEach(() => {
    matrixRepo = new InMemoryMatrixRepository();
    auditRepo = new InMemoryAuditRepository();
    appInstance = createApp({ matrixRepo, auditRepo });
  });

  describe('Tier Creation and Boundary Validation', () => {
    it('creates a commission tier with 201 Created and exact 2-decimal formatting', async () => {
      const payload = {
        tierName: 'Tier 1 (₹1L to ₹2L)',
        minSales: '100000.00',
        maxSales: '200000.00',
        commissionRatePct: '10.00',
      };

      const res = await request(appInstance)
        .post('/api/v1/commission-matrix')
        .send(payload);

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        tierName: 'Tier 1 (₹1L to ₹2L)',
        minSales: '100000.00',
        maxSales: '200000.00',
        commissionRatePct: '10.00',
        commissionRate: '0.1000',
        status: 'ACTIVE',
      });
      expect(res.body.id).toBeDefined();

      // Check audit logging
      const { items: logs } = await auditRepo.findMany({ entityType: 'CommissionMatrixTier' });
      expect(logs.length).toBe(1);
      expect(logs[0].action).toBe('COMMISSION_TIER_CREATED');
    });

    it('creates all three documented client example tiers consecutively without collision', async () => {
      // Tier 1: ₹1,00,000 - ₹2,00,000 @ 10%
      const res1 = await request(appInstance).post('/api/v1/commission-matrix').send({
        tierName: 'Tier 1',
        minSales: '100000.00',
        maxSales: '200000.00',
        commissionRatePct: '10.00',
      });
      expect(res1.status).toBe(201);

      // Tier 2: ₹2,00,001 - ₹2,50,000 @ 12%
      const res2 = await request(appInstance).post('/api/v1/commission-matrix').send({
        tierName: 'Tier 2',
        minSales: '200001.00',
        maxSales: '250000.00',
        commissionRatePct: '12.00',
      });
      expect(res2.status).toBe(201);

      // Tier 3: ₹2,50,001 - ₹3,00,000 @ 15%
      const res3 = await request(appInstance).post('/api/v1/commission-matrix').send({
        tierName: 'Tier 3',
        minSales: '250001.00',
        maxSales: '300000.00',
        commissionRatePct: '15.00',
      });
      expect(res3.status).toBe(201);
    });

    it('rejects an overlapping range that falls inside an existing range with 409 CONFLICT', async () => {
      await request(appInstance).post('/api/v1/commission-matrix').send({
        tierName: 'Base Tier',
        minSales: '100000.00',
        maxSales: '200000.00',
        commissionRatePct: '10.00',
      });

      const res = await request(appInstance).post('/api/v1/commission-matrix').send({
        tierName: 'Overlapping Inside Tier',
        minSales: '120000.00',
        maxSales: '180000.00',
        commissionRatePct: '11.00',
      });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CONFLICT');
      expect(res.body.error.message).toContain('overlaps with existing active tier');
    });

    it('rejects an overlapping range that wraps an existing range with 409 CONFLICT', async () => {
      await request(appInstance).post('/api/v1/commission-matrix').send({
        tierName: 'Inner Tier',
        minSales: '200000.00',
        maxSales: '250000.00',
        commissionRatePct: '12.00',
      });

      const res = await request(appInstance).post('/api/v1/commission-matrix').send({
        tierName: 'Wrapping Tier',
        minSales: '190000.00',
        maxSales: '260000.00',
        commissionRatePct: '13.00',
      });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CONFLICT');
    });

    it('rejects range collision on identical boundary with 409 CONFLICT', async () => {
      await request(appInstance).post('/api/v1/commission-matrix').send({
        tierName: 'Tier A',
        minSales: '100000.00',
        maxSales: '200000.00',
        commissionRatePct: '10.00',
      });

      // Starting at 200,000.00 collides with Tier A ending at 200,000.00
      const res = await request(appInstance).post('/api/v1/commission-matrix').send({
        tierName: 'Boundary Collision Tier',
        minSales: '200000.00',
        maxSales: '250000.00',
        commissionRatePct: '12.00',
      });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CONFLICT');
    });

    it('rejects invalid range where maxSales <= minSales with 400 VALIDATION_FAILED', async () => {
      const resEqual = await request(appInstance).post('/api/v1/commission-matrix').send({
        minSales: '100000.00',
        maxSales: '100000.00',
        commissionRatePct: '10.00',
      });
      expect(resEqual.status).toBe(400);
      expect(resEqual.body.error.code).toBe('VALIDATION_FAILED');

      const resInverted = await request(appInstance).post('/api/v1/commission-matrix').send({
        minSales: '200000.00',
        maxSales: '100000.00',
        commissionRatePct: '10.00',
      });
      expect(resInverted.status).toBe(400);
      expect(resInverted.body.error.code).toBe('VALIDATION_FAILED');
    });

    it('rejects invalid commission rate with 400 VALIDATION_FAILED', async () => {
      // Negative rate
      const resNeg = await request(appInstance).post('/api/v1/commission-matrix').send({
        minSales: '100000.00',
        maxSales: '200000.00',
        commissionRatePct: '-5.00',
      });
      expect(resNeg.status).toBe(400);

      // Rate over 100%
      const resOver = await request(appInstance).post('/api/v1/commission-matrix').send({
        minSales: '100000.00',
        maxSales: '200000.00',
        commissionRatePct: '105.00',
      });
      expect(resOver.status).toBe(400);

      // Zero rate
      const resZero = await request(appInstance).post('/api/v1/commission-matrix').send({
        minSales: '100000.00',
        maxSales: '200000.00',
        commissionRatePct: '0.00',
      });
      expect(resZero.status).toBe(400);
    });
  });

  describe('Tier Listing and Retrieval', () => {
    it('lists tiers ordered by minSales ascending', async () => {
      await request(appInstance).post('/api/v1/commission-matrix').send({
        tierName: 'Upper',
        minSales: '250001.00',
        maxSales: '300000.00',
        commissionRatePct: '15.00',
      });
      await request(appInstance).post('/api/v1/commission-matrix').send({
        tierName: 'Lower',
        minSales: '100000.00',
        maxSales: '200000.00',
        commissionRatePct: '10.00',
      });

      const res = await request(appInstance).get('/api/v1/commission-matrix');
      expect(res.status).toBe(200);
      expect(res.body.items).toHaveLength(2);
      expect(res.body.items[0].minSales).toBe('100000.00');
      expect(res.body.items[1].minSales).toBe('250001.00');
    });

    it('retrieves tier by ID and returns 404 for unknown ID', async () => {
      const created = await request(appInstance).post('/api/v1/commission-matrix').send({
        tierName: 'Specific Tier',
        minSales: '100000.00',
        maxSales: '200000.00',
        commissionRatePct: '10.00',
      });

      const getRes = await request(appInstance).get(`/api/v1/commission-matrix/${created.body.id}`);
      expect(getRes.status).toBe(200);
      expect(getRes.body.tierName).toBe('Specific Tier');

      const nonExistentId = randomUUID();
      const notFoundRes = await request(appInstance).get(`/api/v1/commission-matrix/${nonExistentId}`);
      expect(notFoundRes.status).toBe(404);
    });
  });

  describe('Tier Updates and Lifecycle', () => {
    it('updates tier name and commission rate without overlap', async () => {
      const created = await request(appInstance).post('/api/v1/commission-matrix').send({
        tierName: 'Old Name',
        minSales: '100000.00',
        maxSales: '200000.00',
        commissionRatePct: '10.00',
      });

      const patchRes = await request(appInstance)
        .patch(`/api/v1/commission-matrix/${created.body.id}`)
        .send({
          tierName: 'Updated Name',
          commissionRatePct: '11.50',
        });

      expect(patchRes.status).toBe(200);
      expect(patchRes.body.tierName).toBe('Updated Name');
      expect(patchRes.body.commissionRatePct).toBe('11.50');
      expect(patchRes.body.commissionRate).toBe('0.1150');
    });

    it('rejects an update that shifts range to collide with another active tier', async () => {
      const tier1 = await request(appInstance).post('/api/v1/commission-matrix').send({
        tierName: 'Tier 1',
        minSales: '100000.00',
        maxSales: '200000.00',
        commissionRatePct: '10.00',
      });

      const tier2 = await request(appInstance).post('/api/v1/commission-matrix').send({
        tierName: 'Tier 2',
        minSales: '200001.00',
        maxSales: '250000.00',
        commissionRatePct: '12.00',
      });

      // Attempt to expand Tier 2 minSales down to 180,000 (collides with Tier 1)
      const patchRes = await request(appInstance)
        .patch(`/api/v1/commission-matrix/${tier2.body.id}`)
        .send({ minSales: '180000.00' });

      expect(patchRes.status).toBe(409);
      expect(patchRes.body.error.code).toBe('CONFLICT');
    });

    it('deactivates and reactivates tier with collision safeguarding', async () => {
      const tier1 = await request(appInstance).post('/api/v1/commission-matrix').send({
        tierName: 'Deactivatable Tier',
        minSales: '100000.00',
        maxSales: '200000.00',
        commissionRatePct: '10.00',
      });

      // Deactivate tier1
      const deactRes = await request(appInstance)
        .post(`/api/v1/commission-matrix/${tier1.body.id}/deactivate`);
      expect(deactRes.status).toBe(200);
      expect(deactRes.body.status).toBe('INACTIVE');

      // Now create tier2 occupying that same range (permitted because tier1 is INACTIVE)
      const tier2 = await request(appInstance).post('/api/v1/commission-matrix').send({
        tierName: 'Replacement Tier',
        minSales: '100000.00',
        maxSales: '200000.00',
        commissionRatePct: '10.50',
      });
      expect(tier2.status).toBe(201);

      // Attempting to reactivate tier1 must be rejected due to collision with tier2
      const reactRes = await request(appInstance)
        .post(`/api/v1/commission-matrix/${tier1.body.id}/activate`);
      expect(reactRes.status).toBe(409);
      expect(reactRes.body.error.code).toBe('CONFLICT');
    });
  });

  describe('Rate Lookup Helper and Unresolved Boundary Handling', () => {
    beforeEach(async () => {
      // Setup documented client example ranges:
      // ₹1,00,000 - ₹2,00,000 : 10%
      // ₹2,00,001 - ₹2,50,000 : 12%
      // ₹2,50,001 - ₹3,00,000 : 15%
      await request(appInstance).post('/api/v1/commission-matrix').send({
        tierName: 'Tier 1',
        minSales: '100000.00',
        maxSales: '200000.00',
        commissionRatePct: '10.00',
      });
      await request(appInstance).post('/api/v1/commission-matrix').send({
        tierName: 'Tier 2',
        minSales: '200001.00',
        maxSales: '250000.00',
        commissionRatePct: '12.00',
      });
      await request(appInstance).post('/api/v1/commission-matrix').send({
        tierName: 'Tier 3',
        minSales: '250001.00',
        maxSales: '300000.00',
        commissionRatePct: '15.00',
      });
    });

    it('matches exact boundaries and intermediate amounts correctly', async () => {
      // Lower boundary Tier 1
      const res1 = await request(appInstance).get('/api/v1/commission-matrix/rate-lookup?salesAmount=100000.00');
      expect(res1.status).toBe(200);
      expect(res1.body.matched).toBe(true);
      expect(res1.body.commissionRatePct).toBe('10.00');
      expect(res1.body.commissionRate).toBe('0.1000');

      // Upper boundary Tier 1
      const res2 = await request(appInstance).get('/api/v1/commission-matrix/rate-lookup?salesAmount=200000.00');
      expect(res2.status).toBe(200);
      expect(res2.body.matched).toBe(true);
      expect(res2.body.commissionRatePct).toBe('10.00');

      // Lower boundary Tier 2
      const res3 = await request(appInstance).get('/api/v1/commission-matrix/rate-lookup?salesAmount=200001.00');
      expect(res3.status).toBe(200);
      expect(res3.body.matched).toBe(true);
      expect(res3.body.commissionRatePct).toBe('12.00');

      // Intermediate amount in Tier 3
      const res4 = await request(appInstance).get('/api/v1/commission-matrix/rate-lookup?salesAmount=275000.00');
      expect(res4.status).toBe(200);
      expect(res4.body.matched).toBe(true);
      expect(res4.body.commissionRatePct).toBe('15.00');
    });

    it('identifies unconfigured gap between tiers as unresolved without assuming fallback rate', async () => {
      // Between ₹2,00,000.00 and ₹2,00,001.00 is a fractional rupee gap (₹2,00,000.50)
      const res = await request(appInstance).get('/api/v1/commission-matrix/rate-lookup?salesAmount=200000.50');
      expect(res.status).toBe(200);
      expect(res.body.matched).toBe(false);
      expect(res.body.tier).toBeNull();
      expect(res.body.commissionRatePct).toBeNull();
      expect(res.body.unresolvedReason).toContain('does not fall into any active commission slab');
    });

    it('identifies sales below lowest tier as unresolved without assuming 0%', async () => {
      const res = await request(appInstance).get('/api/v1/commission-matrix/rate-lookup?salesAmount=50000.00');
      expect(res.status).toBe(200);
      expect(res.body.matched).toBe(false);
      expect(res.body.commissionRatePct).toBeNull();
      expect(res.body.unresolvedReason).toBeDefined();
    });

    it('identifies sales above highest tier (> ₹3,00,000) as unresolved without inventing top rate', async () => {
      const res = await request(appInstance).get('/api/v1/commission-matrix/rate-lookup?salesAmount=500000.00');
      expect(res.status).toBe(200);
      expect(res.body.matched).toBe(false);
      expect(res.body.commissionRatePct).toBeNull();
      expect(res.body.unresolvedReason).toBeDefined();
    });
  });
});

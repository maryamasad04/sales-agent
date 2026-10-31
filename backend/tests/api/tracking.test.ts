import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'crypto';
import { AdminRole, InvoiceStatus, MatrixTierStatus } from '@prisma/client';
import { createApp } from '../../src/app';
import { InMemoryAgentRepository } from '../../src/modules/agents/agents.repository';
import { InMemoryInvoiceRepository } from '../../src/modules/invoices/invoices.repository';
import { InMemoryMatrixRepository } from '../../src/modules/matrix/matrix.repository';
import { InMemoryProductRepository } from '../../src/modules/products/products.repository';
import { InMemoryTargetRepository } from '../../src/modules/targets/targets.repository';
import { InMemoryTeamRepository } from '../../src/modules/teams/teams.repository';
import { InMemoryTrackingRepository } from '../../src/modules/tracking/tracking.repository';
import { InMemoryAuthRepository } from '../../src/modules/auth/auth.repository';
import { authenticatedRequest, createTestSession } from '../helpers/auth.helper';

describe('Sales Tracking API (/api/v1/tracking)', () => {
  let appInstance: ReturnType<typeof createApp>;
  let invoiceRepo: InMemoryInvoiceRepository;
  let agentRepo: InMemoryAgentRepository;
  let teamRepo: InMemoryTeamRepository;
  let targetRepo: InMemoryTargetRepository;
  let matrixRepo: InMemoryMatrixRepository;
  let trackingRepo: InMemoryTrackingRepository;
  let authRepo: InMemoryAuthRepository;
  let req: ReturnType<typeof authenticatedRequest>;

  let agent1Id: string;
  let agent2Id: string;
  let agent3ZeroId: string;
  let teamAlphaId: string;

  beforeEach(async () => {
    invoiceRepo = new InMemoryInvoiceRepository();
    agentRepo = new InMemoryAgentRepository();
    teamRepo = new InMemoryTeamRepository();
    targetRepo = new InMemoryTargetRepository();
    matrixRepo = new InMemoryMatrixRepository();
    trackingRepo = new InMemoryTrackingRepository(invoiceRepo);
    authRepo = new InMemoryAuthRepository();

    const session = await createTestSession(authRepo, { role: AdminRole.ADMIN });

    appInstance = createApp({
      invoiceRepo,
      agentRepo,
      teamRepo,
      targetRepo,
      matrixRepo,
      trackingRepo,
      authRepo,
    });
    req = authenticatedRequest(appInstance, session.authHeader);

    // Seed Agent 1 (Alpha Team)
    const a1 = await agentRepo.create({
      agentCode: 'AGT-TRK-001',
      firstName: 'Aarav',
      lastName: 'Sharma',
      email: 'aarav.sharma@example.com',
      phone: '+919876543201',
      referralCode: 'REF-TRK01',
    });
    agent1Id = a1.id;

    // Seed Agent 2 (Alpha Team)
    const a2 = await agentRepo.create({
      agentCode: 'AGT-TRK-002',
      firstName: 'Priya',
      lastName: 'Patel',
      email: 'priya.patel@example.com',
      phone: '+919876543202',
      referralCode: 'REF-TRK02',
    });
    agent2Id = a2.id;

    // Seed Agent 3 (Zero sales agent, independent/no team)
    const a3 = await agentRepo.create({
      agentCode: 'AGT-TRK-003',
      firstName: 'Rohan',
      lastName: 'Verma',
      email: 'rohan.verma@example.com',
      phone: '+919876543203',
      referralCode: 'REF-TRK03',
    });
    agent3ZeroId = a3.id;

    // Seed Team Alpha
    const team = await teamRepo.createTeam({
      name: 'Team Alpha Sales',
      description: 'North Regional Enterprise Team',
    });
    teamAlphaId = team.id;

    // Assign Agent 1 and Agent 2 to Team Alpha for 2026
    await teamRepo.assignMember(teamAlphaId, {
      agentId: agent1Id,
      startDate: '2026-01-01',
      endDate: '2026-12-31',
    });
    await teamRepo.assignMember(teamAlphaId, {
      agentId: agent2Id,
      startDate: '2026-01-01',
      endDate: '2026-12-31',
    });

    // Seed Monthly Targets for October 2026 (2026-10)
    // Agent 1 Target: ₹200,000.00
    await targetRepo.create({
      agentId: agent1Id,
      period: '2026-10',
      targetAmount: '200000.00',
    });

    // Agent 2 Target: ₹100,000.00
    await targetRepo.create({
      agentId: agent2Id,
      period: '2026-10',
      targetAmount: '100000.00',
    });

    // Agent 3 Target: ₹0.00 (Zero target test case)
    await targetRepo.create({
      agentId: agent3ZeroId,
      period: '2026-10',
      targetAmount: '0.00',
    });

    // Seed Commission Matrix Tiers
    // Tier 1: ₹100,000 to ₹250,000 -> 10.00%
    await matrixRepo.create({
      tierName: 'Standard Achiever',
      minSales: '100000.00',
      maxSales: '250000.00',
      commissionRatePct: '10.00',
      status: MatrixTierStatus.ACTIVE,
    });
    // Tier 2: ₹250,000.01 to ₹500,000 -> 15.00%
    await matrixRepo.create({
      tierName: 'High Performer',
      minSales: '250000.01',
      maxSales: '500000.00',
      commissionRatePct: '15.00',
      status: MatrixTierStatus.ACTIVE,
    });

    // Helper to create invoice directly through invoice service logic
    // Create Invoices for October 2026:
    // Agent 1: Invoice 1 (Oct 01): Subtotal 100,000, Tax 18,000, Grand 118,000 (status: ISSUED)
    // Multiple line items test
    await invoiceRepo.create(
      {
        invoiceNumber: 'INV-202610-00001',
        invoiceDate: new Date('2026-10-01'),
        customerName: 'Enterprise Client A',
        agentId: agent1Id,
        subtotalBeforeTax: invoiceRepo['invoices'] ? (new (await import('@prisma/client')).Prisma.Decimal('100000.00')) : undefined as any,
        taxTotal: new (await import('@prisma/client')).Prisma.Decimal('18000.00'),
        grandTotal: new (await import('@prisma/client')).Prisma.Decimal('118000.00'),
        currency: 'INR',
        status: InvoiceStatus.ISSUED,
      },
      [
        {
          productName: 'Software Package A',
          quantity: new (await import('@prisma/client')).Prisma.Decimal('2.00'),
          unit: 'license',
          unitPrice: new (await import('@prisma/client')).Prisma.Decimal('30000.00'),
          lineSubtotal: new (await import('@prisma/client')).Prisma.Decimal('60000.00'),
          taxRatePct: new (await import('@prisma/client')).Prisma.Decimal('18.00'),
          taxAmount: new (await import('@prisma/client')).Prisma.Decimal('10800.00'),
          lineTotal: new (await import('@prisma/client')).Prisma.Decimal('70800.00'),
        },
        {
          productName: 'Support Service A',
          quantity: new (await import('@prisma/client')).Prisma.Decimal('1.00'),
          unit: 'unit',
          unitPrice: new (await import('@prisma/client')).Prisma.Decimal('40000.00'),
          lineSubtotal: new (await import('@prisma/client')).Prisma.Decimal('40000.00'),
          taxRatePct: new (await import('@prisma/client')).Prisma.Decimal('18.00'),
          taxAmount: new (await import('@prisma/client')).Prisma.Decimal('7200.00'),
          lineTotal: new (await import('@prisma/client')).Prisma.Decimal('47200.00'),
        },
      ]
    );

    // Agent 1: Invoice 2 (Oct 31 boundary date): Subtotal 50,000, Tax 9,000, Grand 59,000 (status: PAID)
    await invoiceRepo.create(
      {
        invoiceNumber: 'INV-202610-00002',
        invoiceDate: new Date('2026-10-31'),
        customerName: 'Enterprise Client B',
        agentId: agent1Id,
        subtotalBeforeTax: new (await import('@prisma/client')).Prisma.Decimal('50000.00'),
        taxTotal: new (await import('@prisma/client')).Prisma.Decimal('9000.00'),
        grandTotal: new (await import('@prisma/client')).Prisma.Decimal('59000.00'),
        currency: 'INR',
        status: InvoiceStatus.PAID,
      },
      [
        {
          productName: 'Consulting Retainer',
          quantity: new (await import('@prisma/client')).Prisma.Decimal('1.00'),
          unit: 'engagement',
          unitPrice: new (await import('@prisma/client')).Prisma.Decimal('50000.00'),
          lineSubtotal: new (await import('@prisma/client')).Prisma.Decimal('50000.00'),
          taxRatePct: new (await import('@prisma/client')).Prisma.Decimal('18.00'),
          taxAmount: new (await import('@prisma/client')).Prisma.Decimal('9000.00'),
          lineTotal: new (await import('@prisma/client')).Prisma.Decimal('59000.00'),
        },
      ]
    );

    // Agent 2: Invoice 3 (Oct 15): Subtotal 120,000, Tax 21,600, Grand 141,600 (status: PAID)
    await invoiceRepo.create(
      {
        invoiceNumber: 'INV-202610-00003',
        invoiceDate: new Date('2026-10-15'),
        customerName: 'Enterprise Client C',
        agentId: agent2Id,
        subtotalBeforeTax: new (await import('@prisma/client')).Prisma.Decimal('120000.00'),
        taxTotal: new (await import('@prisma/client')).Prisma.Decimal('21600.00'),
        grandTotal: new (await import('@prisma/client')).Prisma.Decimal('141600.00'),
        currency: 'INR',
        status: InvoiceStatus.PAID,
      },
      [
        {
          productName: 'Enterprise Suite License',
          quantity: new (await import('@prisma/client')).Prisma.Decimal('1.00'),
          unit: 'license',
          unitPrice: new (await import('@prisma/client')).Prisma.Decimal('120000.00'),
          lineSubtotal: new (await import('@prisma/client')).Prisma.Decimal('120000.00'),
          taxRatePct: new (await import('@prisma/client')).Prisma.Decimal('18.00'),
          taxAmount: new (await import('@prisma/client')).Prisma.Decimal('21600.00'),
          lineTotal: new (await import('@prisma/client')).Prisma.Decimal('141600.00'),
        },
      ]
    );

    // Invoice outside period (Nov 01): should be excluded from Oct 2026
    await invoiceRepo.create(
      {
        invoiceNumber: 'INV-202611-00001',
        invoiceDate: new Date('2026-11-01'),
        customerName: 'November Client',
        agentId: agent1Id,
        subtotalBeforeTax: new (await import('@prisma/client')).Prisma.Decimal('80000.00'),
        taxTotal: new (await import('@prisma/client')).Prisma.Decimal('14400.00'),
        grandTotal: new (await import('@prisma/client')).Prisma.Decimal('94400.00'),
        currency: 'INR',
        status: InvoiceStatus.ISSUED,
      },
      [
        {
          productName: 'Nov Service',
          quantity: new (await import('@prisma/client')).Prisma.Decimal('1.00'),
          unit: 'unit',
          unitPrice: new (await import('@prisma/client')).Prisma.Decimal('80000.00'),
          lineSubtotal: new (await import('@prisma/client')).Prisma.Decimal('80000.00'),
          taxRatePct: new (await import('@prisma/client')).Prisma.Decimal('18.00'),
          taxAmount: new (await import('@prisma/client')).Prisma.Decimal('14400.00'),
          lineTotal: new (await import('@prisma/client')).Prisma.Decimal('94400.00'),
        },
      ]
    );
  });

  describe('Validation & Date Boundaries', () => {
    it('rejects query without period or startDate/endDate with 400 VALIDATION_FAILED', async () => {
      const res = await req.get('/api/v1/tracking');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
      const detailsMsg = JSON.stringify(res.body.error.details);
      expect(detailsMsg).toContain('Must provide either a reporting period');
    });

    it('rejects reversed date range where startDate > endDate with 400 VALIDATION_FAILED', async () => {
      const res = await req
        .get('/api/v1/tracking')
        .query({ startDate: '2026-10-31', endDate: '2026-10-01' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
      const detailsMsg = JSON.stringify(res.body.error.details);
      expect(detailsMsg).toContain('cannot be after end date');
    });

    it('rejects invalid date formats with 400 VALIDATION_FAILED', async () => {
      const res = await req
        .get('/api/v1/tracking')
        .query({ period: '2026-13' }); // Invalid month 13

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
    });

    it('correctly includes invoices on both start and end date boundaries (inclusive)', async () => {
      const res = await req
        .get('/api/v1/tracking')
        .query({ period: '2026-10' });

      expect(res.status).toBe(200);
      expect(res.body.reportingPeriod.startDate).toBe('2026-10-01');
      expect(res.body.reportingPeriod.endDate).toBe('2026-10-31');

      // Agent 1 has invoices on 2026-10-01 (100k) and 2026-10-31 (50k) -> Total 150k
      const a1Item = res.body.agents.find((a: any) => a.agentId === agent1Id);
      expect(a1Item).toBeDefined();
      expect(a1Item.invoiceCount).toBe(2);
      expect(a1Item.totalSalesBeforeTax).toBe('150000.00');

      // Nov 01 invoice is excluded
      expect(res.body.summary.totalInvoiceCount).toBe(3); // 2 from Agent 1, 1 from Agent 2
    });
  });

  describe('Sales Aggregation & Financial Precision', () => {
    it('aggregates sales using subtotalBeforeTax strictly, never grandTotal or tax-inclusive figures', async () => {
      const res = await req
        .get('/api/v1/tracking')
        .query({ period: '2026-10' });

      expect(res.status).toBe(200);

      // Agent 1: 100,000 + 50,000 = 150,000.00 (tax was 18,000 + 9,000 = 27,000; grandTotal was 177,000)
      const a1Item = res.body.agents.find((a: any) => a.agentId === agent1Id);
      expect(a1Item.totalSalesBeforeTax).toBe('150000.00');

      // Agent 2: 120,000.00
      const a2Item = res.body.agents.find((a: any) => a.agentId === agent2Id);
      expect(a2Item.totalSalesBeforeTax).toBe('120000.00');

      // Overall Summary: 150,000 + 120,000 = 270,000.00
      expect(res.body.summary.totalSalesBeforeTax).toBe('270000.00');
    });

    it('handles multiple invoice lines accurately without double counting', async () => {
      // Agent 1 Invoice 1 had 2 lines (60k + 40k = 100k)
      const res = await req
        .get('/api/v1/tracking')
        .query({ period: '2026-10', agentId: agent1Id });

      expect(res.status).toBe(200);
      const a1Item = res.body.agents[0];
      expect(a1Item.invoiceCount).toBe(2);
      expect(a1Item.totalSalesBeforeTax).toBe('150000.00');
    });
  });

  describe('Agent & Team Filtering', () => {
    it('filters sales tracking by individual sales agent ID', async () => {
      const res = await req
        .get('/api/v1/tracking')
        .query({ period: '2026-10', agentId: agent2Id });

      expect(res.status).toBe(200);
      expect(res.body.agents.length).toBe(1);
      expect(res.body.agents[0].agentId).toBe(agent2Id);
      expect(res.body.agents[0].totalSalesBeforeTax).toBe('120000.00');
      expect(res.body.summary.totalSalesBeforeTax).toBe('120000.00');
    });

    it('returns 404 NOT_FOUND when querying a non-existent agent ID', async () => {
      const nonExistentId = randomUUID();
      const res = await req
        .get('/api/v1/tracking')
        .query({ period: '2026-10', agentId: nonExistentId });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
      expect(res.body.error.message).toContain('Sales agent with ID');
    });

    it('filters sales tracking by sales team ID', async () => {
      const res = await req
        .get('/api/v1/tracking')
        .query({ period: '2026-10', teamId: teamAlphaId });

      expect(res.status).toBe(200);
      // Team Alpha contains Agent 1 and Agent 2, not Agent 3
      expect(res.body.agents.length).toBe(2);
      const returnedAgentCodes = res.body.agents.map((a: any) => a.agentCode);
      expect(returnedAgentCodes).toContain('AGT-TRK-001');
      expect(returnedAgentCodes).toContain('AGT-TRK-002');
      expect(returnedAgentCodes).not.toContain('AGT-TRK-003');
    });

    it('returns 404 NOT_FOUND when querying a non-existent team ID', async () => {
      const nonExistentTeamId = randomUUID();
      const res = await req
        .get('/api/v1/tracking')
        .query({ period: '2026-10', teamId: nonExistentTeamId });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
      expect(res.body.error.message).toContain('Sales team with ID');
    });
  });

  describe('Target Matching & Achievement Calculations', () => {
    it('compares actual sales against configured target, achievement % and remaining amount', async () => {
      const res = await req
        .get('/api/v1/tracking')
        .query({ period: '2026-10' });

      expect(res.status).toBe(200);

      // Agent 1: Sales 150,000.00 vs Target 200,000.00 -> 75.00% achievement, 50,000.00 remaining
      const a1 = res.body.agents.find((a: any) => a.agentId === agent1Id);
      expect(a1.target.configured).toBe(true);
      expect(a1.target.targetAmount).toBe('200000.00');
      expect(a1.target.achievementAmount).toBe('150000.00');
      expect(a1.target.achievementPct).toBe('75.00');
      expect(a1.target.achievementPctFormatted).toBe('75.00%');
      expect(a1.target.remainingToTarget).toBe('50000.00');

      // Agent 2: Sales 120,000.00 vs Target 100,000.00 -> 120.00% achievement, 0.00 remaining
      const a2 = res.body.agents.find((a: any) => a.agentId === agent2Id);
      expect(a2.target.configured).toBe(true);
      expect(a2.target.targetAmount).toBe('100000.00');
      expect(a2.target.achievementAmount).toBe('120000.00');
      expect(a2.target.achievementPct).toBe('120.00');
      expect(a2.target.achievementPctFormatted).toBe('120.00%');
      expect(a2.target.remainingToTarget).toBe('0.00');
    });

    it('safely handles zero-target without division by zero', async () => {
      // Agent 3 has target = 0.00 and sales = 0.00
      const res = await req
        .get('/api/v1/tracking')
        .query({ period: '2026-10', agentId: agent3ZeroId });

      expect(res.status).toBe(200);
      const a3 = res.body.agents[0];
      expect(a3.target.configured).toBe(true);
      expect(a3.target.targetAmount).toBe('0.00');
      expect(a3.target.achievementPct).toBeNull();
      expect(a3.target.achievementPctFormatted).toBeNull();
      expect(a3.target.remainingToTarget).toBe('0.00');
    });

    it('reports missing targets explicitly when no target is configured for the period', async () => {
      // Period 2026-09 has no configured targets
      const res = await req
        .get('/api/v1/tracking')
        .query({ period: '2026-09' });

      expect(res.status).toBe(200);
      expect(res.body.reportingPeriod.targetMatchingSupported).toBe(true);

      for (const a of res.body.agents) {
        expect(a.target.configured).toBe(false);
        expect(a.target.targetAmount).toBeNull();
        expect(a.target.note).toContain('No individual sales target configured');
      }
    });

    it('does not invent prorated targets for custom or non-monthly reporting periods', async () => {
      const res = await req
        .get('/api/v1/tracking')
        .query({ startDate: '2026-10-05', endDate: '2026-10-20' });

      expect(res.status).toBe(200);
      expect(res.body.reportingPeriod.targetMatchingSupported).toBe(false);
      expect(res.body.reportingPeriod.period).toBeNull();

      for (const a of res.body.agents) {
        expect(a.target.configured).toBe(false);
        expect(a.target.targetAmount).toBeNull();
        expect(a.target.note).toContain('Target matching is not supported for custom or partial date ranges');
      }
    });
  });

  describe('Commission Matrix Integration & Unmatched Ranges', () => {
    it('matches configured commission slab and returns rate percentage', async () => {
      // Agent 1 sales: ₹150,000.00 -> Falls into Tier 1 [100k, 250k] @ 10.00%
      const res = await req
        .get('/api/v1/tracking')
        .query({ period: '2026-10', agentId: agent1Id });

      expect(res.status).toBe(200);
      const a1 = res.body.agents[0];
      expect(a1.commissionMatrix.matched).toBe(true);
      expect(a1.commissionMatrix.tier?.tierName).toBe('Standard Achiever');
      expect(a1.commissionMatrix.commissionRatePct).toBe('10.00');
      expect(a1.commissionMatrix.commissionRate).toBe('0.1000');
    });

    it('reports unmatched commission range explicitly without invented fallback rates', async () => {
      // Agent 3 has 0 sales. Slabs start at 100,000.00.
      const res = await req
        .get('/api/v1/tracking')
        .query({ period: '2026-10', agentId: agent3ZeroId });

      expect(res.status).toBe(200);
      const a3 = res.body.agents[0];
      expect(a3.commissionMatrix.matched).toBe(false);
      expect(a3.commissionMatrix.tier).toBeNull();
      expect(a3.commissionMatrix.commissionRatePct).toBeNull();
      expect(a3.commissionMatrix.unresolvedReason).toContain('does not fall into any active commission slab');
    });
  });

  describe('Invoice Status Handling & Breakdown', () => {
    it('provides transparent status breakdown for ISSUED, PAID, and CANCELLED invoices', async () => {
      const res = await req
        .get('/api/v1/tracking')
        .query({ period: '2026-10' });

      expect(res.status).toBe(200);
      expect(res.body.statusPolicyNotice).toContain('Client Accounting Policy for invoice qualification is OPEN');

      // Check Agent 1 breakdown: 1 ISSUED (100k), 1 PAID (50k), 0 CANCELLED
      const a1 = res.body.agents.find((a: any) => a.agentId === agent1Id);
      expect(a1.statusBreakdown.byStatus.ISSUED).toEqual({ count: 1, sales: '100000.00' });
      expect(a1.statusBreakdown.byStatus.PAID).toEqual({ count: 1, sales: '50000.00' });
      expect(a1.statusBreakdown.byStatus.CANCELLED).toEqual({ count: 0, sales: '0.00' });
    });

    it('filters strictly by status when status parameter is supplied', async () => {
      const res = await req
        .get('/api/v1/tracking')
        .query({ period: '2026-10', status: 'PAID' });

      expect(res.status).toBe(200);
      expect(res.body.filterApplied.status).toBe('PAID');

      // Only PAID invoices included: Agent 1 has 50k (1 invoice), Agent 2 has 120k (1 invoice)
      const a1 = res.body.agents.find((a: any) => a.agentId === agent1Id);
      expect(a1.invoiceCount).toBe(1);
      expect(a1.totalSalesBeforeTax).toBe('50000.00');

      const a2 = res.body.agents.find((a: any) => a.agentId === agent2Id);
      expect(a2.invoiceCount).toBe(1);
      expect(a2.totalSalesBeforeTax).toBe('120000.00');

      expect(res.body.summary.totalSalesBeforeTax).toBe('170000.00');
    });
  });

  describe('Individual Agent Endpoint & Summary Endpoint', () => {
    it('exposes GET /api/v1/tracking/agent/:agentId', async () => {
      const res = await req
        .get(`/api/v1/tracking/agent/${agent1Id}`)
        .query({ period: '2026-10' });

      expect(res.status).toBe(200);
      expect(res.body.agentId).toBe(agent1Id);
      expect(res.body.agentCode).toBe('AGT-TRK-001');
      expect(res.body.totalSalesBeforeTax).toBe('150000.00');
    });

    it('exposes GET /api/v1/tracking/summary', async () => {
      const res = await req
        .get('/api/v1/tracking/summary')
        .query({ period: '2026-10' });

      expect(res.status).toBe(200);
      expect(res.body.totalSalesBeforeTax).toBe('270000.00');
      expect(res.body.totalInvoiceCount).toBe(3);
      expect(res.body.totalAgentsCount).toBe(3);
    });

    it('also exposes the endpoint via /api/v1/sales-tracking alias', async () => {
      const res = await req
        .get('/api/v1/sales-tracking')
        .query({ period: '2026-10' });

      expect(res.status).toBe(200);
      expect(res.body.summary.totalSalesBeforeTax).toBe('270000.00');
    });
  });

  describe('Empty Datasets', () => {
    it('returns empty list and zeros cleanly when no invoices exist in period', async () => {
      const res = await req
        .get('/api/v1/tracking')
        .query({ period: '2025-01' });

      expect(res.status).toBe(200);
      expect(res.body.summary.totalSalesBeforeTax).toBe('0.00');
      expect(res.body.summary.totalInvoiceCount).toBe(0);

      // All agents have 0 sales
      for (const a of res.body.agents) {
        expect(a.invoiceCount).toBe(0);
        expect(a.totalSalesBeforeTax).toBe('0.00');
      }
    });
  });
});


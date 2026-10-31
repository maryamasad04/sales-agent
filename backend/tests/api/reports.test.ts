import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'crypto';
import { AdminRole, InvoiceStatus, MatrixTierStatus } from '@prisma/client';
import { createApp } from '../../src/app';
import { InMemoryAgentRepository } from '../../src/modules/agents/agents.repository';
import { InMemoryInvoiceRepository } from '../../src/modules/invoices/invoices.repository';
import { InMemoryMatrixRepository } from '../../src/modules/matrix/matrix.repository';
import { InMemoryTargetRepository } from '../../src/modules/targets/targets.repository';
import { InMemoryTeamRepository } from '../../src/modules/teams/teams.repository';
import { InMemoryTrackingRepository } from '../../src/modules/tracking/tracking.repository';
import { InMemoryAuthRepository } from '../../src/modules/auth/auth.repository';
import { authenticatedRequest, createTestSession } from '../helpers/auth.helper';

describe('Sales Agent Report API (/api/v1/reports/sales-agent)', () => {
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
  let zeroSalesAgentId: string;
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

    // Seed Agent 1 (High performer in Team Alpha)
    const a1 = await agentRepo.create({
      agentCode: 'AGT-REP-001',
      firstName: 'Kabir',
      lastName: 'Mehta',
      email: 'kabir.mehta@example.com',
      phone: '+919876543301',
      referralCode: 'REF-REP01',
    });
    agent1Id = a1.id;

    // Seed Agent 2 (Independent agent, no team)
    const a2 = await agentRepo.create({
      agentCode: 'AGT-REP-002',
      firstName: 'Ananya',
      lastName: 'Iyer',
      email: 'ananya.iyer@example.com',
      phone: '+919876543302',
      referralCode: 'REF-REP02',
    });
    agent2Id = a2.id;

    // Seed Agent 3 (Zero sales agent)
    const a3 = await agentRepo.create({
      agentCode: 'AGT-REP-003',
      firstName: 'Dev',
      lastName: 'Chopra',
      email: 'dev.chopra@example.com',
      phone: '+919876543303',
      referralCode: 'REF-REP03',
    });
    zeroSalesAgentId = a3.id;

    // Seed Team Alpha
    const team = await teamRepo.createTeam({
      name: 'North Region Commercial Team',
      description: 'Enterprise Accounts',
    });
    teamAlphaId = team.id;

    // Assign Agent 1 to Team Alpha for 2026
    await teamRepo.assignMember(teamAlphaId, {
      agentId: agent1Id,
      startDate: '2026-01-01',
      endDate: '2026-12-31',
    });

    // Seed Monthly Target for October 2026 (2026-10)
    // Agent 1: ₹200,000.00 Target
    await targetRepo.create({
      agentId: agent1Id,
      period: '2026-10',
      targetAmount: '200000.00',
    });

    // Agent 3: ₹0.00 Target (Zero target case)
    await targetRepo.create({
      agentId: zeroSalesAgentId,
      period: '2026-10',
      targetAmount: '0.00',
    });

    // Seed Commission Matrix Slabs:
    // Tier 1: ₹100,000 to ₹250,000 -> 10.00%
    await matrixRepo.create({
      tierName: 'Standard Tier',
      minSales: '100000.00',
      maxSales: '250000.00',
      commissionRatePct: '10.00',
      status: MatrixTierStatus.ACTIVE,
    });

    // Tier 2: ₹250,000.01 to ₹500,000 -> 15.00%
    await matrixRepo.create({
      tierName: 'Premier Tier',
      minSales: '250000.01',
      maxSales: '500000.00',
      commissionRatePct: '15.00',
      status: MatrixTierStatus.ACTIVE,
    });

    // Seed Saved Invoices:
    // Agent 1:
    // Invoice 1 (Oct 05): Subtotal 120,000, Tax 21,600, Grand 141,600 (status: PAID)
    await invoiceRepo.create(
      {
        invoiceNumber: 'INV-202610-1001',
        invoiceDate: new Date('2026-10-05'),
        customerName: 'Enterprise Client Blue',
        agentId: agent1Id,
        subtotalBeforeTax: new (await import('@prisma/client')).Prisma.Decimal('120000.00'),
        taxTotal: new (await import('@prisma/client')).Prisma.Decimal('21600.00'),
        grandTotal: new (await import('@prisma/client')).Prisma.Decimal('141600.00'),
        currency: 'INR',
        status: InvoiceStatus.PAID,
      },
      [
        {
          productName: 'Software Core Platform',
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

    // Invoice 2 (Oct 22): Subtotal 60,000, Tax 10,800, Grand 70,800 (status: ISSUED)
    await invoiceRepo.create(
      {
        invoiceNumber: 'INV-202610-1002',
        invoiceDate: new Date('2026-10-22'),
        customerName: 'Enterprise Client Green',
        agentId: agent1Id,
        subtotalBeforeTax: new (await import('@prisma/client')).Prisma.Decimal('60000.00'),
        taxTotal: new (await import('@prisma/client')).Prisma.Decimal('10800.00'),
        grandTotal: new (await import('@prisma/client')).Prisma.Decimal('70800.00'),
        currency: 'INR',
        status: InvoiceStatus.ISSUED,
      },
      [
        {
          productName: 'Support Retainer',
          quantity: new (await import('@prisma/client')).Prisma.Decimal('1.00'),
          unit: 'engagement',
          unitPrice: new (await import('@prisma/client')).Prisma.Decimal('60000.00'),
          lineSubtotal: new (await import('@prisma/client')).Prisma.Decimal('60000.00'),
          taxRatePct: new (await import('@prisma/client')).Prisma.Decimal('18.00'),
          taxAmount: new (await import('@prisma/client')).Prisma.Decimal('10800.00'),
          lineTotal: new (await import('@prisma/client')).Prisma.Decimal('70800.00'),
        },
      ]
    );

    // Agent 2 (Independent):
    // Invoice 3 (Oct 10): Subtotal 40,000, Tax 7,200, Grand 47,200 (status: PAID)
    // Falls below Tier 1 (40k < 100k) -> Out of range / Unmatched Tier test case
    await invoiceRepo.create(
      {
        invoiceNumber: 'INV-202610-1003',
        invoiceDate: new Date('2026-10-10'),
        customerName: 'Small Business Red',
        agentId: agent2Id,
        subtotalBeforeTax: new (await import('@prisma/client')).Prisma.Decimal('40000.00'),
        taxTotal: new (await import('@prisma/client')).Prisma.Decimal('7200.00'),
        grandTotal: new (await import('@prisma/client')).Prisma.Decimal('47200.00'),
        currency: 'INR',
        status: InvoiceStatus.PAID,
      },
      [
        {
          productName: 'Starter License',
          quantity: new (await import('@prisma/client')).Prisma.Decimal('1.00'),
          unit: 'license',
          unitPrice: new (await import('@prisma/client')).Prisma.Decimal('40000.00'),
          lineSubtotal: new (await import('@prisma/client')).Prisma.Decimal('40000.00'),
          taxRatePct: new (await import('@prisma/client')).Prisma.Decimal('18.00'),
          taxAmount: new (await import('@prisma/client')).Prisma.Decimal('7200.00'),
          lineTotal: new (await import('@prisma/client')).Prisma.Decimal('47200.00'),
        },
      ]
    );
  });

  describe('Validation & Routing', () => {
    it('supports route parameter /api/v1/reports/sales-agent/:agentId', async () => {
      const res = await req
        .get(`/api/v1/reports/sales-agent/${agent1Id}`)
        .query({ period: '2026-10' });

      expect(res.status).toBe(200);
      expect(res.body.agent.id).toBe(agent1Id);
      expect(res.body.agent.agentCode).toBe('AGT-REP-001');
      expect(res.body.agent.fullName).toBe('Kabir Mehta');
      expect(res.body.agent.team?.name).toBe('North Region Commercial Team');
    });

    it('supports query parameter /api/v1/reports/sales-agent?agentId=...', async () => {
      const res = await req
        .get('/api/v1/reports/sales-agent')
        .query({ agentId: agent1Id, period: '2026-10' });

      expect(res.status).toBe(200);
      expect(res.body.agent.id).toBe(agent1Id);
      expect(res.body.agent.agentCode).toBe('AGT-REP-001');
    });

    it('returns 400 VALIDATION_FAILED when period and date range are missing', async () => {
      const res = await req
        .get(`/api/v1/reports/sales-agent/${agent1Id}`);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
      expect(JSON.stringify(res.body.error.details)).toContain('Must provide either a reporting period');
    });

    it('returns 400 VALIDATION_FAILED when reversed date range is provided', async () => {
      const res = await req
        .get(`/api/v1/reports/sales-agent/${agent1Id}`)
        .query({ startDate: '2026-10-31', endDate: '2026-10-01' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
      expect(JSON.stringify(res.body.error.details)).toContain('cannot be after end date');
    });

    it('returns 404 NOT_FOUND when requesting report for a non-existent agentId', async () => {
      const nonExistentAgentId = randomUUID();
      const res = await req
        .get(`/api/v1/reports/sales-agent/${nonExistentAgentId}`)
        .query({ period: '2026-10' });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
      expect(res.body.error.message).toContain('Sales agent with ID');
    });
  });

  describe('Report Metrics & Sourcing from Sales Tracking', () => {
    it('accurately reports sales before tax strictly using subtotalBeforeTax basis', async () => {
      // Agent 1 has 2 invoices: 120,000 (PAID) + 60,000 (ISSUED) = 180,000.00
      const res = await req
        .get(`/api/v1/reports/sales-agent/${agent1Id}`)
        .query({ period: '2026-10' });

      expect(res.status).toBe(200);
      expect(res.body.performance.totalSalesBeforeTax).toBe('180000.00');
      expect(res.body.performance.qualifyingInvoiceCount).toBe(2);

      // Verify status breakdown matches
      expect(res.body.performance.statusBreakdown.PAID).toEqual({ count: 1, sales: '120000.00' });
      expect(res.body.performance.statusBreakdown.ISSUED).toEqual({ count: 1, sales: '60000.00' });
      expect(res.body.performance.statusBreakdown.CANCELLED).toEqual({ count: 0, sales: '0.00' });

      // Invoices list returned
      expect(res.body.invoices.length).toBe(2);
      const invoiceNumbers = res.body.invoices.map((i: any) => i.invoiceNumber);
      expect(invoiceNumbers).toContain('INV-202610-1001');
      expect(invoiceNumbers).toContain('INV-202610-1002');
    });

    it('displays independent agent with null team info cleanly', async () => {
      const res = await req
        .get(`/api/v1/reports/sales-agent/${agent2Id}`)
        .query({ period: '2026-10' });

      expect(res.status).toBe(200);
      expect(res.body.agent.team).toBeNull();
      expect(res.body.performance.totalSalesBeforeTax).toBe('40000.00');
    });
  });

  describe('Target Matching and Achievement', () => {
    it('compares performance against configured monthly target', async () => {
      // Agent 1: 180,000.00 sales vs 200,000.00 target -> 90.00% achievement, 20,000.00 remaining
      const res = await req
        .get(`/api/v1/reports/sales-agent/${agent1Id}`)
        .query({ period: '2026-10' });

      expect(res.status).toBe(200);
      expect(res.body.target.configured).toBe(true);
      expect(res.body.target.targetAmount).toBe('200000.00');
      expect(res.body.target.achievementAmount).toBe('180000.00');
      expect(res.body.target.achievementPct).toBe('90.00');
      expect(res.body.target.achievementPctFormatted).toBe('90.00%');
      expect(res.body.target.remainingToTarget).toBe('20000.00');
      expect(res.body.target.targetMatchingSupported).toBe(true);
    });

    it('handles zero target safely without division by zero', async () => {
      const res = await req
        .get(`/api/v1/reports/sales-agent/${zeroSalesAgentId}`)
        .query({ period: '2026-10' });

      expect(res.status).toBe(200);
      expect(res.body.target.configured).toBe(true);
      expect(res.body.target.targetAmount).toBe('0.00');
      expect(res.body.target.achievementPct).toBeNull();
      expect(res.body.target.achievementPctFormatted).toBeNull();
      expect(res.body.target.remainingToTarget).toBe('0.00');
    });

    it('reports unconfigured target when no target exists for the month', async () => {
      const res = await req
        .get(`/api/v1/reports/sales-agent/${agent2Id}`)
        .query({ period: '2026-10' }); // Agent 2 has no target in 2026-10

      expect(res.status).toBe(200);
      expect(res.body.target.configured).toBe(false);
      expect(res.body.target.targetAmount).toBeNull();
      expect(res.body.target.note).toContain('No individual sales target configured');
    });

    it('does not invent prorated targets for custom non-monthly reporting periods', async () => {
      const res = await req
        .get(`/api/v1/reports/sales-agent/${agent1Id}`)
        .query({ startDate: '2026-10-05', endDate: '2026-10-25' });

      expect(res.status).toBe(200);
      expect(res.body.target.configured).toBe(false);
      expect(res.body.target.targetMatchingSupported).toBe(false);
      expect(res.body.target.note).toContain('Target matching is not supported for custom or partial date ranges');
    });
  });

  describe('Commission Calculation & Policy Status Separation', () => {
    it('marks commission as PENDING_POLICY_CONFIRMATION when unconfirmed ISSUED invoices are included (Decision D1)', async () => {
      // Agent 1 total sales: 180,000 (includes 120k PAID + 60k ISSUED).
      // Matches Tier 1 [100k, 250k] @ 10%.
      // Since invoice qualification rule is open under client accounting policy (Decision D1),
      // commission amount must NOT be presented as confirmed.
      const res = await req
        .get(`/api/v1/reports/sales-agent/${agent1Id}`)
        .query({ period: '2026-10' });

      expect(res.status).toBe(200);
      expect(res.body.commission.status).toBe('PENDING_POLICY_CONFIRMATION');
      expect(res.body.commission.tierName).toBe('Standard Tier');
      expect(res.body.commission.commissionRatePct).toBe('10.00');
      expect(res.body.commission.commissionRate).toBe('0.1000');
      expect(res.body.commission.commissionAmount).toBeNull(); // Not approved/confirmed
      expect(res.body.commission.provisionalCommissionAmount).toBe('18000.00'); // 180k * 10%
      expect(res.body.commission.unresolvedDecision).toContain('Decision D1');
      expect(res.body.commission.explanation).toContain('pending policy confirmation');
    });

    it('calculates confirmed commission when confirmed status=PAID filter is applied', async () => {
      // When filtered to confirmed PAID invoices: Agent 1 has ₹120,000.00 sales.
      // Slabs: [100k, 250k] @ 10%.
      // Commission: 120,000.00 * 0.10 = ₹12,000.00.
      const res = await req
        .get(`/api/v1/reports/sales-agent/${agent1Id}`)
        .query({ period: '2026-10', status: 'PAID' });

      expect(res.status).toBe(200);
      expect(res.body.commission.status).toBe('CONFIRMED');
      expect(res.body.commission.tierName).toBe('Standard Tier');
      expect(res.body.commission.commissionRatePct).toBe('10.00');
      expect(res.body.commission.commissionAmount).toBe('12000.00');
      expect(res.body.commission.provisionalCommissionAmount).toBe('12000.00');
      expect(res.body.commission.unresolvedDecision).toBeNull();
      expect(res.body.commission.explanation).toContain('Commission calculated at 10.00% on confirmed PAID sales');
    });

    it('reports UNMATCHED_TIER explicitly when sales amount falls outside configured slabs', async () => {
      // Agent 2 has ₹40,000.00 sales. Slabs start at ₹100,000.00.
      const res = await req
        .get(`/api/v1/reports/sales-agent/${agent2Id}`)
        .query({ period: '2026-10' });

      expect(res.status).toBe(200);
      expect(res.body.commission.status).toBe('UNMATCHED_TIER');
      expect(res.body.commission.tierName).toBeNull();
      expect(res.body.commission.commissionRatePct).toBeNull();
      expect(res.body.commission.commissionAmount).toBeNull();
      expect(res.body.commission.provisionalCommissionAmount).toBeNull();
      expect(res.body.commission.explanation).toContain('does not fall into any active commission slab');
    });

    it('confirms individual commission remains separate from collective team incentive pool', async () => {
      const res = await req
        .get(`/api/v1/reports/sales-agent/${agent1Id}`)
        .query({ period: '2026-10' });

      expect(res.status).toBe(200);
      expect(res.body.policyDisclaimers.separationFromTeamPool).toContain(
        'Individual sales commission is separate from collective team incentive-pool allocations'
      );
    });
  });

  describe('Empty Datasets', () => {
    it('returns clean zero report for agent with no invoices in period', async () => {
      const res = await req
        .get(`/api/v1/reports/sales-agent/${zeroSalesAgentId}`)
        .query({ period: '2026-10' });

      expect(res.status).toBe(200);
      expect(res.body.performance.totalSalesBeforeTax).toBe('0.00');
      expect(res.body.performance.qualifyingInvoiceCount).toBe(0);
      expect(res.body.invoices.length).toBe(0);
      expect(res.body.commission.status).toBe('UNMATCHED_TIER');
    });
  });
});


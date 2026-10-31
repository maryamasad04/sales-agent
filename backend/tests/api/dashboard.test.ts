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

describe('Sales Manager Dashboard API (/api/v1/dashboard/sales-manager)', () => {
  let appInstance: ReturnType<typeof createApp>;
  let invoiceRepo: InMemoryInvoiceRepository;
  let agentRepo: InMemoryAgentRepository;
  let teamRepo: InMemoryTeamRepository;
  let targetRepo: InMemoryTargetRepository;
  let matrixRepo: InMemoryMatrixRepository;
  let trackingRepo: InMemoryTrackingRepository;
  let authRepo: InMemoryAuthRepository;
  let req: ReturnType<typeof authenticatedRequest>;

  let leadAgentId: string;
  let memberAgentId: string;
  let secondTeamAgentId: string;
  let independentAgentId: string;
  let zeroSalesAgentId: string;
  let teamAlphaId: string;
  let teamBetaId: string;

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

    // Seed Team Lead Agent (Vikram)
    const lead = await agentRepo.create({
      agentCode: 'AGT-LEAD-001',
      firstName: 'Vikram',
      lastName: 'Malhotra',
      email: 'vikram.lead@example.com',
      phone: '+919876543001',
      referralCode: 'REF-LEAD01',
    });
    leadAgentId = lead.id;

    // Seed Team Member Agent (Priya)
    const member = await agentRepo.create({
      agentCode: 'AGT-MEM-002',
      firstName: 'Priya',
      lastName: 'Sharma',
      email: 'priya.sharma@example.com',
      phone: '+919876543002',
      referralCode: 'REF-MEM02',
    });
    memberAgentId = member.id;

    // Seed Second Team Agent (Rohan)
    const rohan = await agentRepo.create({
      agentCode: 'AGT-BETA-003',
      firstName: 'Rohan',
      lastName: 'Verma',
      email: 'rohan.beta@example.com',
      phone: '+919876543003',
      referralCode: 'REF-BETA03',
    });
    secondTeamAgentId = rohan.id;

    // Seed Independent Agent (Ananya)
    const indep = await agentRepo.create({
      agentCode: 'AGT-IND-004',
      firstName: 'Ananya',
      lastName: 'Iyer',
      email: 'ananya.indep@example.com',
      phone: '+919876543004',
      referralCode: 'REF-IND04',
    });
    independentAgentId = indep.id;

    // Seed Zero Sales Agent (Suresh)
    const zero = await agentRepo.create({
      agentCode: 'AGT-ZERO-005',
      firstName: 'Suresh',
      lastName: 'Patel',
      email: 'suresh.zero@example.com',
      phone: '+919876543005',
      referralCode: 'REF-ZERO05',
    });
    zeroSalesAgentId = zero.id;

    // Seed Team Alpha (Led by Vikram)
    const tAlpha = await teamRepo.createTeam({
      name: 'Alpha Sales Warriors',
      description: 'North Enterprise Sales',
      teamLeadId: leadAgentId,
    });
    teamAlphaId = tAlpha.id;

    // Seed Team Beta (No Team Lead)
    const tBeta = await teamRepo.createTeam({
      name: 'Beta Cloud Retail',
      description: 'West Region Sales',
    });
    teamBetaId = tBeta.id;

    // Assign memberships
    await teamRepo.assignMember(teamAlphaId, {
      agentId: leadAgentId,
      startDate: '2026-01-01',
    });
    await teamRepo.assignMember(teamAlphaId, {
      agentId: memberAgentId,
      startDate: '2026-01-01',
    });
    await teamRepo.assignMember(teamBetaId, {
      agentId: secondTeamAgentId,
      startDate: '2026-01-01',
    });

    // Seed Targets for 2026-10:
    // Team Alpha Target: 300,000.00
    await targetRepo.create({
      teamId: teamAlphaId,
      period: '2026-10',
      targetAmount: '300000.00',
    });

    // Agent Vikram Target: 200,000.00
    await targetRepo.create({
      agentId: leadAgentId,
      period: '2026-10',
      targetAmount: '200000.00',
    });

    // Agent Priya Target: 100,000.00
    await targetRepo.create({
      agentId: memberAgentId,
      period: '2026-10',
      targetAmount: '100000.00',
    });

    // Seed Commission Matrix Slabs:
    // Tier 1: 100,000.00 - 200,000.00 at 10.00%
    await matrixRepo.create({
      tierName: 'Tier 1 - Standard',
      minSales: '100000.00',
      maxSales: '200000.00',
      commissionRatePct: '10.00',
      status: MatrixTierStatus.ACTIVE,
    });

    // Tier 2: 200,000.01 - 500,000.00 at 15.00%
    await matrixRepo.create({
      tierName: 'Tier 2 - Premium',
      minSales: '200000.01',
      maxSales: '500000.00',
      commissionRatePct: '15.00',
      status: MatrixTierStatus.ACTIVE,
    });

    // Seed Invoices for 2026-10:
    // Invoice 1 (Vikram, PAID): Subtotal 150,000.00, Tax 27,000.00, Total 177,000.00
    await invoiceRepo.create(
      {
        invoiceNumber: 'INV-DASH-1001',
        agentId: leadAgentId,
        customerName: 'Enterprise One Corp',
        customerEmail: 'corp1@example.com',
        invoiceDate: new Date('2026-10-10T10:00:00Z'),
        subtotalBeforeTax: new (await import('@prisma/client')).Prisma.Decimal('150000.00'),
        taxTotal: new (await import('@prisma/client')).Prisma.Decimal('27000.00'),
        grandTotal: new (await import('@prisma/client')).Prisma.Decimal('177000.00'),
        currency: 'INR',
        status: InvoiceStatus.PAID,
      },
      [
        {
          productName: 'Enterprise ERP Suite',
          quantity: new (await import('@prisma/client')).Prisma.Decimal('1'),
          unit: 'license',
          unitPrice: new (await import('@prisma/client')).Prisma.Decimal('150000.00'),
          lineSubtotal: new (await import('@prisma/client')).Prisma.Decimal('150000.00'),
          taxRatePct: new (await import('@prisma/client')).Prisma.Decimal('18.00'),
          taxAmount: new (await import('@prisma/client')).Prisma.Decimal('27000.00'),
          lineTotal: new (await import('@prisma/client')).Prisma.Decimal('177000.00'),
        },
      ]
    );

    // Invoice 2 (Priya, ISSUED): Subtotal 80,000.00, Tax 14,400.00, Total 94,400.00
    await invoiceRepo.create(
      {
        invoiceNumber: 'INV-DASH-1002',
        agentId: memberAgentId,
        customerName: 'MidMarket Solutions',
        customerEmail: 'mid@example.com',
        invoiceDate: new Date('2026-10-15T12:00:00Z'),
        subtotalBeforeTax: new (await import('@prisma/client')).Prisma.Decimal('80000.00'),
        taxTotal: new (await import('@prisma/client')).Prisma.Decimal('14400.00'),
        grandTotal: new (await import('@prisma/client')).Prisma.Decimal('94400.00'),
        currency: 'INR',
        status: InvoiceStatus.ISSUED,
      },
      [
        {
          productName: 'Cloud CRM Solution',
          quantity: new (await import('@prisma/client')).Prisma.Decimal('2'),
          unit: 'license',
          unitPrice: new (await import('@prisma/client')).Prisma.Decimal('40000.00'),
          lineSubtotal: new (await import('@prisma/client')).Prisma.Decimal('80000.00'),
          taxRatePct: new (await import('@prisma/client')).Prisma.Decimal('18.00'),
          taxAmount: new (await import('@prisma/client')).Prisma.Decimal('14400.00'),
          lineTotal: new (await import('@prisma/client')).Prisma.Decimal('94400.00'),
        },
      ]
    );

    // Invoice 3 (Rohan in Beta, PAID): Subtotal 120,000.00, Tax 21,600.00, Total 141,600.00
    await invoiceRepo.create(
      {
        invoiceNumber: 'INV-DASH-1003',
        agentId: secondTeamAgentId,
        customerName: 'Retail Giant Ltd',
        customerEmail: 'retail@example.com',
        invoiceDate: new Date('2026-10-20T14:00:00Z'),
        subtotalBeforeTax: new (await import('@prisma/client')).Prisma.Decimal('120000.00'),
        taxTotal: new (await import('@prisma/client')).Prisma.Decimal('21600.00'),
        grandTotal: new (await import('@prisma/client')).Prisma.Decimal('141600.00'),
        currency: 'INR',
        status: InvoiceStatus.PAID,
      },
      [
        {
          productName: 'Retail POS Package',
          quantity: new (await import('@prisma/client')).Prisma.Decimal('1'),
          unit: 'license',
          unitPrice: new (await import('@prisma/client')).Prisma.Decimal('120000.00'),
          lineSubtotal: new (await import('@prisma/client')).Prisma.Decimal('120000.00'),
          taxRatePct: new (await import('@prisma/client')).Prisma.Decimal('18.00'),
          taxAmount: new (await import('@prisma/client')).Prisma.Decimal('21600.00'),
          lineTotal: new (await import('@prisma/client')).Prisma.Decimal('141600.00'),
        },
      ]
    );

    // Invoice 4 (Independent Ananya, PAID): Subtotal 50,000.00, Tax 9,000.00, Total 59,000.00
    await invoiceRepo.create(
      {
        invoiceNumber: 'INV-DASH-1004',
        agentId: independentAgentId,
        customerName: 'Boutique Store',
        customerEmail: 'boutique@example.com',
        invoiceDate: new Date('2026-10-22T09:00:00Z'),
        subtotalBeforeTax: new (await import('@prisma/client')).Prisma.Decimal('50000.00'),
        taxTotal: new (await import('@prisma/client')).Prisma.Decimal('9000.00'),
        grandTotal: new (await import('@prisma/client')).Prisma.Decimal('59000.00'),
        currency: 'INR',
        status: InvoiceStatus.PAID,
      },
      [
        {
          productName: 'Inventory Tracker',
          quantity: new (await import('@prisma/client')).Prisma.Decimal('1'),
          unit: 'license',
          unitPrice: new (await import('@prisma/client')).Prisma.Decimal('50000.00'),
          lineSubtotal: new (await import('@prisma/client')).Prisma.Decimal('50000.00'),
          taxRatePct: new (await import('@prisma/client')).Prisma.Decimal('18.00'),
          taxAmount: new (await import('@prisma/client')).Prisma.Decimal('9000.00'),
          lineTotal: new (await import('@prisma/client')).Prisma.Decimal('59000.00'),
        },
      ]
    );
  });

  describe('Validation & Parameter Handling', () => {
    it('returns 400 Bad Request when neither period nor date range is provided', async () => {
      const res = await req.get('/api/v1/dashboard/sales-manager');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
    });

    it('returns 400 Bad Request when startDate is after endDate', async () => {
      const res = await req
        .get('/api/v1/dashboard/sales-manager')
        .query({ startDate: '2026-10-25', endDate: '2026-10-10' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
    });

    it('returns 400 Bad Request for malformed UUID in agentId or teamId', async () => {
      const res = await req
        .get('/api/v1/dashboard/sales-manager')
        .query({ period: '2026-10', agentId: 'not-a-uuid' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
    });

    it('returns 404 NOT_FOUND for non-existent agentId', async () => {
      const res = await req
        .get('/api/v1/dashboard/sales-manager')
        .query({ period: '2026-10', agentId: randomUUID() });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('returns 404 NOT_FOUND for non-existent teamId', async () => {
      const res = await req
        .get('/api/v1/dashboard/sales-manager')
        .query({ period: '2026-10', teamId: randomUUID() });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('returns 404 NOT_FOUND for non-existent teamLeadId', async () => {
      const res = await req
        .get('/api/v1/dashboard/sales-manager')
        .query({ period: '2026-10', teamLeadId: randomUUID() });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('returns 400 Bad Request when specified team is not led by specified team lead', async () => {
      // Team Beta has no lead; trying to query Team Beta with Vikram as lead should fail
      const res = await req
        .get('/api/v1/dashboard/sales-manager')
        .query({ period: '2026-10', teamId: teamBetaId, teamLeadId: leadAgentId });

      expect(res.status).toBe(400);
      expect(res.body.error.message).toContain('is not led by agent');
    });
  });

  describe('KPIs & Sales Aggregation', () => {
    it('accurately computes total sales before tax strictly using subtotalBeforeTax basis', async () => {
      const res = await req
        .get('/api/v1/dashboard/sales-manager')
        .query({ period: '2026-10' });

      expect(res.status).toBe(200);
      expect(res.body.kpis.salesBasis).toBe('SalesInvoice.subtotalBeforeTax');

      // Total sales = 150000 + 80000 + 120000 + 50000 = 400000.00
      expect(res.body.kpis.totalSalesBeforeTax).toBe('400000.00');
      expect(res.body.kpis.totalInvoiceCount).toBe(4);

      // Status breakdown
      expect(res.body.kpis.statusBreakdown.PAID.count).toBe(3);
      expect(res.body.kpis.statusBreakdown.PAID.sales).toBe('320000.00'); // 150k + 120k + 50k
      expect(res.body.kpis.statusBreakdown.ISSUED.count).toBe(1);
      expect(res.body.kpis.statusBreakdown.ISSUED.sales).toBe('80000.00');
      expect(res.body.kpis.statusBreakdown.CANCELLED.count).toBe(0);
      expect(res.body.kpis.statusBreakdown.CANCELLED.sales).toBe('0.00');

      // Target metrics: Team Alpha target = 300,000.00
      expect(res.body.kpis.targets.configured).toBe(true);
      expect(res.body.kpis.targets.totalTargetAmount).toBe('300000.00');
      expect(res.body.kpis.targets.achievementAmount).toBe('400000.00');
      expect(res.body.kpis.targets.achievementPct).toBe('133.33');
      expect(res.body.kpis.targets.remainingToTarget).toBe('0.00');
    });

    it('marks custom date range target comparisons as unsupported without arbitrary proration', async () => {
      const res = await req
        .get('/api/v1/dashboard/sales-manager')
        .query({ startDate: '2026-10-05', endDate: '2026-10-18' });

      expect(res.status).toBe(200);
      expect(res.body.reportMetadata.reportingPeriod.targetMatchingSupported).toBe(false);
      expect(res.body.kpis.targets.targetMatchingSupported).toBe(false);
      expect(res.body.kpis.targets.note).toContain('monthly periods only');

      // Invoices between Oct 5 and Oct 18:
      // INV-1 (Oct 10, 150k) + INV-2 (Oct 15, 80k) = 230,000.00
      expect(res.body.kpis.totalSalesBeforeTax).toBe('230000.00');
      expect(res.body.kpis.totalInvoiceCount).toBe(2);
    });
  });

  describe('Team Performance Table', () => {
    it('aggregates team totals without double-counting and shows team lead info', async () => {
      const res = await req
        .get('/api/v1/dashboard/sales-manager')
        .query({ period: '2026-10' });

      expect(res.status).toBe(200);
      const teams = res.body.teamPerformance;
      expect(teams.length).toBeGreaterThanOrEqual(2);

      // Team Alpha (Vikram 150k + Priya 80k = 230,000.00)
      const alpha = teams.find((t: any) => t.teamId === teamAlphaId);
      expect(alpha).toBeDefined();
      expect(alpha.teamName).toBe('Alpha Sales Warriors');
      expect(alpha.teamLead).toEqual({
        id: leadAgentId,
        name: 'Vikram Malhotra',
        code: 'AGT-LEAD-001',
      });
      expect(alpha.agentCount).toBe(2);
      expect(alpha.totalSalesBeforeTax).toBe('230000.00');
      expect(alpha.invoiceCount).toBe(2);
      expect(alpha.target.configured).toBe(true);
      expect(alpha.target.targetAmount).toBe('300000.00');
      expect(alpha.target.achievementAmount).toBe('230000.00');
      expect(alpha.target.achievementPct).toBe('76.67');
      expect(alpha.target.remainingToTarget).toBe('70000.00');

      // Team Beta (Rohan 120,000.00)
      const beta = teams.find((t: any) => t.teamId === teamBetaId);
      expect(beta).toBeDefined();
      expect(beta.teamName).toBe('Beta Cloud Retail');
      expect(beta.teamLead).toBeNull();
      expect(beta.totalSalesBeforeTax).toBe('120000.00');
      expect(beta.invoiceCount).toBe(1);
      // Beta has no target configured
      expect(beta.target.configured).toBe(false);
      expect(beta.target.targetAmount).toBeNull();
      expect(beta.target.achievementPct).toBeNull();

      // Independent Agents row (Ananya 50,000.00)
      const indepRow = teams.find((t: any) => t.isIndependentGroup === true);
      expect(indepRow).toBeDefined();
      expect(indepRow.teamName).toContain('Independent Agents');
      expect(indepRow.totalSalesBeforeTax).toBe('50000.00');
      expect(indepRow.invoiceCount).toBe(1);
      expect(indepRow.teamLead).toBeNull();
      expect(indepRow.target.configured).toBe(false);
    });
  });

  describe('Agent Leaderboard & Deterministic Tie-Breaking', () => {
    it('ranks agents deterministically by sales DESC, invoice count DESC, and agentCode ASC', async () => {
      const res = await req
        .get('/api/v1/dashboard/sales-manager')
        .query({ period: '2026-10' });

      expect(res.status).toBe(200);
      const leaderboard = res.body.agentLeaderboard;
      expect(leaderboard.length).toBe(5);

      // Rank 1: Vikram (150,000.00)
      expect(leaderboard[0].rank).toBe(1);
      expect(leaderboard[0].agentId).toBe(leadAgentId);
      expect(leaderboard[0].totalSalesBeforeTax).toBe('150000.00');
      expect(leaderboard[0].team.name).toBe('Alpha Sales Warriors');
      expect(leaderboard[0].teamLead.name).toBe('Vikram Malhotra');

      // Rank 2: Rohan (120,000.00)
      expect(leaderboard[1].rank).toBe(2);
      expect(leaderboard[1].agentId).toBe(secondTeamAgentId);
      expect(leaderboard[1].totalSalesBeforeTax).toBe('120000.00');

      // Rank 3: Priya (80,000.00)
      expect(leaderboard[2].rank).toBe(3);
      expect(leaderboard[2].agentId).toBe(memberAgentId);
      expect(leaderboard[2].totalSalesBeforeTax).toBe('80000.00');

      // Rank 4: Ananya (50,000.00, Independent)
      expect(leaderboard[3].rank).toBe(4);
      expect(leaderboard[3].agentId).toBe(independentAgentId);
      expect(leaderboard[3].team).toBeNull();
      expect(leaderboard[3].teamLead).toBeNull();

      // Rank 5: Suresh (0.00, Zero Sales)
      expect(leaderboard[4].rank).toBe(5);
      expect(leaderboard[4].agentId).toBe(zeroSalesAgentId);
      expect(leaderboard[4].totalSalesBeforeTax).toBe('0.00');
      expect(leaderboard[4].invoiceCount).toBe(0);
    });
  });

  describe('Commission Governance & Decision D1 Compliance', () => {
    it('marks commission as PENDING_POLICY_CONFIRMATION when status is not filtered strictly to PAID', async () => {
      const res = await req
        .get('/api/v1/dashboard/sales-manager')
        .query({ period: '2026-10' });

      expect(res.status).toBe(200);
      expect(res.body.kpis.commission.status).toBe('PENDING_POLICY_CONFIRMATION');
      expect(res.body.kpis.commission.policyNote).toContain('DEC-001');

      // Leaderboard entries reflect provisional figures
      const vikram = res.body.agentLeaderboard.find((a: any) => a.agentId === leadAgentId);
      expect(vikram.commission.commissionStatus).toBe('PENDING_POLICY_CONFIRMATION');
      expect(vikram.commission.tierName).toBe('Tier 1 - Standard');
      expect(vikram.commission.calculatedCommissionAmount).toBeNull();
      expect(vikram.commission.provisionalCommissionAmount).toBe('15000.00'); // 150k * 10%
    });

    it('marks commission as CONFIRMED when status filter is explicitly PAID', async () => {
      const res = await req
        .get('/api/v1/dashboard/sales-manager')
        .query({ period: '2026-10', status: 'PAID' });

      expect(res.status).toBe(200);
      expect(res.body.kpis.commission.status).toBe('CONFIRMED');

      const vikram = res.body.agentLeaderboard.find((a: any) => a.agentId === leadAgentId);
      expect(vikram.commission.commissionStatus).toBe('CONFIRMED');
      expect(vikram.commission.calculatedCommissionAmount).toBe('15000.00');
    });

    it('marks commission as UNMATCHED_TIER when agent sales do not match any configured slab', async () => {
      const res = await req
        .get('/api/v1/dashboard/sales-manager')
        .query({ period: '2026-10' });

      // Suresh has 0.00 sales, which is below minSales 100,000.00
      const suresh = res.body.agentLeaderboard.find((a: any) => a.agentId === zeroSalesAgentId);
      expect(suresh.commission.commissionStatus).toBe('UNMATCHED_TIER');
      expect(suresh.commission.calculatedCommissionAmount).toBeNull();
      expect(suresh.commission.provisionalCommissionAmount).toBeNull();
    });
  });

  describe('Filtering by Team, Team Lead, and Agent', () => {
    it('filters dashboard to single team correctly', async () => {
      const res = await req
        .get('/api/v1/dashboard/sales-manager')
        .query({ period: '2026-10', teamId: teamAlphaId });

      expect(res.status).toBe(200);
      expect(res.body.reportMetadata.filterApplied.teamId).toBe(teamAlphaId);
      expect(res.body.reportMetadata.filterApplied.teamName).toBe('Alpha Sales Warriors');

      // Alpha total sales = Vikram (150k) + Priya (80k) = 230,000.00
      expect(res.body.kpis.totalSalesBeforeTax).toBe('230000.00');
      expect(res.body.teamPerformance.length).toBe(1);
      expect(res.body.teamPerformance[0].teamId).toBe(teamAlphaId);
      expect(res.body.agentLeaderboard.length).toBe(2);
    });

    it('filters dashboard by teamLeadId correctly', async () => {
      const res = await req
        .get('/api/v1/dashboard/sales-manager')
        .query({ period: '2026-10', teamLeadId: leadAgentId });

      expect(res.status).toBe(200);
      expect(res.body.reportMetadata.filterApplied.teamLeadId).toBe(leadAgentId);
      expect(res.body.reportMetadata.filterApplied.teamLeadName).toBe('Vikram Malhotra');

      // Vikram leads Team Alpha
      expect(res.body.teamPerformance.length).toBe(1);
      expect(res.body.teamPerformance[0].teamName).toBe('Alpha Sales Warriors');
    });

    it('filters dashboard to single agent correctly', async () => {
      const res = await req
        .get('/api/v1/dashboard/sales-manager')
        .query({ period: '2026-10', agentId: leadAgentId });

      expect(res.status).toBe(200);
      expect(res.body.kpis.totalSalesBeforeTax).toBe('150000.00');
      expect(res.body.agentLeaderboard.length).toBe(1);
      expect(res.body.agentLeaderboard[0].agentId).toBe(leadAgentId);
      expect(res.body.kpis.targets.totalTargetAmount).toBe('200000.00');
    });
  });

  describe('Visualizations & Empty Datasets', () => {
    it('returns structured chart distribution datasets', async () => {
      const res = await req
        .get('/api/v1/dashboard/sales-manager')
        .query({ period: '2026-10' });

      expect(res.status).toBe(200);
      const charts = res.body.charts;

      expect(Array.isArray(charts.teamSalesDistribution)).toBe(true);
      expect(charts.teamSalesDistribution.length).toBeGreaterThan(0);
      expect(charts.teamSalesDistribution[0]).toHaveProperty('percentage');

      expect(Array.isArray(charts.topAgentsDistribution)).toBe(true);
      expect(charts.topAgentsDistribution.length).toBeLessThanOrEqual(5);

      expect(Array.isArray(charts.invoiceStatusDistribution)).toBe(true);
      expect(charts.targetVsAchievement).toEqual({
        targetAmount: '300000.00',
        achievementAmount: '400000.00',
        achievementPct: '133.33',
      });
    });

    it('handles empty periods with zero sales gracefully without division by zero', async () => {
      const res = await req
        .get('/api/v1/dashboard/sales-manager')
        .query({ period: '2027-01' });

      expect(res.status).toBe(200);
      expect(res.body.kpis.totalSalesBeforeTax).toBe('0.00');
      expect(res.body.kpis.totalInvoiceCount).toBe(0);
      expect(res.body.kpis.targets.achievementAmount).toBe('0.00');
      expect(res.body.charts.targetVsAchievement).toBeNull();
    });
  });
});


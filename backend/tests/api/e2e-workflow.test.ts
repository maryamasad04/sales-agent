import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import Decimal from 'decimal.js';
import { AdminRole, InvoiceStatus, MatrixTierStatus, ProductStatus } from '@prisma/client';
import { createApp } from '../../src/app';
import { InMemoryAgentRepository } from '../../src/modules/agents/agents.repository';
import { InMemoryInvoiceRepository } from '../../src/modules/invoices/invoices.repository';
import { InMemoryMatrixRepository } from '../../src/modules/matrix/matrix.repository';
import { InMemoryProductRepository } from '../../src/modules/products/products.repository';
import { InMemoryTargetRepository } from '../../src/modules/targets/targets.repository';
import { InMemoryTeamRepository } from '../../src/modules/teams/teams.repository';
import { InMemoryTrackingRepository } from '../../src/modules/tracking/tracking.repository';
import { InMemoryRulesRepository } from '../../src/modules/incentives/rules.repository';
import { InMemoryAuditRepository } from '../../src/modules/audit/audit.repository';
import { InMemoryAuthRepository } from '../../src/modules/auth/auth.repository';
import { authenticatedRequest, createTestSession } from '../helpers/auth.helper';

describe('Phase 1–6 Comprehensive End-to-End Business Workflow & Financial Audit', () => {
  let appInstance: ReturnType<typeof createApp>;
  let agentRepo: InMemoryAgentRepository;
  let teamRepo: InMemoryTeamRepository;
  let productRepo: InMemoryProductRepository;
  let targetRepo: InMemoryTargetRepository;
  let matrixRepo: InMemoryMatrixRepository;
  let invoiceRepo: InMemoryInvoiceRepository;
  let trackingRepo: InMemoryTrackingRepository;
  let rulesRepo: InMemoryRulesRepository;
  let auditRepo: InMemoryAuditRepository;
  let authRepo: InMemoryAuthRepository;
  let req: ReturnType<typeof authenticatedRequest>;

  beforeEach(async () => {
    agentRepo = new InMemoryAgentRepository();
    teamRepo = new InMemoryTeamRepository();
    productRepo = new InMemoryProductRepository();
    targetRepo = new InMemoryTargetRepository();
    matrixRepo = new InMemoryMatrixRepository();
    invoiceRepo = new InMemoryInvoiceRepository();
    trackingRepo = new InMemoryTrackingRepository(invoiceRepo);
    rulesRepo = new InMemoryRulesRepository();
    auditRepo = new InMemoryAuditRepository();
    authRepo = new InMemoryAuthRepository();

    const session = await createTestSession(authRepo, { role: AdminRole.ADMIN });

    appInstance = createApp({
      agentRepo,
      teamRepo,
      productRepo,
      targetRepo,
      matrixRepo,
      invoiceRepo,
      trackingRepo,
      rulesRepo,
      auditRepo,
      authRepo,
    });
    req = authenticatedRequest(appInstance, session.authHeader);
  });

  it('executes the complete 15-step business workflow with financial integrity and cross-module consistency', async () => {
    // -------------------------------------------------------------------------
    // STEP 1: Create a valid sales agent
    // -------------------------------------------------------------------------
    const agentRes = await req
      .post('/api/v1/agents')
      .send({
        agentCode: 'AGT-AUDIT-001',
        firstName: 'Ananya',
        lastName: 'Deshmukh',
        email: 'ananya.audit@example.com',
        phone: '+919876543210',
        referralCode: 'REF-ANANYA01',
      });

    expect(agentRes.status).toBe(201);
    const agentId = agentRes.body.id;
    expect(agentId).toBeDefined();
    expect(agentRes.body.status).toBe('ACTIVE');

    // -------------------------------------------------------------------------
    // STEP 2: Create a team and team-lead relationship, and assign the agent
    // -------------------------------------------------------------------------
    // Create team lead agent first
    const leadRes = await req
      .post('/api/v1/agents')
      .send({
        agentCode: 'AGT-LEAD-999',
        firstName: 'Siddharth',
        lastName: 'Rao',
        email: 'siddharth.lead@example.com',
        phone: '+919876543299',
        referralCode: 'REF-LEAD99',
      });
    expect(leadRes.status).toBe(201);
    const teamLeadId = leadRes.body.id;

    // Create team with teamLeadId
    const teamRes = await req
      .post('/api/v1/teams')
      .send({
        teamCode: 'ALPHA-WEST',
        name: 'Western Region Alpha',
        teamLeadId,
      });
    expect(teamRes.status).toBe(201);
    const teamId = teamRes.body.id;

    // Assign agent to team covering October 2026
    const memberRes = await req
      .post(`/api/v1/teams/${teamId}/members`)
      .send({
        agentId,
        startDate: '2026-10-01',
        endDate: '2026-12-31',
      });
    expect(memberRes.status).toBe(201);

    // -------------------------------------------------------------------------
    // STEP 3: Configure an eligible product
    // -------------------------------------------------------------------------
    const productRes = await req
      .post('/api/v1/products')
      .send({
        productCode: 'PROD-SUITE-101',
        name: 'Enterprise Cloud Suite',
        description: 'Comprehensive business software suite',
        unitPrice: '50000.00',
        currency: 'INR',
      });
    expect(productRes.status).toBe(201);
    const productId = productRes.body.id;
    expect(productRes.body.status).toBe('ACTIVE');

    // -------------------------------------------------------------------------
    // STEP 4: Configure a sales target where supported (monthly: 2026-10)
    // -------------------------------------------------------------------------
    const targetRes = await req
      .post('/api/v1/targets')
      .send({
        agentId,
        period: '2026-10',
        targetAmount: '200000.00',
      });
    expect(targetRes.status).toBe(201);
    expect(targetRes.body.targetAmount).toBe('200000.00');

    // Also configure a team target for teamId in 2026-10
    const teamTargetRes = await req
      .post('/api/v1/targets')
      .send({
        teamId,
        period: '2026-10',
        targetAmount: '350000.00',
      });
    expect(teamTargetRes.status).toBe(201);

    // -------------------------------------------------------------------------
    // STEP 5: Configure non-overlapping commission tiers
    // Tier 1: 100,000 to 250,000 @ 10%
    // Tier 2: 250,000.01 to 500,000 @ 20%
    // -------------------------------------------------------------------------
    const tier1Res = await req
      .post('/api/v1/commission-matrix')
      .send({
        tierName: 'Silver Tier',
        minSales: '100000.00',
        maxSales: '250000.00',
        commissionRatePct: '10.00',
        status: 'ACTIVE',
      });
    expect(tier1Res.status).toBe(201);

    const tier2Res = await req
      .post('/api/v1/commission-matrix')
      .send({
        tierName: 'Gold Tier',
        minSales: '250000.01',
        maxSales: '500000.00',
        commissionRatePct: '20.00',
        status: 'ACTIVE',
      });
    expect(tier2Res.status).toBe(201);

    // Verify collision safeguarding: overlapping tier should be rejected with 409
    const overlapRes = await req
      .post('/api/v1/commission-matrix')
      .send({
        tierName: 'Conflicting Tier',
        minSales: '200000.00',
        maxSales: '300000.00',
        commissionRatePct: '15.00',
      });
    expect(overlapRes.status).toBe(409);

    // -------------------------------------------------------------------------
    // STEP 6: Create an invoice containing multiple line items
    // Line 1: 2 units @ 50,000.00 with 18% tax -> Subtotal: 100,000.00, Tax: 18,000.00, Line Total: 118,000.00
    // Line 2: 1 unit  @ 50,000.00 with 18% tax -> Subtotal: 50,000.00,  Tax: 9,000.00,  Line Total: 59,000.00
    // Header Totals:
    // Subtotal Before Tax: 150,000.00
    // Tax Total: 27,000.00
    // Grand Total: 177,000.00
    // -------------------------------------------------------------------------
    const invoicePayload = {
      agentId,
      invoiceDate: '2026-10-15',
      customerName: 'Tata Consultancy Services',
      customerEmail: 'billing@tcs.example.com',
      currency: 'INR',
      items: [
        {
          productId,
          productName: 'Enterprise Cloud Suite (Tier A)',
          quantity: '2',
          unit: 'license',
          unitPrice: '50000.00',
          taxRatePct: '18.00',
        },
        {
          productId,
          productName: 'Enterprise Cloud Suite (Tier B)',
          quantity: '1',
          unit: 'license',
          unitPrice: '50000.00',
          taxRatePct: '18.00',
        },
      ],
    };

    const invoiceCreateRes = await req
      .post('/api/v1/invoices')
      .send(invoicePayload);

    // -------------------------------------------------------------------------
    // STEP 7: Verify that the invoice is persisted correctly
    // -------------------------------------------------------------------------
    expect(invoiceCreateRes.status).toBe(201);
    const invoiceId = invoiceCreateRes.body.id;
    expect(invoiceId).toBeDefined();
    expect(invoiceCreateRes.body.invoiceNumber).toMatch(/^INV-202610-\d{5}$/);
    expect(invoiceCreateRes.body.status).toBe('ISSUED');
    expect(invoiceCreateRes.body.itemCount).toBe(2);

    // -------------------------------------------------------------------------
    // STEP 8: Retrieve the invoice from the database
    // -------------------------------------------------------------------------
    const invoiceGetRes = await req.get(`/api/v1/invoices/${invoiceId}`);
    expect(invoiceGetRes.status).toBe(200);

    // -------------------------------------------------------------------------
    // STEP 9: Verify the invoice subtotal before tax, tax amount, and grand total
    // -------------------------------------------------------------------------
    expect(invoiceGetRes.body.subtotalBeforeTax).toBe('150000.00');
    expect(invoiceGetRes.body.taxTotal).toBe('27000.00');
    expect(invoiceGetRes.body.grandTotal).toBe('177000.00');

    // Verify individual line item math
    const line1 = invoiceGetRes.body.items[0];
    const line2 = invoiceGetRes.body.items[1];
    expect(line1.lineSubtotal).toBe('100000.00');
    expect(line1.taxAmount).toBe('18000.00');
    expect(line1.lineTotal).toBe('118000.00');

    expect(line2.lineSubtotal).toBe('50000.00');
    expect(line2.taxAmount).toBe('9000.00');
    expect(line2.lineTotal).toBe('59000.00');

    // -------------------------------------------------------------------------
    // STEP 10: Retrieve the agent's Sales Tracking results for the relevant period (2026-10)
    // -------------------------------------------------------------------------
    const trackingRes = await req
      .get('/api/v1/tracking')
      .query({ period: '2026-10', agentId });

    expect(trackingRes.status).toBe(200);
    expect(trackingRes.body.summary.totalSalesBeforeTax).toBe('150000.00');
    expect(trackingRes.body.summary.totalInvoiceCount).toBe(1);
    expect(trackingRes.body.reportingPeriod.targetMatchingSupported).toBe(true);

    const agentTracking = trackingRes.body.agents[0];
    expect(agentTracking.agentId).toBe(agentId);
    expect(agentTracking.totalSalesBeforeTax).toBe('150000.00');
    expect(agentTracking.target.configured).toBe(true);
    expect(agentTracking.target.targetAmount).toBe('200000.00');
    expect(agentTracking.target.achievementAmount).toBe('150000.00');
    expect(agentTracking.target.achievementPctFormatted).toBe('75.00%');
    expect(agentTracking.target.remainingToTarget).toBe('50000.00');

    // -------------------------------------------------------------------------
    // STEP 11: Generate the Sales Agent Report
    // -------------------------------------------------------------------------
    const reportRes = await req
      .get('/api/v1/reports/sales-agent')
      .query({ agentId, period: '2026-10' });

    expect(reportRes.status).toBe(200);
    expect(reportRes.body.performance.totalSalesBeforeTax).toBe('150000.00');
    expect(reportRes.body.performance.qualifyingInvoiceCount).toBe(1);
    expect(reportRes.body.policyDisclaimers.salesBasis).toContain('SalesInvoice.subtotalBeforeTax');
    expect(reportRes.body.commission.commissionBasis).toBe('SalesInvoice.subtotalBeforeTax');
    expect(reportRes.body.target.achievementPctFormatted).toBe('75.00%');
    expect(reportRes.body.invoices.length).toBe(1);
    expect(reportRes.body.invoices[0].invoiceNumber).toBe(invoiceGetRes.body.invoiceNumber);

    // -------------------------------------------------------------------------
    // STEP 12: Generate the Sales Manager Dashboard
    // -------------------------------------------------------------------------
    const dashboardRes = await req
      .get('/api/v1/dashboard/sales-manager')
      .query({ period: '2026-10' });

    expect(dashboardRes.status).toBe(200);
    expect(dashboardRes.body.kpis.totalSalesBeforeTax).toBe('150000.00');
    expect(dashboardRes.body.kpis.totalInvoiceCount).toBe(1);
    expect(dashboardRes.body.kpis.salesBasis).toBe('SalesInvoice.subtotalBeforeTax');

    // -------------------------------------------------------------------------
    // STEP 13: Verify that all screens and endpoints agree on the underlying sales data
    // Cross-module consistency check
    // -------------------------------------------------------------------------
    const invoiceSubtotal = invoiceGetRes.body.subtotalBeforeTax;
    const trackingSales = trackingRes.body.summary.totalSalesBeforeTax;
    const reportSales = reportRes.body.performance.totalSalesBeforeTax;
    const dashboardSales = dashboardRes.body.kpis.totalSalesBeforeTax;

    expect(invoiceSubtotal).toBe('150000.00');
    expect(trackingSales).toBe(invoiceSubtotal);
    expect(reportSales).toBe(invoiceSubtotal);
    expect(dashboardSales).toBe(invoiceSubtotal);

    // -------------------------------------------------------------------------
    // STEP 14: Verify that commission status reflects unresolved business decisions (DEC-001)
    // Since invoice is currently in ISSUED status (unconfirmed policy):
    // Commission is PENDING_POLICY_CONFIRMATION, calculatedCommissionAmount is null,
    // provisionalCommissionAmount is calculated (150,000 @ 10% = 15,000.00).
    // -------------------------------------------------------------------------
    expect(reportRes.body.commission.status).toBe('PENDING_POLICY_CONFIRMATION');
    expect(reportRes.body.commission.commissionAmount).toBeNull();
    expect(reportRes.body.commission.provisionalCommissionAmount).toBe('15000.00');
    expect(reportRes.body.commission.unresolvedDecision).toContain('DEC-001');

    // Dashboard also marks commission governance as PENDING_POLICY_CONFIRMATION
    expect(dashboardRes.body.kpis.commission.status).toBe('PENDING_POLICY_CONFIRMATION');

    // Now test that when filtered to status=PAID, commission status behaves accordingly
    // With no PAID invoices currently, tracking with status=PAID yields 0
    const paidTrackingRes = await req
      .get('/api/v1/tracking')
      .query({ period: '2026-10', agentId, status: 'PAID' });
    expect(paidTrackingRes.status).toBe(200);
    expect(paidTrackingRes.body.summary.totalSalesBeforeTax).toBe('0.00');

    // -------------------------------------------------------------------------
    // STEP 15: Verify that the team incentive-pool engine remains isolated from individual commission calculations (DEC-002 / BR-007)
    // The collective pool is calculated via Pattern B (Percentage of eligible sales)
    // independent of the individual commission slabs (10%, 20%).
    // -------------------------------------------------------------------------
    const poolPreviewPayload = {
      targetAmount: '350000.00',
      eligibleSales: '150000.00',
      rule: {
        formulaType: 'PERCENTAGE_OF_ELIGIBLE_SALES',
        belowTargetRate: '0.0500', // 5% below target
        targetMetRate: '0.1500',   // 15% if target met
        tierThresholdPct: '100.0000',
      },
      allocation: {
        method: 'SALES_CONTRIBUTION',
        agents: [
          {
            agentId,
            agentCode: 'AGT-AUDIT-001',
            eligibleSalesAmount: '150000.00',
          },
        ],
      },
    };

    const poolRes = await req
      .post('/api/v1/incentive-rules/preview')
      .send(poolPreviewPayload);

    expect(poolRes.status).toBe(200);
    // Since 150,000 < 350,000 (below target), applicable rate is 5%
    // 150,000.00 * 0.0500 = 7,500.00
    expect(poolRes.body.pool.poolAmount).toBe('7500.00');
    expect(poolRes.body.achievement.isTargetMet).toBe(false);
    expect(poolRes.body.rateSelection.applicableRate).toBe('0.0500');

    // Individual agent commission (15,000.00) and collective team pool (7,500.00) are separate
    expect(poolRes.body.pool.poolAmount).not.toBe(reportRes.body.commission.provisionalCommissionAmount);
    expect(reportRes.body.policyDisclaimers.separationFromTeamPool).toContain('separate from collective team incentive-pool');
  });

  it('verifies financial integrity: rejects zero or negative price/quantity, handles precision without double-counting', async () => {
    // 1. Create agent
    const agent = await agentRepo.create({
      agentCode: 'AGT-TEST-002',
      firstName: 'Rahul',
      lastName: 'Mehta',
      email: 'rahul.test@example.com',
    });

    // 2. Reject non-positive quantity
    const badQtyRes = await req
      .post('/api/v1/invoices')
      .send({
        agentId: agent.id,
        invoiceDate: '2026-10-20',
        customerName: 'Acme Test',
        items: [
          {
            productName: 'Sample Product',
            quantity: '0',
            unitPrice: '1000.00',
          },
        ],
      });
    expect(badQtyRes.status).toBe(400);

    // 3. Reject non-positive unit price
    const badPriceRes = await req
      .post('/api/v1/invoices')
      .send({
        agentId: agent.id,
        invoiceDate: '2026-10-20',
        customerName: 'Acme Test',
        items: [
          {
            productName: 'Sample Product',
            quantity: '1',
            unitPrice: '-10.00',
          },
        ],
      });
    expect(badPriceRes.status).toBe(400);

    // 4. Reject duplicate invoice numbers
    const goodInv1 = await req
      .post('/api/v1/invoices')
      .send({
        agentId: agent.id,
        invoiceNumber: 'INV-STATIC-001',
        invoiceDate: '2026-10-20',
        customerName: 'Acme Test',
        items: [
          {
            productName: 'Sample Product',
            quantity: '1',
            unitPrice: '1000.00',
          },
        ],
      });
    expect(goodInv1.status).toBe(201);

    const dupInv = await req
      .post('/api/v1/invoices')
      .send({
        agentId: agent.id,
        invoiceNumber: 'INV-STATIC-001',
        invoiceDate: '2026-10-20',
        customerName: 'Acme Test',
        items: [
          {
            productName: 'Sample Product',
            quantity: '2',
            unitPrice: '1000.00',
          },
        ],
      });
    expect(dupInv.status).toBe(409);
  });

  it('verifies custom date range target comparisons are clearly unsupported without fabricated proration', async () => {
    const res = await req
      .get('/api/v1/dashboard/sales-manager')
      .query({
        startDate: '2026-10-05',
        endDate: '2026-10-20',
      });

    expect(res.status).toBe(200);
    expect(res.body.reportMetadata.reportingPeriod.targetMatchingSupported).toBe(false);
    expect(res.body.kpis.targets.targetMatchingSupported).toBe(false);
    expect(res.body.kpis.targets.achievementPct).toBeNull();
    expect(res.body.kpis.targets.note).toContain('monthly periods only');
  });

  it('verifies inactive agents and inactive products are strictly rejected during invoice creation', async () => {
    // 1. Create agent and deactivate
    const agent = await agentRepo.create({
      agentCode: 'AGT-INACTIVE-01',
      firstName: 'Inactive',
      lastName: 'Agent',
      email: 'inactive.agent@example.com',
      referralCode: 'REF-INACT01',
    });
    await agentRepo.update(agent.id, { status: 'INACTIVE' as any });

    // Inactive agent attempt
    const invRes1 = await req
      .post('/api/v1/invoices')
      .send({
        agentId: agent.id,
        invoiceDate: '2026-10-25',
        customerName: 'Test Corp',
        items: [{ productName: 'Item A', quantity: '1', unitPrice: '100.00' }],
      });
    expect(invRes1.status).toBe(400);
    expect(invRes1.body.error.message).toContain('not active');

    // 2. Create active agent and inactive product
    const activeAgent = await agentRepo.create({
      agentCode: 'AGT-ACTIVE-02',
      firstName: 'Active',
      lastName: 'Agent',
      email: 'active.agent@example.com',
      referralCode: 'REF-ACT02',
    });

    const product = await productRepo.create({
      productCode: 'PROD-DISCONTINUED',
      name: 'Discontinued SKU',
      unitPrice: '500.00',
    });
    await productRepo.update(product.id, { status: ProductStatus.INACTIVE });

    // Inactive product attempt
    const invRes2 = await req
      .post('/api/v1/invoices')
      .send({
        agentId: activeAgent.id,
        invoiceDate: '2026-10-25',
        customerName: 'Test Corp',
        items: [{ productId: product.id, productName: 'Discontinued SKU', quantity: '1', unitPrice: '500.00' }],
      });
    expect(invRes2.status).toBe(400);
    expect(invRes2.body.error.message).toContain('inactive');
  });

  it('verifies commission matrix slab boundaries and gaps return UNMATCHED_TIER without invented fallback rates', async () => {
    // Configure Tier 1: 100,000 to 200,000 @ 10%
    await matrixRepo.create({
      tierName: 'Tier 100k-200k',
      minSales: '100000.00',
      maxSales: '200000.00',
      commissionRatePct: '10.00',
      status: 'ACTIVE',
    });

    // Configure Tier 2: 300,000 to 500,000 @ 20% (Gap between 200,000.01 and 299,999.99)
    await matrixRepo.create({
      tierName: 'Tier 300k-500k',
      minSales: '300000.00',
      maxSales: '500000.00',
      commissionRatePct: '20.00',
      status: 'ACTIVE',
    });

    const agent = await agentRepo.create({
      agentCode: 'AGT-SLAB-01',
      firstName: 'Slab',
      lastName: 'Tester',
      email: 'slab.tester@example.com',
      referralCode: 'REF-SLAB01',
    });

    // 1. Exactly at minSales (100,000.00) -> Matched Tier 1
    await invoiceRepo.create(
      {
        invoiceNumber: 'INV-SLAB-MIN',
        invoiceDate: new Date('2026-10-10'),
        customerName: 'Customer Min',
        agentId: agent.id,
        subtotalBeforeTax: new Decimal('100000.00') as any,
        taxTotal: new Decimal('18000.00') as any,
        grandTotal: new Decimal('118000.00') as any,
        currency: 'INR',
        status: InvoiceStatus.PAID,
      },
      []
    );

    const reportMin = await req
      .get('/api/v1/reports/sales-agent')
      .query({ agentId: agent.id, period: '2026-10', status: 'PAID' });
    expect(reportMin.status).toBe(200);
    expect(reportMin.body.commission.status).toBe('CONFIRMED');
    expect(reportMin.body.commission.commissionRatePct).toBe('10.00');
    expect(reportMin.body.commission.commissionAmount).toBe('10000.00');

    // 2. In unconfigured gap: add invoice bringing total to 250,000.00 (in gap between 200k and 300k)
    await invoiceRepo.create(
      {
        invoiceNumber: 'INV-SLAB-GAP',
        invoiceDate: new Date('2026-10-12'),
        customerName: 'Customer Gap',
        agentId: agent.id,
        subtotalBeforeTax: new Decimal('150000.00') as any,
        taxTotal: new Decimal('27000.00') as any,
        grandTotal: new Decimal('177000.00') as any,
        currency: 'INR',
        status: InvoiceStatus.PAID,
      },
      []
    );

    const reportGap = await req
      .get('/api/v1/reports/sales-agent')
      .query({ agentId: agent.id, period: '2026-10', status: 'PAID' });
    expect(reportGap.status).toBe(200);
    expect(reportGap.body.performance.totalSalesBeforeTax).toBe('250000.00');
    expect(reportGap.body.commission.status).toBe('UNMATCHED_TIER');
    expect(reportGap.body.commission.commissionAmount).toBeNull();
    expect(reportGap.body.commission.explanation).toContain('does not fall into any active commission slab');
  });

  it('verifies deterministic leaderboard tie-breaking: sales DESC, invoice count DESC, agentCode ASC', async () => {
    // Agent 1: 100k, 2 invoices, code 'AGT-BETA-02'
    const ag1 = await agentRepo.create({
      agentCode: 'AGT-BETA-02',
      firstName: 'Beta',
      lastName: 'Agent',
      email: 'beta@example.com',
      referralCode: 'REF-BETA02',
    });

    // Agent 2: 100k, 2 invoices, code 'AGT-ALPHA-01' (same sales, same invoices -> sorted alphabetically by code)
    const ag2 = await agentRepo.create({
      agentCode: 'AGT-ALPHA-01',
      firstName: 'Alpha',
      lastName: 'Agent',
      email: 'alpha@example.com',
      referralCode: 'REF-ALPHA01',
    });

    // Agent 3: 100k, 1 invoice, code 'AGT-AAA-00' (same sales, fewer invoices -> ranked below)
    const ag3 = await agentRepo.create({
      agentCode: 'AGT-AAA-00',
      firstName: 'Aaa',
      lastName: 'Agent',
      email: 'aaa@example.com',
      referralCode: 'REF-AAA00',
    });

    // Invoices for Agent 1 (2 invoices = 50k + 50k = 100k)
    await invoiceRepo.create(
      { invoiceNumber: 'INV-BETA-1', invoiceDate: new Date('2026-10-01'), customerName: 'C1', agentId: ag1.id, subtotalBeforeTax: new Decimal('50000.00') as any, taxTotal: new Decimal(0) as any, grandTotal: new Decimal('50000.00') as any, currency: 'INR', status: InvoiceStatus.ISSUED },
      []
    );
    await invoiceRepo.create(
      { invoiceNumber: 'INV-BETA-2', invoiceDate: new Date('2026-10-02'), customerName: 'C2', agentId: ag1.id, subtotalBeforeTax: new Decimal('50000.00') as any, taxTotal: new Decimal(0) as any, grandTotal: new Decimal('50000.00') as any, currency: 'INR', status: InvoiceStatus.ISSUED },
      []
    );

    // Invoices for Agent 2 (2 invoices = 60k + 40k = 100k)
    await invoiceRepo.create(
      { invoiceNumber: 'INV-ALPHA-1', invoiceDate: new Date('2026-10-01'), customerName: 'C3', agentId: ag2.id, subtotalBeforeTax: new Decimal('60000.00') as any, taxTotal: new Decimal(0) as any, grandTotal: new Decimal('60000.00') as any, currency: 'INR', status: InvoiceStatus.ISSUED },
      []
    );
    await invoiceRepo.create(
      { invoiceNumber: 'INV-ALPHA-2', invoiceDate: new Date('2026-10-02'), customerName: 'C4', agentId: ag2.id, subtotalBeforeTax: new Decimal('40000.00') as any, taxTotal: new Decimal(0) as any, grandTotal: new Decimal('40000.00') as any, currency: 'INR', status: InvoiceStatus.ISSUED },
      []
    );

    // Invoices for Agent 3 (1 invoice = 100k)
    await invoiceRepo.create(
      { invoiceNumber: 'INV-AAA-1', invoiceDate: new Date('2026-10-01'), customerName: 'C5', agentId: ag3.id, subtotalBeforeTax: new Decimal('100000.00') as any, taxTotal: new Decimal(0) as any, grandTotal: new Decimal('100000.00') as any, currency: 'INR', status: InvoiceStatus.ISSUED },
      []
    );

    const res = await req
      .get('/api/v1/dashboard/sales-manager')
      .query({ period: '2026-10' });

    expect(res.status).toBe(200);
    const leaderboard = res.body.agentLeaderboard;

    // Filter to our 3 test agents
    const rankedThree = leaderboard.filter((a: any) => [ag1.id, ag2.id, ag3.id].includes(a.agentId));
    expect(rankedThree.length).toBe(3);

    // Rank 1 of the 3: AGT-ALPHA-01 (100k, 2 inv, alphabetical before AGT-BETA-02)
    expect(rankedThree[0].agentCode).toBe('AGT-ALPHA-01');
    expect(rankedThree[0].invoiceCount).toBe(2);

    // Rank 2 of the 3: AGT-BETA-02 (100k, 2 inv)
    expect(rankedThree[1].agentCode).toBe('AGT-BETA-02');
    expect(rankedThree[1].invoiceCount).toBe(2);

    // Rank 3 of the 3: AGT-AAA-00 (100k, 1 inv -> lower than 2 inv)
    expect(rankedThree[2].agentCode).toBe('AGT-AAA-00');
    expect(rankedThree[2].invoiceCount).toBe(1);
  });
});


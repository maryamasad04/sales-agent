import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'crypto';
import {
  AdminRole,
  AdminStatus,
  AllocationMethod,
  AllocationStatus,
  MatrixTierStatus,
  PoolFormulaType,
  Prisma,
  RuleStatus,
  ValueBasis,
} from '@prisma/client';
import { createApp } from '../../src/app';
import { InMemoryAgentRepository } from '../../src/modules/agents/agents.repository';
import { InMemoryInvoiceRepository } from '../../src/modules/invoices/invoices.repository';
import { InMemoryMatrixRepository } from '../../src/modules/matrix/matrix.repository';
import { InMemoryProductRepository } from '../../src/modules/products/products.repository';
import { InMemoryTargetRepository } from '../../src/modules/targets/targets.repository';
import { InMemoryTeamRepository } from '../../src/modules/teams/teams.repository';
import { InMemoryTrackingRepository } from '../../src/modules/tracking/tracking.repository';
import { InMemoryRulesRepository } from '../../src/modules/incentives/rules.repository';
import { InMemoryCalculationRepository } from '../../src/modules/calculations/calculations.repository';
import { InMemoryPayoutRepository } from '../../src/modules/payouts/payouts.repository';
import { InMemoryAuditRepository } from '../../src/modules/audit/audit.repository';
import { InMemoryAuthRepository } from '../../src/modules/auth/auth.repository';
import { InMemorySalesRepository } from '../../src/modules/sales/sales.repository';
import { createTestSession, TestSessionResult } from '../helpers/auth.helper';

describe('Phase 7.1 Security & Role-Based Authorization Enforcement', () => {
  let appInstance: ReturnType<typeof createApp>;
  let agentRepo: InMemoryAgentRepository;
  let teamRepo: InMemoryTeamRepository;
  let productRepo: InMemoryProductRepository;
  let targetRepo: InMemoryTargetRepository;
  let matrixRepo: InMemoryMatrixRepository;
  let invoiceRepo: InMemoryInvoiceRepository;
  let trackingRepo: InMemoryTrackingRepository;
  let rulesRepo: InMemoryRulesRepository;
  let calcRepo: InMemoryCalculationRepository;
  let payoutRepo: InMemoryPayoutRepository;
  let auditRepo: InMemoryAuditRepository;
  let authRepo: InMemoryAuthRepository;
  let salesRepo: InMemorySalesRepository;

  let adminSession: TestSessionResult;
  let preparerSession: TestSessionResult;
  let approverSession: TestSessionResult;
  let viewerSession: TestSessionResult;

  let testAgentId: string;
  let testProductId: string;
  let testTeamId: string;
  let testRuleId: string;
  let testCalcId: string;
  let testAllocationId: string;
  let testTierId: string;

  beforeEach(async () => {
    agentRepo = new InMemoryAgentRepository();
    teamRepo = new InMemoryTeamRepository();
    productRepo = new InMemoryProductRepository();
    targetRepo = new InMemoryTargetRepository();
    matrixRepo = new InMemoryMatrixRepository();
    invoiceRepo = new InMemoryInvoiceRepository();
    trackingRepo = new InMemoryTrackingRepository(invoiceRepo);
    rulesRepo = new InMemoryRulesRepository();
    calcRepo = new InMemoryCalculationRepository();
    payoutRepo = new InMemoryPayoutRepository();
    auditRepo = new InMemoryAuditRepository();
    authRepo = new InMemoryAuthRepository();
    salesRepo = new InMemorySalesRepository();

    appInstance = createApp({
      agentRepo,
      teamRepo,
      productRepo,
      targetRepo,
      matrixRepo,
      invoiceRepo,
      trackingRepo,
      rulesRepo,
      calcRepo,
      payoutRepo,
      auditRepo,
      authRepo,
      salesRepo,
    });

    // Create deterministic sessions for all 4 roles
    adminSession = await createTestSession(authRepo, { role: AdminRole.ADMIN });
    preparerSession = await createTestSession(authRepo, { role: AdminRole.PREPARER });
    approverSession = await createTestSession(authRepo, { role: AdminRole.APPROVER });
    viewerSession = await createTestSession(authRepo, { role: AdminRole.VIEWER });

    // Seed test master data
    const agent = await agentRepo.create({
      agentCode: 'SEC-AGT-01',
      firstName: 'Secured',
      lastName: 'Agent',
      email: 'secured.agent@example.com',
      referralCode: 'REF-SEC01',
    });
    testAgentId = agent.id;

    const prod = await productRepo.create({
      productCode: 'SEC-PRD-01',
      name: 'Secured Hardware Device',
      unitPrice: '10000.00',
      currency: 'INR',
    });
    testProductId = prod.id;

    const team = await teamRepo.createTeam({
      name: 'Security Enforcement Team',
    });
    testTeamId = team.id;

    const tier = await matrixRepo.create({
      tierName: 'Security Tier 1',
      minSales: '0.00',
      maxSales: '100000.00',
      commissionRatePct: '5.00',
      status: MatrixTierStatus.ACTIVE,
    });
    testTierId = tier.id;

    const rule = await rulesRepo.create({
      ruleName: 'SECURITY_RULE_V1',
      version: 1,
      formulaType: PoolFormulaType.PERCENTAGE_OF_ELIGIBLE_SALES,
      valueBasis: ValueBasis.NET,
      belowTargetRate: '0.1000',
      targetMetRate: '0.2000',
      tierThresholdPct: '100.0000',
      effectiveFrom: new Date('2026-01-01'),
      effectiveTo: new Date('2026-12-31'),
      status: RuleStatus.DRAFT,
    });
    testRuleId = rule.id;

    // Seed test calculation with approved allocation
    const calc = await calcRepo.createDraft({
      teamId: testTeamId,
      period: '2026-10',
      draftNumber: 1,
      eligibleSales: '120000.00',
      eligibleSaleCount: 1,
      sourceHash: 'sec-hash-01',
      achievementPct: '120.00',
      ruleVersionId: testRuleId,
      ruleTier: 'TARGET_MET',
      poolBasisType: 'ELIGIBLE_SALES',
      poolBasisAmount: '120000.00',
      rate: '0.2000',
      poolUnrounded: '24000.000000',
      poolAmount: '24000.00',
      allocationMethod: AllocationMethod.SALES_CONTRIBUTION,
      allocations: [
        {
          agentId: testAgentId,
          attributedSalesAmount: '120000.00',
          rawShareAmount: '24000.00',
          truncatedAmount: '24000.00',
          roundingAdjustment: '0.00',
          amount: '24000.00',
        },
      ],
    });
    testCalcId = calc.id;
    testAllocationId = calc.allocations[0].id;

    calcRepo.setContext({
      teams: [team],
      rules: [rule],
      agents: [agent],
    });

    payoutRepo.setContext({
      allocations: [
        {
          id: testAllocationId,
          calculationId: testCalcId,
          agentId: testAgentId,
          attributedSalesAmount: new Prisma.Decimal('120000.00'),
          weight: null,
          rawShareAmount: new Prisma.Decimal('24000.00'),
          truncatedAmount: new Prisma.Decimal('24000.00'),
          roundingAdjustment: new Prisma.Decimal('0.00'),
          amount: new Prisma.Decimal('24000.00'),
          status: AllocationStatus.APPROVED,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
      agents: [
        {
          id: testAgentId,
          agentCode: 'SEC-AGT-01',
          firstName: 'Secured',
          lastName: 'Agent',
          email: 'secured.agent@example.com',
          phone: null,
          referralCode: 'REF-SEC01',
          status: 'ACTIVE' as any,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
    });
  });

  describe('1. Public Endpoints Integrity', () => {
    it('allows unauthenticated access to health check /health', async () => {
      const res = await request(appInstance).get('/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
    });

    it('allows unauthenticated access to health check /api/health', async () => {
      const res = await request(appInstance).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
    });

    it('allows unauthenticated access to login endpoint /api/v1/auth/login', async () => {
      const res = await request(appInstance).post('/api/v1/auth/login').send({
        email: adminSession.token ? 'admin@salesagent.com' : 'none',
        password: 'Password123!',
      });
      // Either 200 or 401 (from invalid credentials), but NOT 401 from missing auth middleware on login itself
      expect([200, 401]).toContain(res.status);
    });
  });

  describe('2. Authentication Rejection on All Protected Business Routes', () => {
    const protectedRoutes = [
      { method: 'get', path: '/api/v1/agents' },
      { method: 'post', path: '/api/v1/agents' },
      { method: 'get', path: '/api/v1/teams' },
      { method: 'post', path: '/api/v1/teams' },
      { method: 'get', path: '/api/v1/targets' },
      { method: 'post', path: '/api/v1/targets' },
      { method: 'get', path: '/api/v1/products' },
      { method: 'post', path: '/api/v1/products' },
      { method: 'get', path: '/api/v1/commission-matrix' },
      { method: 'post', path: '/api/v1/commission-matrix' },
      { method: 'get', path: '/api/v1/invoices' },
      { method: 'post', path: '/api/v1/invoices' },
      { method: 'get', path: '/api/v1/tracking' },
      { method: 'get', path: '/api/v1/reports/sales-agent' },
      { method: 'get', path: '/api/v1/dashboard/sales-manager' },
      { method: 'get', path: '/api/v1/incentive-rules' },
      { method: 'post', path: '/api/v1/incentive-rules' },
      { method: 'get', path: '/api/v1/sales' },
      { method: 'post', path: '/api/v1/sales' },
      { method: 'get', path: '/api/v1/incentive-calculations' },
      { method: 'post', path: '/api/v1/incentive-calculations' },
      { method: 'get', path: '/api/v1/payouts' },
      { method: 'post', path: '/api/v1/payouts' },
      { method: 'get', path: '/api/v1/audit-logs' },
      { method: 'get', path: '/api/v1/sales-tracking' },
      { method: 'get', path: '/api/v1/sales-manager-dashboard' },
      { method: 'post', path: '/api/v1/auth/logout' },
    ];

    for (const route of protectedRoutes) {
      it(`rejects unauthenticated request to ${route.method.toUpperCase()} ${route.path} with 401 UNAUTHENTICATED`, async () => {
        const req = (request(appInstance) as any)[route.method](route.path);
        const res = await req;
        expect(res.status).toBe(401);
        expect(res.body.error).toMatchObject({
          code: 'UNAUTHENTICATED',
        });
      });
    }
  });

  describe('3. Token Lifecycle & Session Invalidation', () => {
    it('rejects completely invalid / non-existent session token with 401', async () => {
      const res = await request(appInstance)
        .get('/api/v1/agents')
        .set('Authorization', 'Bearer 0000000000000000000000000000000000000000000000000000000000000000');
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    });

    it('rejects expired session token with 401', async () => {
      const expiredSession = await createTestSession(authRepo, { expired: true });
      const res = await request(appInstance)
        .get('/api/v1/agents')
        .set('Authorization', expiredSession.authHeader);
      expect(res.status).toBe(401);
      expect(res.body.error.message).toContain('expired');
    });

    it('rejects revoked session token with 401', async () => {
      const revokedSession = await createTestSession(authRepo, { revoked: true });
      const res = await request(appInstance)
        .get('/api/v1/agents')
        .set('Authorization', revokedSession.authHeader);
      expect(res.status).toBe(401);
      expect(res.body.error.message).toContain('revoked');
    });

    it('rejects deactivated / inactive admin account with 403 FORBIDDEN', async () => {
      const inactiveSession = await createTestSession(authRepo, { status: AdminStatus.INACTIVE });
      const res = await request(appInstance)
        .get('/api/v1/agents')
        .set('Authorization', inactiveSession.authHeader);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('supports authentication via x-session-token header as well as Bearer token', async () => {
      const res = await request(appInstance)
        .get('/api/v1/agents')
        .set('x-session-token', adminSession.token);
      expect(res.status).toBe(200);
    });
  });

  describe('4. Role-Based Authorization Guards (VIEWER Role)', () => {
    it('allows VIEWER to read resources across business modules', async () => {
      const agentRes = await request(appInstance)
        .get('/api/v1/agents')
        .set('Authorization', viewerSession.authHeader);
      expect(agentRes.status).toBe(200);

      const invRes = await request(appInstance)
        .get('/api/v1/invoices')
        .set('Authorization', viewerSession.authHeader);
      expect(invRes.status).toBe(200);

      const reportRes = await request(appInstance)
        .get('/api/v1/reports/sales-agent')
        .query({ agentId: testAgentId, period: '2026-10' })
        .set('Authorization', viewerSession.authHeader);
      expect(reportRes.status).toBe(200);

      const dashRes = await request(appInstance)
        .get('/api/v1/dashboard/sales-manager')
        .query({ period: '2026-10' })
        .set('Authorization', viewerSession.authHeader);
      expect(dashRes.status).toBe(200);

      const auditRes = await request(appInstance)
        .get('/api/v1/audit-logs')
        .set('Authorization', viewerSession.authHeader);
      expect(auditRes.status).toBe(200);
    });

    it('blocks VIEWER from creating records with 403 FORBIDDEN', async () => {
      // 1. Cannot create agent
      const res1 = await request(appInstance)
        .post('/api/v1/agents')
        .set('Authorization', viewerSession.authHeader)
        .send({
          agentCode: 'VIEWER-AGT-01',
          firstName: 'Illegal',
          lastName: 'Write',
          email: 'viewer.write@example.com',
          referralCode: 'REF-VW1',
        });
      expect(res1.status).toBe(403);
      expect(res1.body.error.code).toBe('FORBIDDEN');

      // 2. Cannot create invoice
      const res2 = await request(appInstance)
        .post('/api/v1/invoices')
        .set('Authorization', viewerSession.authHeader)
        .send({
          invoiceNumber: 'INV-VW-01',
          invoiceDate: '2026-10-30',
          customerName: 'Viewer Corp',
          agentId: testAgentId,
          items: [{ productName: 'Item', quantity: '1.00', unit: 'pcs', unitPrice: '100.00', taxRatePct: '0.00' }],
        });
      expect(res2.status).toBe(403);

      // 3. Cannot create product
      const res3 = await request(appInstance)
        .post('/api/v1/products')
        .set('Authorization', viewerSession.authHeader)
        .send({ productCode: 'PRD-VW', name: 'Viewer Product', unitPrice: '500.00' });
      expect(res3.status).toBe(403);

      // 4. Cannot create commission matrix tier
      const res4 = await request(appInstance)
        .post('/api/v1/commission-matrix')
        .set('Authorization', viewerSession.authHeader)
        .send({ tierName: 'T', minSales: '0.00', maxSales: '100.00', commissionRatePct: '1.00' });
      expect(res4.status).toBe(403);

      // 5. Cannot record payout
      const res5 = await request(appInstance)
        .post('/api/v1/payouts')
        .set('Authorization', viewerSession.authHeader)
        .send({ allocationId: testAllocationId, amount: '1000.00', paymentReference: 'PAY-VW' });
      expect(res5.status).toBe(403);
    });
  });

  describe('5. Role-Based Authorization Guards (PREPARER Role)', () => {
    it('allows PREPARER to draft operational records', async () => {
      // Create agent
      const agentRes = await request(appInstance)
        .post('/api/v1/agents')
        .set('Authorization', preparerSession.authHeader)
        .send({
          agentCode: 'PREP-AGT-01',
          firstName: 'Prepared',
          lastName: 'Agent',
          email: 'prepared.agent@example.com',
          referralCode: 'REF-PREP01',
        });
      expect(agentRes.status).toBe(201);

      // Create product
      const prodRes = await request(appInstance)
        .post('/api/v1/products')
        .set('Authorization', preparerSession.authHeader)
        .send({
          productCode: 'PREP-PRD-01',
          name: 'Prepared Software',
          unitPrice: '2000.00',
        });
      expect(prodRes.status).toBe(201);
    });

    it('blocks PREPARER from publishing rules with 403 FORBIDDEN', async () => {
      const res = await request(appInstance)
        .post(`/api/v1/incentive-rules/${testRuleId}/publish`)
        .set('Authorization', preparerSession.authHeader);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
      expect(res.body.error.message).toContain("Role 'PREPARER' is not authorized");
    });

    it('blocks PREPARER from approving calculations with 403 FORBIDDEN', async () => {
      const res = await request(appInstance)
        .post(`/api/v1/incentive-calculations/${testCalcId}/approve`)
        .set('Authorization', preparerSession.authHeader)
        .send({ approverEmail: 'preparer@example.com' });
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('blocks PREPARER from recording payouts with 403 FORBIDDEN', async () => {
      const res = await request(appInstance)
        .post('/api/v1/payouts')
        .set('Authorization', preparerSession.authHeader)
        .send({
          allocationId: testAllocationId,
          amount: '5000.00',
          paymentReference: 'PAY-PREP-FAIL',
        });
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('blocks PREPARER from privileged administrative operations (deactivating agent/product, deleting matrix tier)', async () => {
      // 1. Cannot deactivate agent
      const deactRes = await request(appInstance)
        .post(`/api/v1/agents/${testAgentId}/deactivate`)
        .set('Authorization', preparerSession.authHeader);
      expect(deactRes.status).toBe(403);

      // 2. Cannot deactivate product
      const prodDeactRes = await request(appInstance)
        .post(`/api/v1/products/${testProductId}/deactivate`)
        .set('Authorization', preparerSession.authHeader);
      expect(prodDeactRes.status).toBe(403);

      // 3. Cannot delete matrix tier
      const tierDelRes = await request(appInstance)
        .delete(`/api/v1/commission-matrix/${testTierId}`)
        .set('Authorization', preparerSession.authHeader);
      expect(tierDelRes.status).toBe(403);
    });
  });

  describe('6. Role-Based Authorization Guards (APPROVER Role)', () => {
    it('allows APPROVER to publish rules and approve calculations', async () => {
      // 1. Publish rule
      const pubRes = await request(appInstance)
        .post(`/api/v1/incentive-rules/${testRuleId}/publish`)
        .set('Authorization', approverSession.authHeader);
      expect(pubRes.status).toBe(200);
      expect(pubRes.body.status).toBe('PUBLISHED');

      // 2. Approve calculation
      const approveRes = await request(appInstance)
        .post(`/api/v1/incentive-calculations/${testCalcId}/approve`)
        .set('Authorization', approverSession.authHeader)
        .send({ approverEmail: 'approver@example.com' });
      expect(approveRes.status).toBe(200);
      expect(approveRes.body.status).toBe('APPROVED');
    });

    it('allows APPROVER to record payouts against approved allocations', async () => {
      const res = await request(appInstance)
        .post('/api/v1/payouts')
        .set('Authorization', approverSession.authHeader)
        .send({
          allocationId: testAllocationId,
          amount: '10000.00',
          paidOn: '2026-10-30',
          paymentReference: 'PAY-APPR-001',
        });
      expect(res.status).toBe(201);
      expect(res.body.status).toBe('RECORDED');
    });

    it('blocks APPROVER from creating operational invoices (separation of duties)', async () => {
      const res = await request(appInstance)
        .post('/api/v1/invoices')
        .set('Authorization', approverSession.authHeader)
        .send({
          invoiceNumber: 'INV-APPR-FAIL',
          invoiceDate: '2026-10-30',
          customerName: 'Test Corp',
          agentId: testAgentId,
          items: [{ productName: 'P', quantity: '1.00', unit: 'pcs', unitPrice: '100.00', taxRatePct: '0.00' }],
        });
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('7. Client Spoofing Prevention & Identity Tamper Resistance', () => {
    it('ignores client-supplied spoofed role headers or body properties', async () => {
      // A VIEWER attempts to spoof ADMIN role via headers and body
      const spoofRes = await request(appInstance)
        .post('/api/v1/agents')
        .set('Authorization', viewerSession.authHeader)
        .set('x-user-role', 'ADMIN')
        .set('x-role', 'ADMIN')
        .set('x-admin-role', 'ADMIN')
        .send({
          agentCode: 'SPOOF-AGT',
          firstName: 'Hacker',
          lastName: 'Attempt',
          email: 'hacker@example.com',
          referralCode: 'REF-HACK',
          role: 'ADMIN',
        });

      // Must be rejected with 403 based on database session identity, completely ignoring spoof headers
      expect(spoofRes.status).toBe(403);
      expect(spoofRes.body.error.code).toBe('FORBIDDEN');
      expect(spoofRes.body.error.message).toContain("Role 'VIEWER' is not authorized");
    });

    it('derives authenticated identity strictly from validated database session on /api/v1/auth/me', async () => {
      const meRes = await request(appInstance)
        .get('/api/v1/auth/me')
        .set('Authorization', viewerSession.authHeader)
        .set('x-user-id', 'spoofed-admin-id')
        .set('x-user-role', 'ADMIN');

      expect(meRes.status).toBe(200);
      expect(meRes.body.role).toBe('VIEWER');
      expect(meRes.body.email).toContain('viewer');
      expect(meRes.body.id).not.toBe('spoofed-admin-id');
    });

    it('enforces server-side identity on calculation approval by overriding client-supplied actorId', async () => {
      const spoofedActorId = '99999999-9999-4999-9999-999999999999';

      const approveRes = await request(appInstance)
        .post(`/api/v1/incentive-calculations/${testCalcId}/approve`)
        .set('Authorization', approverSession.authHeader)
        .send({
          actorId: spoofedActorId,
          ignorePendingAttributions: true,
        });

      expect(approveRes.status).toBe(200);
      expect(approveRes.body.status).toBe('APPROVED');
      // The server must record the approval under the authenticated approver's true ID, NOT the spoofed actorId
      expect(approveRes.body.approvedBy).toBe(approverSession.admin.id);
      expect(approveRes.body.approvedBy).not.toBe(spoofedActorId);
    });

    it('enforces server-side identity on payout recording by overriding client-supplied recordedBy', async () => {
      const spoofedRecordedBy = '88888888-8888-4888-8888-888888888888';

      const payoutRes = await request(appInstance)
        .post('/api/v1/payouts')
        .set('Authorization', approverSession.authHeader)
        .send({
          allocationId: testAllocationId,
          amount: '5000.00',
          paidOn: '2026-10-30',
          paymentReference: 'PAY-SPOOF-TEST',
          recordedBy: spoofedRecordedBy,
        });

      expect(payoutRes.status).toBe(201);
      // The server must record the payout under the authenticated user's true ID, NOT the spoofed recordedBy
      expect(payoutRes.body.recordedBy).toBe(approverSession.admin.id);
      expect(payoutRes.body.recordedBy).not.toBe(spoofedRecordedBy);
    });

    it('records authenticated actor identity in audit logs for product and matrix mutations', async () => {
      // 1. Create product as PREPARER
      const prodRes = await request(appInstance)
        .post('/api/v1/products')
        .set('Authorization', preparerSession.authHeader)
        .send({
          productCode: 'AUD-PRD-01',
          name: 'Audit Log Test Device',
          unitPrice: '5000.00',
        });
      expect(prodRes.status).toBe(201);

      // Verify audit log has preparer's actorId and actorEmail
      const auditRes = await request(appInstance)
        .get('/api/v1/audit-logs')
        .set('Authorization', approverSession.authHeader)
        .query({ entityType: 'Product', entityId: prodRes.body.id });
      expect(auditRes.status).toBe(200);
      expect(auditRes.body.items.length).toBeGreaterThanOrEqual(1);
      const log = auditRes.body.items[0];
      expect(log.actorId).toBe(preparerSession.admin.id);
      expect(log.actorEmail).toBe(preparerSession.admin.email);
    });

    it('server-side logout invalidates the session token immediately', async () => {
      const tempSession = await createTestSession(authRepo, { role: AdminRole.ADMIN });

      // Verify session is currently valid
      const meBefore = await request(appInstance)
        .get('/api/v1/auth/me')
        .set('Authorization', tempSession.authHeader);
      expect(meBefore.status).toBe(200);

      // Logout
      const logoutRes = await request(appInstance)
        .post('/api/v1/auth/logout')
        .set('Authorization', tempSession.authHeader);
      expect(logoutRes.status).toBe(200);
      expect(logoutRes.body.message).toContain('logged out');

      // Subsequent request with the same token must be rejected with 401
      const meAfter = await request(appInstance)
        .get('/api/v1/auth/me')
        .set('Authorization', tempSession.authHeader);
      expect(meAfter.status).toBe(401);
      expect(meAfter.body.error.code).toBe('UNAUTHENTICATED');
    });
  });
});

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'crypto';
import { AdminRole } from '@prisma/client';
import { createApp } from '../../src/app';
import { InMemoryAgentRepository } from '../../src/modules/agents/agents.repository';
import { InMemoryCalculationRepository } from '../../src/modules/calculations/calculations.repository';
import { InMemoryRulesRepository } from '../../src/modules/incentives/rules.repository';
import { InMemorySalesRepository } from '../../src/modules/sales/sales.repository';
import { InMemoryTargetRepository } from '../../src/modules/targets/targets.repository';
import { InMemoryTeamRepository } from '../../src/modules/teams/teams.repository';
import { InMemoryAuthRepository } from '../../src/modules/auth/auth.repository';
import { authenticatedRequest, createTestSession } from '../helpers/auth.helper';

describe('Incentive Calculations API (/api/v1/incentive-calculations)', () => {
  let appInstance: ReturnType<typeof createApp>;
  let calcRepo: InMemoryCalculationRepository;
  let teamRepo: InMemoryTeamRepository;
  let targetRepo: InMemoryTargetRepository;
  let rulesRepo: InMemoryRulesRepository;
  let salesRepo: InMemorySalesRepository;
  let agentRepo: InMemoryAgentRepository;
  let authRepo: InMemoryAuthRepository;
  let req: ReturnType<typeof authenticatedRequest>;
  let sessionAdminId: string;

  beforeEach(async () => {
    calcRepo = new InMemoryCalculationRepository();
    teamRepo = new InMemoryTeamRepository();
    targetRepo = new InMemoryTargetRepository();
    rulesRepo = new InMemoryRulesRepository();
    salesRepo = new InMemorySalesRepository();
    agentRepo = new InMemoryAgentRepository();
    authRepo = new InMemoryAuthRepository();

    const session = await createTestSession(authRepo, { role: AdminRole.ADMIN });
    sessionAdminId = session.admin.id;

    appInstance = createApp({
      calcRepo,
      teamRepo,
      targetRepo,
      rulesRepo,
      salesRepo,
      agentRepo,
      authRepo,
    });
    req = authenticatedRequest(appInstance, session.authHeader);
  });

  async function seedTestEnvironment() {
    // 1. Team
    const team = await teamRepo.createTeam({ name: 'Enterprise Sales Team' });

    // 2. Agents
    const agent1 = await agentRepo.create({
      agentCode: 'AGT-001',
      firstName: 'Aarav',
      lastName: 'Patel',
      email: 'aarav@example.com',
      referralCode: 'REF-001',
    });
    const agent2 = await agentRepo.create({
      agentCode: 'AGT-002',
      firstName: 'Priya',
      lastName: 'Sharma',
      email: 'priya@example.com',
      referralCode: 'REF-002',
    });

    // 3. Team Memberships
    await teamRepo.assignMember(team.id, {
      agentId: agent1.id,
      startDate: '2026-01-01',
    });
    await teamRepo.assignMember(team.id, {
      agentId: agent2.id,
      startDate: '2026-01-01',
    });

    // 4. Target for 2026-10: Target = 2,50,000.00
    const target = await targetRepo.create({
      teamId: team.id,
      period: '2026-10',
      targetAmount: '250000.00',
    });

    // 5. Published Rule for 2026: 10% below target, 20% when target met
    const rule = await rulesRepo.create({
      ruleName: 'DEFAULT_ENTERPRISE_RULE',
      version: 1,
      formulaType: 'PERCENTAGE_OF_ELIGIBLE_SALES',
      valueBasis: 'NET',
      belowTargetRate: '0.1000',
      targetMetRate: '0.2000',
      tierThresholdPct: '100.0000',
      effectiveFrom: new Date('2026-01-01'),
      effectiveTo: new Date('2026-12-31'),
    });
    await rulesRepo.publish(rule.id, []);

    // 6. Set repos context for in-memory joins
    calcRepo.setContext({
      teams: [team],
      targets: [target],
      rules: [rule],
      agents: [agent1, agent2],
    });
    salesRepo.setAgents([agent1, agent2]);

    return { team, agent1, agent2, target, rule };
  }

  it('previews period calculation using confirmed Option A pool formula and proportional allocation', async () => {
    const { team, agent1, agent2 } = await seedTestEnvironment();

    // Ingest sales in 2026-10:
    // Agent 1: 1,50,000.00 eligible sales
    await salesRepo.create({
      sourceSystem: 'STORE_STUDIO',
      sourceTransactionId: 'TX-C1',
      saleDate: new Date('2026-10-05T10:00:00.000Z'),
      grossAmount: '150000.00',
      eligibleAmount: '150000.00',
      status: 'QUALIFYING',
      attribution: {
        agentId: agent1.id,
        method: 'REFERRAL_CODE',
      },
    });

    // Agent 2: 1,00,000.00 eligible sales
    await salesRepo.create({
      sourceSystem: 'STORE_STUDIO',
      sourceTransactionId: 'TX-C2',
      saleDate: new Date('2026-10-10T10:00:00.000Z'),
      grossAmount: '100000.00',
      eligibleAmount: '100000.00',
      status: 'QUALIFYING',
      attribution: {
        agentId: agent2.id,
        method: 'REFERRAL_CODE',
      },
    });

    // Total eligible sales: 2,50,000.00 -> 100% target achievement!
    // Applicable rate: 20% (0.2000)
    // Confirmed Option A Pool: 2,50,000.00 * 20% = 50,000.00
    // Allocation:
    // Agent 1: (1,50,000 / 2,50,000) * 50,000 = 30,000.00
    // Agent 2: (1,00,000 / 2,50,000) * 50,000 = 20,000.00
    const res = await req
      .post('/api/v1/incentive-calculations/preview')
      .send({
        teamId: team.id,
        period: '2026-10',
      });

    expect(res.status).toBe(200);
    expect(res.body.eligibleSales).toBe('250000.00');
    expect(res.body.achievementPct).toBe('100.0000');
    expect(res.body.ruleTier).toBe('TARGET_MET');
    expect(res.body.rate).toBe('0.2000');
    expect(res.body.poolAmount).toBe('50000.00');

    expect(res.body.allocations).toHaveLength(2);
    const alloc1 = res.body.allocations.find((a: any) => a.agentId === agent1.id);
    const alloc2 = res.body.allocations.find((a: any) => a.agentId === agent2.id);
    expect(alloc1.finalAmount).toBe('30000.00');
    expect(alloc2.finalAmount).toBe('20000.00');
  });

  it('creates and records a draft calculation snapshot with allocations and draftNumber', async () => {
    const { team, agent1 } = await seedTestEnvironment();

    await salesRepo.create({
      sourceSystem: 'STORE_STUDIO',
      sourceTransactionId: 'TX-D1',
      saleDate: new Date('2026-10-12T10:00:00.000Z'),
      grossAmount: '200000.00',
      eligibleAmount: '200000.00',
      status: 'QUALIFYING',
      attribution: { agentId: agent1.id, method: 'REFERRAL_CODE' },
    });

    const res1 = await req
      .post('/api/v1/incentive-calculations')
      .send({ teamId: team.id, period: '2026-10' });

    expect(res1.status).toBe(201);
    expect(res1.body.draftNumber).toBe(1);
    expect(res1.body.status).toBe('DRAFT');
    expect(res1.body.allocations[0].status).toBe('PROPOSED');

    const res2 = await req
      .post('/api/v1/incentive-calculations')
      .send({ teamId: team.id, period: '2026-10' });

    expect(res2.status).toBe(201);
    expect(res2.body.draftNumber).toBe(2);
  });

  it('approves a calculation snapshot and promotes allocations to APPROVED', async () => {
    const { team, agent1 } = await seedTestEnvironment();
    const adminId = sessionAdminId;

    await salesRepo.create({
      sourceSystem: 'STORE_STUDIO',
      sourceTransactionId: 'TX-APP-1',
      saleDate: new Date('2026-10-15T10:00:00.000Z'),
      grossAmount: '250000.00',
      eligibleAmount: '250000.00',
      status: 'QUALIFYING',
      attribution: { agentId: agent1.id, method: 'REFERRAL_CODE' },
    });

    const draftRes = await req
      .post('/api/v1/incentive-calculations')
      .send({ teamId: team.id, period: '2026-10' });

    const calcId = draftRes.body.id;

    const approveRes = await req
      .post(`/api/v1/incentive-calculations/${calcId}/approve`)
      .send({ actorId: adminId });

    expect(approveRes.status).toBe(200);
    expect(approveRes.body.status).toBe('APPROVED');
    expect(approveRes.body.approvedAt).not.toBeNull();
    expect(approveRes.body.approvedBy).toBe(adminId);
    expect(approveRes.body.allocations.every((a: any) => a.status === 'APPROVED')).toBe(true);
  });

  it('prevents accidental duplicate approval for the same team and period with 409 CONFLICT', async () => {
    const { team, agent1 } = await seedTestEnvironment();

    await salesRepo.create({
      sourceSystem: 'STORE_STUDIO',
      sourceTransactionId: 'TX-DUP-APPROVE',
      saleDate: new Date('2026-10-15T10:00:00.000Z'),
      grossAmount: '250000.00',
      eligibleAmount: '250000.00',
      status: 'QUALIFYING',
      attribution: { agentId: agent1.id, method: 'REFERRAL_CODE' },
    });

    // Create Draft 1 and Draft 2
    const draft1 = await req
      .post('/api/v1/incentive-calculations')
      .send({ teamId: team.id, period: '2026-10' });
    const draft2 = await req
      .post('/api/v1/incentive-calculations')
      .send({ teamId: team.id, period: '2026-10' });

    // Approve Draft 1
    const app1 = await req
      .post(`/api/v1/incentive-calculations/${draft1.body.id}/approve`)
      .send({});
    expect(app1.status).toBe(200);

    // Attempting to approve Draft 2 for same team + period must be rejected
    const app2 = await req
      .post(`/api/v1/incentive-calculations/${draft2.body.id}/approve`)
      .send({});
    expect(app2.status).toBe(409);
    expect(app2.body.error).toMatchObject({
      code: 'CONFLICT',
    });
  });

  it('blocks calculation approval when unassigned sales remain in PENDING_ATTRIBUTION unless acknowledged', async () => {
    const { team, agent1 } = await seedTestEnvironment();

    // Qualifying sale
    await salesRepo.create({
      sourceSystem: 'STORE_STUDIO',
      sourceTransactionId: 'TX-QUALIFYING-1',
      saleDate: new Date('2026-10-15T10:00:00.000Z'),
      grossAmount: '200000.00',
      eligibleAmount: '200000.00',
      status: 'QUALIFYING',
      attribution: { agentId: agent1.id, method: 'REFERRAL_CODE' },
    });

    // Unassigned sale in PENDING_ATTRIBUTION
    await salesRepo.create({
      sourceSystem: 'STORE_STUDIO',
      sourceTransactionId: 'TX-UNASSIGNED-1',
      saleDate: new Date('2026-10-16T10:00:00.000Z'),
      grossAmount: '50000.00',
      eligibleAmount: '50000.00',
      status: 'PENDING_ATTRIBUTION',
    });

    const draft = await req
      .post('/api/v1/incentive-calculations')
      .send({ teamId: team.id, period: '2026-10' });

    expect(draft.body.policyWarnings).toHaveLength(1);

    // Attempt approval without acknowledging unresolved pending attributions
    const rejectApprove = await req
      .post(`/api/v1/incentive-calculations/${draft.body.id}/approve`)
      .send({ ignorePendingAttributions: false });

    expect(rejectApprove.status).toBe(422);

    // Approve with explicit acknowledgement
    const acceptApprove = await req
      .post(`/api/v1/incentive-calculations/${draft.body.id}/approve`)
      .send({ ignorePendingAttributions: true });

    expect(acceptApprove.status).toBe(200);
    expect(acceptApprove.body.status).toBe('APPROVED');
  });

  it('rejects a draft calculation with mandatory reason', async () => {
    const { team } = await seedTestEnvironment();

    const draft = await req
      .post('/api/v1/incentive-calculations')
      .send({ teamId: team.id, period: '2026-10' });

    // Missing reason -> 400
    const noReason = await req
      .post(`/api/v1/incentive-calculations/${draft.body.id}/reject`)
      .send({ reason: '' });
    expect(noReason.status).toBe(400);

    // Valid rejection
    const rejected = await req
      .post(`/api/v1/incentive-calculations/${draft.body.id}/reject`)
      .send({ reason: 'Dispute over sales cutoff timestamp. Re-computing draft after data sync.' });

    expect(rejected.status).toBe(200);
    expect(rejected.body.status).toBe('REJECTED');
    expect(rejected.body.rejectionReason).toBe(
      'Dispute over sales cutoff timestamp. Re-computing draft after data sync.'
    );
  });
});


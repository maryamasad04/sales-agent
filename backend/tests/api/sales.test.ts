import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'crypto';
import { AdminRole, AgentStatus } from '@prisma/client';
import { createApp } from '../../src/app';
import { InMemoryAgentRepository } from '../../src/modules/agents/agents.repository';
import { InMemorySalesRepository } from '../../src/modules/sales/sales.repository';
import { InMemoryAuthRepository } from '../../src/modules/auth/auth.repository';
import { authenticatedRequest, createTestSession } from '../helpers/auth.helper';

describe('Sales & Attribution API (/api/v1/sales)', () => {
  let appInstance: ReturnType<typeof createApp>;
  let salesRepo: InMemorySalesRepository;
  let agentRepo: InMemoryAgentRepository;
  let authRepo: InMemoryAuthRepository;
  let req: ReturnType<typeof authenticatedRequest>;

  beforeEach(async () => {
    salesRepo = new InMemorySalesRepository();
    agentRepo = new InMemoryAgentRepository();
    authRepo = new InMemoryAuthRepository();

    const session = await createTestSession(authRepo, { role: AdminRole.ADMIN });

    appInstance = createApp({ salesRepo, agentRepo, authRepo });
    req = authenticatedRequest(appInstance, session.authHeader);
  });

  it('records sale with valid referral code for active agent -> QUALIFYING with REFERRAL_CODE attribution', async () => {
    const agent = await agentRepo.create({
      agentCode: 'AGT-001',
      firstName: 'Aarav',
      lastName: 'Patel',
      email: 'aarav@example.com',
      referralCode: 'REF-AARAV-01',
    });
    salesRepo.setAgents([agent]);

    const payload = {
      sourceSystem: 'STORE_STUDIO',
      sourceTransactionId: 'TX-1001',
      businessOwnerRef: 'BO-5001',
      saleDate: '2026-10-15T10:30:00.000Z',
      grossAmount: '12000.00',
      eligibleAmount: '10000.00',
      referralCode: 'REF-AARAV-01',
      notes: 'Store setup subscription package',
    };

    const res = await req.post('/api/v1/sales').send(payload);

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('QUALIFYING');
    expect(res.body.grossAmount).toBe('12000.00');
    expect(res.body.eligibleAmount).toBe('10000.00');
    expect(res.body.currentAttribution).toMatchObject({
      agentId: agent.id,
      method: 'REFERRAL_CODE',
      referralCode: 'REF-AARAV-01',
      isCurrent: true,
    });
    expect(res.body.currentAttribution.agent).toMatchObject({
      agentCode: 'AGT-001',
      firstName: 'Aarav',
    });
  });

  it('records sale without referral code -> PENDING_ATTRIBUTION', async () => {
    const payload = {
      sourceSystem: 'STORE_STUDIO',
      sourceTransactionId: 'TX-1002',
      saleDate: '2026-10-15T11:00:00.000Z',
      grossAmount: '5000.00',
      eligibleAmount: '5000.00',
    };

    const res = await req.post('/api/v1/sales').send(payload);

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('PENDING_ATTRIBUTION');
    expect(res.body.currentAttribution).toBeNull();
    expect(res.body.attributions).toHaveLength(0);
  });

  it('records sale with unknown referral code -> PENDING_ATTRIBUTION', async () => {
    const payload = {
      sourceSystem: 'STORE_STUDIO',
      sourceTransactionId: 'TX-1003',
      saleDate: '2026-10-15T12:00:00.000Z',
      grossAmount: '8000.00',
      eligibleAmount: '8000.00',
      referralCode: 'REF-DOES-NOT-EXIST',
    };

    const res = await req.post('/api/v1/sales').send(payload);

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('PENDING_ATTRIBUTION');
    expect(res.body.currentAttribution).toBeNull();
  });

  it('records sale with inactive agent referral code -> PENDING_ATTRIBUTION (per Document 02 §2.2)', async () => {
    const inactiveAgent = await agentRepo.create({
      agentCode: 'AGT-INACTIVE',
      firstName: 'Inactive',
      lastName: 'Agent',
      email: 'inactive@example.com',
      referralCode: 'REF-INACTIVE-01',
    });
    await agentRepo.update(inactiveAgent.id, { status: AgentStatus.INACTIVE });
    salesRepo.setAgents([inactiveAgent]);

    const payload = {
      sourceSystem: 'STORE_STUDIO',
      sourceTransactionId: 'TX-1004',
      saleDate: '2026-10-15T13:00:00.000Z',
      grossAmount: '9500.00',
      eligibleAmount: '9500.00',
      referralCode: 'REF-INACTIVE-01',
    };

    const res = await req.post('/api/v1/sales').send(payload);

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('PENDING_ATTRIBUTION');
    expect(res.body.currentAttribution).toBeNull();
  });

  it('rejects duplicate transaction ID on same source system with 409 DUPLICATE_SOURCE_TRANSACTION', async () => {
    const payload = {
      sourceSystem: 'STORE_STUDIO',
      sourceTransactionId: 'TX-DUP-1',
      saleDate: '2026-10-15T14:00:00.000Z',
      grossAmount: '15000.00',
      eligibleAmount: '15000.00',
    };

    const res1 = await req.post('/api/v1/sales').send(payload);
    expect(res1.status).toBe(201);
    const existingSaleId = res1.body.id;

    const res2 = await req.post('/api/v1/sales').send(payload);
    expect(res2.status).toBe(409);
    expect(res2.body.error).toMatchObject({
      code: 'DUPLICATE_SOURCE_TRANSACTION',
      details: { existingSaleId },
    });
  });

  it('rejects invalid payload: eligibleAmount exceeding grossAmount', async () => {
    const payload = {
      sourceSystem: 'STORE_STUDIO',
      sourceTransactionId: 'TX-INVALID-AMT',
      saleDate: '2026-10-15T15:00:00.000Z',
      grossAmount: '1000.00',
      eligibleAmount: '1500.00', // exceeds gross
    };

    const res = await req.post('/api/v1/sales').send(payload);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({
      code: 'VALIDATION_FAILED',
    });
  });

  it('enforces mandatory reason on manual attribution assignment and updates status to QUALIFYING', async () => {
    const agent = await agentRepo.create({
      agentCode: 'AGT-002',
      firstName: 'Priya',
      lastName: 'Sharma',
      email: 'priya@example.com',
      referralCode: 'REF-PRIYA-02',
    });
    salesRepo.setAgents([agent]);

    // Ingest a pending attribution sale
    const saleRes = await req.post('/api/v1/sales').send({
      sourceSystem: 'STORE_STUDIO',
      sourceTransactionId: 'TX-MANUAL-01',
      saleDate: '2026-10-16T09:00:00.000Z',
      grossAmount: '20000.00',
      eligibleAmount: '20000.00',
    });
    expect(saleRes.body.status).toBe('PENDING_ATTRIBUTION');
    const saleId = saleRes.body.id;

    // Attempt attribution without reason -> 400 REASON_REQUIRED / validation error
    const noReasonRes = await req
      .patch(`/api/v1/sales/${saleId}/attribution`)
      .send({ agentId: agent.id, reason: '' });
    expect(noReasonRes.status).toBe(400);

    // Provide valid attribution with reason
    const attributeRes = await req
      .patch(`/api/v1/sales/${saleId}/attribution`)
      .send({
        agentId: agent.id,
        reason: 'Customer verified referral via phone support ticket #4491',
      });

    expect(attributeRes.status).toBe(200);
    expect(attributeRes.body.status).toBe('QUALIFYING');
    expect(attributeRes.body.currentAttribution).toMatchObject({
      agentId: agent.id,
      method: 'MANUAL_ASSIGNMENT',
      reason: 'Customer verified referral via phone support ticket #4491',
      isCurrent: true,
    });
  });

  it('re-attributing a sale retires previous attribution (isCurrent = false) and retains history', async () => {
    const agent1 = await agentRepo.create({
      agentCode: 'AGT-003',
      firstName: 'Vikram',
      lastName: 'Mehta',
      email: 'vikram@example.com',
      referralCode: 'REF-VIKRAM-03',
    });
    const agent2 = await agentRepo.create({
      agentCode: 'AGT-004',
      firstName: 'Sneha',
      lastName: 'Rao',
      email: 'sneha@example.com',
      referralCode: 'REF-SNEHA-04',
    });
    salesRepo.setAgents([agent1, agent2]);

    // Initial sale attributed to agent1
    const saleRes = await req.post('/api/v1/sales').send({
      sourceSystem: 'STORE_STUDIO',
      sourceTransactionId: 'TX-REATTRIB-01',
      saleDate: '2026-10-16T10:00:00.000Z',
      grossAmount: '25000.00',
      eligibleAmount: '25000.00',
      referralCode: 'REF-VIKRAM-03',
    });
    const saleId = saleRes.body.id;
    expect(saleRes.body.currentAttribution.agentId).toBe(agent1.id);

    // Reattribute to agent2
    const reassignRes = await req
      .patch(`/api/v1/sales/${saleId}/attribution`)
      .send({
        agentId: agent2.id,
        reason: 'Dispute resolved: lead originally registered under Sneha Rao',
      });

    expect(reassignRes.status).toBe(200);
    expect(reassignRes.body.currentAttribution.agentId).toBe(agent2.id);
    expect(reassignRes.body.attributions).toHaveLength(2);

    const oldAttr = reassignRes.body.attributions.find((a: any) => a.agentId === agent1.id);
    const newAttr = reassignRes.body.attributions.find((a: any) => a.agentId === agent2.id);
    expect(oldAttr.isCurrent).toBe(false);
    expect(newAttr.isCurrent).toBe(true);
  });

  it('lists pending attribution sales via GET /api/v1/sales/pending-attribution', async () => {
    await req.post('/api/v1/sales').send({
      sourceSystem: 'STORE_STUDIO',
      sourceTransactionId: 'TX-QUEUE-1',
      saleDate: '2026-10-17T11:00:00.000Z',
      grossAmount: '5000.00',
      eligibleAmount: '5000.00',
    });
    await req.post('/api/v1/sales').send({
      sourceSystem: 'STORE_STUDIO',
      sourceTransactionId: 'TX-QUEUE-2',
      saleDate: '2026-10-17T12:00:00.000Z',
      grossAmount: '7500.00',
      eligibleAmount: '7500.00',
    });

    const res = await req.get('/api/v1/sales/pending-attribution');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.items).toHaveLength(2);
    expect(res.body.items.every((s: any) => s.status === 'PENDING_ATTRIBUTION')).toBe(true);
  });
});


import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'crypto';
import { AdminRole, AllocationStatus, Prisma } from '@prisma/client';
import { createApp } from '../../src/app';
import { InMemoryPayoutRepository } from '../../src/modules/payouts/payouts.repository';
import { InMemoryAuthRepository } from '../../src/modules/auth/auth.repository';
import { authenticatedRequest, createTestSession } from '../helpers/auth.helper';

describe('Payout Ledger API (/api/v1/payouts)', () => {
  let appInstance: ReturnType<typeof createApp>;
  let payoutRepo: InMemoryPayoutRepository;
  let authRepo: InMemoryAuthRepository;
  let req: ReturnType<typeof authenticatedRequest>;

  beforeEach(async () => {
    payoutRepo = new InMemoryPayoutRepository();
    authRepo = new InMemoryAuthRepository();

    const session = await createTestSession(authRepo, { role: AdminRole.ADMIN });

    appInstance = createApp({ payoutRepo, authRepo });
    req = authenticatedRequest(appInstance, session.authHeader);
  });

  function createMockAllocation(
    status: AllocationStatus = AllocationStatus.APPROVED,
    amount: string = '50000.00'
  ) {
    const allocationId = randomUUID();
    const agentId = randomUUID();
    const now = new Date();

    const allocation = {
      id: allocationId,
      calculationId: randomUUID(),
      agentId,
      attributedSalesAmount: new Prisma.Decimal('250000.00'),
      weight: null,
      rawShareAmount: new Prisma.Decimal(amount),
      truncatedAmount: new Prisma.Decimal(amount),
      roundingAdjustment: new Prisma.Decimal('0.00'),
      amount: new Prisma.Decimal(amount),
      status,
      createdAt: now,
      updatedAt: now,
    };

    const agent = {
      id: agentId,
      agentCode: 'AGT-PAY-1',
      firstName: 'Kabir',
      lastName: 'Singhania',
      email: 'kabir@example.com',
      phone: null,
      referralCode: 'REF-KABIR',
      status: 'ACTIVE' as any,
      createdAt: now,
      updatedAt: now,
    };

    payoutRepo.setContext({
      allocations: [allocation],
      agents: [agent],
    });

    return { allocation, agent };
  }

  it('rejects recording payout against unapproved allocation with status PROPOSED', async () => {
    const { allocation } = createMockAllocation(AllocationStatus.PROPOSED, '50000.00');

    const res = await req.post('/api/v1/payouts').send({
      allocationId: allocation.id,
      amount: '10000.00',
      paidOn: '2026-11-05',
      paymentReference: 'NEFT-100234',
    });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({
      code: 'VALIDATION_FAILED',
    });
  });

  it('records partial payout against approved allocation and updates status to PART_PAID', async () => {
    const { allocation } = createMockAllocation(AllocationStatus.APPROVED, '50000.00');

    const res = await req.post('/api/v1/payouts').send({
      allocationId: allocation.id,
      amount: '20000.00',
      paidOn: '2026-11-05',
      paymentReference: 'BANK-TRF-001',
      notes: 'Initial 40% monthly disbursement',
    });

    expect(res.status).toBe(201);
    expect(res.body.amount).toBe('20000.00');
    expect(res.body.status).toBe('RECORDED');
    expect(res.body.allocationBalance).toMatchObject({
      approvedAmount: '50000.00',
      totalPaidAmount: '20000.00',
      outstandingBalance: '30000.00',
      allocationStatus: 'PART_PAID',
    });
  });

  it('records second payment completing allocation balance and updates status to PAID', async () => {
    const { allocation } = createMockAllocation(AllocationStatus.APPROVED, '50000.00');

    // Pay 30,000.00 first
    await req.post('/api/v1/payouts').send({
      allocationId: allocation.id,
      amount: '30000.00',
      paidOn: '2026-11-05',
      paymentReference: 'TRF-PART-1',
    });

    // Pay remaining 20,000.00
    const res = await req.post('/api/v1/payouts').send({
      allocationId: allocation.id,
      amount: '20000.00',
      paidOn: '2026-11-10',
      paymentReference: 'TRF-PART-2',
    });

    expect(res.status).toBe(201);
    expect(res.body.allocationBalance).toMatchObject({
      approvedAmount: '50000.00',
      totalPaidAmount: '50000.00',
      outstandingBalance: '0.00',
      allocationStatus: 'PAID',
    });
  });

  it('rejects payout exceeding approved allocation balance with 409 CONFLICT', async () => {
    const { allocation } = createMockAllocation(AllocationStatus.APPROVED, '50000.00');

    // Attempt to pay 60,000.00 against 50,000.00
    const res = await req.post('/api/v1/payouts').send({
      allocationId: allocation.id,
      amount: '60000.00',
      paidOn: '2026-11-05',
      paymentReference: 'EXCESS-TRF',
    });

    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      code: 'CONFLICT',
    });
    expect(res.body.error.message).toContain('Total payouts cannot exceed the approved allocation amount');
  });

  it('reverses a recorded payout, creates adjustment record, and updates allocation status', async () => {
    const { allocation } = createMockAllocation(AllocationStatus.APPROVED, '50000.00');

    // Record payout of 50,000.00 (fully paid)
    const payRes = await req.post('/api/v1/payouts').send({
      allocationId: allocation.id,
      amount: '50000.00',
      paidOn: '2026-11-05',
      paymentReference: 'WRONG-ACCOUNT-TRF',
    });
    const payoutId = payRes.body.id;
    expect(payRes.body.allocationBalance.allocationStatus).toBe('PAID');

    // Reverse payout
    const reverseRes = await req
      .post(`/api/v1/payouts/${payoutId}/reverse`)
      .send({
        reason: 'Bank transfer returned: incorrect beneficiary account number',
        effectivePeriod: '2026-11',
      });

    expect(reverseRes.status).toBe(200);
    expect(reverseRes.body.status).toBe('REVERSED');
    expect(reverseRes.body.adjustments).toHaveLength(1);
    expect(reverseRes.body.adjustments[0]).toMatchObject({
      adjustmentType: 'REVERSAL',
      amount: '50000.00',
      reason: 'Bank transfer returned: incorrect beneficiary account number',
      effectivePeriod: '2026-11',
    });

    // Allocation balance restored
    expect(reverseRes.body.allocationBalance).toMatchObject({
      approvedAmount: '50000.00',
      totalPaidAmount: '0.00',
      outstandingBalance: '50000.00',
      allocationStatus: 'APPROVED',
    });
  });

  it('rejects duplicate reversal request on already reversed payout with 409 CONFLICT', async () => {
    const { allocation } = createMockAllocation(AllocationStatus.APPROVED, '30000.00');

    const payRes = await req.post('/api/v1/payouts').send({
      allocationId: allocation.id,
      amount: '30000.00',
      paidOn: '2026-11-05',
    });

    const payoutId = payRes.body.id;

    // First reversal
    const rev1 = await req.post(`/api/v1/payouts/${payoutId}/reverse`).send({
      reason: 'First reversal reason',
      effectivePeriod: '2026-11',
    });
    expect(rev1.status).toBe(200);

    // Second reversal attempt
    const rev2 = await req.post(`/api/v1/payouts/${payoutId}/reverse`).send({
      reason: 'Duplicate reversal attempt',
      effectivePeriod: '2026-11',
    });
    expect(rev2.status).toBe(409);
    expect(rev2.body.error).toMatchObject({
      code: 'CONFLICT',
    });
  });

  it('retrieves detailed allocation balance and payment history via GET /allocation/:id/balance', async () => {
    const { allocation } = createMockAllocation(AllocationStatus.APPROVED, '100000.00');

    await req.post('/api/v1/payouts').send({
      allocationId: allocation.id,
      amount: '40000.00',
      paidOn: '2026-11-01',
      paymentReference: 'TRF-01',
    });
    await req.post('/api/v1/payouts').send({
      allocationId: allocation.id,
      amount: '35000.00',
      paidOn: '2026-11-05',
      paymentReference: 'TRF-02',
    });

    const res = await req.get(
      `/api/v1/payouts/allocation/${allocation.id}/balance`
    );

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      allocationId: allocation.id,
      approvedAmount: '100000.00',
      totalPaidAmount: '75000.00',
      outstandingBalance: '25000.00',
      allocationStatus: 'PART_PAID',
    });
    expect(res.body.payouts).toHaveLength(2);
  });
});


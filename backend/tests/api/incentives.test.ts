import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { AdminRole } from '@prisma/client';
import { createApp } from '../../src/app';
import { InMemoryAuthRepository } from '../../src/modules/auth/auth.repository';
import { authenticatedRequest, createTestSession } from '../helpers/auth.helper';

describe('Incentives API (POST /api/v1/incentive-rules/preview)', () => {
  let appInstance: ReturnType<typeof createApp>;
  let authRepo: InMemoryAuthRepository;
  let req: ReturnType<typeof authenticatedRequest>;

  beforeEach(async () => {
    authRepo = new InMemoryAuthRepository();
    const session = await createTestSession(authRepo, { role: AdminRole.ADMIN });
    appInstance = createApp({ authRepo });
    req = authenticatedRequest(appInstance, session.authHeader);
  });
  it('successfully calculates Pattern B incentive pool and allocations', async () => {
    const payload = {
      targetAmount: '250000.00',
      eligibleSales: '280000.00',
      rule: {
        formulaType: 'PERCENTAGE_OF_ELIGIBLE_SALES',
        belowTargetRate: '0.1000',
        targetMetRate: '0.2400',
        tierThresholdPct: '100.0000',
      },
      allocation: {
        method: 'SALES_CONTRIBUTION',
        agents: [
          { agentId: 'agent-1', agentCode: 'AGT-001', eligibleSalesAmount: '100000.00' },
          { agentId: 'agent-2', agentCode: 'AGT-002', eligibleSalesAmount: '80000.00' },
          { agentId: 'agent-3', agentCode: 'AGT-003', eligibleSalesAmount: '60000.00' },
          { agentId: 'agent-4', agentCode: 'AGT-004', eligibleSalesAmount: '40000.00' },
        ],
      },
    };

    const res = await req
      .post('/api/v1/incentive-rules/preview')
      .send(payload);

    expect(res.status).toBe(200);
    expect(res.body.currency).toBe('INR');

    // Achievement
    expect(res.body.achievement).toMatchObject({
      targetAmount: '250000.00',
      eligibleSales: '280000.00',
      achievementPercent: '112.0000',
      achievementPercentDisplay: '112.00%',
      gapToTarget: '0.00',
      surplusOverTarget: '30000.00',
      isTargetMet: true,
    });

    // Rate selection
    expect(res.body.rateSelection).toMatchObject({
      ruleTier: 'TARGET_MET',
      applicableRate: '0.2400',
      thresholdPercent: '100.0000',
      isThresholdMet: true,
    });

    // Pool calculation
    expect(res.body.pool).toMatchObject({
      formulaType: 'PERCENTAGE_OF_ELIGIBLE_SALES',
      poolBasisType: 'ELIGIBLE_SALES',
      poolBasisAmount: '280000.00',
      poolUnrounded: '67200.000000',
      poolAmount: '67200.00',
      isCapApplied: false,
      isFloorApplied: false,
    });

    // Allocation & Reconciliation
    expect(res.body.allocation).toBeDefined();
    expect(res.body.allocation.method).toBe('SALES_CONTRIBUTION');
    expect(res.body.allocation.poolAmount).toBe('67200.00');
    expect(res.body.allocation.totalAllocated).toBe('67200.00');
    expect(res.body.allocation.remainderDistributedPaise).toBe(0);
    expect(res.body.allocation.isReconciled).toBe(true);

    expect(res.body.allocation.shares).toHaveLength(4);
    expect(res.body.allocation.shares[0]).toMatchObject({
      agentId: 'agent-1',
      agentCode: 'AGT-001',
      attributedSalesAmount: '100000.00',
      finalAmount: '24000.00',
    });
    expect(res.body.allocation.shares[1]).toMatchObject({
      agentId: 'agent-2',
      agentCode: 'AGT-002',
      attributedSalesAmount: '80000.00',
      finalAmount: '19200.00',
    });
    expect(res.body.allocation.shares[2]).toMatchObject({
      agentId: 'agent-3',
      agentCode: 'AGT-003',
      attributedSalesAmount: '60000.00',
      finalAmount: '14400.00',
    });
    expect(res.body.allocation.shares[3]).toMatchObject({
      agentId: 'agent-4',
      agentCode: 'AGT-004',
      attributedSalesAmount: '40000.00',
      finalAmount: '9600.00',
    });
  });

  it('returns 422 TARGET_NOT_CONFIGURED if target is missing or non-positive in engine', async () => {
    const payload = {
      targetAmount: '0.00',
      eligibleSales: '100000.00',
      rule: {
        formulaType: 'PERCENTAGE_OF_ELIGIBLE_SALES',
        belowTargetRate: '0.1000',
        targetMetRate: '0.2000',
      },
    };

    const res = await req
      .post('/api/v1/incentive-rules/preview')
      .send(payload);

    expect(res.status).toBe(422);
    expect(res.body.error).toMatchObject({
      code: 'TARGET_NOT_CONFIGURED',
    });
  });

  it('returns 422 REASON_REQUIRED when manual adjustment is provided without reason', async () => {
    const payload = {
      targetAmount: '200000.00',
      eligibleSales: '200000.00',
      rule: {
        formulaType: 'PERCENTAGE_OF_ELIGIBLE_SALES',
        belowTargetRate: '0.1000',
        targetMetRate: '0.2000',
      },
      allocation: {
        method: 'MANUAL',
        agents: [
          {
            agentId: 'agent-1',
            agentCode: 'AGT-001',
            manualShareAmount: '10000.00',
            // manualReason intentionally omitted
          },
        ],
      },
    };

    const res = await req
      .post('/api/v1/incentive-rules/preview')
      .send(payload);

    expect(res.status).toBe(422);
    expect(res.body.error).toMatchObject({
      code: 'REASON_REQUIRED',
    });
  });

  it('returns 400 VALIDATION_FAILED when payload is malformed', async () => {
    const res = await req
      .post('/api/v1/incentive-rules/preview')
      .send({ targetAmount: 'NOT_A_NUMBER' });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({
      code: 'VALIDATION_FAILED',
    });
    expect(res.body.error.details).toBeDefined();
  });
});


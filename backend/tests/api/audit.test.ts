import { describe, it, expect, beforeEach } from 'vitest';
import { randomUUID } from 'crypto';
import { AdminRole } from '@prisma/client';
import { createApp } from '../../src/app';
import { InMemoryAuditRepository } from '../../src/modules/audit/audit.repository';
import { InMemoryAuthRepository } from '../../src/modules/auth/auth.repository';
import { authenticatedRequest, createTestSession } from '../helpers/auth.helper';

describe('Audit Logging API (/api/v1/audit-logs)', () => {
  let appInstance: ReturnType<typeof createApp>;
  let auditRepo: InMemoryAuditRepository;
  let authRepo: InMemoryAuthRepository;
  let req: ReturnType<typeof authenticatedRequest>;

  beforeEach(async () => {
    auditRepo = new InMemoryAuditRepository();
    authRepo = new InMemoryAuthRepository();
    const session = await createTestSession(authRepo, { role: AdminRole.ADMIN });
    appInstance = createApp({ auditRepo, authRepo });
    req = authenticatedRequest(appInstance, session.authHeader);
  });

  it('records and retrieves persistent audit logs with filters and pagination', async () => {
    const actorId = randomUUID();
    const entityId = randomUUID();

    // Seed audit logs
    await auditRepo.create({
      actorId,
      actorEmail: 'admin@example.com',
      action: 'APPROVE_CALCULATION',
      entityType: 'IncentiveCalculation',
      entityId,
      requestId: 'req_test_123',
      ipAddress: '127.0.0.1',
      beforeState: { status: 'DRAFT' },
      afterState: { status: 'APPROVED' },
    });

    await auditRepo.create({
      actorId,
      actorEmail: 'admin@example.com',
      action: 'RECORD_PAYOUT',
      entityType: 'Payout',
      entityId: randomUUID(),
      requestId: 'req_test_124',
      ipAddress: '127.0.0.1',
      beforeState: null,
      afterState: { amount: '25000.00', status: 'RECORDED' },
    });

    // Query all logs
    const res = await req.get('/api/v1/audit-logs');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.items).toHaveLength(2);

    // Query with entityType filter
    const filterRes = await req
      .get('/api/v1/audit-logs')
      .query({ entityType: 'IncentiveCalculation' });
    expect(filterRes.status).toBe(200);
    expect(filterRes.body.total).toBe(1);
    expect(filterRes.body.items[0]).toMatchObject({
      action: 'APPROVE_CALCULATION',
      entityType: 'IncentiveCalculation',
      entityId,
      actorEmail: 'admin@example.com',
      beforeState: { status: 'DRAFT' },
      afterState: { status: 'APPROVED' },
    });
  });
});

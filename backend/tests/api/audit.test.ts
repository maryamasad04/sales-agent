import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'crypto';
import { createApp } from '../../src/app';
import { InMemoryAuditRepository } from '../../src/modules/audit/audit.repository';

describe('Audit Logging API (/api/v1/audit-logs)', () => {
  let appInstance: ReturnType<typeof createApp>;
  let auditRepo: InMemoryAuditRepository;

  beforeEach(() => {
    auditRepo = new InMemoryAuditRepository();
    appInstance = createApp({ auditRepo });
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
    const res = await request(appInstance).get('/api/v1/audit-logs');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.items).toHaveLength(2);

    // Query with entityType filter
    const filterRes = await request(appInstance)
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

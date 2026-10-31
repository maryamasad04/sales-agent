import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { AdminRole } from '@prisma/client';
import { createApp } from '../../src/app';
import { InMemoryRulesRepository } from '../../src/modules/incentives/rules.repository';
import { InMemoryAuthRepository } from '../../src/modules/auth/auth.repository';
import { authenticatedRequest, createTestSession } from '../helpers/auth.helper';

describe('Incentive Rules Versioning API (/api/v1/incentive-rules)', () => {
  let appInstance: ReturnType<typeof createApp>;
  let rulesRepo: InMemoryRulesRepository;
  let authRepo: InMemoryAuthRepository;
  let req: ReturnType<typeof authenticatedRequest>;

  beforeEach(async () => {
    rulesRepo = new InMemoryRulesRepository();
    authRepo = new InMemoryAuthRepository();

    const session = await createTestSession(authRepo, { role: AdminRole.ADMIN });

    appInstance = createApp({ rulesRepo, authRepo });
    req = authenticatedRequest(appInstance, session.authHeader);
  });

  it('creates a draft incentive rule with version 1 and status DRAFT', async () => {
    const payload = {
      ruleName: 'STANDARD_SALES_COMMISSION',
      belowTargetRate: '0.1000',
      targetMetRate: '0.2000',
      tierThresholdPct: '100.0000',
      effectiveFrom: '2026-01-01',
      effectiveTo: '2026-12-31',
    };

    const res = await req.post('/api/v1/incentive-rules').send(payload);

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      ruleName: 'STANDARD_SALES_COMMISSION',
      version: 1,
      status: 'DRAFT',
      belowTargetRate: '0.1000',
      targetMetRate: '0.2000',
      effectiveFrom: '2026-01-01',
      effectiveTo: '2026-12-31',
      publishedAt: null,
    });
    expect(res.body.id).toBeDefined();
  });

  it('automatically increments version number when creating a new version of same ruleName', async () => {
    const payload = {
      ruleName: 'REVENUE_BOOST',
      belowTargetRate: '0.0500',
      targetMetRate: '0.1500',
      effectiveFrom: '2026-01-01',
    };

    const res1 = await req.post('/api/v1/incentive-rules').send(payload);
    expect(res1.body.version).toBe(1);

    const res2 = await req.post('/api/v1/incentive-rules').send({
      ...payload,
      targetMetRate: '0.1800',
    });
    expect(res2.body.version).toBe(2);
  });

  it('updates an existing draft rule', async () => {
    const draft = await rulesRepo.create({
      ruleName: 'EDITABLE_DRAFT',
      version: 1,
      formulaType: 'PERCENTAGE_OF_ELIGIBLE_SALES',
      valueBasis: 'NET',
      belowTargetRate: '0.0000',
      targetMetRate: '0.1000',
      effectiveFrom: new Date('2026-01-01'),
    });

    const updateRes = await req
      .patch(`/api/v1/incentive-rules/${draft.id}`)
      .send({
        targetMetRate: '0.1200',
        capAmount: '50000.00',
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.targetMetRate).toBe('0.1200');
    expect(updateRes.body.capAmount).toBe('50000.00');
  });

  it('publishes a draft rule and records publishedAt', async () => {
    const draft = await rulesRepo.create({
      ruleName: 'PUBLISH_ME',
      version: 1,
      formulaType: 'PERCENTAGE_OF_ELIGIBLE_SALES',
      valueBasis: 'NET',
      belowTargetRate: '0.0500',
      targetMetRate: '0.2000',
      effectiveFrom: new Date('2026-01-01'),
    });

    const res = await req.post(`/api/v1/incentive-rules/${draft.id}/publish`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('PUBLISHED');
    expect(res.body.publishedAt).not.toBeNull();
  });

  it('rejects modifications to published rules to maintain immutability (409 Conflict)', async () => {
    const draft = await rulesRepo.create({
      ruleName: 'IMMUTABLE_RULE',
      version: 1,
      formulaType: 'PERCENTAGE_OF_ELIGIBLE_SALES',
      valueBasis: 'NET',
      belowTargetRate: '0.1000',
      targetMetRate: '0.2000',
      effectiveFrom: new Date('2026-01-01'),
    });
    await rulesRepo.publish(draft.id, []);

    const res = await req
      .patch(`/api/v1/incentive-rules/${draft.id}`)
      .send({ targetMetRate: '0.2500' });

    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      code: 'CONFLICT',
    });
  });

  it('publishing a newer version supersedes older published version without deleting historical record', async () => {
    const v1 = await rulesRepo.create({
      ruleName: 'SUPERSEDE_TEST',
      version: 1,
      formulaType: 'PERCENTAGE_OF_ELIGIBLE_SALES',
      valueBasis: 'NET',
      belowTargetRate: '0.1000',
      targetMetRate: '0.2000',
      effectiveFrom: new Date('2026-01-01'),
    });
    await rulesRepo.publish(v1.id, []);

    const v2 = await rulesRepo.create({
      ruleName: 'SUPERSEDE_TEST',
      version: 2,
      formulaType: 'PERCENTAGE_OF_ELIGIBLE_SALES',
      valueBasis: 'NET',
      belowTargetRate: '0.1200',
      targetMetRate: '0.2200',
      effectiveFrom: new Date('2026-01-01'),
    });

    const pubRes = await req.post(`/api/v1/incentive-rules/${v2.id}/publish`);
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.status).toBe('PUBLISHED');

    // Verify v1 is now SUPERSEDED
    const v1Updated = await rulesRepo.findById(v1.id);
    expect(v1Updated?.status).toBe('SUPERSEDED');
  });

  it('retrieves the active published rule applicable to a period via GET /applicable', async () => {
    const rule = await rulesRepo.create({
      ruleName: 'ACTIVE_PERIOD_RULE',
      version: 1,
      formulaType: 'PERCENTAGE_OF_ELIGIBLE_SALES',
      valueBasis: 'NET',
      belowTargetRate: '0.1000',
      targetMetRate: '0.2000',
      effectiveFrom: new Date('2026-06-01'),
      effectiveTo: new Date('2026-12-31'),
    });
    await rulesRepo.publish(rule.id, []);

    const res = await req
      .get('/api/v1/incentive-rules/applicable')
      .query({ period: '2026-10' });

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(rule.id);
    expect(res.body.targetMetRate).toBe('0.2000');
  });

  it('returns 404 POOL_BASIS_NOT_CONFIGURED when no published rule covers the period', async () => {
    const res = await req
      .get('/api/v1/incentive-rules/applicable')
      .query({ period: '2025-01' });

    expect(res.status).toBe(404);
    expect(res.body.error).toMatchObject({
      code: 'POOL_BASIS_NOT_CONFIGURED',
    });
  });

  it('rejects invalid configurations: effectiveTo < effectiveFrom or capAmount < floorAmount', async () => {
    const invalidDateRes = await req.post('/api/v1/incentive-rules').send({
      ruleName: 'INVALID_DATES',
      belowTargetRate: '0.0000',
      targetMetRate: '0.1000',
      effectiveFrom: '2026-12-31',
      effectiveTo: '2026-01-01', // earlier than from!
    });
    expect(invalidDateRes.status).toBe(400);

    const invalidCapRes = await req.post('/api/v1/incentive-rules').send({
      ruleName: 'INVALID_CAPS',
      belowTargetRate: '0.0000',
      targetMetRate: '0.1000',
      effectiveFrom: '2026-01-01',
      capAmount: '10000.00',
      floorAmount: '20000.00', // floor exceeds cap!
    });
    expect(invalidCapRes.status).toBe(400);
  });
});


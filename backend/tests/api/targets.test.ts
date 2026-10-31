import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'crypto';
import { AdminRole } from '@prisma/client';
import { createApp } from '../../src/app';
import { InMemoryAgentRepository } from '../../src/modules/agents/agents.repository';
import { InMemoryTargetRepository } from '../../src/modules/targets/targets.repository';
import { InMemoryTeamRepository } from '../../src/modules/teams/teams.repository';
import { InMemoryAuthRepository } from '../../src/modules/auth/auth.repository';
import { authenticatedRequest, createTestSession } from '../helpers/auth.helper';

describe('Targets API (/api/v1/targets)', () => {
  let appInstance: ReturnType<typeof createApp>;
  let targetRepo: InMemoryTargetRepository;
  let teamRepo: InMemoryTeamRepository;
  let agentRepo: InMemoryAgentRepository;
  let authRepo: InMemoryAuthRepository;
  let req: ReturnType<typeof authenticatedRequest>;

  beforeEach(async () => {
    targetRepo = new InMemoryTargetRepository();
    teamRepo = new InMemoryTeamRepository();
    agentRepo = new InMemoryAgentRepository();
    authRepo = new InMemoryAuthRepository();

    const session = await createTestSession(authRepo, { role: AdminRole.ADMIN });

    appInstance = createApp({ targetRepo, teamRepo, agentRepo, authRepo });
    req = authenticatedRequest(appInstance, session.authHeader);
  });

  describe('Team Targets (Existing Workflow)', () => {
    it('creates a target with 201 Created and exact 2-decimal money format', async () => {
      const team = await teamRepo.createTeam({ name: 'Alpha Target Team' });
      const payload = {
        teamId: team.id,
        period: '2026-03',
        targetAmount: '250000.00',
      };

      const res = await req
        .post('/api/v1/targets')
        .send(payload);

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        teamId: team.id,
        period: '2026-03',
        targetAmount: '250000.00',
      });
      expect(res.body.id).toBeDefined();
    });

    it('returns 404 NOT_FOUND when target references a non-existent teamId', async () => {
      const nonExistentTeamId = randomUUID();
      const payload = {
        teamId: nonExistentTeamId,
        period: '2026-03',
        targetAmount: '250000.00',
      };

      const res = await req
        .post('/api/v1/targets')
        .send(payload);

      expect(res.status).toBe(404);
      expect(res.body.error).toMatchObject({
        code: 'NOT_FOUND',
        message: `Sales team with ID '${nonExistentTeamId}' was not found.`,
      });
    });

    it('rejects duplicate target for the same team and period with 409 DUPLICATE_RESOURCE', async () => {
      const team = await teamRepo.createTeam({ name: 'Beta Target Team' });
      await req.post('/api/v1/targets').send({
        teamId: team.id,
        period: '2026-04',
        targetAmount: '100000.00',
      });

      const res = await req.post('/api/v1/targets').send({
        teamId: team.id,
        period: '2026-04',
        targetAmount: '120000.00',
      });

      expect(res.status).toBe(409);
      expect(res.body.error).toMatchObject({
        code: 'DUPLICATE_RESOURCE',
        message: `A target for team '${team.id}' in period '2026-04' is already configured.`,
      });
    });

    it('lists targets with period filter', async () => {
      const team1 = await teamRepo.createTeam({ name: 'Team One' });
      const team2 = await teamRepo.createTeam({ name: 'Team Two' });

      await req.post('/api/v1/targets').send({
        teamId: team1.id,
        period: '2026-01',
        targetAmount: '50000.00',
      });
      await req.post('/api/v1/targets').send({
        teamId: team2.id,
        period: '2026-02',
        targetAmount: '75000.00',
      });

      const resAll = await req.get('/api/v1/targets');
      expect(resAll.status).toBe(200);
      expect(resAll.body).toHaveLength(2);

      const resPeriod = await req.get('/api/v1/targets?period=2026-01');
      expect(resPeriod.status).toBe(200);
      expect(resPeriod.body).toHaveLength(1);
      expect(resPeriod.body[0].teamId).toBe(team1.id);
    });

    it('retrieves and updates target by ID', async () => {
      const team = await teamRepo.createTeam({ name: 'Team Three' });
      const created = await req.post('/api/v1/targets').send({
        teamId: team.id,
        period: '2026-05',
        targetAmount: '300000.00',
      });
      const targetId = created.body.id;

      const getRes = await req.get(`/api/v1/targets/${targetId}`);
      expect(getRes.status).toBe(200);
      expect(getRes.body.targetAmount).toBe('300000.00');

      const patchRes = await req
        .patch(`/api/v1/targets/${targetId}`)
        .send({ targetAmount: '320000.00' });
      expect(patchRes.status).toBe(200);
      expect(patchRes.body.targetAmount).toBe('320000.00');
    });

    it('rejects invalid period format with 400 VALIDATION_FAILED', async () => {
      const team = await teamRepo.createTeam({ name: 'Team Four' });
      const res = await req.post('/api/v1/targets').send({
        teamId: team.id,
        period: 'invalid-month',
        targetAmount: '100000.00',
      });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatchObject({
        code: 'VALIDATION_FAILED',
      });
    });
  });

  describe('Agent-Specific Targets (Phase 1 Foundations)', () => {
    it('creates an agent-specific target with 201 Created and exact 2-decimal money format', async () => {
      const agent = await agentRepo.create({
        agentCode: 'AGT-TGT-01',
        firstName: 'Target',
        lastName: 'Agent',
        email: 'target.agent@example.com',
        referralCode: 'REF-TGT01',
      });

      const payload = {
        agentId: agent.id,
        period: '2026-06',
        targetAmount: '180000.00',
      };

      const res = await req
        .post('/api/v1/targets')
        .send(payload);

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        agentId: agent.id,
        period: '2026-06',
        targetAmount: '180000.00',
      });
      expect(res.body.id).toBeDefined();
    });

    it('returns 404 NOT_FOUND when target references a non-existent agentId', async () => {
      const nonExistentAgentId = randomUUID();
      const payload = {
        agentId: nonExistentAgentId,
        period: '2026-06',
        targetAmount: '180000.00',
      };

      const res = await req
        .post('/api/v1/targets')
        .send(payload);

      expect(res.status).toBe(404);
      expect(res.body.error).toMatchObject({
        code: 'NOT_FOUND',
        message: `Sales agent with ID '${nonExistentAgentId}' was not found.`,
      });
    });

    it('rejects duplicate target for the same agent and period with 409 DUPLICATE_RESOURCE', async () => {
      const agent = await agentRepo.create({
        agentCode: 'AGT-TGT-02',
        firstName: 'Dupe',
        lastName: 'Agent',
        email: 'dupe.agent@example.com',
        referralCode: 'REF-TGT02',
      });

      await req.post('/api/v1/targets').send({
        agentId: agent.id,
        period: '2026-07',
        targetAmount: '150000.00',
      });

      const res = await req.post('/api/v1/targets').send({
        agentId: agent.id,
        period: '2026-07',
        targetAmount: '175000.00',
      });

      expect(res.status).toBe(409);
      expect(res.body.error).toMatchObject({
        code: 'DUPLICATE_RESOURCE',
        message: `A target for agent '${agent.id}' in period '2026-07' is already configured.`,
      });
    });

    it('rejects target creation when neither teamId nor agentId is provided with 400 VALIDATION_FAILED', async () => {
      const res = await req.post('/api/v1/targets').send({
        period: '2026-08',
        targetAmount: '200000.00',
      });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
    });

    it('lists targets with agentId filter', async () => {
      const agent1 = await agentRepo.create({
        agentCode: 'AGT-TGT-03',
        firstName: 'One',
        lastName: 'Agent',
        email: 'one.agent@example.com',
        referralCode: 'REF-TGT03',
      });
      const agent2 = await agentRepo.create({
        agentCode: 'AGT-TGT-04',
        firstName: 'Two',
        lastName: 'Agent',
        email: 'two.agent@example.com',
        referralCode: 'REF-TGT04',
      });

      await req.post('/api/v1/targets').send({
        agentId: agent1.id,
        period: '2026-09',
        targetAmount: '110000.00',
      });
      await req.post('/api/v1/targets').send({
        agentId: agent2.id,
        period: '2026-09',
        targetAmount: '130000.00',
      });

      const resAgent1 = await req.get(`/api/v1/targets?agentId=${agent1.id}`);
      expect(resAgent1.status).toBe(200);
      expect(resAgent1.body).toHaveLength(1);
      expect(resAgent1.body[0].agentId).toBe(agent1.id);
    });
  });
});


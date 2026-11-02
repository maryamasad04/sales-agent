import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'crypto';
import { AdminRole } from '@prisma/client';
import { createApp } from '../../src/app';
import { InMemoryAgentRepository } from '../../src/modules/agents/agents.repository';
import { InMemoryTeamRepository } from '../../src/modules/teams/teams.repository';
import { InMemoryAuthRepository } from '../../src/modules/auth/auth.repository';
import { authenticatedRequest, createTestSession } from '../helpers/auth.helper';

describe('Teams API (/api/v1/teams)', () => {
  let appInstance: ReturnType<typeof createApp>;
  let teamRepo: InMemoryTeamRepository;
  let agentRepo: InMemoryAgentRepository;
  let authRepo: InMemoryAuthRepository;
  let req: ReturnType<typeof authenticatedRequest>;

  beforeEach(async () => {
    teamRepo = new InMemoryTeamRepository();
    agentRepo = new InMemoryAgentRepository();
    authRepo = new InMemoryAuthRepository();

    const session = await createTestSession(authRepo, { role: AdminRole.ADMIN });

    appInstance = createApp({ teamRepo, agentRepo, authRepo });
    req = authenticatedRequest(appInstance, session.authHeader);
  });

  it('creates a team with 201 Created', async () => {
    const res = await req.post('/api/v1/teams').send({
      name: 'Alpha Sales Team',
      description: 'North region sales agents',
    });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      name: 'Alpha Sales Team',
      description: 'North region sales agents',
      status: 'ACTIVE',
    });
    expect(res.body.id).toBeDefined();
  });

  it('rejects duplicate team name with 409 DUPLICATE_RESOURCE', async () => {
    await req.post('/api/v1/teams').send({
      name: 'Beta Team',
    });

    const res = await req.post('/api/v1/teams').send({
      name: 'Beta Team',
    });

    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      code: 'DUPLICATE_RESOURCE',
      message: "Team with name 'Beta Team' already exists.",
    });
  });

  it('gets team by ID and lists teams', async () => {
    const created = await req.post('/api/v1/teams').send({
      name: 'Gamma Team',
    });
    const teamId = created.body.id;

    const getRes = await req.get(`/api/v1/teams/${teamId}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.name).toBe('Gamma Team');

    const listRes = await req.get('/api/v1/teams');
    expect(listRes.status).toBe(200);
    expect(listRes.body.length).toBeGreaterThanOrEqual(1);
  });

  it('updates team details successfully', async () => {
    const created = await req.post('/api/v1/teams').send({
      name: 'Delta Team',
    });
    const teamId = created.body.id;

    const patchRes = await req
      .patch(`/api/v1/teams/${teamId}`)
      .send({ description: 'Updated description', status: 'INACTIVE' });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.description).toBe('Updated description');
    expect(patchRes.body.status).toBe('INACTIVE');
  });

  describe('Foreign Key Existence Validation', () => {
    it('returns 404 NOT_FOUND when assigning member to non-existent team', async () => {
      const agent = await agentRepo.create({
        agentCode: 'AGT-FK1',
        firstName: 'Test',
        lastName: 'Agent',
        email: 'fk1@example.com',
        referralCode: 'REF-FK1',
      });
      const nonExistentTeamId = randomUUID();

      const res = await req
        .post(`/api/v1/teams/${nonExistentTeamId}/members`)
        .send({
          agentId: agent.id,
          startDate: '2026-01-01',
        });

      expect(res.status).toBe(404);
      expect(res.body.error).toMatchObject({
        code: 'NOT_FOUND',
        message: `Sales team with ID '${nonExistentTeamId}' was not found.`,
      });
    });

    it('returns 404 NOT_FOUND when assigning non-existent agent to a team', async () => {
      const team = await teamRepo.createTeam({ name: 'Zeta Team' });
      const nonExistentAgentId = randomUUID();

      const res = await req
        .post(`/api/v1/teams/${team.id}/members`)
        .send({
          agentId: nonExistentAgentId,
          startDate: '2026-01-01',
        });

      expect(res.status).toBe(404);
      expect(res.body.error).toMatchObject({
        code: 'NOT_FOUND',
        message: `Sales agent with ID '${nonExistentAgentId}' was not found.`,
      });
    });
  });

  describe('Membership Date-Interval Overlap Scenarios (Document 03 §10.3)', () => {
    it('1. rejects overlap with an existing future membership', async () => {
      const team = await teamRepo.createTeam({ name: 'Future Team' });
      const agent = await agentRepo.create({
        agentCode: 'AGT-FUT',
        firstName: 'Future',
        lastName: 'Agent',
        email: 'future@example.com',
        referralCode: 'REF-FUT',
      });

      // Existing future membership: [2026-06-01, 2026-07-01)
      await req
        .post(`/api/v1/teams/${team.id}/members`)
        .send({
          agentId: agent.id,
          startDate: '2026-06-01',
          endDate: '2026-07-01',
        });

      // Proposed: [2026-05-01, 2026-06-15) which overlaps with future membership
      const res = await req
        .post(`/api/v1/teams/${team.id}/members`)
        .send({
          agentId: agent.id,
          startDate: '2026-05-01',
          endDate: '2026-06-15',
        });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CONFLICT');
    });

    it('2. rejects overlap with an existing open-ended membership', async () => {
      const team = await teamRepo.createTeam({ name: 'OpenEnded Team' });
      const agent = await agentRepo.create({
        agentCode: 'AGT-OPEN',
        firstName: 'Open',
        lastName: 'Agent',
        email: 'open@example.com',
        referralCode: 'REF-OPEN',
      });

      // Existing open-ended: [2026-01-01, null)
      await req
        .post(`/api/v1/teams/${team.id}/members`)
        .send({
          agentId: agent.id,
          startDate: '2026-01-01',
        });

      // Proposed: [2026-03-01, 2026-04-01)
      const res = await req
        .post(`/api/v1/teams/${team.id}/members`)
        .send({
          agentId: agent.id,
          startDate: '2026-03-01',
          endDate: '2026-04-01',
        });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CONFLICT');
    });

    it('3. allows two non-overlapping consecutive memberships', async () => {
      const team = await teamRepo.createTeam({ name: 'Consecutive Team' });
      const agent = await agentRepo.create({
        agentCode: 'AGT-CONS',
        firstName: 'Con',
        lastName: 'Agent',
        email: 'consec@example.com',
        referralCode: 'REF-CONS',
      });

      // Period 1: [2026-01-01, 2026-02-01)
      const res1 = await req
        .post(`/api/v1/teams/${team.id}/members`)
        .send({
          agentId: agent.id,
          startDate: '2026-01-01',
          endDate: '2026-02-01',
        });
      expect(res1.status).toBe(201);

      // Period 2: [2026-02-01, 2026-03-01) touches boundary at 2026-02-01 without overlap
      const res2 = await req
        .post(`/api/v1/teams/${team.id}/members`)
        .send({
          agentId: agent.id,
          startDate: '2026-02-01',
          endDate: '2026-03-01',
        });
      expect(res2.status).toBe(201);
    });

    it('4. rejects proposed interval contained within existing interval', async () => {
      const team = await teamRepo.createTeam({ name: 'Contain Team' });
      const agent = await agentRepo.create({
        agentCode: 'AGT-CONT',
        firstName: 'Cont',
        lastName: 'Agent',
        email: 'cont@example.com',
        referralCode: 'REF-CONT',
      });

      // Existing: [2026-01-01, 2026-06-01)
      await req
        .post(`/api/v1/teams/${team.id}/members`)
        .send({
          agentId: agent.id,
          startDate: '2026-01-01',
          endDate: '2026-06-01',
        });

      // Proposed: [2026-02-01, 2026-03-01)
      const res = await req
        .post(`/api/v1/teams/${team.id}/members`)
        .send({
          agentId: agent.id,
          startDate: '2026-02-01',
          endDate: '2026-03-01',
        });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CONFLICT');
    });

    it('5. rejects existing interval contained within proposed interval', async () => {
      const team = await teamRepo.createTeam({ name: 'Wrap Team' });
      const agent = await agentRepo.create({
        agentCode: 'AGT-WRAP',
        firstName: 'Wrap',
        lastName: 'Agent',
        email: 'wrap@example.com',
        referralCode: 'REF-WRAP',
      });

      // Existing: [2026-02-01, 2026-03-01)
      await req
        .post(`/api/v1/teams/${team.id}/members`)
        .send({
          agentId: agent.id,
          startDate: '2026-02-01',
          endDate: '2026-03-01',
        });

      // Proposed: [2026-01-01, 2026-06-01) wraps existing
      const res = await req
        .post(`/api/v1/teams/${team.id}/members`)
        .send({
          agentId: agent.id,
          startDate: '2026-01-01',
          endDate: '2026-06-01',
        });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CONFLICT');
    });

    it('6. rejects boundary overlapping interval where proposed starts before existing ends', async () => {
      const team = await teamRepo.createTeam({ name: 'Boundary Team' });
      const agent = await agentRepo.create({
        agentCode: 'AGT-BND',
        firstName: 'Bound',
        lastName: 'Agent',
        email: 'bound@example.com',
        referralCode: 'REF-BND',
      });

      // Existing: [2026-01-01, 2026-02-01)
      await req
        .post(`/api/v1/teams/${team.id}/members`)
        .send({
          agentId: agent.id,
          startDate: '2026-01-01',
          endDate: '2026-02-01',
        });

      // Proposed: [2026-01-31, 2026-03-01) starts 1 day before existing ends -> Overlap!
      const res = await req
        .post(`/api/v1/teams/${team.id}/members`)
        .send({
          agentId: agent.id,
          startDate: '2026-01-31',
          endDate: '2026-03-01',
        });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CONFLICT');
    });

    it('7. rejects payload when endDate is on or before startDate with 400 VALIDATION_FAILED', async () => {
      const team = await teamRepo.createTeam({ name: 'InvalidDate Team' });
      const agent = await agentRepo.create({
        agentCode: 'AGT-INVD',
        firstName: 'Inv',
        lastName: 'Agent',
        email: 'inv@example.com',
        referralCode: 'REF-INVD',
      });

      const resEqual = await req
        .post(`/api/v1/teams/${team.id}/members`)
        .send({
          agentId: agent.id,
          startDate: '2026-05-01',
          endDate: '2026-05-01',
        });
      expect(resEqual.status).toBe(400);
      expect(resEqual.body.error.code).toBe('VALIDATION_FAILED');

      const resBefore = await req
        .post(`/api/v1/teams/${team.id}/members`)
        .send({
          agentId: agent.id,
          startDate: '2026-05-01',
          endDate: '2026-04-01',
        });
      expect(resBefore.status).toBe(400);
      expect(resBefore.body.error.code).toBe('VALIDATION_FAILED');
    });
  });

  describe('Team Lead Relationship', () => {
    it('creates a team with an active team lead', async () => {
      const leadAgent = await agentRepo.create({
        agentCode: 'LEAD-001',
        firstName: 'Jane',
        lastName: 'Leader',
        email: 'lead1@example.com',
        referralCode: 'REF-LEAD1',
      });

      const res = await req.post('/api/v1/teams').send({
        name: 'Leadership Team',
        teamLeadId: leadAgent.id,
      });

      expect(res.status).toBe(201);
      expect(res.body.teamLeadId).toBe(leadAgent.id);
    });

    it('returns 404 NOT_FOUND when team lead agent does not exist', async () => {
      const nonExistentLeadId = randomUUID();
      const res = await req.post('/api/v1/teams').send({
        name: 'Phantom Lead Team',
        teamLeadId: nonExistentLeadId,
      });

      expect(res.status).toBe(404);
      expect(res.body.error).toMatchObject({
        code: 'NOT_FOUND',
        message: `Sales agent with ID '${nonExistentLeadId}' was not found.`,
      });
    });

    it('rejects assigning an inactive agent as team lead with 400 BAD_REQUEST', async () => {
      const inactiveAgent = await agentRepo.create({
        agentCode: 'LEAD-INACT',
        firstName: 'Inactive',
        lastName: 'Agent',
        email: 'inactive.lead@example.com',
        referralCode: 'REF-INACT-LEAD',
      });
      await agentRepo.update(inactiveAgent.id, { status: 'INACTIVE' as any });

      const res = await req.post('/api/v1/teams').send({
        name: 'Inactive Lead Team',
        teamLeadId: inactiveAgent.id,
      });

      expect(res.status).toBe(400);
      expect(res.body.error.message).toContain('is not active and cannot be assigned as team lead');
    });

    it('updates team lead and allows unassigning team lead', async () => {
      const leadAgent1 = await agentRepo.create({
        agentCode: 'LEAD-002',
        firstName: 'First',
        lastName: 'Lead',
        email: 'lead2@example.com',
        referralCode: 'REF-LEAD2',
      });
      const leadAgent2 = await agentRepo.create({
        agentCode: 'LEAD-003',
        firstName: 'Second',
        lastName: 'Lead',
        email: 'lead3@example.com',
        referralCode: 'REF-LEAD3',
      });

      // Create team with lead 1
      const created = await req.post('/api/v1/teams').send({
        name: 'Reassign Lead Team',
        teamLeadId: leadAgent1.id,
      });
      expect(created.body.teamLeadId).toBe(leadAgent1.id);

      // Reassign to lead 2
      const patchRes1 = await req
        .patch(`/api/v1/teams/${created.body.id}`)
        .send({ teamLeadId: leadAgent2.id });
      expect(patchRes1.status).toBe(200);
      expect(patchRes1.body.teamLeadId).toBe(leadAgent2.id);

      // Unassign team lead with null
      const patchRes2 = await req
        .patch(`/api/v1/teams/${created.body.id}`)
        .send({ teamLeadId: null });
      expect(patchRes2.status).toBe(200);
      expect(patchRes2.body.teamLeadId).toBeNull();
    });

    it('enriches team lead details and memberships in create, get, and list endpoints', async () => {
      const lead = await agentRepo.create({
        agentCode: 'LEAD-RETRIEVE',
        firstName: 'Elena',
        lastName: 'Rostova',
        email: 'elena.rostova@example.com',
        referralCode: 'REF-ELENA',
      });

      const createRes = await req.post('/api/v1/teams').send({
        name: 'Enriched Retrieval Team',
        description: 'Testing team lead details enrichment',
        teamLeadId: lead.id,
      });

      expect(createRes.status).toBe(201);
      expect(createRes.body.teamLead).toBeDefined();
      expect(createRes.body.teamLead).toMatchObject({
        id: lead.id,
        agentCode: 'LEAD-RETRIEVE',
        firstName: 'Elena',
        lastName: 'Rostova',
        email: 'elena.rostova@example.com',
      });

      const getRes = await req.get(`/api/v1/teams/${createRes.body.id}`);
      expect(getRes.status).toBe(200);
      expect(getRes.body.teamLead).toMatchObject({
        agentCode: 'LEAD-RETRIEVE',
        firstName: 'Elena',
      });

      const listRes = await req.get('/api/v1/teams');
      expect(listRes.status).toBe(200);
      expect(Array.isArray(listRes.body)).toBe(true);
      const found = listRes.body.find((t: any) => t.id === createRes.body.id);
      expect(found).toBeDefined();
      expect(found.name).toBe('Enriched Retrieval Team');
      expect(found.teamLead).toMatchObject({
        agentCode: 'LEAD-RETRIEVE',
        firstName: 'Elena',
      });
      expect(found._count).toBeDefined();
    });
  });
});



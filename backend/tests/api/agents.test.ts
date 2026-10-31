import { describe, it, expect, beforeEach } from 'vitest';
import { randomUUID } from 'crypto';
import { AdminRole } from '@prisma/client';
import { createApp } from '../../src/app';
import { InMemoryAgentRepository } from '../../src/modules/agents/agents.repository';
import { InMemoryAuthRepository } from '../../src/modules/auth/auth.repository';
import { authenticatedRequest, createTestSession } from '../helpers/auth.helper';

describe('Agents API (/api/v1/agents)', () => {
  let appInstance: ReturnType<typeof createApp>;
  let agentRepo: InMemoryAgentRepository;
  let authRepo: InMemoryAuthRepository;
  let req: ReturnType<typeof authenticatedRequest>;

  beforeEach(async () => {
    agentRepo = new InMemoryAgentRepository();
    authRepo = new InMemoryAuthRepository();
    const session = await createTestSession(authRepo, { role: AdminRole.ADMIN });
    appInstance = createApp({ agentRepo, authRepo });
    req = authenticatedRequest(appInstance, session.authHeader);
  });

  it('creates an agent with 201 Created and default ACTIVE status', async () => {
    const payload = {
      agentCode: 'AGT-001',
      firstName: 'Alice',
      lastName: 'Walker',
      email: 'alice@example.com',
      phone: '+1-555-0100',
      referralCode: 'REF-ALICE',
    };

    const res = await req
      .post('/api/v1/agents')
      .send(payload);

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      agentCode: 'AGT-001',
      firstName: 'Alice',
      lastName: 'Walker',
      email: 'alice@example.com',
      status: 'ACTIVE',
      referralCode: 'REF-ALICE',
    });
    expect(res.body.id).toBeDefined();
  });

  it('rejects duplicate agentCode with 409 DUPLICATE_RESOURCE', async () => {
    await req
      .post('/api/v1/agents')
      .send({
        agentCode: 'AGT-DUP',
        firstName: 'First',
        lastName: 'Agent',
        email: 'first@example.com',
        referralCode: 'REF-FIRST',
      });

    const res = await req
      .post('/api/v1/agents')
      .send({
        agentCode: 'AGT-DUP',
        firstName: 'Second',
        lastName: 'Agent',
        email: 'second@example.com',
        referralCode: 'REF-SECOND',
      });

    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      code: 'DUPLICATE_RESOURCE',
      message: "Agent code 'AGT-DUP' is already registered.",
    });
  });

  it('rejects duplicate email with 409 DUPLICATE_RESOURCE', async () => {
    await req
      .post('/api/v1/agents')
      .send({
        agentCode: 'AGT-002',
        firstName: 'Two',
        lastName: 'Agent',
        email: 'dup@example.com',
        referralCode: 'REF-TWO',
      });

    const res = await req
      .post('/api/v1/agents')
      .send({
        agentCode: 'AGT-003',
        firstName: 'Three',
        lastName: 'Agent',
        email: 'dup@example.com',
        referralCode: 'REF-THREE',
      });

    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      code: 'DUPLICATE_RESOURCE',
      message: "Email 'dup@example.com' is already registered to another agent.",
    });
  });

  it('returns paginated agents and filters by search query', async () => {
    await req.post('/api/v1/agents').send({
      agentCode: 'AGT-101',
      firstName: 'Jane',
      lastName: 'Doe',
      email: 'jane@example.com',
      referralCode: 'REF-JANE',
    });
    await req.post('/api/v1/agents').send({
      agentCode: 'AGT-102',
      firstName: 'John',
      lastName: 'Smith',
      email: 'john@example.com',
      referralCode: 'REF-JOHN',
    });

    const listRes = await req.get('/api/v1/agents');
    expect(listRes.status).toBe(200);
    expect(listRes.body.total).toBe(2);
    expect(listRes.body.items).toHaveLength(2);

    const searchRes = await req.get('/api/v1/agents?search=Smith');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.total).toBe(1);
    expect(searchRes.body.items[0].lastName).toBe('Smith');
  });

  it('gets an agent by ID and returns 404 for unknown ID', async () => {
    const createRes = await req.post('/api/v1/agents').send({
      agentCode: 'AGT-200',
      firstName: 'Sarah',
      lastName: 'Connor',
      email: 'sarah@example.com',
      referralCode: 'REF-SARAH',
    });

    const id = createRes.body.id;
    const getRes = await req.get(`/api/v1/agents/${id}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.firstName).toBe('Sarah');

    const randomNonExistentUuid = randomUUID();
    const notFoundRes = await req.get(`/api/v1/agents/${randomNonExistentUuid}`);
    expect(notFoundRes.status).toBe(404);
    expect(notFoundRes.body.error).toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('updates an agent successfully', async () => {
    const createRes = await req.post('/api/v1/agents').send({
      agentCode: 'AGT-300',
      firstName: 'Bob',
      lastName: 'Builder',
      email: 'bob@example.com',
      referralCode: 'REF-BOB',
    });

    const id = createRes.body.id;
    const updateRes = await req
      .patch(`/api/v1/agents/${id}`)
      .send({ firstName: 'Robert', phone: '+1-555-9999' });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.firstName).toBe('Robert');
    expect(updateRes.body.phone).toBe('+1-555-9999');
  });

  it('deactivates and activates an agent non-destructively', async () => {
    const createRes = await req.post('/api/v1/agents').send({
      agentCode: 'AGT-400',
      firstName: 'David',
      lastName: 'Hassel',
      email: 'david@example.com',
      referralCode: 'REF-DAVID',
    });

    const id = createRes.body.id;

    const deactRes = await req.post(`/api/v1/agents/${id}/deactivate`);
    expect(deactRes.status).toBe(200);
    expect(deactRes.body.status).toBe('INACTIVE');

    const actRes = await req.post(`/api/v1/agents/${id}/activate`);
    expect(actRes.status).toBe(200);
    expect(actRes.body.status).toBe('ACTIVE');
  });

  it('returns 400 VALIDATION_FAILED when email format is invalid', async () => {
    const res = await req.post('/api/v1/agents').send({
      agentCode: 'AGT-500',
      firstName: 'Test',
      lastName: 'Agent',
      email: 'not-an-email',
      referralCode: 'REF-INVALID',
    });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({
      code: 'VALIDATION_FAILED',
    });
  });

  describe('Referral Code Optionality and Validation', () => {
    it('successfully creates an agent when referralCode is omitted (missing)', async () => {
      const res = await req.post('/api/v1/agents').send({
        agentCode: 'AGT-NO-REF-1',
        firstName: 'John',
        lastName: 'NoRef',
        email: 'noref1@example.com',
        phone: '+91 98765 00001',
      });

      expect(res.status).toBe(201);
      expect(res.body.agentCode).toBe('AGT-NO-REF-1');
      expect(res.body.referralCode).toBeNull();
    });

    it('successfully creates an agent when referralCode is explicitly null', async () => {
      const res = await req.post('/api/v1/agents').send({
        agentCode: 'AGT-NULL-REF',
        firstName: 'Jane',
        lastName: 'NullRef',
        email: 'nullref@example.com',
        phone: '+91 98765 00002',
        referralCode: null,
      });

      expect(res.status).toBe(201);
      expect(res.body.agentCode).toBe('AGT-NULL-REF');
      expect(res.body.referralCode).toBeNull();
    });

    it('successfully creates an agent when referralCode is an empty string', async () => {
      const res = await req.post('/api/v1/agents').send({
        agentCode: 'AGT-EMPTY-REF',
        firstName: 'Bob',
        lastName: 'EmptyRef',
        email: 'emptyref@example.com',
        phone: '+91 98765 00003',
        referralCode: '',
      });

      expect(res.status).toBe(201);
      expect(res.body.agentCode).toBe('AGT-EMPTY-REF');
      expect(res.body.referralCode).toBeNull();
    });

    it('allows multiple agents without referralCode without conflict', async () => {
      const res1 = await req.post('/api/v1/agents').send({
        agentCode: 'AGT-MULTI-1',
        firstName: 'Multi',
        lastName: 'One',
        email: 'multi1@example.com',
        referralCode: '',
      });
      expect(res1.status).toBe(201);
      expect(res1.body.referralCode).toBeNull();

      const res2 = await req.post('/api/v1/agents').send({
        agentCode: 'AGT-MULTI-2',
        firstName: 'Multi',
        lastName: 'Two',
        email: 'multi2@example.com',
        referralCode: null,
      });
      expect(res2.status).toBe(201);
      expect(res2.body.referralCode).toBeNull();
    });

    it('successfully creates an agent when a valid referralCode is provided', async () => {
      const res = await req.post('/api/v1/agents').send({
        agentCode: 'AGT-VALID-REF',
        firstName: 'Valid',
        lastName: 'Agent',
        email: 'validref@example.com',
        phone: '+91 98765 00004',
        referralCode: 'REF-VALID01',
      });

      expect(res.status).toBe(201);
      expect(res.body.agentCode).toBe('AGT-VALID-REF');
      expect(res.body.referralCode).toBe('REF-VALID01');
    });

    it('rejects registration when referralCode is provided but has invalid format', async () => {
      const res = await req.post('/api/v1/agents').send({
        agentCode: 'AGT-BAD-REF',
        firstName: 'Bad',
        lastName: 'Ref',
        email: 'badref@example.com',
        referralCode: 'X', // min 2 characters
      });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatchObject({
        code: 'VALIDATION_FAILED',
      });
    });

    it('rejects registration when referralCode is provided and already exists', async () => {
      await req.post('/api/v1/agents').send({
        agentCode: 'AGT-REF-EXIST-1',
        firstName: 'Exist',
        lastName: 'One',
        email: 'exist1@example.com',
        referralCode: 'REF-SHARED',
      });

      const res = await req.post('/api/v1/agents').send({
        agentCode: 'AGT-REF-EXIST-2',
        firstName: 'Exist',
        lastName: 'Two',
        email: 'exist2@example.com',
        referralCode: 'REF-SHARED',
      });

      expect(res.status).toBe(409);
      expect(res.body.error).toMatchObject({
        code: 'DUPLICATE_RESOURCE',
        message: "Referral code 'REF-SHARED' is already in use.",
      });
    });

    it('blocks registration when mandatory fields are missing', async () => {
      // Missing agentCode
      const res1 = await req.post('/api/v1/agents').send({
        firstName: 'John',
        lastName: 'Doe',
        email: 'john.doe@example.com',
      });
      expect(res1.status).toBe(400);

      // Missing firstName
      const res2 = await req.post('/api/v1/agents').send({
        agentCode: 'AGT-MANDATORY',
        lastName: 'Doe',
        email: 'john.doe@example.com',
      });
      expect(res2.status).toBe(400);

      // Missing lastName
      const res3 = await req.post('/api/v1/agents').send({
        agentCode: 'AGT-MANDATORY',
        firstName: 'John',
        email: 'john.doe@example.com',
      });
      expect(res3.status).toBe(400);

      // Missing email
      const res4 = await req.post('/api/v1/agents').send({
        agentCode: 'AGT-MANDATORY',
        firstName: 'John',
        lastName: 'Doe',
      });
      expect(res4.status).toBe(400);
    });
  });
});

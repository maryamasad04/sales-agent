import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'crypto';
import { createApp } from '../../src/app';
import { InMemoryAgentRepository } from '../../src/modules/agents/agents.repository';

describe('Agents API (/api/v1/agents)', () => {
  let appInstance: ReturnType<typeof createApp>;
  let agentRepo: InMemoryAgentRepository;

  beforeEach(() => {
    agentRepo = new InMemoryAgentRepository();
    appInstance = createApp({ agentRepo });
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

    const res = await request(appInstance)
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
    await request(appInstance)
      .post('/api/v1/agents')
      .send({
        agentCode: 'AGT-DUP',
        firstName: 'First',
        lastName: 'Agent',
        email: 'first@example.com',
        referralCode: 'REF-FIRST',
      });

    const res = await request(appInstance)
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
    await request(appInstance)
      .post('/api/v1/agents')
      .send({
        agentCode: 'AGT-002',
        firstName: 'Two',
        lastName: 'Agent',
        email: 'dup@example.com',
        referralCode: 'REF-TWO',
      });

    const res = await request(appInstance)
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
    await request(appInstance).post('/api/v1/agents').send({
      agentCode: 'AGT-101',
      firstName: 'Jane',
      lastName: 'Doe',
      email: 'jane@example.com',
      referralCode: 'REF-JANE',
    });
    await request(appInstance).post('/api/v1/agents').send({
      agentCode: 'AGT-102',
      firstName: 'John',
      lastName: 'Smith',
      email: 'john@example.com',
      referralCode: 'REF-JOHN',
    });

    const listRes = await request(appInstance).get('/api/v1/agents');
    expect(listRes.status).toBe(200);
    expect(listRes.body.total).toBe(2);
    expect(listRes.body.items).toHaveLength(2);

    const searchRes = await request(appInstance).get('/api/v1/agents?search=Smith');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.total).toBe(1);
    expect(searchRes.body.items[0].lastName).toBe('Smith');
  });

  it('gets an agent by ID and returns 404 for unknown ID', async () => {
    const createRes = await request(appInstance).post('/api/v1/agents').send({
      agentCode: 'AGT-200',
      firstName: 'Sarah',
      lastName: 'Connor',
      email: 'sarah@example.com',
      referralCode: 'REF-SARAH',
    });

    const id = createRes.body.id;
    const getRes = await request(appInstance).get(`/api/v1/agents/${id}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.firstName).toBe('Sarah');

    const randomNonExistentUuid = randomUUID();
    const notFoundRes = await request(appInstance).get(`/api/v1/agents/${randomNonExistentUuid}`);
    expect(notFoundRes.status).toBe(404);
    expect(notFoundRes.body.error).toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('updates an agent successfully', async () => {
    const createRes = await request(appInstance).post('/api/v1/agents').send({
      agentCode: 'AGT-300',
      firstName: 'Bob',
      lastName: 'Builder',
      email: 'bob@example.com',
      referralCode: 'REF-BOB',
    });

    const id = createRes.body.id;
    const updateRes = await request(appInstance)
      .patch(`/api/v1/agents/${id}`)
      .send({ firstName: 'Robert', phone: '+1-555-9999' });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.firstName).toBe('Robert');
    expect(updateRes.body.phone).toBe('+1-555-9999');
  });

  it('deactivates and activates an agent non-destructively', async () => {
    const createRes = await request(appInstance).post('/api/v1/agents').send({
      agentCode: 'AGT-400',
      firstName: 'David',
      lastName: 'Hassel',
      email: 'david@example.com',
      referralCode: 'REF-DAVID',
    });

    const id = createRes.body.id;

    const deactRes = await request(appInstance).post(`/api/v1/agents/${id}/deactivate`);
    expect(deactRes.status).toBe(200);
    expect(deactRes.body.status).toBe('INACTIVE');

    const actRes = await request(appInstance).post(`/api/v1/agents/${id}/activate`);
    expect(actRes.status).toBe(200);
    expect(actRes.body.status).toBe('ACTIVE');
  });

  it('returns 400 VALIDATION_FAILED when email format is invalid', async () => {
    const res = await request(appInstance).post('/api/v1/agents').send({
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
});

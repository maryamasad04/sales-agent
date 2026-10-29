import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app';
import { InMemoryAuthRepository } from '../../src/modules/auth/auth.repository';
import { hashPassword } from '../../src/modules/auth/password.util';

describe('Admin Authentication API (/api/v1/auth)', () => {
  let appInstance: ReturnType<typeof createApp>;
  let authRepo: InMemoryAuthRepository;

  beforeEach(async () => {
    authRepo = new InMemoryAuthRepository();
    appInstance = createApp({ authRepo });

    // Seed test administrator
    await authRepo.createAdmin({
      email: 'admin@salesagent.com',
      passwordHash: hashPassword('SecurePass123!'),
      firstName: 'Lead',
      lastName: 'Administrator',
    });
  });

  it('logs in successfully with valid credentials and returns a session token', async () => {
    const res = await request(appInstance).post('/api/v1/auth/login').send({
      email: 'admin@salesagent.com',
      password: 'SecurePass123!',
    });

    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
    expect(res.body.token).toHaveLength(64);
    expect(res.body.admin).toMatchObject({
      email: 'admin@salesagent.com',
      firstName: 'Lead',
      lastName: 'Administrator',
      role: 'ADMIN',
    });
  });

  it('rejects invalid password with 401 UNAUTHENTICATED', async () => {
    const res = await request(appInstance).post('/api/v1/auth/login').send({
      email: 'admin@salesagent.com',
      password: 'WrongPassword!',
    });

    expect(res.status).toBe(401);
    expect(res.body.error).toMatchObject({
      code: 'UNAUTHENTICATED',
    });
  });

  it('locks account after 5 consecutive failed login attempts', async () => {
    for (let i = 0; i < 4; i++) {
      const failRes = await request(appInstance).post('/api/v1/auth/login').send({
        email: 'admin@salesagent.com',
        password: 'BadPassword!',
      });
      expect(failRes.status).toBe(401);
    }

    // 5th attempt triggers lockout
    const fifthFail = await request(appInstance).post('/api/v1/auth/login').send({
      email: 'admin@salesagent.com',
      password: 'BadPassword!',
    });
    expect(fifthFail.status).toBe(401);

    // 6th attempt is blocked by lockout with 403 FORBIDDEN
    const blockedRes = await request(appInstance).post('/api/v1/auth/login').send({
      email: 'admin@salesagent.com',
      password: 'SecurePass123!',
    });
    expect(blockedRes.status).toBe(403);
    expect(blockedRes.body.error).toMatchObject({
      code: 'FORBIDDEN',
    });
    expect(blockedRes.body.error.message).toContain('Account is temporarily locked');
  });

  it('authorizes requests with valid session token and rejects when token is missing', async () => {
    const loginRes = await request(appInstance).post('/api/v1/auth/login').send({
      email: 'admin@salesagent.com',
      password: 'SecurePass123!',
    });
    const token = loginRes.body.token;

    // Authorized request
    const authRes = await request(appInstance)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(authRes.status).toBe(200);
    expect(authRes.body.email).toBe('admin@salesagent.com');

    // Missing token
    const unauthRes = await request(appInstance).get('/api/v1/auth/me');
    expect(unauthRes.status).toBe(401);
  });

  it('revokes session on logout, preventing further authenticated requests', async () => {
    const loginRes = await request(appInstance).post('/api/v1/auth/login').send({
      email: 'admin@salesagent.com',
      password: 'SecurePass123!',
    });
    const token = loginRes.body.token;

    // Logout
    const logoutRes = await request(appInstance)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${token}`);
    expect(logoutRes.status).toBe(200);

    // Request after logout must fail
    const postLogoutRes = await request(appInstance)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(postLogoutRes.status).toBe(401);
  });
});

import { describe, it, expect } from 'vitest';
import request from 'supertest';
import express from 'express';
import { Prisma } from '@prisma/client';
import app from '../../src/app';
import { errorMiddleware } from '../../src/shared/middleware/error.middleware';
import { requestIdMiddleware } from '../../src/shared/middleware/request-id.middleware';

describe('API Error Handling and Middleware', () => {
  it('generates an X-Request-Id header when none is provided', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.headers['x-request-id']).toBeDefined();
    expect(res.headers['x-request-id']).toMatch(/^req_/);
  });

  it('preserves client-supplied X-Request-Id header', async () => {
    const customId = 'client-req-999888';
    const res = await request(app)
      .get('/health')
      .set('x-request-id', customId);

    expect(res.status).toBe(200);
    expect(res.headers['x-request-id']).toBe(customId);
  });

  it('formats 404 errors with required fields and requestId', async () => {
    const res = await request(app).get('/api/v1/non-existent-endpoint');
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({
      code: 'NOT_FOUND',
      error: 'Endpoint not found',
    });
    expect(res.body.requestId).toBeDefined();
  });

  it('formats validation errors with error envelope and field-level details', async () => {
    const { InMemoryAuthRepository } = await import('../../src/modules/auth/auth.repository');
    const { createTestSession } = await import('../helpers/auth.helper');
    const { createApp } = await import('../../src/app');
    const authRepo = new InMemoryAuthRepository();
    const session = await createTestSession(authRepo);
    const authedApp = createApp({ authRepo });

    const res = await request(authedApp)
      .post('/api/v1/incentive-rules/preview')
      .set('Authorization', session.authHeader)
      .send({}); // completely empty body

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
    expect(res.body.error).toMatchObject({
      code: 'VALIDATION_FAILED',
    });
    expect(res.body.error.details).toBeInstanceOf(Array);
    expect(res.body.error.requestId).toBeDefined();
  });

  describe('Prisma Error Translation', () => {
    it('translates P2002 unique constraint violation to 409 DUPLICATE_RESOURCE', async () => {
      const testApp = express();
      testApp.use(requestIdMiddleware);
      testApp.get('/test-p2002', () => {
        throw new Prisma.PrismaClientKnownRequestError('Unique constraint failed on the fields: (`email`)', {
          code: 'P2002',
          clientVersion: '5.0.0',
        });
      });
      testApp.use(errorMiddleware);

      const res = await request(testApp).get('/test-p2002');
      expect(res.status).toBe(409);
      expect(res.body.error).toMatchObject({
        code: 'DUPLICATE_RESOURCE',
        message: 'A resource with the specified unique value(s) already exists.',
      });
      expect(res.body.error.requestId).toBeDefined();
      expect(res.text).not.toContain('Unique constraint failed');
    });

    it('translates P2003 foreign key constraint violation to 400 VALIDATION_FAILED', async () => {
      const testApp = express();
      testApp.use(requestIdMiddleware);
      testApp.get('/test-p2003', () => {
        throw new Prisma.PrismaClientKnownRequestError('Foreign key constraint failed on the field: `team_id`', {
          code: 'P2003',
          clientVersion: '5.0.0',
        });
      });
      testApp.use(errorMiddleware);

      const res = await request(testApp).get('/test-p2003');
      expect(res.status).toBe(400);
      expect(res.body.error).toMatchObject({
        code: 'VALIDATION_FAILED',
        message: 'Referenced entity does not exist or relation constraint was violated.',
      });
      expect(res.body.error.requestId).toBeDefined();
      expect(res.text).not.toContain('Foreign key constraint failed');
    });

    it('translates P2025 record not found to 404 NOT_FOUND', async () => {
      const testApp = express();
      testApp.use(requestIdMiddleware);
      testApp.get('/test-p2025', () => {
        throw new Prisma.PrismaClientKnownRequestError('An operation failed because it depends on one or more records that were required but not found', {
          code: 'P2025',
          clientVersion: '5.0.0',
        });
      });
      testApp.use(errorMiddleware);

      const res = await request(testApp).get('/test-p2025');
      expect(res.status).toBe(404);
      expect(res.body.error).toMatchObject({
        code: 'NOT_FOUND',
        message: 'Requested record was not found.',
      });
      expect(res.body.error.requestId).toBeDefined();
    });

    it('masks unmapped Prisma errors as safe 500 INTERNAL_SERVER_ERROR without leaking SQL or internals', async () => {
      const testApp = express();
      testApp.use(requestIdMiddleware);
      testApp.get('/test-p2010', () => {
        throw new Prisma.PrismaClientKnownRequestError('Raw query failed. Code: `42601`. Message: `syntax error in SELECT * FROM sensitive_table`', {
          code: 'P2010',
          clientVersion: '5.0.0',
        });
      });
      testApp.use(errorMiddleware);

      const res = await request(testApp).get('/test-p2010');
      expect(res.status).toBe(500);
      expect(res.body.error).toMatchObject({
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected internal server error occurred.',
      });
      expect(res.body.error.requestId).toBeDefined();
      expect(res.text).not.toContain('sensitive_table');
      expect(res.text).not.toContain('syntax error');
    });
  });
});

import { randomBytes, randomUUID } from 'crypto';
import { AdminRole, AdminStatus } from '@prisma/client';
import request from 'supertest';
import { Application } from 'express';
import { IAuthRepository } from '../../src/modules/auth/auth.repository';
import { hashPassword, hashSessionToken } from '../../src/modules/auth/password.util';

export interface TestSessionResult {
  admin: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    role: AdminRole;
    status: AdminStatus;
  };
  token: string;
  authHeader: string;
}

/**
 * Creates a deterministic, valid authenticated session for a test user with the specified role.
 */
export async function createTestSession(
  authRepo: IAuthRepository,
  options?: {
    role?: AdminRole;
    email?: string;
    firstName?: string;
    lastName?: string;
    expired?: boolean;
    revoked?: boolean;
    status?: AdminStatus;
  }
): Promise<TestSessionResult> {
  const role = options?.role || AdminRole.ADMIN;
  const status = options?.status || AdminStatus.ACTIVE;
  const email = options?.email || `test-${role.toLowerCase()}-${randomUUID().substring(0, 8)}@salesagent.com`;
  const firstName = options?.firstName || 'Test';
  const lastName = options?.lastName || role;

  const admin = await authRepo.createAdmin({
    email,
    passwordHash: hashPassword('TestSecret123!'),
    firstName,
    lastName,
    role,
  });

  if (status !== AdminStatus.ACTIVE) {
    await authRepo.updateAdmin(admin.id, { status });
  }

  const rawToken = randomBytes(32).toString('hex');
  const sessionTokenHash = hashSessionToken(rawToken);

  const now = Date.now();
  const expiresAt = options?.expired
    ? new Date(now - 3600 * 1000) // 1 hour in the past
    : new Date(now + 24 * 3600 * 1000); // 24 hours in the future

  const session = await authRepo.createSession({
    adminId: admin.id,
    sessionTokenHash,
    expiresAt,
    userAgentSummary: 'TestAgent/1.0',
    ipAddress: '127.0.0.1',
  });

  if (options?.revoked) {
    await authRepo.revokeSession(sessionTokenHash);
  }

  return {
    admin: {
      id: admin.id,
      email: admin.email,
      firstName: admin.firstName,
      lastName: admin.lastName,
      role: admin.role,
      status: admin.status,
    },
    token: rawToken,
    authHeader: `Bearer ${rawToken}`,
  };
}

/**
 * Returns a supertest request proxy that automatically sets the Authorization header for all requests.
 */
export function authenticatedRequest(app: Application, authHeader: string) {
  return {
    get: (url: string) => request(app).get(url).set('Authorization', authHeader),
    post: (url: string) => request(app).post(url).set('Authorization', authHeader),
    put: (url: string) => request(app).put(url).set('Authorization', authHeader),
    patch: (url: string) => request(app).patch(url).set('Authorization', authHeader),
    delete: (url: string) => request(app).delete(url).set('Authorization', authHeader),
  };
}

/**
 * Creates an Express test app with a deterministic authenticated session and returns both app and auth headers.
 */
export async function createAuthenticatedTestApp(
  deps: import('../../src/routes/v1').V1RouterDependencies = {},
  role: AdminRole = AdminRole.ADMIN
) {
  const authRepo = deps.authRepo || new (await import('../../src/modules/auth/auth.repository')).InMemoryAuthRepository();
  deps.authRepo = authRepo;
  const session = await createTestSession(authRepo, { role });
  const { createApp } = await import('../../src/app');
  const app = createApp(deps);
  return {
    app,
    authRepo,
    session,
    authHeader: session.authHeader,
    req: authenticatedRequest(app, session.authHeader),
  };
}


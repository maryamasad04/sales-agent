import { randomUUID } from 'crypto';
import { Administrator, AdminRole, AdminStatus, AuthSession } from '@prisma/client';
import { prisma } from '../../config/prisma';

export interface CreateAdminData {
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
  role?: AdminRole;
}

export interface CreateSessionData {
  adminId: string;
  sessionTokenHash: string;
  expiresAt: Date;
  userAgentSummary?: string;
  ipAddress?: string;
}

export interface IAuthRepository {
  findAdminByEmail(email: string): Promise<Administrator | null>;
  findAdminById(id: string): Promise<Administrator | null>;
  createAdmin(data: CreateAdminData): Promise<Administrator>;
  updateAdmin(id: string, data: Partial<Administrator>): Promise<Administrator>;
  createSession(data: CreateSessionData): Promise<AuthSession>;
  findSessionByHash(sessionTokenHash: string): Promise<(AuthSession & { administrator: Administrator }) | null>;
  revokeSession(sessionTokenHash: string): Promise<void>;
}

export class PrismaAuthRepository implements IAuthRepository {
  async findAdminByEmail(email: string): Promise<Administrator | null> {
    return prisma.administrator.findUnique({
      where: { email: email.toLowerCase() },
    });
  }

  async findAdminById(id: string): Promise<Administrator | null> {
    return prisma.administrator.findUnique({ where: { id } });
  }

  async createAdmin(data: CreateAdminData): Promise<Administrator> {
    return prisma.administrator.create({
      data: {
        email: data.email.toLowerCase(),
        passwordHash: data.passwordHash,
        firstName: data.firstName,
        lastName: data.lastName,
        role: data.role || AdminRole.ADMIN,
        status: AdminStatus.ACTIVE,
      },
    });
  }

  async updateAdmin(id: string, data: Partial<Administrator>): Promise<Administrator> {
    return prisma.administrator.update({
      where: { id },
      data,
    });
  }

  async createSession(data: CreateSessionData): Promise<AuthSession> {
    return prisma.authSession.create({
      data: {
        adminId: data.adminId,
        sessionTokenHash: data.sessionTokenHash,
        expiresAt: data.expiresAt,
        userAgentSummary: data.userAgentSummary,
        ipAddress: data.ipAddress,
        isRevoked: false,
      },
    });
  }

  async findSessionByHash(
    sessionTokenHash: string
  ): Promise<(AuthSession & { administrator: Administrator }) | null> {
    return prisma.authSession.findUnique({
      where: { sessionTokenHash },
      include: { administrator: true },
    });
  }

  async revokeSession(sessionTokenHash: string): Promise<void> {
    await prisma.authSession.updateMany({
      where: { sessionTokenHash },
      data: { isRevoked: true },
    });
  }
}

export class InMemoryAuthRepository implements IAuthRepository {
  private admins = new Map<string, Administrator>();
  private sessions = new Map<string, AuthSession>();

  async findAdminByEmail(email: string): Promise<Administrator | null> {
    for (const a of this.admins.values()) {
      if (a.email.toLowerCase() === email.toLowerCase()) return a;
    }
    return null;
  }

  async findAdminById(id: string): Promise<Administrator | null> {
    return this.admins.get(id) || null;
  }

  async createAdmin(data: CreateAdminData): Promise<Administrator> {
    const id = randomUUID();
    const now = new Date();
    const admin: Administrator = {
      id,
      email: data.email.toLowerCase(),
      passwordHash: data.passwordHash,
      firstName: data.firstName,
      lastName: data.lastName,
      role: data.role || AdminRole.ADMIN,
      status: AdminStatus.ACTIVE,
      totpSecretEncrypted: null,
      totpEnabled: false,
      failedLoginAttempts: 0,
      lockoutUntil: null,
      lastLoginAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.admins.set(id, admin);
    return admin;
  }

  async updateAdmin(id: string, data: Partial<Administrator>): Promise<Administrator> {
    const existing = this.admins.get(id);
    if (!existing) throw new Error('Admin not found');
    const updated: Administrator = {
      ...existing,
      ...data,
      updatedAt: new Date(),
    };
    this.admins.set(id, updated);
    return updated;
  }

  async createSession(data: CreateSessionData): Promise<AuthSession> {
    const id = randomUUID();
    const session: AuthSession = {
      id,
      adminId: data.adminId,
      sessionTokenHash: data.sessionTokenHash,
      userAgentSummary: data.userAgentSummary || null,
      ipAddress: data.ipAddress || null,
      expiresAt: data.expiresAt,
      isRevoked: false,
      createdAt: new Date(),
    };
    this.sessions.set(session.sessionTokenHash, session);
    return session;
  }

  async findSessionByHash(
    sessionTokenHash: string
  ): Promise<(AuthSession & { administrator: Administrator }) | null> {
    const session = this.sessions.get(sessionTokenHash);
    if (!session) return null;
    const admin = this.admins.get(session.adminId);
    if (!admin) return null;
    return { ...session, administrator: admin };
  }

  async revokeSession(sessionTokenHash: string): Promise<void> {
    const session = this.sessions.get(sessionTokenHash);
    if (session) {
      this.sessions.set(sessionTokenHash, { ...session, isRevoked: true });
    }
  }
}

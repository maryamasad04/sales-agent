import { randomUUID } from 'crypto';
import { AuditLog, Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';

export interface CreateAuditLogData {
  actorId?: string;
  actorEmail?: string;
  action: string;
  entityType: string;
  entityId: string;
  requestId?: string;
  ipAddress?: string;
  beforeState?: Record<string, unknown> | null;
  afterState?: Record<string, unknown> | null;
}

export interface ListAuditLogsQuery {
  entityType?: string;
  entityId?: string;
  action?: string;
  page?: number;
  limit?: number;
}

export interface IAuditRepository {
  create(data: CreateAuditLogData): Promise<AuditLog>;
  findMany(filters: ListAuditLogsQuery): Promise<{ items: AuditLog[]; total: number }>;
}

export class PrismaAuditRepository implements IAuditRepository {
  async create(data: CreateAuditLogData): Promise<AuditLog> {
    return prisma.auditLog.create({
      data: {
        actorId: data.actorId,
        actorEmail: data.actorEmail,
        action: data.action,
        entityType: data.entityType,
        entityId: data.entityId,
        requestId: data.requestId,
        ipAddress: data.ipAddress,
        beforeState: data.beforeState ? (data.beforeState as Prisma.InputJsonValue) : Prisma.JsonNull,
        afterState: data.afterState ? (data.afterState as Prisma.InputJsonValue) : Prisma.JsonNull,
      },
    });
  }

  async findMany(filters: ListAuditLogsQuery): Promise<{ items: AuditLog[]; total: number }> {
    const where: Prisma.AuditLogWhereInput = {};
    if (filters.entityType) where.entityType = filters.entityType;
    if (filters.entityId) where.entityId = filters.entityId;
    if (filters.action) where.action = filters.action;

    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.auditLog.count({ where }),
    ]);

    return { items, total };
  }
}

export class InMemoryAuditRepository implements IAuditRepository {
  private logs: AuditLog[] = [];

  async create(data: CreateAuditLogData): Promise<AuditLog> {
    const log: AuditLog = {
      id: randomUUID(),
      actorId: data.actorId || null,
      actorEmail: data.actorEmail || null,
      action: data.action,
      entityType: data.entityType,
      entityId: data.entityId,
      requestId: data.requestId || null,
      ipAddress: data.ipAddress || null,
      beforeState: (data.beforeState as any) || null,
      afterState: (data.afterState as any) || null,
      createdAt: new Date(),
    };
    this.logs.unshift(log);
    return log;
  }

  async findMany(filters: ListAuditLogsQuery): Promise<{ items: AuditLog[]; total: number }> {
    let list = [...this.logs];

    if (filters.entityType) list = list.filter((l) => l.entityType === filters.entityType);
    if (filters.entityId) list = list.filter((l) => l.entityId === filters.entityId);
    if (filters.action) list = list.filter((l) => l.action === filters.action);

    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const skip = (page - 1) * limit;

    return {
      items: list.slice(skip, skip + limit),
      total: list.length,
    };
  }
}

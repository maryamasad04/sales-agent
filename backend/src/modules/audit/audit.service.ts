import { AuditLog } from '@prisma/client';
import { CreateAuditLogData, IAuditRepository, ListAuditLogsQuery } from './audit.repository';

export interface FormattedAuditLogResponse {
  id: string;
  actorId: string | null;
  actorEmail: string | null;
  action: string;
  entityType: string;
  entityId: string;
  requestId: string | null;
  ipAddress: string | null;
  beforeState: Record<string, unknown> | null;
  afterState: Record<string, unknown> | null;
  createdAt: string;
}

export class AuditService {
  constructor(private readonly auditRepo: IAuditRepository) {}

  private formatLog(log: AuditLog): FormattedAuditLogResponse {
    return {
      id: log.id,
      actorId: log.actorId,
      actorEmail: log.actorEmail,
      action: log.action,
      entityType: log.entityType,
      entityId: log.entityId,
      requestId: log.requestId,
      ipAddress: log.ipAddress,
      beforeState: (log.beforeState as Record<string, unknown>) || null,
      afterState: (log.afterState as Record<string, unknown>) || null,
      createdAt: log.createdAt.toISOString(),
    };
  }

  async recordLog(data: CreateAuditLogData): Promise<FormattedAuditLogResponse> {
    const created = await this.auditRepo.create(data);
    return this.formatLog(created);
  }

  async listLogs(query: ListAuditLogsQuery): Promise<{
    items: FormattedAuditLogResponse[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const { items, total } = await this.auditRepo.findMany(query);

    return {
      items: items.map((l) => this.formatLog(l)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }
}

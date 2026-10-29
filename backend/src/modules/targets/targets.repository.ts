import { randomUUID } from 'crypto';
import { Prisma, SalesTarget, TargetStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { CreateTargetDto, ListTargetsQueryDto, UpdateTargetDto } from './targets.validation';

export interface ITargetRepository {
  create(data: CreateTargetDto): Promise<SalesTarget>;
  findById(id: string): Promise<SalesTarget | null>;
  findByTeamAndPeriod(teamId: string, period: string): Promise<SalesTarget | null>;
  findByAgentAndPeriod(agentId: string, period: string): Promise<SalesTarget | null>;
  update(id: string, data: UpdateTargetDto): Promise<SalesTarget>;
  findMany(filters: ListTargetsQueryDto): Promise<SalesTarget[]>;
}

export class PrismaTargetRepository implements ITargetRepository {
  async create(data: CreateTargetDto): Promise<SalesTarget> {
    return prisma.salesTarget.create({
      data: {
        teamId: data.teamId || null,
        agentId: data.agentId || null,
        period: data.period,
        targetAmount: new Prisma.Decimal(data.targetAmount),
        currency: data.currency || 'INR',
        status: TargetStatus.ACTIVE,
      },
    });
  }

  async findById(id: string): Promise<SalesTarget | null> {
    return prisma.salesTarget.findUnique({ where: { id } });
  }

  async findByTeamAndPeriod(teamId: string, period: string): Promise<SalesTarget | null> {
    return prisma.salesTarget.findFirst({
      where: { teamId, period },
    });
  }

  async findByAgentAndPeriod(agentId: string, period: string): Promise<SalesTarget | null> {
    return prisma.salesTarget.findFirst({
      where: { agentId, period },
    });
  }

  async update(id: string, data: UpdateTargetDto): Promise<SalesTarget> {
    const updateData: Prisma.SalesTargetUpdateInput = {};
    if (data.targetAmount) {
      updateData.targetAmount = new Prisma.Decimal(data.targetAmount);
    }
    if (data.status) {
      updateData.status = data.status;
    }
    return prisma.salesTarget.update({
      where: { id },
      data: updateData,
    });
  }

  async findMany(filters: ListTargetsQueryDto): Promise<SalesTarget[]> {
    const where: Prisma.SalesTargetWhereInput = {};
    if (filters.teamId) where.teamId = filters.teamId;
    if (filters.agentId) where.agentId = filters.agentId;
    if (filters.period) where.period = filters.period;

    return prisma.salesTarget.findMany({
      where,
      orderBy: [{ period: 'desc' }, { createdAt: 'desc' }],
    });
  }
}

export class InMemoryTargetRepository implements ITargetRepository {
  private targets: Map<string, SalesTarget> = new Map();

  async create(data: CreateTargetDto): Promise<SalesTarget> {
    const target: SalesTarget = {
      id: randomUUID(),
      teamId: data.teamId || null,
      agentId: data.agentId || null,
      period: data.period,
      targetAmount: new Prisma.Decimal(data.targetAmount),
      currency: data.currency || 'INR',
      status: TargetStatus.ACTIVE,
      version: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.targets.set(target.id, target);
    return target;
  }

  async findById(id: string): Promise<SalesTarget | null> {
    return this.targets.get(id) || null;
  }

  async findByTeamAndPeriod(teamId: string, period: string): Promise<SalesTarget | null> {
    for (const t of this.targets.values()) {
      if (t.teamId === teamId && t.period === period) return t;
    }
    return null;
  }

  async findByAgentAndPeriod(agentId: string, period: string): Promise<SalesTarget | null> {
    for (const t of this.targets.values()) {
      if (t.agentId === agentId && t.period === period) return t;
    }
    return null;
  }

  async update(id: string, data: UpdateTargetDto): Promise<SalesTarget> {
    const existing = this.targets.get(id);
    if (!existing) throw new Error('Target not found');
    const updated: SalesTarget = {
      ...existing,
      targetAmount: data.targetAmount ? new Prisma.Decimal(data.targetAmount) : existing.targetAmount,
      status: data.status || existing.status,
      version: existing.version + 1,
      updatedAt: new Date(),
    };
    this.targets.set(id, updated);
    return updated;
  }

  async findMany(filters: ListTargetsQueryDto): Promise<SalesTarget[]> {
    let list = Array.from(this.targets.values());
    if (filters.teamId) list = list.filter((t) => t.teamId === filters.teamId);
    if (filters.agentId) list = list.filter((t) => t.agentId === filters.agentId);
    if (filters.period) list = list.filter((t) => t.period === filters.period);
    return list;
  }
}

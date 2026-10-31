import { randomUUID } from 'crypto';
import { AgentStatus, SalesAgent } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { CreateAgentDto, ListAgentsQueryDto, UpdateAgentDto } from './agents.validation';

export interface IAgentRepository {
  create(data: CreateAgentDto): Promise<SalesAgent>;
  findById(id: string): Promise<SalesAgent | null>;
  findByCode(code: string): Promise<SalesAgent | null>;
  findByEmail(email: string): Promise<SalesAgent | null>;
  findByReferralCode(referralCode: string): Promise<SalesAgent | null>;
  update(id: string, data: UpdateAgentDto): Promise<SalesAgent>;
  findMany(filters: ListAgentsQueryDto): Promise<{ items: SalesAgent[]; total: number }>;
}

export class PrismaAgentRepository implements IAgentRepository {
  async create(data: CreateAgentDto): Promise<SalesAgent> {
    return prisma.salesAgent.create({
      data: {
        agentCode: data.agentCode,
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        phone: data.phone,
        referralCode: data.referralCode || null,
        status: AgentStatus.ACTIVE,
      },
    });
  }

  async findById(id: string): Promise<SalesAgent | null> {
    return prisma.salesAgent.findUnique({ where: { id } });
  }

  async findByCode(code: string): Promise<SalesAgent | null> {
    return prisma.salesAgent.findUnique({ where: { agentCode: code } });
  }

  async findByEmail(email: string): Promise<SalesAgent | null> {
    return prisma.salesAgent.findUnique({ where: { email } });
  }

  async findByReferralCode(referralCode: string): Promise<SalesAgent | null> {
    if (!referralCode) return null;
    return prisma.salesAgent.findUnique({ where: { referralCode } });
  }

  async update(id: string, data: UpdateAgentDto): Promise<SalesAgent> {
    return prisma.salesAgent.update({
      where: { id },
      data,
    });
  }

  async findMany(filters: ListAgentsQueryDto): Promise<{ items: SalesAgent[]; total: number }> {
    const where: Record<string, unknown> = {};

    if (filters.status) {
      where.status = filters.status;
    }

    if (filters.search && filters.search.trim().length > 0) {
      where.OR = [
        { agentCode: { contains: filters.search, mode: 'insensitive' } },
        { firstName: { contains: filters.search, mode: 'insensitive' } },
        { lastName: { contains: filters.search, mode: 'insensitive' } },
        { email: { contains: filters.search, mode: 'insensitive' } },
        { referralCode: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    const skip = (filters.page - 1) * filters.pageSize;
    const [items, total] = await Promise.all([
      prisma.salesAgent.findMany({
        where,
        skip,
        take: filters.pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.salesAgent.count({ where }),
    ]);

    return { items, total };
  }
}

/**
 * In-memory repository for isolated unit/integration tests without database side effects.
 */
export class InMemoryAgentRepository implements IAgentRepository {
  private agents: Map<string, SalesAgent> = new Map();

  async create(data: CreateAgentDto): Promise<SalesAgent> {
    const agent: SalesAgent = {
      id: randomUUID(),
      agentCode: data.agentCode,
      firstName: data.firstName,
      lastName: data.lastName,
      email: data.email,
      phone: data.phone || null,
      referralCode: data.referralCode || null,
      status: AgentStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.agents.set(agent.id, agent);
    return agent;
  }

  async findById(id: string): Promise<SalesAgent | null> {
    return this.agents.get(id) || null;
  }

  async findByCode(code: string): Promise<SalesAgent | null> {
    for (const a of this.agents.values()) {
      if (a.agentCode === code) return a;
    }
    return null;
  }

  async findByEmail(email: string): Promise<SalesAgent | null> {
    for (const a of this.agents.values()) {
      if (a.email.toLowerCase() === email.toLowerCase()) return a;
    }
    return null;
  }

  async findByReferralCode(referralCode: string): Promise<SalesAgent | null> {
    if (!referralCode) return null;
    for (const a of this.agents.values()) {
      if (a.referralCode && a.referralCode === referralCode) return a;
    }
    return null;
  }

  async update(id: string, data: UpdateAgentDto): Promise<SalesAgent> {
    const existing = this.agents.get(id);
    if (!existing) throw new Error('Agent not found');
    const updated: SalesAgent = {
      ...existing,
      ...data,
      updatedAt: new Date(),
    };
    this.agents.set(id, updated);
    return updated;
  }

  async findMany(filters: ListAgentsQueryDto): Promise<{ items: SalesAgent[]; total: number }> {
    let list = Array.from(this.agents.values());
    if (filters.status) {
      list = list.filter((a) => a.status === filters.status);
    }
    if (filters.search) {
      const q = filters.search.toLowerCase();
      list = list.filter(
        (a) =>
          a.agentCode.toLowerCase().includes(q) ||
          a.firstName.toLowerCase().includes(q) ||
          a.lastName.toLowerCase().includes(q) ||
          a.email.toLowerCase().includes(q)
      );
    }
    const total = list.length;
    const skip = (filters.page - 1) * filters.pageSize;
    const items = list.slice(skip, skip + filters.pageSize);
    return { items, total };
  }
}

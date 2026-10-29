import { randomUUID } from 'crypto';
import {
  AdjustmentType,
  AllocationStatus,
  IncentiveAllocation,
  Payout,
  PayoutAdjustment,
  PayoutStatus,
  Prisma,
  SalesAgent,
} from '@prisma/client';
import { prisma } from '../../config/prisma';
import { ListPayoutsQueryDto } from './payouts.validation';

export type PayoutWithRelations = Payout & {
  allocation?: (IncentiveAllocation & {
    agent?: Pick<SalesAgent, 'id' | 'agentCode' | 'firstName' | 'lastName'> | null;
  }) | null;
  adjustments: PayoutAdjustment[];
};

export interface CreatePayoutRepoData {
  allocationId: string;
  amount: string;
  paidOn: Date;
  paymentReference?: string;
  status?: PayoutStatus;
  recordedBy?: string;
  notes?: string;
}

export interface IPayoutRepository {
  recordPayout(
    data: CreatePayoutRepoData,
    newAllocationStatus: AllocationStatus
  ): Promise<PayoutWithRelations>;
  findById(id: string): Promise<PayoutWithRelations | null>;
  findByAllocationId(allocationId: string): Promise<PayoutWithRelations[]>;
  reversePayout(
    payoutId: string,
    adjustment: {
      reason: string;
      effectivePeriod: string;
      recordedBy?: string;
    },
    newAllocationStatus: AllocationStatus
  ): Promise<{ payout: PayoutWithRelations; adjustment: PayoutAdjustment }>;
  findMany(filters: ListPayoutsQueryDto): Promise<{ items: PayoutWithRelations[]; total: number }>;
  findAllocationById(allocationId: string): Promise<
    | (IncentiveAllocation & {
        payouts: Payout[];
        agent?: Pick<SalesAgent, 'id' | 'agentCode' | 'firstName' | 'lastName'> | null;
      })
    | null
  >;
}

export class PrismaPayoutRepository implements IPayoutRepository {
  private readonly defaultInclude = {
    allocation: {
      include: {
        agent: {
          select: { id: true, agentCode: true, firstName: true, lastName: true },
        },
      },
    },
    adjustments: {
      orderBy: { createdAt: 'desc' as const },
    },
  };

  async recordPayout(
    data: CreatePayoutRepoData,
    newAllocationStatus: AllocationStatus
  ): Promise<PayoutWithRelations> {
    return prisma.$transaction(async (tx) => {
      const payout = await tx.payout.create({
        data: {
          allocationId: data.allocationId,
          amount: new Prisma.Decimal(data.amount),
          paidOn: data.paidOn,
          paymentReference: data.paymentReference,
          status: data.status || PayoutStatus.RECORDED,
          recordedBy: data.recordedBy || '00000000-0000-0000-0000-000000000000',
          notes: data.notes,
        },
      });

      await tx.incentiveAllocation.update({
        where: { id: data.allocationId },
        data: { status: newAllocationStatus },
      });

      return tx.payout.findUniqueOrThrow({
        where: { id: payout.id },
        include: this.defaultInclude,
      });
    });
  }

  async findById(id: string): Promise<PayoutWithRelations | null> {
    return prisma.payout.findUnique({
      where: { id },
      include: this.defaultInclude,
    });
  }

  async findByAllocationId(allocationId: string): Promise<PayoutWithRelations[]> {
    return prisma.payout.findMany({
      where: { allocationId },
      include: this.defaultInclude,
      orderBy: { paidOn: 'desc' },
    });
  }

  async reversePayout(
    payoutId: string,
    adjustment: {
      reason: string;
      effectivePeriod: string;
      recordedBy?: string;
    },
    newAllocationStatus: AllocationStatus
  ): Promise<{ payout: PayoutWithRelations; adjustment: PayoutAdjustment }> {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.payout.findUniqueOrThrow({ where: { id: payoutId } });

      const updatedPayout = await tx.payout.update({
        where: { id: payoutId },
        data: { status: PayoutStatus.REVERSED },
        include: this.defaultInclude,
      });

      const adj = await tx.payoutAdjustment.create({
        data: {
          payoutId,
          allocationId: existing.allocationId,
          adjustmentType: AdjustmentType.REVERSAL,
          amount: existing.amount,
          reason: adjustment.reason,
          recordedBy: adjustment.recordedBy || '00000000-0000-0000-0000-000000000000',
          effectivePeriod: adjustment.effectivePeriod,
        },
      });

      await tx.incentiveAllocation.update({
        where: { id: existing.allocationId },
        data: { status: newAllocationStatus },
      });

      return { payout: updatedPayout, adjustment: adj };
    });
  }

  async findMany(filters: ListPayoutsQueryDto): Promise<{ items: PayoutWithRelations[]; total: number }> {
    const where: Prisma.PayoutWhereInput = {};
    if (filters.allocationId) where.allocationId = filters.allocationId;
    if (filters.status) where.status = filters.status;

    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      prisma.payout.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ paidOn: 'desc' }, { createdAt: 'desc' }],
        include: this.defaultInclude,
      }),
      prisma.payout.count({ where }),
    ]);

    return { items, total };
  }

  async findAllocationById(allocationId: string) {
    return prisma.incentiveAllocation.findUnique({
      where: { id: allocationId },
      include: {
        payouts: true,
        agent: { select: { id: true, agentCode: true, firstName: true, lastName: true } },
      },
    });
  }
}

export class InMemoryPayoutRepository implements IPayoutRepository {
  private payouts = new Map<string, Payout>();
  private adjustments = new Map<string, PayoutAdjustment>();
  private allocations = new Map<string, IncentiveAllocation>();
  private agents = new Map<string, SalesAgent>();

  setContext(deps: { allocations?: IncentiveAllocation[]; agents?: SalesAgent[] }): void {
    if (deps.allocations) {
      for (const a of deps.allocations) this.allocations.set(a.id, a);
    }
    if (deps.agents) {
      for (const ag of deps.agents) this.agents.set(ag.id, ag);
    }
  }

  private hydrate(payout: Payout): PayoutWithRelations {
    const allocation = this.allocations.get(payout.allocationId);
    const agent = allocation ? this.agents.get(allocation.agentId) : null;
    const adjList = Array.from(this.adjustments.values())
      .filter((adj) => adj.payoutId === payout.id)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    return {
      ...payout,
      allocation: allocation
        ? {
            ...allocation,
            agent: agent ? { id: agent.id, agentCode: agent.agentCode, firstName: agent.firstName, lastName: agent.lastName } : null,
          }
        : null,
      adjustments: adjList,
    };
  }

  async recordPayout(
    data: CreatePayoutRepoData,
    newAllocationStatus: AllocationStatus
  ): Promise<PayoutWithRelations> {
    const id = randomUUID();
    const now = new Date();
    const payout: Payout = {
      id,
      allocationId: data.allocationId,
      amount: new Prisma.Decimal(data.amount),
      paidOn: data.paidOn,
      paymentReference: data.paymentReference || null,
      status: data.status || PayoutStatus.RECORDED,
      recordedBy: data.recordedBy || '00000000-0000-0000-0000-000000000000',
      notes: data.notes || null,
      createdAt: now,
      updatedAt: now,
    };
    this.payouts.set(id, payout);

    const alloc = this.allocations.get(data.allocationId);
    if (alloc) {
      this.allocations.set(data.allocationId, { ...alloc, status: newAllocationStatus, updatedAt: now });
    }

    return this.hydrate(payout);
  }

  async findById(id: string): Promise<PayoutWithRelations | null> {
    const p = this.payouts.get(id);
    if (!p) return null;
    return this.hydrate(p);
  }

  async findByAllocationId(allocationId: string): Promise<PayoutWithRelations[]> {
    return Array.from(this.payouts.values())
      .filter((p) => p.allocationId === allocationId)
      .map((p) => this.hydrate(p))
      .sort((a, b) => b.paidOn.getTime() - a.paidOn.getTime());
  }

  async reversePayout(
    payoutId: string,
    adjustment: {
      reason: string;
      effectivePeriod: string;
      recordedBy?: string;
    },
    newAllocationStatus: AllocationStatus
  ): Promise<{ payout: PayoutWithRelations; adjustment: PayoutAdjustment }> {
    const p = this.payouts.get(payoutId);
    if (!p) throw new Error('Payout not found');

    const now = new Date();
    const updatedPayout: Payout = {
      ...p,
      status: PayoutStatus.REVERSED,
      updatedAt: now,
    };
    this.payouts.set(payoutId, updatedPayout);

    const adjId = randomUUID();
    const adj: PayoutAdjustment = {
      id: adjId,
      payoutId,
      allocationId: p.allocationId,
      adjustmentType: AdjustmentType.REVERSAL,
      amount: p.amount,
      reason: adjustment.reason,
      recordedBy: adjustment.recordedBy || '00000000-0000-0000-0000-000000000000',
      effectivePeriod: adjustment.effectivePeriod,
      createdAt: now,
    };
    this.adjustments.set(adjId, adj);

    const alloc = this.allocations.get(p.allocationId);
    if (alloc) {
      this.allocations.set(p.allocationId, { ...alloc, status: newAllocationStatus, updatedAt: now });
    }

    return { payout: this.hydrate(updatedPayout), adjustment: adj };
  }

  async findMany(filters: ListPayoutsQueryDto): Promise<{ items: PayoutWithRelations[]; total: number }> {
    let list = Array.from(this.payouts.values());

    if (filters.allocationId) list = list.filter((p) => p.allocationId === filters.allocationId);
    if (filters.status) list = list.filter((p) => p.status === filters.status);

    list.sort((a, b) => b.paidOn.getTime() - a.paidOn.getTime());

    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const skip = (page - 1) * limit;

    return {
      items: list.slice(skip, skip + limit).map((p) => this.hydrate(p)),
      total: list.length,
    };
  }

  async findAllocationById(allocationId: string) {
    const a = this.allocations.get(allocationId);
    if (!a) return null;

    const payouts = Array.from(this.payouts.values()).filter((p) => p.allocationId === allocationId);
    const agent = this.agents.get(a.agentId);

    return {
      ...a,
      payouts,
      agent: agent ? { id: agent.id, agentCode: agent.agentCode, firstName: agent.firstName, lastName: agent.lastName } : null,
    };
  }
}

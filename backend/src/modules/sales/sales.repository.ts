import { randomUUID } from 'crypto';
import {
  AttributionMethod,
  Prisma,
  SaleChannel,
  SaleStatus,
  SalesAgent,
  SalesAttribution,
  SalesRecord,
} from '@prisma/client';
import { prisma } from '../../config/prisma';
import { ListSalesQueryDto } from './sales.validation';

export type SalesAttributionWithAgent = SalesAttribution & {
  agent?: Pick<SalesAgent, 'id' | 'agentCode' | 'firstName' | 'lastName' | 'email' | 'referralCode' | 'status'> | null;
};

export type SalesRecordWithAttributions = SalesRecord & {
  attributions: SalesAttributionWithAgent[];
};

export interface CreateSaleRepoData {
  sourceSystem: string;
  sourceTransactionId: string;
  businessOwnerRef?: string;
  saleDate: Date;
  grossAmount: string;
  eligibleAmount: string;
  currency?: string;
  status: SaleStatus;
  channel?: SaleChannel;
  notes?: string;
  attribution?: {
    agentId: string;
    method: AttributionMethod;
    referralCode?: string;
    reason?: string;
    assignedBy?: string;
  };
}

export interface AddAttributionRepoData {
  agentId: string;
  method: AttributionMethod;
  referralCode?: string;
  reason?: string;
  assignedBy?: string;
}

export interface ISalesRepository {
  create(data: CreateSaleRepoData): Promise<SalesRecordWithAttributions>;
  findById(id: string): Promise<SalesRecordWithAttributions | null>;
  findBySource(sourceSystem: string, sourceTransactionId: string): Promise<SalesRecordWithAttributions | null>;
  addAttribution(
    saleId: string,
    attribution: AddAttributionRepoData,
    newStatus?: SaleStatus
  ): Promise<SalesRecordWithAttributions>;
  findMany(filters: ListSalesQueryDto): Promise<{ items: SalesRecordWithAttributions[]; total: number }>;
  findPendingAttribution(page?: number, limit?: number): Promise<{ items: SalesRecordWithAttributions[]; total: number }>;
}

export class PrismaSalesRepository implements ISalesRepository {
  private readonly defaultInclude = {
    attributions: {
      include: {
        agent: {
          select: {
            id: true,
            agentCode: true,
            firstName: true,
            lastName: true,
            email: true,
            referralCode: true,
            status: true,
          },
        },
      },
      orderBy: {
        assignedAt: 'desc' as const,
      },
    },
  };

  async create(data: CreateSaleRepoData): Promise<SalesRecordWithAttributions> {
    return prisma.$transaction(async (tx) => {
      const sale = await tx.salesRecord.create({
        data: {
          sourceSystem: data.sourceSystem,
          sourceTransactionId: data.sourceTransactionId,
          businessOwnerRef: data.businessOwnerRef,
          saleDate: data.saleDate,
          grossAmount: new Prisma.Decimal(data.grossAmount),
          eligibleAmount: new Prisma.Decimal(data.eligibleAmount),
          currency: data.currency || 'INR',
          status: data.status,
          channel: data.channel || SaleChannel.REFERRAL,
          notes: data.notes,
        },
      });

      if (data.attribution) {
        await tx.salesAttribution.create({
          data: {
            saleId: sale.id,
            agentId: data.attribution.agentId,
            method: data.attribution.method,
            referralCode: data.attribution.referralCode,
            reason: data.attribution.reason,
            assignedBy: data.attribution.assignedBy,
            isCurrent: true,
          },
        });
      }

      const created = await tx.salesRecord.findUniqueOrThrow({
        where: { id: sale.id },
        include: this.defaultInclude,
      });

      return created;
    });
  }

  async findById(id: string): Promise<SalesRecordWithAttributions | null> {
    return prisma.salesRecord.findUnique({
      where: { id },
      include: this.defaultInclude,
    });
  }

  async findBySource(sourceSystem: string, sourceTransactionId: string): Promise<SalesRecordWithAttributions | null> {
    return prisma.salesRecord.findUnique({
      where: {
        sourceSystem_sourceTransactionId: {
          sourceSystem,
          sourceTransactionId,
        },
      },
      include: this.defaultInclude,
    });
  }

  async addAttribution(
    saleId: string,
    attribution: AddAttributionRepoData,
    newStatus?: SaleStatus
  ): Promise<SalesRecordWithAttributions> {
    return prisma.$transaction(async (tx) => {
      // Retire current attribution(s)
      await tx.salesAttribution.updateMany({
        where: { saleId, isCurrent: true },
        data: { isCurrent: false },
      });

      // Insert new active attribution
      await tx.salesAttribution.create({
        data: {
          saleId,
          agentId: attribution.agentId,
          method: attribution.method,
          referralCode: attribution.referralCode,
          reason: attribution.reason,
          assignedBy: attribution.assignedBy,
          isCurrent: true,
        },
      });

      const updateData: Prisma.SalesRecordUpdateInput = {
        version: { increment: 1 },
      };
      if (newStatus) {
        updateData.status = newStatus;
      }

      await tx.salesRecord.update({
        where: { id: saleId },
        data: updateData,
      });

      return tx.salesRecord.findUniqueOrThrow({
        where: { id: saleId },
        include: this.defaultInclude,
      });
    });
  }

  async findMany(filters: ListSalesQueryDto): Promise<{ items: SalesRecordWithAttributions[]; total: number }> {
    const where: Prisma.SalesRecordWhereInput = {};
    if (filters.status) where.status = filters.status;
    if (filters.channel) where.channel = filters.channel;
    if (filters.sourceSystem) where.sourceSystem = filters.sourceSystem;
    if (filters.agentId) {
      where.attributions = {
        some: {
          agentId: filters.agentId,
          isCurrent: true,
        },
      };
    }

    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      prisma.salesRecord.findMany({
        where,
        skip,
        take: limit,
        orderBy: { saleDate: 'desc' },
        include: this.defaultInclude,
      }),
      prisma.salesRecord.count({ where }),
    ]);

    return { items, total };
  }

  async findPendingAttribution(page = 1, limit = 20): Promise<{ items: SalesRecordWithAttributions[]; total: number }> {
    return this.findMany({
      status: SaleStatus.PENDING_ATTRIBUTION,
      page,
      limit,
    });
  }
}

export class InMemorySalesRepository implements ISalesRepository {
  private sales = new Map<string, SalesRecord>();
  private attributions = new Map<string, SalesAttribution>();
  private agents = new Map<string, SalesAgent>();

  constructor(initialAgents: SalesAgent[] = []) {
    for (const a of initialAgents) {
      this.agents.set(a.id, a);
    }
  }

  setAgents(agents: SalesAgent[]): void {
    this.agents.clear();
    for (const a of agents) {
      this.agents.set(a.id, a);
    }
  }

  private hydrateRecord(sale: SalesRecord): SalesRecordWithAttributions {
    const saleAttributions = Array.from(this.attributions.values())
      .filter((attr) => attr.saleId === sale.id)
      .sort((a, b) => b.assignedAt.getTime() - a.assignedAt.getTime())
      .map((attr) => {
        const agent = this.agents.get(attr.agentId);
        return {
          ...attr,
          agent: agent
            ? {
                id: agent.id,
                agentCode: agent.agentCode,
                firstName: agent.firstName,
                lastName: agent.lastName,
                email: agent.email,
                referralCode: agent.referralCode,
                status: agent.status,
              }
            : null,
        };
      });

    return {
      ...sale,
      attributions: saleAttributions,
    };
  }

  async create(data: CreateSaleRepoData): Promise<SalesRecordWithAttributions> {
    const id = randomUUID();
    const now = new Date();
    const record: SalesRecord = {
      id,
      sourceSystem: data.sourceSystem,
      sourceTransactionId: data.sourceTransactionId,
      businessOwnerRef: data.businessOwnerRef || null,
      saleDate: data.saleDate,
      grossAmount: new Prisma.Decimal(data.grossAmount),
      eligibleAmount: new Prisma.Decimal(data.eligibleAmount),
      currency: data.currency || 'INR',
      status: data.status,
      channel: data.channel || SaleChannel.REFERRAL,
      notes: data.notes || null,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };

    this.sales.set(id, record);

    if (data.attribution) {
      const attrId = randomUUID();
      const attribution: SalesAttribution = {
        id: attrId,
        saleId: id,
        agentId: data.attribution.agentId,
        method: data.attribution.method,
        referralCode: data.attribution.referralCode || null,
        assignedBy: data.attribution.assignedBy || null,
        reason: data.attribution.reason || null,
        isCurrent: true,
        assignedAt: now,
      };
      this.attributions.set(attrId, attribution);
    }

    return this.hydrateRecord(record);
  }

  async findById(id: string): Promise<SalesRecordWithAttributions | null> {
    const record = this.sales.get(id);
    if (!record) return null;
    return this.hydrateRecord(record);
  }

  async findBySource(sourceSystem: string, sourceTransactionId: string): Promise<SalesRecordWithAttributions | null> {
    for (const record of this.sales.values()) {
      if (record.sourceSystem === sourceSystem && record.sourceTransactionId === sourceTransactionId) {
        return this.hydrateRecord(record);
      }
    }
    return null;
  }

  async addAttribution(
    saleId: string,
    attribution: AddAttributionRepoData,
    newStatus?: SaleStatus
  ): Promise<SalesRecordWithAttributions> {
    const sale = this.sales.get(saleId);
    if (!sale) throw new Error('Sale not found');

    // Retire old active attributions
    for (const [attrId, attr] of this.attributions.entries()) {
      if (attr.saleId === saleId && attr.isCurrent) {
        this.attributions.set(attrId, { ...attr, isCurrent: false });
      }
    }

    // Insert new attribution
    const now = new Date();
    const newAttrId = randomUUID();
    this.attributions.set(newAttrId, {
      id: newAttrId,
      saleId,
      agentId: attribution.agentId,
      method: attribution.method,
      referralCode: attribution.referralCode || null,
      assignedBy: attribution.assignedBy || null,
      reason: attribution.reason || null,
      isCurrent: true,
      assignedAt: now,
    });

    const updatedSale: SalesRecord = {
      ...sale,
      status: newStatus || sale.status,
      version: sale.version + 1,
      updatedAt: now,
    };
    this.sales.set(saleId, updatedSale);

    return this.hydrateRecord(updatedSale);
  }

  async findMany(filters: ListSalesQueryDto): Promise<{ items: SalesRecordWithAttributions[]; total: number }> {
    let list = Array.from(this.sales.values());

    if (filters.status) {
      list = list.filter((s) => s.status === filters.status);
    }
    if (filters.channel) {
      list = list.filter((s) => s.channel === filters.channel);
    }
    if (filters.sourceSystem) {
      list = list.filter((s) => s.sourceSystem === filters.sourceSystem);
    }
    if (filters.agentId) {
      list = list.filter((s) => {
        return Array.from(this.attributions.values()).some(
          (a) => a.saleId === s.id && a.isCurrent && a.agentId === filters.agentId
        );
      });
    }

    list.sort((a, b) => b.saleDate.getTime() - a.saleDate.getTime());

    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const skip = (page - 1) * limit;

    const items = list.slice(skip, skip + limit).map((s) => this.hydrateRecord(s));
    return { items, total: list.length };
  }

  async findPendingAttribution(page = 1, limit = 20): Promise<{ items: SalesRecordWithAttributions[]; total: number }> {
    return this.findMany({
      status: SaleStatus.PENDING_ATTRIBUTION,
      page,
      limit,
    });
  }
}

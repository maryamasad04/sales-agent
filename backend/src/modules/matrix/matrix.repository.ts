import { randomUUID } from 'crypto';
import { CommissionMatrixTier, MatrixTierStatus, Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { CreateMatrixTierDto, ListMatrixTiersQueryDto, UpdateMatrixTierDto } from './matrix.validation';

export interface IMatrixRepository {
  create(data: CreateMatrixTierDto): Promise<CommissionMatrixTier>;
  findById(id: string): Promise<CommissionMatrixTier | null>;
  findMany(filters?: ListMatrixTiersQueryDto): Promise<CommissionMatrixTier[]>;
  findActiveTiers(): Promise<CommissionMatrixTier[]>;
  update(id: string, data: UpdateMatrixTierDto): Promise<CommissionMatrixTier>;
  delete(id: string): Promise<void>;
}

export class PrismaMatrixRepository implements IMatrixRepository {
  async create(data: CreateMatrixTierDto): Promise<CommissionMatrixTier> {
    return prisma.commissionMatrixTier.create({
      data: {
        tierName: data.tierName || null,
        minSales: new Prisma.Decimal(data.minSales),
        maxSales: new Prisma.Decimal(data.maxSales),
        commissionRatePct: new Prisma.Decimal(data.commissionRatePct),
        status: data.status || MatrixTierStatus.ACTIVE,
      },
    });
  }

  async findById(id: string): Promise<CommissionMatrixTier | null> {
    return prisma.commissionMatrixTier.findUnique({ where: { id } });
  }

  async findMany(filters?: ListMatrixTiersQueryDto): Promise<CommissionMatrixTier[]> {
    const where: Prisma.CommissionMatrixTierWhereInput = {};
    if (filters?.status) {
      where.status = filters.status;
    }

    return prisma.commissionMatrixTier.findMany({
      where,
      orderBy: { minSales: 'asc' },
    });
  }

  async findActiveTiers(): Promise<CommissionMatrixTier[]> {
    return prisma.commissionMatrixTier.findMany({
      where: { status: MatrixTierStatus.ACTIVE },
      orderBy: { minSales: 'asc' },
    });
  }

  async update(id: string, data: UpdateMatrixTierDto): Promise<CommissionMatrixTier> {
    const updateData: Prisma.CommissionMatrixTierUpdateInput = {};
    if (data.tierName !== undefined) updateData.tierName = data.tierName;
    if (data.minSales !== undefined) updateData.minSales = new Prisma.Decimal(data.minSales);
    if (data.maxSales !== undefined) updateData.maxSales = new Prisma.Decimal(data.maxSales);
    if (data.commissionRatePct !== undefined) updateData.commissionRatePct = new Prisma.Decimal(data.commissionRatePct);
    if (data.status !== undefined) updateData.status = data.status;

    return prisma.commissionMatrixTier.update({
      where: { id },
      data: updateData,
    });
  }

  async delete(id: string): Promise<void> {
    await prisma.commissionMatrixTier.delete({ where: { id } });
  }
}

export class InMemoryMatrixRepository implements IMatrixRepository {
  private tiers: Map<string, CommissionMatrixTier> = new Map();

  async create(data: CreateMatrixTierDto): Promise<CommissionMatrixTier> {
    const tier: CommissionMatrixTier = {
      id: randomUUID(),
      tierName: data.tierName || null,
      minSales: new Prisma.Decimal(data.minSales),
      maxSales: new Prisma.Decimal(data.maxSales),
      commissionRatePct: new Prisma.Decimal(data.commissionRatePct),
      status: data.status || MatrixTierStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.tiers.set(tier.id, tier);
    return tier;
  }

  async findById(id: string): Promise<CommissionMatrixTier | null> {
    return this.tiers.get(id) || null;
  }

  async findMany(filters?: ListMatrixTiersQueryDto): Promise<CommissionMatrixTier[]> {
    let list = Array.from(this.tiers.values());
    if (filters?.status) {
      list = list.filter((t) => t.status === filters.status);
    }
    return list.sort((a, b) => a.minSales.minus(b.minSales).toNumber());
  }

  async findActiveTiers(): Promise<CommissionMatrixTier[]> {
    return Array.from(this.tiers.values())
      .filter((t) => t.status === MatrixTierStatus.ACTIVE)
      .sort((a, b) => a.minSales.minus(b.minSales).toNumber());
  }

  async update(id: string, data: UpdateMatrixTierDto): Promise<CommissionMatrixTier> {
    const existing = this.tiers.get(id);
    if (!existing) throw new Error('Commission tier not found');

    const updated: CommissionMatrixTier = {
      ...existing,
      tierName: data.tierName !== undefined ? data.tierName : existing.tierName,
      minSales: data.minSales !== undefined ? new Prisma.Decimal(data.minSales) : existing.minSales,
      maxSales: data.maxSales !== undefined ? new Prisma.Decimal(data.maxSales) : existing.maxSales,
      commissionRatePct:
        data.commissionRatePct !== undefined
          ? new Prisma.Decimal(data.commissionRatePct)
          : existing.commissionRatePct,
      status: data.status !== undefined ? data.status : existing.status,
      updatedAt: new Date(),
    };
    this.tiers.set(id, updated);
    return updated;
  }

  async delete(id: string): Promise<void> {
    this.tiers.delete(id);
  }
}

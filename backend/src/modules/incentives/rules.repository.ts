import { randomUUID } from 'crypto';
import { IncentiveRuleVersion, PoolFormulaType, Prisma, RuleStatus, ValueBasis } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { ListRulesQueryDto } from './rules.validation';

export interface CreateRuleRepoData {
  ruleName: string;
  version: number;
  formulaType: PoolFormulaType;
  valueBasis: ValueBasis;
  belowTargetRate: string;
  targetMetRate: string;
  tierThresholdPct?: string;
  effectiveFrom: Date;
  effectiveTo?: Date | null;
  fixedBudgetAmount?: string | null;
  capAmount?: string | null;
  floorAmount?: string | null;
  status?: RuleStatus;
  createdBy?: string;
}

export interface UpdateRuleRepoData {
  formulaType?: PoolFormulaType;
  valueBasis?: ValueBasis;
  belowTargetRate?: string;
  targetMetRate?: string;
  tierThresholdPct?: string;
  effectiveFrom?: Date;
  effectiveTo?: Date | null;
  fixedBudgetAmount?: string | null;
  capAmount?: string | null;
  floorAmount?: string | null;
  status?: RuleStatus;
  publishedAt?: Date | null;
}

export interface IRulesRepository {
  create(data: CreateRuleRepoData): Promise<IncentiveRuleVersion>;
  findById(id: string): Promise<IncentiveRuleVersion | null>;
  findLatestVersion(ruleName: string): Promise<number>;
  update(id: string, data: UpdateRuleRepoData): Promise<IncentiveRuleVersion>;
  findPublishedOverlap(
    ruleName: string,
    effectiveFrom: Date,
    effectiveTo: Date | null,
    excludeId?: string
  ): Promise<IncentiveRuleVersion[]>;
  publish(id: string, supersedeIds: string[]): Promise<IncentiveRuleVersion>;
  findMany(filters: ListRulesQueryDto): Promise<{ items: IncentiveRuleVersion[]; total: number }>;
  findApplicableRule(ruleName: string | undefined, date: Date): Promise<IncentiveRuleVersion | null>;
}

export class PrismaRulesRepository implements IRulesRepository {
  async create(data: CreateRuleRepoData): Promise<IncentiveRuleVersion> {
    return prisma.incentiveRuleVersion.create({
      data: {
        ruleName: data.ruleName,
        version: data.version,
        formulaType: data.formulaType,
        valueBasis: data.valueBasis,
        belowTargetRate: new Prisma.Decimal(data.belowTargetRate),
        targetMetRate: new Prisma.Decimal(data.targetMetRate),
        tierThresholdPct: new Prisma.Decimal(data.tierThresholdPct || '100.0000'),
        effectiveFrom: data.effectiveFrom,
        effectiveTo: data.effectiveTo || null,
        fixedBudgetAmount: data.fixedBudgetAmount ? new Prisma.Decimal(data.fixedBudgetAmount) : null,
        capAmount: data.capAmount ? new Prisma.Decimal(data.capAmount) : null,
        floorAmount: data.floorAmount ? new Prisma.Decimal(data.floorAmount) : null,
        status: data.status || RuleStatus.DRAFT,
        createdBy: data.createdBy,
      },
    });
  }

  async findById(id: string): Promise<IncentiveRuleVersion | null> {
    return prisma.incentiveRuleVersion.findUnique({ where: { id } });
  }

  async findLatestVersion(ruleName: string): Promise<number> {
    const latest = await prisma.incentiveRuleVersion.findFirst({
      where: { ruleName },
      orderBy: { version: 'desc' },
      select: { version: true },
    });
    return latest ? latest.version : 0;
  }

  async update(id: string, data: UpdateRuleRepoData): Promise<IncentiveRuleVersion> {
    const updateData: Prisma.IncentiveRuleVersionUpdateInput = {};
    if (data.formulaType) updateData.formulaType = data.formulaType;
    if (data.valueBasis) updateData.valueBasis = data.valueBasis;
    if (data.belowTargetRate) updateData.belowTargetRate = new Prisma.Decimal(data.belowTargetRate);
    if (data.targetMetRate) updateData.targetMetRate = new Prisma.Decimal(data.targetMetRate);
    if (data.tierThresholdPct) updateData.tierThresholdPct = new Prisma.Decimal(data.tierThresholdPct);
    if (data.effectiveFrom) updateData.effectiveFrom = data.effectiveFrom;
    if (data.effectiveTo !== undefined) updateData.effectiveTo = data.effectiveTo;
    if (data.fixedBudgetAmount !== undefined) {
      updateData.fixedBudgetAmount = data.fixedBudgetAmount ? new Prisma.Decimal(data.fixedBudgetAmount) : null;
    }
    if (data.capAmount !== undefined) {
      updateData.capAmount = data.capAmount ? new Prisma.Decimal(data.capAmount) : null;
    }
    if (data.floorAmount !== undefined) {
      updateData.floorAmount = data.floorAmount ? new Prisma.Decimal(data.floorAmount) : null;
    }
    if (data.status) updateData.status = data.status;
    if (data.publishedAt !== undefined) updateData.publishedAt = data.publishedAt;

    return prisma.incentiveRuleVersion.update({
      where: { id },
      data: updateData,
    });
  }

  async findPublishedOverlap(
    ruleName: string,
    effectiveFrom: Date,
    effectiveTo: Date | null,
    excludeId?: string
  ): Promise<IncentiveRuleVersion[]> {
    const where: Prisma.IncentiveRuleVersionWhereInput = {
      ruleName,
      status: RuleStatus.PUBLISHED,
    };
    if (excludeId) {
      where.id = { not: excludeId };
    }

    const candidates = await prisma.incentiveRuleVersion.findMany({ where });

    return candidates.filter((r) => {
      const aStart = r.effectiveFrom;
      const aEnd = r.effectiveTo;
      const bStart = effectiveFrom;
      const bEnd = effectiveTo;

      const aBeforeB = aEnd !== null && aEnd < bStart;
      const bBeforeA = bEnd !== null && bEnd < aStart;
      return !aBeforeB && !bBeforeA;
    });
  }

  async publish(id: string, supersedeIds: string[]): Promise<IncentiveRuleVersion> {
    return prisma.$transaction(async (tx) => {
      if (supersedeIds.length > 0) {
        await tx.incentiveRuleVersion.updateMany({
          where: { id: { in: supersedeIds } },
          data: { status: RuleStatus.SUPERSEDED },
        });
      }

      return tx.incentiveRuleVersion.update({
        where: { id },
        data: {
          status: RuleStatus.PUBLISHED,
          publishedAt: new Date(),
        },
      });
    });
  }

  async findMany(filters: ListRulesQueryDto): Promise<{ items: IncentiveRuleVersion[]; total: number }> {
    const where: Prisma.IncentiveRuleVersionWhereInput = {};
    if (filters.status) where.status = filters.status;
    if (filters.ruleName) where.ruleName = filters.ruleName;

    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      prisma.incentiveRuleVersion.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ ruleName: 'asc' }, { version: 'desc' }],
      }),
      prisma.incentiveRuleVersion.count({ where }),
    ]);

    return { items, total };
  }

  async findApplicableRule(ruleName: string | undefined, date: Date): Promise<IncentiveRuleVersion | null> {
    const where: Prisma.IncentiveRuleVersionWhereInput = {
      status: RuleStatus.PUBLISHED,
      effectiveFrom: { lte: date },
      OR: [{ effectiveTo: null }, { effectiveTo: { gte: date } }],
    };
    if (ruleName) {
      where.ruleName = ruleName;
    }

    return prisma.incentiveRuleVersion.findFirst({
      where,
      orderBy: { version: 'desc' },
    });
  }
}

export class InMemoryRulesRepository implements IRulesRepository {
  private rules = new Map<string, IncentiveRuleVersion>();

  async create(data: CreateRuleRepoData): Promise<IncentiveRuleVersion> {
    const id = randomUUID();
    const now = new Date();
    const rule: IncentiveRuleVersion = {
      id,
      ruleName: data.ruleName,
      version: data.version,
      formulaType: data.formulaType,
      valueBasis: data.valueBasis,
      belowTargetRate: new Prisma.Decimal(data.belowTargetRate),
      targetMetRate: new Prisma.Decimal(data.targetMetRate),
      tierThresholdPct: new Prisma.Decimal(data.tierThresholdPct || '100.0000'),
      effectiveFrom: data.effectiveFrom,
      effectiveTo: data.effectiveTo || null,
      fixedBudgetAmount: data.fixedBudgetAmount ? new Prisma.Decimal(data.fixedBudgetAmount) : null,
      capAmount: data.capAmount ? new Prisma.Decimal(data.capAmount) : null,
      floorAmount: data.floorAmount ? new Prisma.Decimal(data.floorAmount) : null,
      status: data.status || RuleStatus.DRAFT,
      createdBy: data.createdBy || null,
      publishedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.rules.set(id, rule);
    return rule;
  }

  async findById(id: string): Promise<IncentiveRuleVersion | null> {
    return this.rules.get(id) || null;
  }

  async findLatestVersion(ruleName: string): Promise<number> {
    let max = 0;
    for (const r of this.rules.values()) {
      if (r.ruleName === ruleName && r.version > max) {
        max = r.version;
      }
    }
    return max;
  }

  async update(id: string, data: UpdateRuleRepoData): Promise<IncentiveRuleVersion> {
    const existing = this.rules.get(id);
    if (!existing) throw new Error('Rule not found');

    const updated: IncentiveRuleVersion = {
      ...existing,
      formulaType: data.formulaType || existing.formulaType,
      valueBasis: data.valueBasis || existing.valueBasis,
      belowTargetRate: data.belowTargetRate ? new Prisma.Decimal(data.belowTargetRate) : existing.belowTargetRate,
      targetMetRate: data.targetMetRate ? new Prisma.Decimal(data.targetMetRate) : existing.targetMetRate,
      tierThresholdPct: data.tierThresholdPct ? new Prisma.Decimal(data.tierThresholdPct) : existing.tierThresholdPct,
      effectiveFrom: data.effectiveFrom || existing.effectiveFrom,
      effectiveTo: data.effectiveTo !== undefined ? data.effectiveTo : existing.effectiveTo,
      fixedBudgetAmount:
        data.fixedBudgetAmount !== undefined
          ? data.fixedBudgetAmount
            ? new Prisma.Decimal(data.fixedBudgetAmount)
            : null
          : existing.fixedBudgetAmount,
      capAmount:
        data.capAmount !== undefined
          ? data.capAmount
            ? new Prisma.Decimal(data.capAmount)
            : null
          : existing.capAmount,
      floorAmount:
        data.floorAmount !== undefined
          ? data.floorAmount
            ? new Prisma.Decimal(data.floorAmount)
            : null
          : existing.floorAmount,
      status: data.status || existing.status,
      publishedAt: data.publishedAt !== undefined ? data.publishedAt : existing.publishedAt,
      updatedAt: new Date(),
    };

    this.rules.set(id, updated);
    return updated;
  }

  async findPublishedOverlap(
    ruleName: string,
    effectiveFrom: Date,
    effectiveTo: Date | null,
    excludeId?: string
  ): Promise<IncentiveRuleVersion[]> {
    const overlaps: IncentiveRuleVersion[] = [];

    for (const r of this.rules.values()) {
      if (r.ruleName === ruleName && r.status === RuleStatus.PUBLISHED) {
        if (excludeId && r.id === excludeId) continue;

        const aStart = r.effectiveFrom;
        const aEnd = r.effectiveTo;
        const bStart = effectiveFrom;
        const bEnd = effectiveTo;

        const aBeforeB = aEnd !== null && aEnd < bStart;
        const bBeforeA = bEnd !== null && bEnd < aStart;
        if (!aBeforeB && !bBeforeA) {
          overlaps.push(r);
        }
      }
    }

    return overlaps;
  }

  async publish(id: string, supersedeIds: string[]): Promise<IncentiveRuleVersion> {
    for (const sid of supersedeIds) {
      const old = this.rules.get(sid);
      if (old) {
        this.rules.set(sid, { ...old, status: RuleStatus.SUPERSEDED, updatedAt: new Date() });
      }
    }

    const rule = this.rules.get(id);
    if (!rule) throw new Error('Rule not found');

    const published: IncentiveRuleVersion = {
      ...rule,
      status: RuleStatus.PUBLISHED,
      publishedAt: new Date(),
      updatedAt: new Date(),
    };
    this.rules.set(id, published);
    return published;
  }

  async findMany(filters: ListRulesQueryDto): Promise<{ items: IncentiveRuleVersion[]; total: number }> {
    let list = Array.from(this.rules.values());

    if (filters.status) list = list.filter((r) => r.status === filters.status);
    if (filters.ruleName) list = list.filter((r) => r.ruleName === filters.ruleName);

    list.sort((a, b) => {
      const nameCmp = a.ruleName.localeCompare(b.ruleName);
      if (nameCmp !== 0) return nameCmp;
      return b.version - a.version;
    });

    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const skip = (page - 1) * limit;

    return {
      items: list.slice(skip, skip + limit),
      total: list.length,
    };
  }

  async findApplicableRule(ruleName: string | undefined, date: Date): Promise<IncentiveRuleVersion | null> {
    const matches: IncentiveRuleVersion[] = [];

    for (const r of this.rules.values()) {
      if (r.status === RuleStatus.PUBLISHED) {
        if (ruleName && r.ruleName !== ruleName) continue;
        const afterStart = r.effectiveFrom <= date;
        const beforeEnd = !r.effectiveTo || r.effectiveTo >= date;
        if (afterStart && beforeEnd) {
          matches.push(r);
        }
      }
    }

    if (matches.length === 0) return null;
    matches.sort((a, b) => b.version - a.version);
    return matches[0];
  }
}

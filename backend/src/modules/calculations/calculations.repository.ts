import { randomUUID } from 'crypto';
import {
  AllocationMethod,
  AllocationStatus,
  ApprovalDecision,
  CalculationStatus,
  IncentiveAllocation,
  IncentiveApproval,
  IncentiveCalculation,
  IncentiveRuleVersion,
  Prisma,
  SalesAgent,
  SalesTarget,
  SalesTeam,
} from '@prisma/client';
import { prisma } from '../../config/prisma';
import { ListCalculationsQueryDto } from './calculations.validation';

export type IncentiveAllocationWithAgent = IncentiveAllocation & {
  agent?: Pick<SalesAgent, 'id' | 'agentCode' | 'firstName' | 'lastName' | 'email' | 'referralCode'> | null;
};

export type IncentiveCalculationWithRelations = IncentiveCalculation & {
  team?: Pick<SalesTeam, 'id' | 'name'> | null;
  target?: Pick<SalesTarget, 'id' | 'targetAmount' | 'currency' | 'period'> | null;
  ruleVersion?: Pick<IncentiveRuleVersion, 'id' | 'ruleName' | 'version' | 'formulaType' | 'targetMetRate' | 'belowTargetRate'> | null;
  allocations: IncentiveAllocationWithAgent[];
  approvals: IncentiveApproval[];
};

export interface CreateCalculationRepoData {
  teamId: string;
  period: string;
  draftNumber: number;
  targetId?: string;
  targetAmount?: string;
  eligibleSales: string;
  eligibleSaleCount: number;
  sourceHash: string;
  achievementPct: string;
  ruleVersionId: string;
  ruleTier: string;
  poolBasisType: string;
  poolBasisAmount: string;
  rate: string;
  poolUnrounded: string;
  poolAmount: string;
  allocationMethod: AllocationMethod;
  status?: CalculationStatus;
  allocations: Array<{
    agentId: string;
    attributedSalesAmount: string;
    weight?: string;
    rawShareAmount: string;
    truncatedAmount: string;
    roundingAdjustment: string;
    amount: string;
  }>;
}

export interface ICalculationRepository {
  createDraft(data: CreateCalculationRepoData): Promise<IncentiveCalculationWithRelations>;
  findById(id: string): Promise<IncentiveCalculationWithRelations | null>;
  findApprovedByTeamAndPeriod(teamId: string, period: string): Promise<IncentiveCalculationWithRelations | null>;
  findLatestDraftNumber(teamId: string, period: string): Promise<number>;
  approveCalculation(id: string, actorId?: string): Promise<IncentiveCalculationWithRelations>;
  rejectCalculation(id: string, reason: string, actorId?: string): Promise<IncentiveCalculationWithRelations>;
  findMany(filters: ListCalculationsQueryDto): Promise<{ items: IncentiveCalculationWithRelations[]; total: number }>;
}

export class PrismaCalculationRepository implements ICalculationRepository {
  private readonly defaultInclude = {
    team: { select: { id: true, name: true } },
    target: { select: { id: true, targetAmount: true, currency: true, period: true } },
    ruleVersion: {
      select: {
        id: true,
        ruleName: true,
        version: true,
        formulaType: true,
        targetMetRate: true,
        belowTargetRate: true,
      },
    },
    allocations: {
      include: {
        agent: {
          select: {
            id: true,
            agentCode: true,
            firstName: true,
            lastName: true,
            email: true,
            referralCode: true,
          },
        },
      },
      orderBy: { agent: { agentCode: 'asc' as const } },
    },
    approvals: {
      orderBy: { decidedAt: 'desc' as const },
    },
  };

  async createDraft(data: CreateCalculationRepoData): Promise<IncentiveCalculationWithRelations> {
    return prisma.$transaction(async (tx) => {
      const calc = await tx.incentiveCalculation.create({
        data: {
          teamId: data.teamId,
          period: data.period,
          draftNumber: data.draftNumber,
          targetId: data.targetId,
          targetAmount: data.targetAmount ? new Prisma.Decimal(data.targetAmount) : null,
          eligibleSales: new Prisma.Decimal(data.eligibleSales),
          eligibleSaleCount: data.eligibleSaleCount,
          sourceHash: data.sourceHash,
          achievementPct: new Prisma.Decimal(data.achievementPct),
          ruleVersionId: data.ruleVersionId,
          ruleTier: data.ruleTier,
          poolBasisType: data.poolBasisType,
          poolBasisAmount: new Prisma.Decimal(data.poolBasisAmount),
          rate: new Prisma.Decimal(data.rate),
          poolUnrounded: new Prisma.Decimal(data.poolUnrounded),
          poolAmount: new Prisma.Decimal(data.poolAmount),
          allocationMethod: data.allocationMethod,
          status: data.status || CalculationStatus.DRAFT,
        },
      });

      for (const al of data.allocations) {
        await tx.incentiveAllocation.create({
          data: {
            calculationId: calc.id,
            agentId: al.agentId,
            attributedSalesAmount: new Prisma.Decimal(al.attributedSalesAmount),
            weight: al.weight ? new Prisma.Decimal(al.weight) : null,
            rawShareAmount: new Prisma.Decimal(al.rawShareAmount),
            truncatedAmount: new Prisma.Decimal(al.truncatedAmount),
            roundingAdjustment: new Prisma.Decimal(al.roundingAdjustment),
            amount: new Prisma.Decimal(al.amount),
            status: AllocationStatus.PROPOSED,
          },
        });
      }

      return tx.incentiveCalculation.findUniqueOrThrow({
        where: { id: calc.id },
        include: this.defaultInclude,
      });
    });
  }

  async findById(id: string): Promise<IncentiveCalculationWithRelations | null> {
    return prisma.incentiveCalculation.findUnique({
      where: { id },
      include: this.defaultInclude,
    });
  }

  async findApprovedByTeamAndPeriod(teamId: string, period: string): Promise<IncentiveCalculationWithRelations | null> {
    return prisma.incentiveCalculation.findFirst({
      where: {
        teamId,
        period,
        status: CalculationStatus.APPROVED,
      },
      include: this.defaultInclude,
    });
  }

  async findLatestDraftNumber(teamId: string, period: string): Promise<number> {
    const latest = await prisma.incentiveCalculation.findFirst({
      where: { teamId, period },
      orderBy: { draftNumber: 'desc' },
      select: { draftNumber: true },
    });
    return latest ? latest.draftNumber : 0;
  }

  async approveCalculation(id: string, actorId?: string): Promise<IncentiveCalculationWithRelations> {
    return prisma.$transaction(async (tx) => {
      const now = new Date();

      await tx.incentiveAllocation.updateMany({
        where: { calculationId: id },
        data: { status: AllocationStatus.APPROVED },
      });

      if (actorId) {
        await tx.incentiveApproval.create({
          data: {
            calculationId: id,
            decision: ApprovalDecision.APPROVED,
            actorId,
            decidedAt: now,
          },
        });
      }

      return tx.incentiveCalculation.update({
        where: { id },
        data: {
          status: CalculationStatus.APPROVED,
          approvedAt: now,
          approvedBy: actorId,
        },
        include: this.defaultInclude,
      });
    });
  }

  async rejectCalculation(id: string, reason: string, actorId?: string): Promise<IncentiveCalculationWithRelations> {
    return prisma.$transaction(async (tx) => {
      const now = new Date();

      if (actorId) {
        await tx.incentiveApproval.create({
          data: {
            calculationId: id,
            decision: ApprovalDecision.REJECTED,
            actorId,
            reason,
            decidedAt: now,
          },
        });
      }

      return tx.incentiveCalculation.update({
        where: { id },
        data: {
          status: CalculationStatus.REJECTED,
          rejectionReason: reason,
        },
        include: this.defaultInclude,
      });
    });
  }

  async findMany(filters: ListCalculationsQueryDto): Promise<{ items: IncentiveCalculationWithRelations[]; total: number }> {
    const where: Prisma.IncentiveCalculationWhereInput = {};
    if (filters.teamId) where.teamId = filters.teamId;
    if (filters.period) where.period = filters.period;
    if (filters.status) where.status = filters.status;

    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      prisma.incentiveCalculation.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ period: 'desc' }, { draftNumber: 'desc' }],
        include: this.defaultInclude,
      }),
      prisma.incentiveCalculation.count({ where }),
    ]);

    return { items, total };
  }
}

export class InMemoryCalculationRepository implements ICalculationRepository {
  private calculations = new Map<string, IncentiveCalculation>();
  private allocations = new Map<string, IncentiveAllocation>();
  private approvals = new Map<string, IncentiveApproval>();
  private teams = new Map<string, SalesTeam>();
  private targets = new Map<string, SalesTarget>();
  private rules = new Map<string, IncentiveRuleVersion>();
  private agents = new Map<string, SalesAgent>();

  setContext(deps: {
    teams?: SalesTeam[];
    targets?: SalesTarget[];
    rules?: IncentiveRuleVersion[];
    agents?: SalesAgent[];
  }): void {
    if (deps.teams) {
      this.teams.clear();
      for (const t of deps.teams) this.teams.set(t.id, t);
    }
    if (deps.targets) {
      this.targets.clear();
      for (const t of deps.targets) this.targets.set(t.id, t);
    }
    if (deps.rules) {
      this.rules.clear();
      for (const r of deps.rules) this.rules.set(r.id, r);
    }
    if (deps.agents) {
      this.agents.clear();
      for (const a of deps.agents) this.agents.set(a.id, a);
    }
  }

  private hydrate(calc: IncentiveCalculation): IncentiveCalculationWithRelations {
    const team = this.teams.get(calc.teamId);
    const target = calc.targetId ? this.targets.get(calc.targetId) : null;
    const rule = this.rules.get(calc.ruleVersionId);

    const calcAllocations: IncentiveAllocationWithAgent[] = Array.from(this.allocations.values())
      .filter((a) => a.calculationId === calc.id)
      .map((a) => {
        const agent = this.agents.get(a.agentId);
        return {
          ...a,
          agent: agent
            ? {
                id: agent.id,
                agentCode: agent.agentCode,
                firstName: agent.firstName,
                lastName: agent.lastName,
                email: agent.email,
                referralCode: agent.referralCode,
              }
            : null,
        };
      })
      .sort((a, b) => ((a.agent?.agentCode || '') > (b.agent?.agentCode || '') ? 1 : -1));

    const calcApprovals = Array.from(this.approvals.values())
      .filter((app) => app.calculationId === calc.id)
      .sort((a, b) => b.decidedAt.getTime() - a.decidedAt.getTime());

    return {
      ...calc,
      team: team ? { id: team.id, name: team.name } : null,
      target: target ? { id: target.id, targetAmount: target.targetAmount, currency: target.currency, period: target.period } : null,
      ruleVersion: rule
        ? {
            id: rule.id,
            ruleName: rule.ruleName,
            version: rule.version,
            formulaType: rule.formulaType,
            targetMetRate: rule.targetMetRate,
            belowTargetRate: rule.belowTargetRate,
          }
        : null,
      allocations: calcAllocations,
      approvals: calcApprovals,
    };
  }

  async createDraft(data: CreateCalculationRepoData): Promise<IncentiveCalculationWithRelations> {
    const id = randomUUID();
    const now = new Date();
    const calc: IncentiveCalculation = {
      id,
      teamId: data.teamId,
      period: data.period,
      draftNumber: data.draftNumber,
      targetId: data.targetId || null,
      targetAmount: data.targetAmount ? new Prisma.Decimal(data.targetAmount) : null,
      eligibleSales: new Prisma.Decimal(data.eligibleSales),
      eligibleSaleCount: data.eligibleSaleCount,
      sourceHash: data.sourceHash,
      achievementPct: new Prisma.Decimal(data.achievementPct),
      ruleVersionId: data.ruleVersionId,
      ruleTier: data.ruleTier,
      poolBasisType: data.poolBasisType,
      poolBasisAmount: new Prisma.Decimal(data.poolBasisAmount),
      rate: new Prisma.Decimal(data.rate),
      poolUnrounded: new Prisma.Decimal(data.poolUnrounded),
      poolAmount: new Prisma.Decimal(data.poolAmount),
      allocationMethod: data.allocationMethod,
      status: data.status || CalculationStatus.DRAFT,
      calculatedAt: now,
      approvedAt: null,
      approvedBy: null,
      rejectionReason: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };
    this.calculations.set(id, calc);

    for (const al of data.allocations) {
      const alId = randomUUID();
      this.allocations.set(alId, {
        id: alId,
        calculationId: id,
        agentId: al.agentId,
        attributedSalesAmount: new Prisma.Decimal(al.attributedSalesAmount),
        weight: al.weight ? new Prisma.Decimal(al.weight) : null,
        rawShareAmount: new Prisma.Decimal(al.rawShareAmount),
        truncatedAmount: new Prisma.Decimal(al.truncatedAmount),
        roundingAdjustment: new Prisma.Decimal(al.roundingAdjustment),
        amount: new Prisma.Decimal(al.amount),
        status: AllocationStatus.PROPOSED,
        createdAt: now,
        updatedAt: now,
      });
    }

    return this.hydrate(calc);
  }

  async findById(id: string): Promise<IncentiveCalculationWithRelations | null> {
    const calc = this.calculations.get(id);
    if (!calc) return null;
    return this.hydrate(calc);
  }

  async findApprovedByTeamAndPeriod(teamId: string, period: string): Promise<IncentiveCalculationWithRelations | null> {
    for (const calc of this.calculations.values()) {
      if (calc.teamId === teamId && calc.period === period && calc.status === CalculationStatus.APPROVED) {
        return this.hydrate(calc);
      }
    }
    return null;
  }

  async findLatestDraftNumber(teamId: string, period: string): Promise<number> {
    let max = 0;
    for (const calc of this.calculations.values()) {
      if (calc.teamId === teamId && calc.period === period && calc.draftNumber > max) {
        max = calc.draftNumber;
      }
    }
    return max;
  }

  async approveCalculation(id: string, actorId?: string): Promise<IncentiveCalculationWithRelations> {
    const calc = this.calculations.get(id);
    if (!calc) throw new Error('Calculation not found');

    const now = new Date();
    for (const [alId, al] of this.allocations.entries()) {
      if (al.calculationId === id) {
        this.allocations.set(alId, { ...al, status: AllocationStatus.APPROVED, updatedAt: now });
      }
    }

    if (actorId) {
      const appId = randomUUID();
      this.approvals.set(appId, {
        id: appId,
        calculationId: id,
        decision: ApprovalDecision.APPROVED,
        actorId,
        reason: null,
        decidedAt: now,
      });
    }

    const updated: IncentiveCalculation = {
      ...calc,
      status: CalculationStatus.APPROVED,
      approvedAt: now,
      approvedBy: actorId || null,
      updatedAt: now,
    };
    this.calculations.set(id, updated);
    return this.hydrate(updated);
  }

  async rejectCalculation(id: string, reason: string, actorId?: string): Promise<IncentiveCalculationWithRelations> {
    const calc = this.calculations.get(id);
    if (!calc) throw new Error('Calculation not found');

    const now = new Date();
    if (actorId) {
      const appId = randomUUID();
      this.approvals.set(appId, {
        id: appId,
        calculationId: id,
        decision: ApprovalDecision.REJECTED,
        actorId,
        reason,
        decidedAt: now,
      });
    }

    const updated: IncentiveCalculation = {
      ...calc,
      status: CalculationStatus.REJECTED,
      rejectionReason: reason,
      updatedAt: now,
    };
    this.calculations.set(id, updated);
    return this.hydrate(updated);
  }

  async findMany(filters: ListCalculationsQueryDto): Promise<{ items: IncentiveCalculationWithRelations[]; total: number }> {
    let list = Array.from(this.calculations.values());

    if (filters.teamId) list = list.filter((c) => c.teamId === filters.teamId);
    if (filters.period) list = list.filter((c) => c.period === filters.period);
    if (filters.status) list = list.filter((c) => c.status === filters.status);

    list.sort((a, b) => {
      const periodCmp = b.period.localeCompare(a.period);
      if (periodCmp !== 0) return periodCmp;
      return b.draftNumber - a.draftNumber;
    });

    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const skip = (page - 1) * limit;

    return {
      items: list.slice(skip, skip + limit).map((c) => this.hydrate(c)),
      total: list.length,
    };
  }
}

import { createHash } from 'crypto';
import {
  AllocationMethod,
  CalculationStatus,
  IncentiveRuleVersion,
  SaleStatus,
} from '@prisma/client';
import { calculatePeriodIncentive, FullIncentiveCalculationResult } from '../../engine';
import { ApiError, ApiErrorCode } from '../../shared/errors/api.error';
import { IAgentRepository } from '../agents/agents.repository';
import { IRulesRepository } from '../incentives/rules.repository';
import { ISalesRepository } from '../sales/sales.repository';
import { ITargetRepository } from '../targets/targets.repository';
import { ITeamRepository } from '../teams/teams.repository';
import {
  ICalculationRepository,
  IncentiveCalculationWithRelations,
} from './calculations.repository';
import {
  ApproveCalculationDto,
  CreateCalculationDraftDto,
  ListCalculationsQueryDto,
  PreviewCalculationDto,
  RejectCalculationDto,
} from './calculations.validation';

export interface FormattedCalculationResponse {
  id: string;
  teamId: string;
  teamName?: string;
  period: string;
  draftNumber: number;
  targetId?: string | null;
  targetAmount: string;
  eligibleSales: string;
  eligibleSaleCount: number;
  achievementPct: string;
  ruleTier: string;
  rate: string;
  poolBasisType: string;
  poolBasisAmount: string;
  poolUnrounded: string;
  poolAmount: string;
  allocationMethod: string;
  status: string;
  sourceHash: string;
  ruleVersion?: {
    id: string;
    ruleName: string;
    version: number;
    formulaType: string;
    targetMetRate: string;
    belowTargetRate: string;
  } | null;
  allocations: Array<{
    id: string;
    agentId: string;
    agentCode: string;
    agentName: string;
    attributedSalesAmount: string;
    rawShareAmount: string;
    truncatedAmount: string;
    roundingAdjustment: string;
    finalAmount: string;
    status: string;
  }>;
  policyWarnings: string[];
  calculatedAt: string;
  approvedAt: string | null;
  approvedBy: string | null;
  rejectionReason: string | null;
  createdAt: string;
}

export class CalculationsService {
  constructor(
    private readonly calcRepo: ICalculationRepository,
    private readonly teamRepo: ITeamRepository,
    private readonly targetRepo: ITargetRepository,
    private readonly rulesRepo: IRulesRepository,
    private readonly salesRepo: ISalesRepository,
    private readonly agentRepo: IAgentRepository
  ) {}

  private toFixed2(val: unknown): string {
    if (val === null || val === undefined) return '0.00';
    if (typeof val === 'number') return val.toFixed(2);
    if (val && typeof (val as { toFixed?: (d: number) => string }).toFixed === 'function') {
      return (val as { toFixed: (d: number) => string }).toFixed(2);
    }
    return Number(val).toFixed(2);
  }

  private toFixed4(val: unknown): string {
    if (val === null || val === undefined) return '0.0000';
    if (typeof val === 'number') return val.toFixed(4);
    if (val && typeof (val as { toFixed?: (d: number) => string }).toFixed === 'function') {
      return (val as { toFixed: (d: number) => string }).toFixed(4);
    }
    return Number(val).toFixed(4);
  }

  private formatCalculation(
    calc: IncentiveCalculationWithRelations,
    policyWarnings: string[] = []
  ): FormattedCalculationResponse {
    return {
      id: calc.id,
      teamId: calc.teamId,
      teamName: calc.team?.name,
      period: calc.period,
      draftNumber: calc.draftNumber,
      targetId: calc.targetId,
      targetAmount: this.toFixed2(calc.targetAmount || calc.target?.targetAmount || '0.00'),
      eligibleSales: this.toFixed2(calc.eligibleSales),
      eligibleSaleCount: calc.eligibleSaleCount,
      achievementPct: this.toFixed4(calc.achievementPct),
      ruleTier: calc.ruleTier,
      rate: this.toFixed4(calc.rate),
      poolBasisType: calc.poolBasisType,
      poolBasisAmount: this.toFixed2(calc.poolBasisAmount),
      poolUnrounded: this.toFixed2(calc.poolUnrounded),
      poolAmount: this.toFixed2(calc.poolAmount),
      allocationMethod: calc.allocationMethod,
      status: calc.status,
      sourceHash: calc.sourceHash,
      ruleVersion: calc.ruleVersion
        ? {
            id: calc.ruleVersion.id,
            ruleName: calc.ruleVersion.ruleName,
            version: calc.ruleVersion.version,
            formulaType: calc.ruleVersion.formulaType,
            targetMetRate: this.toFixed4(calc.ruleVersion.targetMetRate),
            belowTargetRate: this.toFixed4(calc.ruleVersion.belowTargetRate),
          }
        : null,
      allocations: calc.allocations.map((a) => ({
        id: a.id,
        agentId: a.agentId,
        agentCode: a.agent?.agentCode || 'UNKNOWN',
        agentName: a.agent ? `${a.agent.firstName} ${a.agent.lastName}`.trim() : 'Unknown Agent',
        attributedSalesAmount: this.toFixed2(a.attributedSalesAmount),
        rawShareAmount: this.toFixed2(a.rawShareAmount),
        truncatedAmount: this.toFixed2(a.truncatedAmount),
        roundingAdjustment: this.toFixed2(a.roundingAdjustment),
        finalAmount: this.toFixed2(a.amount),
        status: a.status,
      })),
      policyWarnings,
      calculatedAt: calc.calculatedAt.toISOString(),
      approvedAt: calc.approvedAt ? calc.approvedAt.toISOString() : null,
      approvedBy: calc.approvedBy,
      rejectionReason: calc.rejectionReason,
      createdAt: calc.createdAt.toISOString(),
    };
  }

  private async prepareCalculationContext(teamId: string, period: string, ruleVersionId?: string) {
    // 1. Verify Team
    const team = await this.teamRepo.findTeamById(teamId);
    if (!team) {
      throw ApiError.notFound(`Sales team with ID '${teamId}' not found.`, ApiErrorCode.NOT_FOUND);
    }

    // 2. Resolve Target
    const target = await this.targetRepo.findByTeamAndPeriod(teamId, period);
    if (!target) {
      throw ApiError.badRequest(
        `Sales target for team '${team.name}' in period '${period}' is not configured.`,
        ApiErrorCode.TARGET_NOT_CONFIGURED
      );
    }

    // 3. Resolve Rule Version
    let rule: IncentiveRuleVersion | null = null;
    if (ruleVersionId) {
      rule = await this.rulesRepo.findById(ruleVersionId);
      if (!rule) {
        throw ApiError.notFound(`Incentive rule version with ID '${ruleVersionId}' not found.`, ApiErrorCode.NOT_FOUND);
      }
    } else {
      const periodDate = new Date(`${period}-01T00:00:00.000Z`);
      rule = await this.rulesRepo.findApplicableRule(undefined, periodDate);
      if (!rule) {
        throw ApiError.badRequest(
          `No published incentive rule found applicable for period '${period}'.`,
          ApiErrorCode.POOL_BASIS_NOT_CONFIGURED
        );
      }
    }

    // 4. Resolve Team Members active in this period
    const periodStartDate = new Date(`${period}-01T00:00:00.000Z`);
    // Find next month 1st for interval boundary
    const [yearStr, monthStr] = period.split('-');
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10);
    const nextMonthDate = month === 12 ? new Date(`${year + 1}-01-01T00:00:00.000Z`) : new Date(`${year}-${String(month + 1).padStart(2, '0')}-01T00:00:00.000Z`);

    const allMemberships = await this.teamRepo.listTeamMembers(teamId);
    const activeMemberships = allMemberships.filter((m) => {
      const mStart = m.startDate;
      const mEnd = m.endDate;
      const beforePeriod = mEnd !== null && mEnd < periodStartDate;
      const afterPeriod = mStart >= nextMonthDate;
      return !beforePeriod && !afterPeriod;
    });

    const teamAgentIds = new Set(activeMemberships.map((m) => m.agentId));

    // 5. Query Sales in Period
    const salesResult = await this.salesRepo.findMany({ page: 1, limit: 10000 });
    const periodSales = salesResult.items.filter((s) => {
      const sDateStr = s.saleDate.toISOString().substring(0, 7);
      return sDateStr === period;
    });

    const pendingAttributionSales = periodSales.filter((s) => s.status === SaleStatus.PENDING_ATTRIBUTION);
    const qualifyingSales = periodSales.filter((s) => s.status === SaleStatus.QUALIFYING);

    // Filter qualifying sales attributed to members of this team
    const teamQualifyingSales = qualifyingSales.filter((s) => {
      const currentAttr = s.attributions.find((a) => a.isCurrent);
      return currentAttr && teamAgentIds.has(currentAttr.agentId);
    });

    // Group attributed sales by agent
    const agentSalesMap = new Map<string, { agentId: string; agentCode: string; amount: number }>();

    // Pre-populate all active team members with 0.00
    for (const m of activeMemberships) {
      const agent = await this.agentRepo.findById(m.agentId);
      if (agent) {
        agentSalesMap.set(agent.id, {
          agentId: agent.id,
          agentCode: agent.agentCode,
          amount: 0,
        });
      }
    }

    let totalEligibleSalesPaise = 0;
    for (const sale of teamQualifyingSales) {
      const currentAttr = sale.attributions.find((a) => a.isCurrent)!;
      const currentAgent = agentSalesMap.get(currentAttr.agentId);
      const salePaise = Math.round(Number(sale.eligibleAmount) * 100);
      totalEligibleSalesPaise += salePaise;

      if (currentAgent) {
        currentAgent.amount += Number(sale.eligibleAmount);
      }
    }

    const totalEligibleSales = (totalEligibleSalesPaise / 100).toFixed(2);
    const eligibleSaleCount = teamQualifyingSales.length;

    // 6. Execute Engine Calculation (Option A: entire eligible sales * rate)
    const engineResult: FullIncentiveCalculationResult = calculatePeriodIncentive({
      targetAmount: Number(target.targetAmount).toFixed(2),
      eligibleSales: totalEligibleSales,
      rule: {
        formulaType: rule.formulaType as any,
        belowTargetRate: Number(rule.belowTargetRate).toFixed(4),
        targetMetRate: Number(rule.targetMetRate).toFixed(4),
        tierThresholdPct: Number(rule.tierThresholdPct).toFixed(4),
        fixedBudgetAmount: rule.fixedBudgetAmount ? Number(rule.fixedBudgetAmount).toFixed(2) : undefined,
        capAmount: rule.capAmount ? Number(rule.capAmount).toFixed(2) : undefined,
        floorAmount: rule.floorAmount ? Number(rule.floorAmount).toFixed(2) : undefined,
      },
      allocation: {
        method: AllocationMethod.SALES_CONTRIBUTION as any,
        agents: Array.from(agentSalesMap.values()).map((ag) => ({
          agentId: ag.agentId,
          agentCode: ag.agentCode,
          eligibleSalesAmount: ag.amount.toFixed(2),
        })),
      },
    });

    // 7. Policy Dependencies Check
    const policyWarnings: string[] = [];
    if (pendingAttributionSales.length > 0) {
      policyWarnings.push(
        `Unassigned sales detected: ${pendingAttributionSales.length} sale(s) in period ${period} are currently PENDING_ATTRIBUTION. Approval requires resolving attribution or acknowledging policy override.`
      );
    }

    // 8. Deterministic Source Hash
    const hashPayload = {
      teamId,
      period,
      targetAmount: Number(target.targetAmount).toFixed(2),
      ruleVersionId: rule.id,
      ruleVersion: rule.version,
      eligibleSales: totalEligibleSales,
      eligibleSaleCount,
      allocations: engineResult.allocation?.shares || [],
    };
    const sourceHash = createHash('sha256').update(JSON.stringify(hashPayload)).digest('hex');

    return {
      team,
      target,
      rule,
      engineResult,
      totalEligibleSales,
      eligibleSaleCount,
      pendingAttributionSales,
      policyWarnings,
      sourceHash,
    };
  }

  async previewCalculation(dto: PreviewCalculationDto): Promise<FormattedCalculationResponse> {
    const ctx = await this.prepareCalculationContext(dto.teamId, dto.period, dto.ruleVersionId);

    const calcMock: IncentiveCalculationWithRelations = {
      id: 'preview-draft',
      teamId: dto.teamId,
      team: { id: ctx.team.id, name: ctx.team.name },
      period: dto.period,
      draftNumber: 0,
      targetId: ctx.target.id,
      targetAmount: ctx.target.targetAmount as any,
      target: { id: ctx.target.id, targetAmount: ctx.target.targetAmount, currency: ctx.target.currency, period: ctx.target.period },
      eligibleSales: ctx.totalEligibleSales as any,
      eligibleSaleCount: ctx.eligibleSaleCount,
      sourceHash: ctx.sourceHash,
      achievementPct: ctx.engineResult.achievement.achievementPct.toFixed(4) as any,
      ruleVersionId: ctx.rule.id,
      ruleVersion: {
        id: ctx.rule.id,
        ruleName: ctx.rule.ruleName,
        version: ctx.rule.version,
        formulaType: ctx.rule.formulaType,
        targetMetRate: ctx.rule.targetMetRate,
        belowTargetRate: ctx.rule.belowTargetRate,
      },
      ruleTier: ctx.engineResult.rateSelection.ruleTier,
      poolBasisType: ctx.engineResult.pool.poolBasisType,
      poolBasisAmount: ctx.engineResult.pool.poolBasisAmount as any,
      rate: ctx.engineResult.rateSelection.applicableRate as any,
      poolUnrounded: ctx.engineResult.pool.poolUnrounded as any,
      poolAmount: ctx.engineResult.pool.poolAmount as any,
      allocationMethod: AllocationMethod.SALES_CONTRIBUTION,
      status: CalculationStatus.DRAFT,
      calculatedAt: new Date(),
      approvedAt: null,
      approvedBy: null,
      rejectionReason: null,
      version: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
      allocations: (ctx.engineResult.allocation?.shares || []).map((sh, idx) => ({
        id: `preview-alloc-${idx}`,
        calculationId: 'preview-draft',
        agentId: sh.agentId,
        agent: {
          id: sh.agentId,
          agentCode: sh.agentCode,
          firstName: '',
          lastName: '',
          email: '',
          referralCode: '',
        },
        attributedSalesAmount: sh.attributedSalesAmount as any,
        weight: null,
        rawShareAmount: sh.rawShareAmount as any,
        truncatedAmount: sh.truncatedAmount as any,
        roundingAdjustment: sh.roundingAdjustment as any,
        amount: sh.finalAmount as any,
        status: 'PROPOSED' as any,
        createdAt: new Date(),
        updatedAt: new Date(),
      })),
      approvals: [],
    };

    return this.formatCalculation(calcMock, ctx.policyWarnings);
  }

  async createDraftCalculation(
    dto: CreateCalculationDraftDto,
    _actorId?: string
  ): Promise<FormattedCalculationResponse> {
    const ctx = await this.prepareCalculationContext(dto.teamId, dto.period, dto.ruleVersionId);

    const latestDraft = await this.calcRepo.findLatestDraftNumber(dto.teamId, dto.period);
    const draftNumber = latestDraft + 1;

    const created = await this.calcRepo.createDraft({
      teamId: dto.teamId,
      period: dto.period,
      draftNumber,
      targetId: ctx.target.id,
      targetAmount: Number(ctx.target.targetAmount).toFixed(2),
      eligibleSales: ctx.totalEligibleSales,
      eligibleSaleCount: ctx.eligibleSaleCount,
      sourceHash: ctx.sourceHash,
      achievementPct: ctx.engineResult.achievement.achievementPct.toFixed(4),
      ruleVersionId: ctx.rule.id,
      ruleTier: ctx.engineResult.rateSelection.ruleTier,
      poolBasisType: ctx.engineResult.pool.poolBasisType,
      poolBasisAmount: Number(ctx.engineResult.pool.poolBasisAmount).toFixed(2),
      rate: Number(ctx.engineResult.rateSelection.applicableRate).toFixed(4),
      poolUnrounded: Number(ctx.engineResult.pool.poolUnrounded).toFixed(6),
      poolAmount: Number(ctx.engineResult.pool.poolAmount).toFixed(2),
      allocationMethod: AllocationMethod.SALES_CONTRIBUTION,
      status: CalculationStatus.DRAFT,
      allocations: (ctx.engineResult.allocation?.shares || []).map((sh) => ({
        agentId: sh.agentId,
        attributedSalesAmount: Number(sh.attributedSalesAmount).toFixed(2),
        rawShareAmount: Number(sh.rawShareAmount).toFixed(6),
        truncatedAmount: Number(sh.truncatedAmount).toFixed(2),
        roundingAdjustment: Number(sh.roundingAdjustment).toFixed(2),
        amount: Number(sh.finalAmount).toFixed(2),
      })),
    });

    return this.formatCalculation(created, ctx.policyWarnings);
  }

  async getCalculationById(id: string): Promise<FormattedCalculationResponse> {
    const calc = await this.calcRepo.findById(id);
    if (!calc) {
      throw ApiError.notFound(`Calculation record with ID '${id}' not found.`, ApiErrorCode.NOT_FOUND);
    }
    return this.formatCalculation(calc);
  }

  async approveCalculation(
    id: string,
    dto: ApproveCalculationDto
  ): Promise<FormattedCalculationResponse> {
    const calc = await this.calcRepo.findById(id);
    if (!calc) {
      throw ApiError.notFound(`Calculation record with ID '${id}' not found.`, ApiErrorCode.NOT_FOUND);
    }

    if (calc.status === CalculationStatus.APPROVED) {
      return this.formatCalculation(calc);
    }

    if (calc.status === CalculationStatus.LOCKED) {
      throw ApiError.conflict('Cannot approve a locked period calculation.', ApiErrorCode.PERIOD_LOCKED);
    }

    // 1. Duplicate Approval Check for same scope (teamId + period)
    const existingApproved = await this.calcRepo.findApprovedByTeamAndPeriod(calc.teamId, calc.period);
    if (existingApproved && existingApproved.id !== id) {
      throw ApiError.conflict(
        `An approved calculation snapshot (ID: ${existingApproved.id}, draft #${existingApproved.draftNumber}) already exists for team '${calc.team?.name || calc.teamId}' and period '${calc.period}'. Approved snapshots are immutable; any post-approval adjustment must be recorded as a PayoutAdjustment record rather than re-approving a duplicate calculation.`,
        ApiErrorCode.CONFLICT
      );
    }

    // 2. Unresolved Policy Check (e.g. pending attribution sales exist)
    const salesResult = await this.salesRepo.findMany({ page: 1, limit: 10000 });
    const pendingSales = salesResult.items.filter(
      (s) => s.saleDate.toISOString().substring(0, 7) === calc.period && s.status === SaleStatus.PENDING_ATTRIBUTION
    );

    if (pendingSales.length > 0 && !dto.ignorePendingAttributions) {
      throw ApiError.unprocessable(
        `Cannot approve calculation for period '${calc.period}': ${pendingSales.length} unassigned sale(s) remain in PENDING_ATTRIBUTION. Resolve all pending attributions or set 'ignorePendingAttributions: true' if the owner's policy excludes unassigned sales from the pool.`,
        ApiErrorCode.ALLOCATION_NOT_RECONCILED
      );
    }

    const approved = await this.calcRepo.approveCalculation(id, dto.actorId);
    return this.formatCalculation(approved);
  }

  async rejectCalculation(
    id: string,
    dto: RejectCalculationDto
  ): Promise<FormattedCalculationResponse> {
    const calc = await this.calcRepo.findById(id);
    if (!calc) {
      throw ApiError.notFound(`Calculation record with ID '${id}' not found.`, ApiErrorCode.NOT_FOUND);
    }

    if (calc.status === CalculationStatus.APPROVED || calc.status === CalculationStatus.LOCKED) {
      throw ApiError.conflict(
        `Cannot reject calculation in status '${calc.status}'. Approved financial snapshots are immutable.`,
        ApiErrorCode.CONFLICT
      );
    }

    if (!dto.reason || !dto.reason.trim()) {
      throw ApiError.badRequest('Rejection reason is required.', ApiErrorCode.REASON_REQUIRED);
    }

    const rejected = await this.calcRepo.rejectCalculation(id, dto.reason.trim(), dto.actorId);
    return this.formatCalculation(rejected);
  }

  async listCalculations(filters: ListCalculationsQueryDto): Promise<{
    items: FormattedCalculationResponse[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const { items, total } = await this.calcRepo.findMany(filters);

    return {
      items: items.map((c) => this.formatCalculation(c)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }
}

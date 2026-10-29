import { IncentiveRuleVersion, RuleStatus } from '@prisma/client';
import { ApiError, ApiErrorCode } from '../../shared/errors/api.error';
import { IRulesRepository } from './rules.repository';
import { CreateRuleDto, ListRulesQueryDto, UpdateDraftRuleDto } from './rules.validation';

export interface FormattedRuleResponse {
  id: string;
  ruleName: string;
  version: number;
  formulaType: string;
  valueBasis: string;
  belowTargetRate: string;
  targetMetRate: string;
  tierThresholdPct: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  fixedBudgetAmount: string | null;
  capAmount: string | null;
  floorAmount: string | null;
  status: string;
  createdBy: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export class RulesService {
  constructor(private readonly rulesRepo: IRulesRepository) {}

  public formatRule(r: IncentiveRuleVersion): FormattedRuleResponse {
    const toFixed4 = (val: unknown): string => {
      if (typeof val === 'number') return val.toFixed(4);
      if (val && typeof (val as { toFixed?: (d: number) => string }).toFixed === 'function') {
        return (val as { toFixed: (d: number) => string }).toFixed(4);
      }
      return Number(val).toFixed(4);
    };

    const toFixed2 = (val: unknown): string | null => {
      if (val === null || val === undefined) return null;
      if (typeof val === 'number') return val.toFixed(2);
      if (val && typeof (val as { toFixed?: (d: number) => string }).toFixed === 'function') {
        return (val as { toFixed: (d: number) => string }).toFixed(2);
      }
      return Number(val).toFixed(2);
    };

    const formatDateOnly = (d: Date | null): string | null => {
      if (!d) return null;
      return d.toISOString().split('T')[0];
    };

    return {
      id: r.id,
      ruleName: r.ruleName,
      version: r.version,
      formulaType: r.formulaType,
      valueBasis: r.valueBasis,
      belowTargetRate: toFixed4(r.belowTargetRate),
      targetMetRate: toFixed4(r.targetMetRate),
      tierThresholdPct: toFixed4(r.tierThresholdPct),
      effectiveFrom: formatDateOnly(r.effectiveFrom)!,
      effectiveTo: formatDateOnly(r.effectiveTo),
      fixedBudgetAmount: toFixed2(r.fixedBudgetAmount),
      capAmount: toFixed2(r.capAmount),
      floorAmount: toFixed2(r.floorAmount),
      status: r.status,
      createdBy: r.createdBy,
      publishedAt: r.publishedAt ? r.publishedAt.toISOString() : null,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    };
  }

  async createDraft(dto: CreateRuleDto, createdBy?: string): Promise<FormattedRuleResponse> {
    const latestVersion = await this.rulesRepo.findLatestVersion(dto.ruleName);
    const version = latestVersion + 1;

    const created = await this.rulesRepo.create({
      ruleName: dto.ruleName,
      version,
      formulaType: dto.formulaType,
      valueBasis: dto.valueBasis,
      belowTargetRate: dto.belowTargetRate,
      targetMetRate: dto.targetMetRate,
      tierThresholdPct: dto.tierThresholdPct,
      effectiveFrom: new Date(dto.effectiveFrom),
      effectiveTo: dto.effectiveTo ? new Date(dto.effectiveTo) : null,
      fixedBudgetAmount: dto.fixedBudgetAmount,
      capAmount: dto.capAmount,
      floorAmount: dto.floorAmount,
      status: RuleStatus.DRAFT,
      createdBy,
    });

    return this.formatRule(created);
  }

  async getRuleById(id: string): Promise<FormattedRuleResponse> {
    const rule = await this.rulesRepo.findById(id);
    if (!rule) {
      throw ApiError.notFound(`Incentive rule with ID '${id}' not found.`, ApiErrorCode.NOT_FOUND);
    }
    return this.formatRule(rule);
  }

  async updateDraft(id: string, dto: UpdateDraftRuleDto): Promise<FormattedRuleResponse> {
    const rule = await this.rulesRepo.findById(id);
    if (!rule) {
      throw ApiError.notFound(`Incentive rule with ID '${id}' not found.`, ApiErrorCode.NOT_FOUND);
    }

    if (rule.status !== RuleStatus.DRAFT) {
      throw ApiError.conflict(
        `Cannot edit rule '${rule.ruleName}' version ${rule.version} with status '${rule.status}'. Published and superseded rules are immutable.`,
        ApiErrorCode.CONFLICT
      );
    }

    const updated = await this.rulesRepo.update(id, {
      formulaType: dto.formulaType,
      valueBasis: dto.valueBasis,
      belowTargetRate: dto.belowTargetRate,
      targetMetRate: dto.targetMetRate,
      tierThresholdPct: dto.tierThresholdPct,
      effectiveFrom: dto.effectiveFrom ? new Date(dto.effectiveFrom) : undefined,
      effectiveTo: dto.effectiveTo !== undefined ? (dto.effectiveTo ? new Date(dto.effectiveTo) : null) : undefined,
      fixedBudgetAmount: dto.fixedBudgetAmount !== undefined ? dto.fixedBudgetAmount : undefined,
      capAmount: dto.capAmount !== undefined ? dto.capAmount : undefined,
      floorAmount: dto.floorAmount !== undefined ? dto.floorAmount : undefined,
    });

    return this.formatRule(updated);
  }

  async publishRule(id: string): Promise<FormattedRuleResponse> {
    const rule = await this.rulesRepo.findById(id);
    if (!rule) {
      throw ApiError.notFound(`Incentive rule with ID '${id}' not found.`, ApiErrorCode.NOT_FOUND);
    }

    if (rule.status === RuleStatus.PUBLISHED) {
      return this.formatRule(rule);
    }

    if (rule.status === RuleStatus.SUPERSEDED || rule.status === RuleStatus.RETIRED) {
      throw ApiError.conflict(
        `Cannot publish rule '${rule.ruleName}' version ${rule.version} from status '${rule.status}'.`,
        ApiErrorCode.CONFLICT
      );
    }

    // Identify published versions to supersede (non-destructive; history retained)
    const overlaps = await this.rulesRepo.findPublishedOverlap(
      rule.ruleName,
      rule.effectiveFrom,
      rule.effectiveTo,
      rule.id
    );

    const published = await this.rulesRepo.publish(
      id,
      overlaps.map((o) => o.id)
    );

    return this.formatRule(published);
  }

  async listRules(filters: ListRulesQueryDto): Promise<{
    items: FormattedRuleResponse[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const { items, total } = await this.rulesRepo.findMany(filters);

    return {
      items: items.map((r) => this.formatRule(r)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  async getApplicableRuleForPeriod(period: string, ruleName?: string): Promise<FormattedRuleResponse> {
    // E.g. "2026-10" -> "2026-10-01"
    const periodDate = new Date(`${period}-01T00:00:00.000Z`);
    const rule = await this.rulesRepo.findApplicableRule(ruleName, periodDate);

    if (!rule) {
      throw ApiError.notFound(
        `No published incentive rule found applicable for period '${period}'${ruleName ? ` and rule name '${ruleName}'` : ''}.`,
        ApiErrorCode.POOL_BASIS_NOT_CONFIGURED
      );
    }

    return this.formatRule(rule);
  }
}

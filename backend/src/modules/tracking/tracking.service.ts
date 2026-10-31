import { InvoiceStatus, SalesAgent } from '@prisma/client';
import Decimal from 'decimal.js';
import { ApiError, ApiErrorCode } from '../../shared/errors/api.error';
import { IAgentRepository } from '../agents/agents.repository';
import { FormattedMatrixTierResponse, MatrixService } from '../matrix/matrix.service';
import { ITargetRepository } from '../targets/targets.repository';
import { doIntervalsOverlap, ITeamRepository } from '../teams/teams.repository';
import { InvoiceAggregateRow, ITrackingRepository } from './tracking.repository';
import {
  detectCalendarMonthPeriod,
  getMonthDateRange,
  GetTrackingQueryDto,
} from './tracking.validation';

export interface AgentTrackingItem {
  agentId: string;
  agentCode: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  team: {
    id: string;
    name: string;
  } | null;
  invoiceCount: number;
  totalSalesBeforeTax: string; // Exact 2-decimal money string e.g. "150000.00"
  target: {
    configured: boolean;
    targetAmount: string | null;
    targetPeriod: string | null;
    status: string | null;
    achievementAmount: string;
    achievementPct: string | null;          // e.g. "75.00"
    achievementPctFormatted: string | null; // e.g. "75.00%"
    remainingToTarget: string | null;        // e.g. "50000.00" or "0.00"
    targetMatchingSupported: boolean;
    note: string | null;
  };
  commissionMatrix: {
    matched: boolean;
    tier: FormattedMatrixTierResponse | null;
    commissionRatePct: string | null;
    commissionRate: string | null;
    unresolvedReason?: string;
  };
  statusBreakdown: {
    byStatus: Record<InvoiceStatus, { count: number; sales: string }>;
  };
}

export interface StatusBreakdownSummary {
  count: number;
  sales: string;
}

export interface SalesTrackingSummary {
  totalSalesBeforeTax: string;
  totalInvoiceCount: number;
  totalAgentsCount: number;
  totalTargetAmount: string | null;
  totalAchievementPct: string | null;
  statusBreakdown: Record<InvoiceStatus, StatusBreakdownSummary>;
}

export interface SalesTrackingResponse {
  reportingPeriod: {
    startDate: string;
    endDate: string;
    period: string | null;
    targetMatchingSupported: boolean;
    targetPeriod: string | null;
  };
  filterApplied: {
    agentId: string | null;
    teamId: string | null;
    status: InvoiceStatus | null;
  };
  summary: SalesTrackingSummary;
  agents: AgentTrackingItem[];
  statusPolicyNotice: string;
  documentation: {
    salesBasis: string;
    targetMatchingRule: string;
    commissionMatrixRule: string;
  };
}

export class TrackingService {
  constructor(
    private readonly trackingRepo: ITrackingRepository,
    private readonly agentRepo: IAgentRepository,
    private readonly teamRepo?: ITeamRepository,
    private readonly targetRepo?: ITargetRepository,
    private readonly matrixService?: MatrixService
  ) {}

  async getSalesTracking(query: GetTrackingQueryDto): Promise<SalesTrackingResponse> {
    // 1. Resolve date boundaries and target calendar month
    let startDate: string;
    let endDate: string;
    let targetPeriod: string | null = null;
    let isFullCalendarMonth = false;

    if (query.period) {
      const range = getMonthDateRange(query.period);
      startDate = range.startDate;
      endDate = range.endDate;
      targetPeriod = query.period;
      isFullCalendarMonth = true;
    } else if (query.startDate && query.endDate) {
      startDate = query.startDate;
      endDate = query.endDate;
      targetPeriod = detectCalendarMonthPeriod(startDate, endDate);
      isFullCalendarMonth = targetPeriod !== null;
    } else {
      throw ApiError.badRequest('Either period or both startDate and endDate must be provided.');
    }

    // 2. Validate and resolve filters
    let targetAgents: SalesAgent[] = [];
    let filterAgentIds: string[] | undefined;

    // Agent filter validation
    if (query.agentId) {
      const agent = await this.agentRepo.findById(query.agentId);
      if (!agent) {
        throw ApiError.notFound(
          `Sales agent with ID '${query.agentId}' was not found.`,
          ApiErrorCode.NOT_FOUND
        );
      }
      targetAgents = [agent];
      filterAgentIds = [agent.id];
    }

    // Team filter validation
    if (query.teamId) {
      if (!this.teamRepo) {
        throw ApiError.badRequest('Team repository is not configured for team filtering.');
      }
      const team = await this.teamRepo.findTeamById(query.teamId);
      if (!team) {
        throw ApiError.notFound(
          `Sales team with ID '${query.teamId}' was not found.`,
          ApiErrorCode.NOT_FOUND
        );
      }

      // Resolve team members whose membership intervals overlap with [startDate, endDate]
      const startD = new Date(startDate);
      const endD = new Date(endDate);
      const allMembers = await this.teamRepo.listTeamMembers(query.teamId);
      const activeMembers = allMembers.filter((m) =>
        doIntervalsOverlap(m.startDate, m.endDate, startD, endD)
      );

      const teamAgentIdSet = new Set(activeMembers.map((m) => m.agentId));

      if (query.agentId) {
        if (!teamAgentIdSet.has(query.agentId)) {
          // Agent was specified, but is not a member of the requested team during the period
          targetAgents = [];
          filterAgentIds = [];
        }
      } else {
        // Fetch agent records for all team members
        const memberAgents: SalesAgent[] = [];
        for (const m of activeMembers) {
          const a = await this.agentRepo.findById(m.agentId);
          if (a) memberAgents.push(a);
        }
        targetAgents = memberAgents;
        filterAgentIds = targetAgents.map((a) => a.id);
      }
    }

    // If neither agent nor team was filtered, retrieve all agents
    if (!query.agentId && !query.teamId) {
      const allAgentsResult = await this.agentRepo.findMany({ page: 1, pageSize: 1000 });
      targetAgents = allAgentsResult.items;
      filterAgentIds = undefined; // Aggregate all
    }

    // 3. Database Aggregation: group by agentId and status
    let aggregateRows: InvoiceAggregateRow[] = [];
    if (filterAgentIds === undefined || filterAgentIds.length > 0) {
      aggregateRows = await this.trackingRepo.aggregateInvoices({
        startDate,
        endDate,
        agentIds: filterAgentIds,
        status: query.status,
      });
    }

    // Map aggregates by agentId -> status -> { sum, count }
    const agentAggregates = new Map<string, Map<InvoiceStatus, { sum: Decimal; count: number }>>();
    for (const row of aggregateRows) {
      if (!agentAggregates.has(row.agentId)) {
        agentAggregates.set(row.agentId, new Map());
      }
      agentAggregates.get(row.agentId)!.set(row.status, {
        sum: row.subtotalSum,
        count: row.invoiceCount,
      });
    }

    // Also include any agent who has recorded sales even if not in active agents list
    const agentIdSet = new Set(targetAgents.map((a) => a.id));
    for (const row of aggregateRows) {
      if (!agentIdSet.has(row.agentId)) {
        const extraAgent = await this.agentRepo.findById(row.agentId);
        if (extraAgent) {
          targetAgents.push(extraAgent);
          agentIdSet.add(extraAgent.id);
        }
      }
    }

    // Sort agents by agentCode ascending for deterministic display
    targetAgents.sort((a, b) => a.agentCode.localeCompare(b.agentCode));

    // 4. Calculate metrics for each agent
    const agentItems: AgentTrackingItem[] = [];
    let periodTotalSalesDec = new Decimal(0);
    let periodTotalInvoiceCount = 0;
    let periodTotalTargetDec = new Decimal(0);
    let targetsCounted = 0;

    const summaryStatusMap: Record<InvoiceStatus, { count: number; sum: Decimal }> = {
      [InvoiceStatus.ISSUED]: { count: 0, sum: new Decimal(0) },
      [InvoiceStatus.PAID]: { count: 0, sum: new Decimal(0) },
      [InvoiceStatus.CANCELLED]: { count: 0, sum: new Decimal(0) },
    };

    const periodStartDate = new Date(startDate);
    const periodEndDate = new Date(endDate);

    for (const agent of targetAgents) {
      const statusMap = agentAggregates.get(agent.id) || new Map();

      let agentSalesDec = new Decimal(0);
      let agentInvoiceCount = 0;

      const agentStatusBreakdown: Record<InvoiceStatus, { count: number; sales: string }> = {
        [InvoiceStatus.ISSUED]: { count: 0, sales: '0.00' },
        [InvoiceStatus.PAID]: { count: 0, sales: '0.00' },
        [InvoiceStatus.CANCELLED]: { count: 0, sales: '0.00' },
      };

      for (const st of [InvoiceStatus.ISSUED, InvoiceStatus.PAID, InvoiceStatus.CANCELLED]) {
        const item = statusMap.get(st);
        if (item) {
          agentStatusBreakdown[st] = {
            count: item.count,
            sales: item.sum.toFixed(2),
          };

          // If a status filter was applied, only that status contributed to aggregateRows.
          // If no filter was applied, all returned statuses are included in agent total.
          agentSalesDec = agentSalesDec.plus(item.sum);
          agentInvoiceCount += item.count;

          summaryStatusMap[st].count += item.count;
          summaryStatusMap[st].sum = summaryStatusMap[st].sum.plus(item.sum);
        }
      }

      periodTotalSalesDec = periodTotalSalesDec.plus(agentSalesDec);
      periodTotalInvoiceCount += agentInvoiceCount;

      // Resolve team info during period
      let teamInfo: { id: string; name: string } | null = null;
      if (this.teamRepo) {
        const membership = await this.teamRepo.findActiveMembershipForAgent(agent.id, periodStartDate);
        if (membership) {
          const team = await this.teamRepo.findTeamById(membership.teamId);
          if (team) {
            teamInfo = { id: team.id, name: team.name };
          }
        }
      }

      // Target comparison
      let targetResult: AgentTrackingItem['target'];
      if (isFullCalendarMonth && targetPeriod && this.targetRepo) {
        const configuredTarget = await this.targetRepo.findByAgentAndPeriod(agent.id, targetPeriod);

        if (configuredTarget) {
          const targetAmountDec = new Decimal(configuredTarget.targetAmount.toString());
          const achievementAmountDec = agentSalesDec;

          let achievementPctStr: string | null = null;
          let achievementPctFormatted: string | null = null;
          let remainingToTargetStr = '0.00';

          if (targetAmountDec.gt(0)) {
            const pctDec = achievementAmountDec.dividedBy(targetAmountDec).times(100);
            achievementPctStr = pctDec.toFixed(2);
            achievementPctFormatted = `${pctDec.toFixed(2)}%`;

            if (targetAmountDec.gt(achievementAmountDec)) {
              remainingToTargetStr = targetAmountDec.minus(achievementAmountDec).toFixed(2);
            } else {
              remainingToTargetStr = '0.00';
            }
          } else {
            // Zero target behavior: do not divide by zero
            achievementPctStr = null;
            achievementPctFormatted = null;
            remainingToTargetStr = '0.00';
          }

          periodTotalTargetDec = periodTotalTargetDec.plus(targetAmountDec);
          targetsCounted++;

          targetResult = {
            configured: true,
            targetAmount: targetAmountDec.toFixed(2),
            targetPeriod,
            status: configuredTarget.status,
            achievementAmount: achievementAmountDec.toFixed(2),
            achievementPct: achievementPctStr,
            achievementPctFormatted,
            remainingToTarget: remainingToTargetStr,
            targetMatchingSupported: true,
            note: null,
          };
        } else {
          targetResult = {
            configured: false,
            targetAmount: null,
            targetPeriod,
            status: null,
            achievementAmount: agentSalesDec.toFixed(2),
            achievementPct: null,
            achievementPctFormatted: null,
            remainingToTarget: null,
            targetMatchingSupported: true,
            note: `No individual sales target configured for agent in period '${targetPeriod}'.`,
          };
        }
      } else {
        targetResult = {
          configured: false,
          targetAmount: null,
          targetPeriod: null,
          status: null,
          achievementAmount: agentSalesDec.toFixed(2),
          achievementPct: null,
          achievementPctFormatted: null,
          remainingToTarget: null,
          targetMatchingSupported: false,
          note: isFullCalendarMonth
            ? 'Target repository is not configured.'
            : "Target matching is not supported for custom or partial date ranges because targets are configured by calendar month ('YYYY-MM') and proration rules are not confirmed.",
        };
      }

      // Commission Matrix slab lookup
      let commissionMatrixResult: AgentTrackingItem['commissionMatrix'];
      if (this.matrixService) {
        const lookup = await this.matrixService.lookupApplicableTier(agentSalesDec.toFixed(2));
        commissionMatrixResult = {
          matched: lookup.matched,
          tier: lookup.tier,
          commissionRatePct: lookup.commissionRatePct,
          commissionRate: lookup.commissionRate,
          unresolvedReason: lookup.unresolvedReason,
        };
      } else {
        commissionMatrixResult = {
          matched: false,
          tier: null,
          commissionRatePct: null,
          commissionRate: null,
          unresolvedReason: 'Commission matrix service is not configured.',
        };
      }

      agentItems.push({
        agentId: agent.id,
        agentCode: agent.agentCode,
        firstName: agent.firstName,
        lastName: agent.lastName,
        fullName: `${agent.firstName} ${agent.lastName}`.trim(),
        email: agent.email,
        team: teamInfo,
        invoiceCount: agentInvoiceCount,
        totalSalesBeforeTax: agentSalesDec.toFixed(2),
        target: targetResult,
        commissionMatrix: commissionMatrixResult,
        statusBreakdown: {
          byStatus: agentStatusBreakdown,
        },
      });
    }

    // Overall summary achievement %
    let totalAchievementPct: string | null = null;
    if (targetsCounted > 0 && periodTotalTargetDec.gt(0)) {
      totalAchievementPct = `${periodTotalSalesDec.dividedBy(periodTotalTargetDec).times(100).toFixed(2)}%`;
    }

    const summary: SalesTrackingSummary = {
      totalSalesBeforeTax: periodTotalSalesDec.toFixed(2),
      totalInvoiceCount: periodTotalInvoiceCount,
      totalAgentsCount: targetAgents.length,
      totalTargetAmount: isFullCalendarMonth && targetsCounted > 0 ? periodTotalTargetDec.toFixed(2) : null,
      totalAchievementPct,
      statusBreakdown: {
        [InvoiceStatus.ISSUED]: {
          count: summaryStatusMap[InvoiceStatus.ISSUED].count,
          sales: summaryStatusMap[InvoiceStatus.ISSUED].sum.toFixed(2),
        },
        [InvoiceStatus.PAID]: {
          count: summaryStatusMap[InvoiceStatus.PAID].count,
          sales: summaryStatusMap[InvoiceStatus.PAID].sum.toFixed(2),
        },
        [InvoiceStatus.CANCELLED]: {
          count: summaryStatusMap[InvoiceStatus.CANCELLED].count,
          sales: summaryStatusMap[InvoiceStatus.CANCELLED].sum.toFixed(2),
        },
      },
    };

    return {
      reportingPeriod: {
        startDate,
        endDate,
        period: isFullCalendarMonth ? targetPeriod : null,
        targetMatchingSupported: isFullCalendarMonth,
        targetPeriod,
      },
      filterApplied: {
        agentId: query.agentId || null,
        teamId: query.teamId || null,
        status: query.status || null,
      },
      summary,
      agents: agentItems,
      statusPolicyNotice:
        'Client Accounting Policy for invoice qualification is OPEN (Decision D1). This module reports sales based on saved invoices using subtotalBeforeTax (excluding indirect tax) without assuming whether ISSUED or only PAID invoices constitute final qualifying sales.',
      documentation: {
        salesBasis:
          'Authoritative sales basis uses SalesInvoice.subtotalBeforeTax, strictly excluding tax totals, per Decision DEC-001.',
        targetMatchingRule:
          'Sales targets are evaluated on confirmed monthly configurations ("YYYY-MM"). Custom date ranges do not invent prorated targets without confirmed business policy.',
        commissionMatrixRule:
          'Commission slabs are evaluated using the confirmed rate lookup service. Unmatched or out-of-range sales are reported explicitly without invented fallback rates.',
      },
    };
  }

  async getAgentSalesTracking(agentId: string, query: Omit<GetTrackingQueryDto, 'agentId'>): Promise<AgentTrackingItem> {
    const full = await this.getSalesTracking({ ...query, agentId });
    if (!full.agents || full.agents.length === 0) {
      throw ApiError.notFound(`Sales agent with ID '${agentId}' was not found.`, ApiErrorCode.NOT_FOUND);
    }
    return full.agents[0];
  }

  async getSalesTrackingSummary(query: GetTrackingQueryDto): Promise<SalesTrackingSummary> {
    const full = await this.getSalesTracking(query);
    return full.summary;
  }
}

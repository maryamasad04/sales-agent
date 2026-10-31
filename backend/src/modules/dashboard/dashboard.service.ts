import { InvoiceStatus, SalesTeam } from '@prisma/client';
import Decimal from 'decimal.js';
import { ApiError, ApiErrorCode } from '../../shared/errors/api.error';
import { IAgentRepository } from '../agents/agents.repository';
import { ITargetRepository } from '../targets/targets.repository';
import { doIntervalsOverlap, ITeamRepository } from '../teams/teams.repository';
import { TrackingService } from '../tracking/tracking.service';
import {
  detectCalendarMonthPeriod,
  GetDashboardQueryDto,
  getMonthDateRange,
} from './dashboard.validation';

export interface SalesManagerDashboardResponse {
  reportMetadata: {
    generatedAt: string;
    dashboardType: 'SALES_MANAGER_DASHBOARD';
    reportingPeriod: {
      startDate: string;
      endDate: string;
      period: string | null;
      targetMatchingSupported: boolean;
      targetPeriod: string | null;
    };
    filterApplied: {
      teamId: string | null;
      teamName: string | null;
      teamLeadId: string | null;
      teamLeadName: string | null;
      agentId: string | null;
      agentName: string | null;
      status: InvoiceStatus | null;
    };
  };
  kpis: {
    totalSalesBeforeTax: string; // Exact 2-decimal money string per DEC-001
    salesBasis: 'SalesInvoice.subtotalBeforeTax';
    totalInvoiceCount: number;
    qualifyingInvoiceCount: number;
    statusBreakdown: Record<InvoiceStatus, { count: number; sales: string }>;
    targets: {
      configured: boolean;
      totalTargetAmount: string | null;
      achievementAmount: string;
      achievementPct: string | null;
      achievementPctFormatted: string | null;
      remainingToTarget: string | null;
      targetMatchingSupported: boolean;
      note: string | null;
    };
    totalTeamsCount: number;
    totalAgentsCount: number;
    commission: {
      status: 'CONFIRMED' | 'PENDING_POLICY_CONFIRMATION' | 'UNMATCHED_TIER';
      policyNote: string;
      teamPoolSeparationNotice: string;
    };
  };
  teamPerformance: Array<{
    teamId: string;
    teamName: string;
    isIndependentGroup?: boolean;
    teamLead: {
      id: string;
      name: string;
      code: string;
    } | null;
    agentCount: number;
    totalSalesBeforeTax: string;
    invoiceCount: number;
    target: {
      configured: boolean;
      targetAmount: string | null;
      achievementAmount: string;
      achievementPct: string | null;
      achievementPctFormatted: string | null;
      remainingToTarget: string | null;
      targetMatchingSupported: boolean;
      status: string | null;
      note: string | null;
    };
  }>;
  agentLeaderboard: Array<{
    rank: number;
    agentId: string;
    agentCode: string;
    fullName: string;
    email: string;
    team: {
      id: string;
      name: string;
    } | null;
    teamLead: {
      id: string;
      name: string;
    } | null;
    totalSalesBeforeTax: string;
    invoiceCount: number;
    target: {
      configured: boolean;
      targetAmount: string | null;
      achievementPct: string | null;
      achievementPctFormatted: string | null;
      remainingToTarget: string | null;
      targetMatchingSupported: boolean;
      note: string | null;
    };
    commission: {
      commissionStatus: 'CONFIRMED' | 'PENDING_POLICY_CONFIRMATION' | 'UNMATCHED_TIER';
      tierName: string | null;
      commissionRatePct: string | null;
      calculatedCommissionAmount: string | null;
      provisionalCommissionAmount: string | null;
    };
  }>;
  charts: {
    teamSalesDistribution: Array<{
      teamId: string;
      teamName: string;
      sales: string;
      percentage: string;
    }>;
    topAgentsDistribution: Array<{
      agentId: string;
      agentCode: string;
      fullName: string;
      sales: string;
      target: string | null;
    }>;
    invoiceStatusDistribution: Array<{
      status: string;
      count: number;
      sales: string;
      percentage: string;
    }>;
    targetVsAchievement: {
      targetAmount: string;
      achievementAmount: string;
      achievementPct: string;
    } | null;
  };
  policyDisclaimers: {
    salesBasis: string;
    targetPolicy: string;
    commissionPolicy: string;
    teamPoolSeparation: string;
  };
}

export class DashboardService {
  constructor(
    private readonly trackingService: TrackingService,
    private readonly agentRepo: IAgentRepository,
    private readonly teamRepo: ITeamRepository,
    private readonly targetRepo?: ITargetRepository
  ) {}

  async getManagerDashboard(query: GetDashboardQueryDto): Promise<SalesManagerDashboardResponse> {
    // 1. Resolve date boundaries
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

    const periodStartDate = new Date(startDate);
    const periodEndDate = new Date(endDate);

    // 2. Validate filters
    let filterAgentName: string | null = null;
    if (query.agentId) {
      const agent = await this.agentRepo.findById(query.agentId);
      if (!agent) {
        throw ApiError.notFound(
          `Sales agent with ID '${query.agentId}' was not found.`,
          ApiErrorCode.NOT_FOUND
        );
      }
      filterAgentName = `${agent.firstName} ${agent.lastName}`.trim();
    }

    let filterTeamName: string | null = null;
    let targetTeam: SalesTeam | null = null;
    if (query.teamId) {
      targetTeam = await this.teamRepo.findTeamById(query.teamId);
      if (!targetTeam) {
        throw ApiError.notFound(
          `Sales team with ID '${query.teamId}' was not found.`,
          ApiErrorCode.NOT_FOUND
        );
      }
      filterTeamName = targetTeam.name;
    }

    let filterTeamLeadName: string | null = null;
    if (query.teamLeadId) {
      const teamLeadAgent = await this.agentRepo.findById(query.teamLeadId);
      if (!teamLeadAgent) {
        throw ApiError.notFound(
          `Team lead agent with ID '${query.teamLeadId}' was not found.`,
          ApiErrorCode.NOT_FOUND
        );
      }
      filterTeamLeadName = `${teamLeadAgent.firstName} ${teamLeadAgent.lastName}`.trim();

      // If teamId was also provided, verify the team is led by this team lead
      if (targetTeam && targetTeam.teamLeadId !== query.teamLeadId) {
        throw ApiError.badRequest(
          `Selected sales team '${targetTeam.name}' is not led by agent '${filterTeamLeadName}'.`
        );
      }
    }

    // 3. Resolve candidate teams
    const allTeams = await this.teamRepo.listTeams();
    let candidateTeams: SalesTeam[] = allTeams;

    if (query.teamId) {
      candidateTeams = candidateTeams.filter((t) => t.id === query.teamId);
    }

    if (query.teamLeadId) {
      candidateTeams = candidateTeams.filter((t) => t.teamLeadId === query.teamLeadId);
    }

    // 4. Fetch sales tracking data (reusing TrackingService as authoritative aggregation source)
    // If teamId was specified, pass teamId directly to tracking.
    // If teamLeadId was specified without teamId:
    // If exactly 1 team matched, pass its teamId. If 0 teams matched, pass non-existent teamId to get empty response.
    // If multiple teams matched, call tracking without teamId and filter by candidate teams.
    let trackingTeamFilter: string | undefined = query.teamId;
    if (!trackingTeamFilter && query.teamLeadId) {
      if (candidateTeams.length === 1) {
        trackingTeamFilter = candidateTeams[0].id;
      } else if (candidateTeams.length === 0) {
        // No teams led by this lead
        trackingTeamFilter = '00000000-0000-0000-0000-000000000000'; // Will yield empty results cleanly
      }
    }

    let trackingResponse;
    try {
      trackingResponse = await this.trackingService.getSalesTracking({
        period: query.period,
        startDate: query.startDate,
        endDate: query.endDate,
        agentId: query.agentId,
        teamId: trackingTeamFilter,
        status: query.status,
      });
    } catch (err: unknown) {
      if (err instanceof ApiError && err.code === ApiErrorCode.NOT_FOUND) {
        // Empty tracking result fallback
        trackingResponse = {
          reportingPeriod: {
            startDate,
            endDate,
            period: query.period || null,
            targetMatchingSupported: isFullCalendarMonth,
            targetPeriod,
          },
          filterApplied: {
            agentId: query.agentId || null,
            teamId: query.teamId || null,
            status: query.status || null,
          },
          summary: {
            totalSalesBeforeTax: '0.00',
            totalInvoiceCount: 0,
            totalAgentsCount: 0,
            totalTargetAmount: null,
            totalAchievementPct: null,
            statusBreakdown: {
              [InvoiceStatus.ISSUED]: { count: 0, sales: '0.00' },
              [InvoiceStatus.PAID]: { count: 0, sales: '0.00' },
              [InvoiceStatus.CANCELLED]: { count: 0, sales: '0.00' },
            },
          },
          agents: [],
          statusPolicyNotice: '',
          documentation: {
            salesBasis: 'SalesInvoice.subtotalBeforeTax',
            targetMatchingRule: '',
            commissionMatrixRule: '',
          },
        };
      } else {
        throw err;
      }
    }

    // 5. Build Team-to-Agent membership map for the period
    const candidateTeamIdSet = new Set(candidateTeams.map((t) => t.id));
    const teamMembersMap = new Map<string, string[]>(); // teamId -> agentIds
    const agentTeamMap = new Map<string, { id: string; name: string }>(); // agentId -> team

    for (const team of candidateTeams) {
      const allMemberships = await this.teamRepo.listTeamMembers(team.id);
      const activeMemberships = allMemberships.filter((m) =>
        doIntervalsOverlap(m.startDate, m.endDate, periodStartDate, periodEndDate)
      );
      const memberAgentIds = activeMemberships.map((m) => m.agentId);
      teamMembersMap.set(team.id, memberAgentIds);

      for (const mId of memberAgentIds) {
        if (!agentTeamMap.has(mId)) {
          agentTeamMap.set(mId, { id: team.id, name: team.name });
        }
      }
    }

    // Filter agents if multiple teams led by a team lead
    let qualifyingAgents = trackingResponse.agents;
    if (query.teamLeadId && !query.teamId && candidateTeams.length > 1) {
      const allowedAgentIds = new Set(Array.from(teamMembersMap.values()).flat());
      qualifyingAgents = qualifyingAgents.filter((a) => allowedAgentIds.has(a.agentId));
    }

    // 6. Calculate Team Performance Rows
    const teamPerformanceRows: SalesManagerDashboardResponse['teamPerformance'] = [];
    const agentMapById = new Map(qualifyingAgents.map((a) => [a.agentId, a]));
    const agentsCoveredByTeams = new Set<string>();

    for (const team of candidateTeams) {
      const memberIds = teamMembersMap.get(team.id) || [];
      let teamSalesDec = new Decimal(0);
      let teamInvoiceCount = 0;
      let activeAgentsInTeamCount = 0;

      for (const mId of memberIds) {
        const ag = agentMapById.get(mId);
        if (ag) {
          teamSalesDec = teamSalesDec.plus(new Decimal(ag.totalSalesBeforeTax));
          teamInvoiceCount += ag.invoiceCount;
          activeAgentsInTeamCount++;
          agentsCoveredByTeams.add(mId);
        } else {
          // Agent is a member, but had no invoices or was not returned in tracking
          activeAgentsInTeamCount++;
        }
      }

      // If query was filtered to a specific agent and this team does not have that agent, skip row
      if (query.agentId && !memberIds.includes(query.agentId)) {
        continue;
      }

      // Retrieve team lead details
      let teamLeadObj: { id: string; name: string; code: string } | null = null;
      if (team.teamLeadId) {
        const lead = await this.agentRepo.findById(team.teamLeadId);
        if (lead) {
          teamLeadObj = {
            id: lead.id,
            name: `${lead.firstName} ${lead.lastName}`.trim(),
            code: lead.agentCode,
          };
        }
      }

      // Configured team target
      let targetObj: SalesManagerDashboardResponse['teamPerformance'][0]['target'];
      if (isFullCalendarMonth && targetPeriod && this.targetRepo) {
        const configuredTeamTarget = await this.targetRepo.findByTeamAndPeriod(team.id, targetPeriod);

        if (configuredTeamTarget) {
          const targetDec = new Decimal(configuredTeamTarget.targetAmount.toString());
          const achieveDec = teamSalesDec;

          let achievementPct: string | null = null;
          let achievementPctFormatted: string | null = null;
          let remainingToTarget = '0.00';

          if (targetDec.gt(0)) {
            const pctDec = achieveDec.dividedBy(targetDec).times(100);
            achievementPct = pctDec.toFixed(2);
            achievementPctFormatted = `${pctDec.toFixed(2)}%`;
            if (targetDec.gt(achieveDec)) {
              remainingToTarget = targetDec.minus(achieveDec).toFixed(2);
            }
          }

          targetObj = {
            configured: true,
            targetAmount: targetDec.toFixed(2),
            achievementAmount: achieveDec.toFixed(2),
            achievementPct,
            achievementPctFormatted,
            remainingToTarget,
            targetMatchingSupported: true,
            status: configuredTeamTarget.status,
            note: null,
          };
        } else {
          targetObj = {
            configured: false,
            targetAmount: null,
            achievementAmount: teamSalesDec.toFixed(2),
            achievementPct: null,
            achievementPctFormatted: null,
            remainingToTarget: null,
            targetMatchingSupported: true,
            status: null,
            note: `No configured team target for team '${team.name}' in period '${targetPeriod}'.`,
          };
        }
      } else {
        targetObj = {
          configured: false,
          targetAmount: null,
          achievementAmount: teamSalesDec.toFixed(2),
          achievementPct: null,
          achievementPctFormatted: null,
          remainingToTarget: null,
          targetMatchingSupported: false,
          status: null,
          note: 'Team targets are configured for monthly periods only.',
        };
      }

      teamPerformanceRows.push({
        teamId: team.id,
        teamName: team.name,
        teamLead: teamLeadObj,
        agentCount: activeAgentsInTeamCount,
        totalSalesBeforeTax: teamSalesDec.toFixed(2),
        invoiceCount: teamInvoiceCount,
        target: targetObj,
      });
    }

    // Check for Independent Agents (no active team membership during period)
    // Only display if teamId was not filtered to a specific team
    if (!query.teamId && !query.teamLeadId) {
      const independentAgents = qualifyingAgents.filter((a) => !agentsCoveredByTeams.has(a.agentId) && a.team === null);

      if (independentAgents.length > 0) {
        let indepSalesDec = new Decimal(0);
        let indepInvoices = 0;

        for (const ind of independentAgents) {
          indepSalesDec = indepSalesDec.plus(new Decimal(ind.totalSalesBeforeTax));
          indepInvoices += ind.invoiceCount;
        }

        teamPerformanceRows.push({
          teamId: 'independent',
          teamName: 'Independent Agents (No Team)',
          isIndependentGroup: true,
          teamLead: null,
          agentCount: independentAgents.length,
          totalSalesBeforeTax: indepSalesDec.toFixed(2),
          invoiceCount: indepInvoices,
          target: {
            configured: false,
            targetAmount: null,
            achievementAmount: indepSalesDec.toFixed(2),
            achievementPct: null,
            achievementPctFormatted: null,
            remainingToTarget: null,
            targetMatchingSupported: false,
            status: null,
            note: 'Independent agents do not have collective team targets.',
          },
        });
      }
    }

    // 7. Calculate Agent Leaderboard with deterministic tie-breaking
    const leaderboardRows: SalesManagerDashboardResponse['agentLeaderboard'] = [];

    // Cache team leads for agents
    const teamLeadCache = new Map<string, { id: string; name: string } | null>();
    for (const team of candidateTeams) {
      if (team.teamLeadId) {
        const lead = await this.agentRepo.findById(team.teamLeadId);
        teamLeadCache.set(
          team.id,
          lead ? { id: lead.id, name: `${lead.firstName} ${lead.lastName}`.trim() } : null
        );
      } else {
        teamLeadCache.set(team.id, null);
      }
    }

    for (const ag of qualifyingAgents) {
      // Resolve team lead
      let leadObj: { id: string; name: string } | null = null;
      if (ag.team?.id) {
        if (teamLeadCache.has(ag.team.id)) {
          leadObj = teamLeadCache.get(ag.team.id) || null;
        } else {
          const t = await this.teamRepo.findTeamById(ag.team.id);
          if (t?.teamLeadId) {
            const l = await this.agentRepo.findById(t.teamLeadId);
            leadObj = l ? { id: l.id, name: `${l.firstName} ${l.lastName}`.trim() } : null;
          }
          teamLeadCache.set(ag.team.id, leadObj);
        }
      }

      // Determine commission status per Decision D1
      let commissionStatus: 'CONFIRMED' | 'PENDING_POLICY_CONFIRMATION' | 'UNMATCHED_TIER' =
        'PENDING_POLICY_CONFIRMATION';

      if (!ag.commissionMatrix.matched || !ag.commissionMatrix.commissionRate) {
        commissionStatus = 'UNMATCHED_TIER';
      } else if (query.status === InvoiceStatus.PAID) {
        commissionStatus = 'CONFIRMED';
      } else {
        commissionStatus = 'PENDING_POLICY_CONFIRMATION';
      }

      let calculatedCommissionAmount: string | null = null;
      let provisionalCommissionAmount: string | null = null;

      if (ag.commissionMatrix.matched && ag.commissionMatrix.commissionRate) {
        const rateDec = new Decimal(ag.commissionMatrix.commissionRate);
        const amountDec = new Decimal(ag.totalSalesBeforeTax).times(rateDec);

        if (commissionStatus === 'CONFIRMED') {
          calculatedCommissionAmount = amountDec.toFixed(2);
        } else {
          provisionalCommissionAmount = amountDec.toFixed(2);
        }
      }

      leaderboardRows.push({
        rank: 0, // Assigned after deterministic sort
        agentId: ag.agentId,
        agentCode: ag.agentCode,
        fullName: ag.fullName,
        email: ag.email,
        team: ag.team,
        teamLead: leadObj,
        totalSalesBeforeTax: ag.totalSalesBeforeTax,
        invoiceCount: ag.invoiceCount,
        target: {
          configured: ag.target.configured,
          targetAmount: ag.target.targetAmount,
          achievementPct: ag.target.achievementPct,
          achievementPctFormatted: ag.target.achievementPctFormatted,
          remainingToTarget: ag.target.remainingToTarget,
          targetMatchingSupported: ag.target.targetMatchingSupported,
          note: ag.target.note,
        },
        commission: {
          commissionStatus,
          tierName: ag.commissionMatrix.tier?.tierName || null,
          commissionRatePct: ag.commissionMatrix.commissionRatePct,
          calculatedCommissionAmount,
          provisionalCommissionAmount,
        },
      });
    }

    // Deterministic tie-breaking:
    // 1. Sales Before Tax DESC
    // 2. Invoice Count DESC
    // 3. Agent Code ASC
    leaderboardRows.sort((a, b) => {
      const salesDiff = new Decimal(b.totalSalesBeforeTax).minus(new Decimal(a.totalSalesBeforeTax));
      if (!salesDiff.isZero()) return salesDiff.toNumber();

      if (b.invoiceCount !== a.invoiceCount) {
        return b.invoiceCount - a.invoiceCount;
      }

      return a.agentCode.localeCompare(b.agentCode);
    });

    leaderboardRows.forEach((row, idx) => {
      row.rank = idx + 1;
    });

    // 8. Aggregate Overall KPIs
    let totalSalesDec = new Decimal(0);
    let totalInvoices = 0;
    const overallStatusBreakdown: Record<InvoiceStatus, { count: number; sales: Decimal }> = {
      [InvoiceStatus.ISSUED]: { count: 0, sales: new Decimal(0) },
      [InvoiceStatus.PAID]: { count: 0, sales: new Decimal(0) },
      [InvoiceStatus.CANCELLED]: { count: 0, sales: new Decimal(0) },
    };

    for (const ag of qualifyingAgents) {
      totalSalesDec = totalSalesDec.plus(new Decimal(ag.totalSalesBeforeTax));
      totalInvoices += ag.invoiceCount;

      for (const st of [InvoiceStatus.ISSUED, InvoiceStatus.PAID, InvoiceStatus.CANCELLED]) {
        const item = ag.statusBreakdown.byStatus[st];
        if (item) {
          overallStatusBreakdown[st].count += item.count;
          overallStatusBreakdown[st].sales = overallStatusBreakdown[st].sales.plus(new Decimal(item.sales));
        }
      }
    }

    // Calculate qualifying invoices count (all non-cancelled or filtered invoices)
    const qualifyingInvoiceCount =
      query.status === InvoiceStatus.CANCELLED
        ? 0
        : overallStatusBreakdown[InvoiceStatus.PAID].count +
          overallStatusBreakdown[InvoiceStatus.ISSUED].count;

    // KPI Targets calculation:
    // If filtered to individual agent: use that agent's target
    // Else: sum of configured team targets for candidate teams in this period
    let totalTargetAmountDec: Decimal | null = null;
    let targetConfigured = false;
    let targetNote: string | null = null;

    if (isFullCalendarMonth && targetPeriod) {
      if (query.agentId) {
        const ag = leaderboardRows.find((l) => l.agentId === query.agentId);
        if (ag && ag.target.configured && ag.target.targetAmount) {
          totalTargetAmountDec = new Decimal(ag.target.targetAmount);
          targetConfigured = true;
        } else {
          targetNote = `No individual target configured for agent in period '${targetPeriod}'.`;
        }
      } else {
        let sumTargets = new Decimal(0);
        let foundAny = false;

        for (const teamRow of teamPerformanceRows) {
          if (!teamRow.isIndependentGroup && teamRow.target.configured && teamRow.target.targetAmount) {
            sumTargets = sumTargets.plus(new Decimal(teamRow.target.targetAmount));
            foundAny = true;
          }
        }

        if (foundAny) {
          totalTargetAmountDec = sumTargets;
          targetConfigured = true;
        } else {
          targetNote = `No team targets configured for selected teams in period '${targetPeriod}'.`;
        }
      }
    } else {
      targetNote = 'Targets are configured for monthly periods only.';
    }

    let overallAchievementPct: string | null = null;
    let overallAchievementPctFormatted: string | null = null;
    let overallRemainingToTarget: string | null = null;

    if (totalTargetAmountDec && totalTargetAmountDec.gt(0)) {
      const pctDec = totalSalesDec.dividedBy(totalTargetAmountDec).times(100);
      overallAchievementPct = pctDec.toFixed(2);
      overallAchievementPctFormatted = `${pctDec.toFixed(2)}%`;
      overallRemainingToTarget = totalTargetAmountDec.gt(totalSalesDec)
        ? totalTargetAmountDec.minus(totalSalesDec).toFixed(2)
        : '0.00';
    }

    // Overall commission policy status
    const overallCommissionStatus =
      query.status === InvoiceStatus.PAID
        ? 'CONFIRMED'
        : 'PENDING_POLICY_CONFIRMATION';

    // 9. Visualizations / Charts Datasets
    // A. Team Sales Distribution
    const teamSalesDistribution = teamPerformanceRows.map((t) => {
      const teamSales = new Decimal(t.totalSalesBeforeTax);
      const pct = totalSalesDec.gt(0)
        ? teamSales.dividedBy(totalSalesDec).times(100).toFixed(2)
        : '0.00';
      return {
        teamId: t.teamId,
        teamName: t.teamName,
        sales: t.totalSalesBeforeTax,
        percentage: pct,
      };
    });

    // B. Top Agents Distribution (Top 5)
    const topAgentsDistribution = leaderboardRows.slice(0, 5).map((a) => ({
      agentId: a.agentId,
      agentCode: a.agentCode,
      fullName: a.fullName,
      sales: a.totalSalesBeforeTax,
      target: a.target.targetAmount,
    }));

    // C. Invoice Status Distribution
    const invoiceStatusDistribution = [
      InvoiceStatus.PAID,
      InvoiceStatus.ISSUED,
      InvoiceStatus.CANCELLED,
    ].map((st) => {
      const item = overallStatusBreakdown[st];
      const pct = totalSalesDec.gt(0)
        ? item.sales.dividedBy(totalSalesDec).times(100).toFixed(2)
        : '0.00';
      return {
        status: st,
        count: item.count,
        sales: item.sales.toFixed(2),
        percentage: pct,
      };
    });

    // D. Target vs Achievement (if monthly targets exist)
    const targetVsAchievement =
      totalTargetAmountDec && totalTargetAmountDec.gt(0) && overallAchievementPct
        ? {
            targetAmount: totalTargetAmountDec.toFixed(2),
            achievementAmount: totalSalesDec.toFixed(2),
            achievementPct: overallAchievementPct,
          }
        : null;

    return {
      reportMetadata: {
        generatedAt: new Date().toISOString(),
        dashboardType: 'SALES_MANAGER_DASHBOARD',
        reportingPeriod: {
          startDate,
          endDate,
          period: query.period || null,
          targetMatchingSupported: isFullCalendarMonth,
          targetPeriod,
        },
        filterApplied: {
          teamId: query.teamId || null,
          teamName: filterTeamName,
          teamLeadId: query.teamLeadId || null,
          teamLeadName: filterTeamLeadName,
          agentId: query.agentId || null,
          agentName: filterAgentName,
          status: query.status || null,
        },
      },
      kpis: {
        totalSalesBeforeTax: totalSalesDec.toFixed(2),
        salesBasis: 'SalesInvoice.subtotalBeforeTax',
        totalInvoiceCount: totalInvoices,
        qualifyingInvoiceCount,
        statusBreakdown: {
          [InvoiceStatus.ISSUED]: {
            count: overallStatusBreakdown[InvoiceStatus.ISSUED].count,
            sales: overallStatusBreakdown[InvoiceStatus.ISSUED].sales.toFixed(2),
          },
          [InvoiceStatus.PAID]: {
            count: overallStatusBreakdown[InvoiceStatus.PAID].count,
            sales: overallStatusBreakdown[InvoiceStatus.PAID].sales.toFixed(2),
          },
          [InvoiceStatus.CANCELLED]: {
            count: overallStatusBreakdown[InvoiceStatus.CANCELLED].count,
            sales: overallStatusBreakdown[InvoiceStatus.CANCELLED].sales.toFixed(2),
          },
        },
        targets: {
          configured: targetConfigured,
          totalTargetAmount: totalTargetAmountDec ? totalTargetAmountDec.toFixed(2) : null,
          achievementAmount: totalSalesDec.toFixed(2),
          achievementPct: overallAchievementPct,
          achievementPctFormatted: overallAchievementPctFormatted,
          remainingToTarget: overallRemainingToTarget,
          targetMatchingSupported: isFullCalendarMonth,
          note: targetNote,
        },
        totalTeamsCount: candidateTeams.length,
        totalAgentsCount: qualifyingAgents.length,
        commission: {
          status: overallCommissionStatus,
          policyNote:
            'Client Accounting Policy (DEC-001) has not confirmed whether qualifying sales require PAID status. When not filtered strictly to PAID, commission figures remain provisional.',
          teamPoolSeparationNotice:
            'Individual agent commission from the Commission Matrix is calculated independently from the collective team incentive pool (BR-007).',
        },
      },
      teamPerformance: teamPerformanceRows,
      agentLeaderboard: leaderboardRows,
      charts: {
        teamSalesDistribution,
        topAgentsDistribution,
        invoiceStatusDistribution,
        targetVsAchievement,
      },
      policyDisclaimers: {
        salesBasis:
          'Sales performance is strictly evaluated using SalesInvoice.subtotalBeforeTax, excluding GST and indirect taxes.',
        targetPolicy:
          'Sales targets are configured on a monthly basis (YYYY-MM). Custom reporting periods do not prorate targets.',
        commissionPolicy:
          'Commission eligibility rules are subject to confirmation under Decision D1. Provisional figures are not approved payouts.',
        teamPoolSeparation:
          'Individual commission is separated from the collective team incentive pool calculation under BR-007 / DEC-002.',
      },
    };
  }
}

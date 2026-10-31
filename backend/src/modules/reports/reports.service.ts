import { InvoiceStatus } from '@prisma/client';
import Decimal from 'decimal.js';
import { ApiError, ApiErrorCode } from '../../shared/errors/api.error';
import { IAgentRepository } from '../agents/agents.repository';
import { IInvoiceRepository } from '../invoices/invoices.repository';
import { TrackingService } from '../tracking/tracking.service';
import { GetAgentReportQueryDto } from './reports.validation';

export interface SalesAgentReportResponse {
  reportMetadata: {
    generatedAt: string;
    reportType: 'INDIVIDUAL_SALES_AGENT_REPORT';
    reportingPeriod: {
      startDate: string;
      endDate: string;
      period: string | null;
      targetMatchingSupported: boolean;
      targetPeriod: string | null;
    };
    filterApplied: {
      agentId: string;
      status: InvoiceStatus | null;
    };
  };
  agent: {
    id: string;
    agentCode: string;
    firstName: string;
    lastName: string;
    fullName: string;
    email: string;
    team: {
      id: string;
      name: string;
    } | null;
  };
  performance: {
    totalSalesBeforeTax: string; // Authoritative sales basis per DEC-001
    qualifyingInvoiceCount: number;
    statusBreakdown: Record<InvoiceStatus, { count: number; sales: string }>;
  };
  target: {
    configured: boolean;
    targetAmount: string | null;
    targetPeriod: string | null;
    status: string | null;
    achievementAmount: string;
    achievementPct: string | null;
    achievementPctFormatted: string | null;
    remainingToTarget: string | null;
    targetMatchingSupported: boolean;
    note: string | null;
  };
  commission: {
    status: 'CONFIRMED' | 'PENDING_POLICY_CONFIRMATION' | 'UNMATCHED_TIER';
    tierName: string | null;
    commissionRatePct: string | null;
    commissionRate: string | null;
    tierRange: {
      minSales: string;
      maxSales: string;
    } | null;
    commissionAmount: string | null;              // Non-null ONLY when confirmed
    provisionalCommissionAmount: string | null;   // Indicative figure when pending confirmation
    commissionBasis: string;
    unresolvedDecision: string | null;
    explanation: string;
  };
  invoices: Array<{
    id: string;
    invoiceNumber: string;
    invoiceDate: string;
    customerName: string;
    subtotalBeforeTax: string;
    taxTotal: string;
    grandTotal: string;
    status: InvoiceStatus;
  }>;
  policyDisclaimers: {
    salesBasis: string;
    targetPolicy: string;
    commissionPolicy: string;
    separationFromTeamPool: string;
  };
}

export class ReportsService {
  constructor(
    private readonly trackingService: TrackingService,
    private readonly agentRepo?: IAgentRepository,
    private readonly invoiceRepo?: IInvoiceRepository
  ) {}

  async generateAgentReport(
    agentId: string,
    query: GetAgentReportQueryDto
  ): Promise<SalesAgentReportResponse> {
    // 1. Verify agent existence if agent repository is available
    if (this.agentRepo) {
      const agent = await this.agentRepo.findById(agentId);
      if (!agent) {
        throw ApiError.notFound(
          `Sales agent with ID '${agentId}' was not found.`,
          ApiErrorCode.NOT_FOUND
        );
      }
    }

    // 2. Reuse existing TrackingService as the authoritative aggregation source
    const trackingResult = await this.trackingService.getSalesTracking({
      ...query,
      agentId,
    });

    if (!trackingResult.agents || trackingResult.agents.length === 0) {
      throw ApiError.notFound(
        `Sales agent with ID '${agentId}' was not found in tracking records.`,
        ApiErrorCode.NOT_FOUND
      );
    }

    const agentItem = trackingResult.agents[0];

    // 3. Evaluate Commission Calculation & Policy Status
    let commissionStatus: 'CONFIRMED' | 'PENDING_POLICY_CONFIRMATION' | 'UNMATCHED_TIER';
    let commissionAmount: string | null = null;
    let provisionalCommissionAmount: string | null = null;
    let tierRange: { minSales: string; maxSales: string } | null = null;
    let unresolvedDecision: string | null = null;
    let explanation: string;

    const matrix = agentItem.commissionMatrix;
    const salesDec = new Decimal(agentItem.totalSalesBeforeTax);

    if (!matrix.matched || !matrix.tier) {
      commissionStatus = 'UNMATCHED_TIER';
      explanation =
        matrix.unresolvedReason ||
        `Sales amount ₹${agentItem.totalSalesBeforeTax} does not fall into any active commission slab. Fallback rates for gaps or out-of-range sales are currently unresolved.`;
    } else {
      tierRange = {
        minSales: matrix.tier.minSales,
        maxSales: matrix.tier.maxSales,
      };

      const ratePctDec = new Decimal(matrix.commissionRatePct!);
      const rateFraction = ratePctDec.dividedBy(100);
      const calculatedAmountDec = salesDec.times(rateFraction).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

      if (query.status === InvoiceStatus.PAID) {
        // Qualifying invoice status is confirmed to PAID
        commissionStatus = 'CONFIRMED';
        commissionAmount = calculatedAmountDec.toFixed(2);
        provisionalCommissionAmount = calculatedAmountDec.toFixed(2);
        explanation = `Commission calculated at ${matrix.commissionRatePct}% on confirmed PAID sales of ₹${agentItem.totalSalesBeforeTax} (subtotal before tax, excluding indirect tax).`;
      } else {
        // Invoice status qualification remains an open client accounting policy decision (Decision D1)
        commissionStatus = 'PENDING_POLICY_CONFIRMATION';
        commissionAmount = null; // Do not present an unconfirmed amount as an approved commission
        provisionalCommissionAmount = calculatedAmountDec.toFixed(2);
        unresolvedDecision = 'DEC-001 / Decision D1 (Invoice Status Qualification)';
        explanation = `Commission tier '${matrix.tier.tierName || 'Configured Slab'}' (${matrix.commissionRatePct}%) identified, but commission amount is pending policy confirmation: Client Accounting Policy has not finalized whether qualifying sales require PAID status or include ISSUED invoices (Decision D1). Indicative commission: ₹${calculatedAmountDec.toFixed(2)}.`;
      }
    }

    // 4. Retrieve underlying invoice records for line-level transparency
    let invoices: SalesAgentReportResponse['invoices'] = [];
    if (this.invoiceRepo) {
      const invList = await this.invoiceRepo.findMany({
        agentId,
        startDate: trackingResult.reportingPeriod.startDate,
        endDate: trackingResult.reportingPeriod.endDate,
        status: query.status,
        page: 1,
        pageSize: 100,
      });

      invoices = invList.items.map((i) => ({
        id: i.id,
        invoiceNumber: i.invoiceNumber,
        invoiceDate: i.invoiceDate.toISOString().substring(0, 10),
        customerName: i.customerName,
        subtotalBeforeTax: i.subtotalBeforeTax.toFixed(2),
        taxTotal: i.taxTotal.toFixed(2),
        grandTotal: i.grandTotal.toFixed(2),
        status: i.status,
      }));
    }

    // 5. Build and return structured report
    return {
      reportMetadata: {
        generatedAt: new Date().toISOString(),
        reportType: 'INDIVIDUAL_SALES_AGENT_REPORT',
        reportingPeriod: trackingResult.reportingPeriod,
        filterApplied: {
          agentId,
          status: query.status || null,
        },
      },
      agent: {
        id: agentItem.agentId,
        agentCode: agentItem.agentCode,
        firstName: agentItem.firstName,
        lastName: agentItem.lastName,
        fullName: agentItem.fullName,
        email: agentItem.email,
        team: agentItem.team,
      },
      performance: {
        totalSalesBeforeTax: agentItem.totalSalesBeforeTax,
        qualifyingInvoiceCount: agentItem.invoiceCount,
        statusBreakdown: agentItem.statusBreakdown.byStatus,
      },
      target: agentItem.target,
      commission: {
        status: commissionStatus,
        tierName: matrix.tier?.tierName || null,
        commissionRatePct: matrix.commissionRatePct,
        commissionRate: matrix.commissionRate,
        tierRange,
        commissionAmount,
        provisionalCommissionAmount,
        commissionBasis: 'SalesInvoice.subtotalBeforeTax',
        unresolvedDecision,
        explanation,
      },
      invoices,
      policyDisclaimers: {
        salesBasis:
          'Authoritative sales basis uses SalesInvoice.subtotalBeforeTax, strictly excluding statutory tax totals, per Decision DEC-001.',
        targetPolicy:
          'Sales targets are evaluated on confirmed monthly configurations ("YYYY-MM"). Custom date ranges do not invent prorated targets without confirmed business policy.',
        commissionPolicy:
          'Commission slabs are matched against active tiers in Commission Matrix. Unmatched sales or open invoice-status rules are flagged without invented fallback rates.',
        separationFromTeamPool:
          'Individual sales commission is separate from collective team incentive-pool allocations (DEC-002, BR-007).',
      },
    };
  }
}

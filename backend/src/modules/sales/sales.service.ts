import { AgentStatus, AttributionMethod, SaleStatus } from '@prisma/client';
import { ApiError, ApiErrorCode } from '../../shared/errors/api.error';
import { IAgentRepository } from '../agents/agents.repository';
import {
  ISalesRepository,
  SalesAttributionWithAgent,
  SalesRecordWithAttributions,
} from './sales.repository';
import { CreateSaleDto, ListSalesQueryDto, ManualAttributeDto } from './sales.validation';

export interface FormattedAttributionResponse {
  id: string;
  agentId: string;
  agent?: {
    id: string;
    agentCode: string;
    firstName: string;
    lastName: string;
    email: string;
    referralCode: string | null;
    status: string;
  } | null;
  method: string;
  referralCode: string | null;
  reason: string | null;
  assignedBy: string | null;
  isCurrent: boolean;
  assignedAt: string;
}

export interface FormattedSaleResponse {
  id: string;
  sourceSystem: string;
  sourceTransactionId: string;
  businessOwnerRef: string | null;
  saleDate: string;
  grossAmount: string;
  eligibleAmount: string;
  currency: string;
  status: string;
  channel: string;
  notes: string | null;
  version: number;
  currentAttribution: FormattedAttributionResponse | null;
  attributions: FormattedAttributionResponse[];
  createdAt: string;
  updatedAt: string;
}

export class SalesService {
  constructor(
    private readonly salesRepo: ISalesRepository,
    private readonly agentRepo: IAgentRepository
  ) {}

  private formatAttribution(attr: SalesAttributionWithAgent): FormattedAttributionResponse {
    return {
      id: attr.id,
      agentId: attr.agentId,
      agent: attr.agent
        ? {
            id: attr.agent.id,
            agentCode: attr.agent.agentCode,
            firstName: attr.agent.firstName,
            lastName: attr.agent.lastName,
            email: attr.agent.email,
            referralCode: attr.agent.referralCode,
            status: attr.agent.status,
          }
        : null,
      method: attr.method,
      referralCode: attr.referralCode,
      reason: attr.reason,
      assignedBy: attr.assignedBy,
      isCurrent: attr.isCurrent,
      assignedAt: attr.assignedAt.toISOString(),
    };
  }

  private formatSale(sale: SalesRecordWithAttributions): FormattedSaleResponse {
    const formattedAttributions = sale.attributions.map((a) => this.formatAttribution(a));
    const currentAttribution = formattedAttributions.find((a) => a.isCurrent) || null;

    const toFixed2 = (val: unknown): string => {
      if (typeof val === 'number') return val.toFixed(2);
      if (val && typeof (val as { toFixed?: (d: number) => string }).toFixed === 'function') {
        return (val as { toFixed: (d: number) => string }).toFixed(2);
      }
      return Number(val).toFixed(2);
    };

    return {
      id: sale.id,
      sourceSystem: sale.sourceSystem,
      sourceTransactionId: sale.sourceTransactionId,
      businessOwnerRef: sale.businessOwnerRef,
      saleDate: sale.saleDate.toISOString(),
      grossAmount: toFixed2(sale.grossAmount),
      eligibleAmount: toFixed2(sale.eligibleAmount),
      currency: sale.currency,
      status: sale.status,
      channel: sale.channel,
      notes: sale.notes,
      version: sale.version,
      currentAttribution,
      attributions: formattedAttributions,
      createdAt: sale.createdAt.toISOString(),
      updatedAt: sale.updatedAt.toISOString(),
    };
  }

  async recordSale(dto: CreateSaleDto): Promise<FormattedSaleResponse> {
    // 1. Check for duplicate source transaction ID (Document 03 §8.2 / Document 02 §2.2)
    const existing = await this.salesRepo.findBySource(dto.sourceSystem, dto.sourceTransactionId);
    if (existing) {
      throw ApiError.conflict(
        `Duplicate source transaction: sale with system '${dto.sourceSystem}' and transaction ID '${dto.sourceTransactionId}' already exists.`,
        ApiErrorCode.DUPLICATE_SOURCE_TRANSACTION,
        { existingSaleId: existing.id }
      );
    }

    // 2. Attribution resolution precedence (Document 02 §2.2)
    let status: SaleStatus = SaleStatus.PENDING_ATTRIBUTION;
    let attribution:
      | {
          agentId: string;
          method: AttributionMethod;
          referralCode?: string;
        }
      | undefined;

    if (dto.referralCode) {
      const agent = await this.agentRepo.findByReferralCode(dto.referralCode);
      if (agent && agent.status === AgentStatus.ACTIVE) {
        // Active agent matches referral code -> QUALIFYING
        status = SaleStatus.QUALIFYING;
        attribution = {
          agentId: agent.id,
          method: AttributionMethod.REFERRAL_CODE,
          referralCode: dto.referralCode,
        };
      } else {
        // Agent is inactive or unknown -> PENDING_ATTRIBUTION per Document 02 §2.2
        status = SaleStatus.PENDING_ATTRIBUTION;
      }
    } else {
      // Missing referral code -> PENDING_ATTRIBUTION
      status = SaleStatus.PENDING_ATTRIBUTION;
    }

    const created = await this.salesRepo.create({
      sourceSystem: dto.sourceSystem,
      sourceTransactionId: dto.sourceTransactionId,
      businessOwnerRef: dto.businessOwnerRef,
      saleDate: new Date(dto.saleDate),
      grossAmount: dto.grossAmount,
      eligibleAmount: dto.eligibleAmount,
      currency: dto.currency || 'INR',
      status,
      channel: dto.channel,
      notes: dto.notes,
      attribution,
    });

    return this.formatSale(created);
  }

  async getSaleById(id: string): Promise<FormattedSaleResponse> {
    const sale = await this.salesRepo.findById(id);
    if (!sale) {
      throw ApiError.notFound(`Sale record with ID '${id}' not found.`, ApiErrorCode.NOT_FOUND);
    }
    return this.formatSale(sale);
  }

  async attributeSale(saleId: string, dto: ManualAttributeDto): Promise<FormattedSaleResponse> {
    const sale = await this.salesRepo.findById(saleId);
    if (!sale) {
      throw ApiError.notFound(`Sale record with ID '${saleId}' not found.`, ApiErrorCode.NOT_FOUND);
    }

    if (!dto.reason || !dto.reason.trim()) {
      throw ApiError.badRequest(
        'Reason is mandatory for manual attribution assignment or correction.',
        ApiErrorCode.REASON_REQUIRED
      );
    }

    const agent = await this.agentRepo.findById(dto.agentId);
    if (!agent) {
      throw ApiError.notFound(`Sales agent with ID '${dto.agentId}' not found.`, ApiErrorCode.NOT_FOUND);
    }

    if (agent.status !== AgentStatus.ACTIVE) {
      throw ApiError.badRequest(
        `Cannot attribute sale to inactive or suspended agent '${agent.agentCode}'.`,
        ApiErrorCode.VALIDATION_FAILED
      );
    }

    const updated = await this.salesRepo.addAttribution(
      saleId,
      {
        agentId: agent.id,
        method: dto.method || AttributionMethod.MANUAL_ASSIGNMENT,
        reason: dto.reason.trim(),
        assignedBy: dto.assignedBy,
      },
      SaleStatus.QUALIFYING
    );

    return this.formatSale(updated);
  }

  async listSales(query: ListSalesQueryDto): Promise<{
    items: FormattedSaleResponse[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const { items, total } = await this.salesRepo.findMany(query);

    return {
      items: items.map((s) => this.formatSale(s)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  async listPendingAttribution(page = 1, limit = 20): Promise<{
    items: FormattedSaleResponse[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const { items, total } = await this.salesRepo.findPendingAttribution(page, limit);

    return {
      items: items.map((s) => this.formatSale(s)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }
}

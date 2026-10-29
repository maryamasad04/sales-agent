import { AllocationStatus, PayoutStatus } from '@prisma/client';
import { ApiError, ApiErrorCode } from '../../shared/errors/api.error';
import { IPayoutRepository, PayoutWithRelations } from './payouts.repository';
import { ListPayoutsQueryDto, RecordPayoutDto, ReversePayoutDto } from './payouts.validation';

export interface FormattedPayoutResponse {
  id: string;
  allocationId: string;
  agentId?: string;
  agentCode?: string;
  agentName?: string;
  amount: string;
  paidOn: string;
  paymentReference: string | null;
  status: string;
  recordedBy: string;
  notes: string | null;
  adjustments: Array<{
    id: string;
    adjustmentType: string;
    amount: string;
    reason: string;
    effectivePeriod: string;
    createdAt: string;
  }>;
  allocationBalance: {
    approvedAmount: string;
    totalPaidAmount: string;
    outstandingBalance: string;
    allocationStatus: string;
  };
  createdAt: string;
}

export class PayoutsService {
  constructor(private readonly payoutRepo: IPayoutRepository) {}

  private toFixed2(val: unknown): string {
    if (val === null || val === undefined) return '0.00';
    if (typeof val === 'number') return val.toFixed(2);
    if (val && typeof (val as { toFixed?: (d: number) => string }).toFixed === 'function') {
      return (val as { toFixed: (d: number) => string }).toFixed(2);
    }
    return Number(val).toFixed(2);
  }

  private formatDateOnly(d: Date | null): string {
    if (!d) return '';
    return d.toISOString().split('T')[0];
  }

  private formatPayout(
    payout: PayoutWithRelations,
    approvedPaise: number,
    paidPaise: number,
    allocationStatus: string
  ): FormattedPayoutResponse {
    const outstandingPaise = Math.max(0, approvedPaise - paidPaise);

    return {
      id: payout.id,
      allocationId: payout.allocationId,
      agentId: payout.allocation?.agentId,
      agentCode: payout.allocation?.agent?.agentCode,
      agentName: payout.allocation?.agent
        ? `${payout.allocation.agent.firstName} ${payout.allocation.agent.lastName}`.trim()
        : undefined,
      amount: this.toFixed2(payout.amount),
      paidOn: this.formatDateOnly(payout.paidOn),
      paymentReference: payout.paymentReference,
      status: payout.status,
      recordedBy: payout.recordedBy,
      notes: payout.notes,
      adjustments: payout.adjustments.map((adj) => ({
        id: adj.id,
        adjustmentType: adj.adjustmentType,
        amount: this.toFixed2(adj.amount),
        reason: adj.reason,
        effectivePeriod: adj.effectivePeriod,
        createdAt: adj.createdAt.toISOString(),
      })),
      allocationBalance: {
        approvedAmount: (approvedPaise / 100).toFixed(2),
        totalPaidAmount: (paidPaise / 100).toFixed(2),
        outstandingBalance: (outstandingPaise / 100).toFixed(2),
        allocationStatus,
      },
      createdAt: payout.createdAt.toISOString(),
    };
  }

  async recordPayout(dto: RecordPayoutDto): Promise<FormattedPayoutResponse> {
    const alloc = await this.payoutRepo.findAllocationById(dto.allocationId);
    if (!alloc) {
      throw ApiError.notFound(
        `Incentive allocation with ID '${dto.allocationId}' not found.`,
        ApiErrorCode.NOT_FOUND
      );
    }

    if (alloc.status === AllocationStatus.PROPOSED) {
      throw ApiError.badRequest(
        `Cannot disburse payout against unapproved allocation in status 'PROPOSED'. The monthly period calculation must be approved before payouts can be recorded.`,
        ApiErrorCode.VALIDATION_FAILED
      );
    }

    const approvedPaise = Math.round(Number(alloc.amount) * 100);

    // Sum active recorded payouts
    const currentPaidPaise = (alloc.payouts || [])
      .filter((p) => p.status === PayoutStatus.RECORDED)
      .reduce((sum, p) => sum + Math.round(Number(p.amount) * 100), 0);

    const newPayoutPaise = Math.round(parseFloat(dto.amount) * 100);
    const projectedPaidPaise = currentPaidPaise + newPayoutPaise;

    if (projectedPaidPaise > approvedPaise) {
      const remainingPaise = Math.max(0, approvedPaise - currentPaidPaise);
      throw ApiError.conflict(
        `Payment amount ₹${(newPayoutPaise / 100).toFixed(2)} exceeds outstanding balance ₹${(
          remainingPaise / 100
        ).toFixed(2)} (Approved: ₹${(approvedPaise / 100).toFixed(2)}, Already Paid: ₹${(
          currentPaidPaise / 100
        ).toFixed(2)}). Total payouts cannot exceed the approved allocation amount.`,
        ApiErrorCode.CONFLICT
      );
    }

    const newAllocationStatus =
      projectedPaidPaise === approvedPaise ? AllocationStatus.PAID : AllocationStatus.PART_PAID;

    const payout = await this.payoutRepo.recordPayout(
      {
        allocationId: dto.allocationId,
        amount: dto.amount,
        paidOn: new Date(dto.paidOn),
        paymentReference: dto.paymentReference,
        status: PayoutStatus.RECORDED,
        recordedBy: dto.recordedBy,
        notes: dto.notes,
      },
      newAllocationStatus
    );

    return this.formatPayout(payout, approvedPaise, projectedPaidPaise, newAllocationStatus);
  }

  async reversePayout(
    payoutId: string,
    dto: ReversePayoutDto
  ): Promise<FormattedPayoutResponse> {
    const existing = await this.payoutRepo.findById(payoutId);
    if (!existing) {
      throw ApiError.notFound(`Payout with ID '${payoutId}' not found.`, ApiErrorCode.NOT_FOUND);
    }

    if (existing.status === PayoutStatus.REVERSED) {
      throw ApiError.conflict(
        `Payout '${payoutId}' has already been reversed.`,
        ApiErrorCode.CONFLICT
      );
    }

    const alloc = await this.payoutRepo.findAllocationById(existing.allocationId);
    if (!alloc) {
      throw ApiError.notFound(`Allocation not found for payout '${payoutId}'.`, ApiErrorCode.NOT_FOUND);
    }

    const approvedPaise = Math.round(Number(alloc.amount) * 100);

    // Calculate remaining active payouts excluding this reversed payout
    const remainingPaidPaise = (alloc.payouts || [])
      .filter((p) => p.id !== payoutId && p.status === PayoutStatus.RECORDED)
      .reduce((sum, p) => sum + Math.round(Number(p.amount) * 100), 0);

    const newAllocationStatus =
      remainingPaidPaise === 0
        ? AllocationStatus.APPROVED
        : remainingPaidPaise === approvedPaise
        ? AllocationStatus.PAID
        : AllocationStatus.PART_PAID;

    const { payout } = await this.payoutRepo.reversePayout(
      payoutId,
      {
        reason: dto.reason.trim(),
        effectivePeriod: dto.effectivePeriod,
        recordedBy: dto.recordedBy,
      },
      newAllocationStatus
    );

    return this.formatPayout(payout, approvedPaise, remainingPaidPaise, newAllocationStatus);
  }

  async getPayoutById(id: string): Promise<FormattedPayoutResponse> {
    const payout = await this.payoutRepo.findById(id);
    if (!payout) {
      throw ApiError.notFound(`Payout with ID '${id}' not found.`, ApiErrorCode.NOT_FOUND);
    }

    const alloc = await this.payoutRepo.findAllocationById(payout.allocationId);
    const approvedPaise = alloc ? Math.round(Number(alloc.amount) * 100) : 0;
    const paidPaise = alloc
      ? (alloc.payouts || [])
          .filter((p) => p.status === PayoutStatus.RECORDED)
          .reduce((sum, p) => sum + Math.round(Number(p.amount) * 100), 0)
      : 0;

    return this.formatPayout(
      payout,
      approvedPaise,
      paidPaise,
      alloc?.status || AllocationStatus.APPROVED
    );
  }

  async getAllocationBalance(allocationId: string) {
    const alloc = await this.payoutRepo.findAllocationById(allocationId);
    if (!alloc) {
      throw ApiError.notFound(
        `Incentive allocation with ID '${allocationId}' not found.`,
        ApiErrorCode.NOT_FOUND
      );
    }

    const approvedPaise = Math.round(Number(alloc.amount) * 100);
    const paidPaise = (alloc.payouts || [])
      .filter((p) => p.status === PayoutStatus.RECORDED)
      .reduce((sum, p) => sum + Math.round(Number(p.amount) * 100), 0);
    const outstandingPaise = Math.max(0, approvedPaise - paidPaise);

    const payouts = await this.payoutRepo.findByAllocationId(allocationId);

    return {
      allocationId: alloc.id,
      agentId: alloc.agentId,
      agentCode: alloc.agent?.agentCode,
      agentName: alloc.agent ? `${alloc.agent.firstName} ${alloc.agent.lastName}`.trim() : undefined,
      approvedAmount: (approvedPaise / 100).toFixed(2),
      totalPaidAmount: (paidPaise / 100).toFixed(2),
      outstandingBalance: (outstandingPaise / 100).toFixed(2),
      allocationStatus: alloc.status,
      payouts: payouts.map((p) =>
        this.formatPayout(p, approvedPaise, paidPaise, alloc.status)
      ),
    };
  }

  async listPayouts(filters: ListPayoutsQueryDto): Promise<{
    items: FormattedPayoutResponse[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const { items, total } = await this.payoutRepo.findMany(filters);

    const formatted = await Promise.all(
      items.map(async (p) => {
        const alloc = await this.payoutRepo.findAllocationById(p.allocationId);
        const approvedPaise = alloc ? Math.round(Number(alloc.amount) * 100) : 0;
        const paidPaise = alloc
          ? (alloc.payouts || [])
              .filter((pk) => pk.status === PayoutStatus.RECORDED)
              .reduce((sum, pk) => sum + Math.round(Number(pk.amount) * 100), 0)
          : 0;
        return this.formatPayout(
          p,
          approvedPaise,
          paidPaise,
          alloc?.status || AllocationStatus.APPROVED
        );
      })
    );

    return {
      items: formatted,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }
}

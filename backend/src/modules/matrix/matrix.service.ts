import { CommissionMatrixTier, MatrixTierStatus, Prisma } from '@prisma/client';
import Decimal from 'decimal.js';
import { ApiError, ApiErrorCode } from '../../shared/errors/api.error';
import { IAuditRepository } from '../audit/audit.repository';
import { IMatrixRepository } from './matrix.repository';
import {
  CreateMatrixTierDto,
  ListMatrixTiersQueryDto,
  UpdateMatrixTierDto,
} from './matrix.validation';

export interface FormattedMatrixTierResponse {
  id: string;
  tierName: string | null;
  minSales: string;
  maxSales: string;
  commissionRatePct: string; // e.g. "10.00"
  commissionRate: string;    // e.g. "0.1000"
  status: MatrixTierStatus;
  createdAt: string;
  updatedAt: string;
}

export interface RateLookupResponse {
  salesAmount: string;
  matched: boolean;
  tier: FormattedMatrixTierResponse | null;
  commissionRatePct: string | null;
  commissionRate: string | null;
  unresolvedReason?: string;
}

/**
 * Validates whether two closed intervals [minA, maxA] and [minB, maxB] overlap.
 * In financial amount ranges, two ranges overlap if and only if minA <= maxB && minB <= maxA.
 */
export function doSalesRangesOverlap(
  minA: Decimal | Prisma.Decimal,
  maxA: Decimal | Prisma.Decimal,
  minB: Decimal | Prisma.Decimal,
  maxB: Decimal | Prisma.Decimal
): boolean {
  const aMin = new Decimal(minA.toString());
  const aMax = new Decimal(maxA.toString());
  const bMin = new Decimal(minB.toString());
  const bMax = new Decimal(maxB.toString());
  return aMin.lte(bMax) && bMin.lte(aMax);
}

export class MatrixService {
  constructor(
    private readonly matrixRepo: IMatrixRepository,
    private readonly auditRepo?: IAuditRepository
  ) {}

  private formatTier(t: CommissionMatrixTier): FormattedMatrixTierResponse {
    const ratePct = new Decimal(t.commissionRatePct.toString());
    const rateFraction = ratePct.dividedBy(100);

    return {
      id: t.id,
      tierName: t.tierName,
      minSales: t.minSales.toFixed(2),
      maxSales: t.maxSales.toFixed(2),
      commissionRatePct: t.commissionRatePct.toFixed(2),
      commissionRate: rateFraction.toFixed(4),
      status: t.status,
      createdAt: t.createdAt.toISOString(),
      updatedAt: t.updatedAt.toISOString(),
    };
  }

  private async assertNoActiveOverlap(
    proposedMin: Decimal,
    proposedMax: Decimal,
    excludeTierId?: string
  ): Promise<void> {
    const activeTiers = await this.matrixRepo.findActiveTiers();

    for (const existing of activeTiers) {
      if (excludeTierId && existing.id === excludeTierId) {
        continue;
      }

      if (doSalesRangesOverlap(proposedMin, proposedMax, existing.minSales, existing.maxSales)) {
        const tierLabel = existing.tierName ? `'${existing.tierName}'` : `with ID '${existing.id}'`;
        throw ApiError.conflict(
          `Proposed commission range [₹${proposedMin.toFixed(2)}, ₹${proposedMax.toFixed(2)}] overlaps with existing active tier ${tierLabel} [₹${existing.minSales.toFixed(2)}, ₹${existing.maxSales.toFixed(2)}].`,
          ApiErrorCode.CONFLICT
        );
      }
    }
  }

  async createTier(
    dto: CreateMatrixTierDto,
    actor?: { id?: string; email?: string }
  ): Promise<FormattedMatrixTierResponse> {
    const minSalesDec = new Decimal(dto.minSales);
    const maxSalesDec = new Decimal(dto.maxSales);

    // Overlap validation: only enforce across ACTIVE tiers
    const status = dto.status || MatrixTierStatus.ACTIVE;
    if (status === MatrixTierStatus.ACTIVE) {
      await this.assertNoActiveOverlap(minSalesDec, maxSalesDec);
    }

    const created = await this.matrixRepo.create(dto);

    if (this.auditRepo) {
      await this.auditRepo.create({
        actorId: actor?.id,
        actorEmail: actor?.email,
        action: 'COMMISSION_TIER_CREATED',
        entityType: 'CommissionMatrixTier',
        entityId: created.id,
        afterState: {
          tierName: created.tierName,
          minSales: created.minSales.toFixed(2),
          maxSales: created.maxSales.toFixed(2),
          commissionRatePct: created.commissionRatePct.toFixed(2),
          status: created.status,
        },
      });
    }

    return this.formatTier(created);
  }

  async getTierById(id: string): Promise<FormattedMatrixTierResponse> {
    const tier = await this.matrixRepo.findById(id);
    if (!tier) {
      throw ApiError.notFound(`Commission matrix tier with ID '${id}' was not found.`);
    }
    return this.formatTier(tier);
  }

  async updateTier(
    id: string,
    dto: UpdateMatrixTierDto,
    actor?: { id?: string; email?: string }
  ): Promise<FormattedMatrixTierResponse> {
    const existing = await this.matrixRepo.findById(id);
    if (!existing) {
      throw ApiError.notFound(`Commission matrix tier with ID '${id}' was not found.`);
    }

    const targetMin = dto.minSales ? new Decimal(dto.minSales) : new Decimal(existing.minSales.toString());
    const targetMax = dto.maxSales ? new Decimal(dto.maxSales) : new Decimal(existing.maxSales.toString());
    const targetStatus = dto.status !== undefined ? dto.status : existing.status;

    if (targetMax.lte(targetMin)) {
      throw ApiError.badRequest(
        `Maximum sales (₹${targetMax.toFixed(2)}) must be strictly greater than minimum sales (₹${targetMin.toFixed(2)}).`
      );
    }

    if (targetStatus === MatrixTierStatus.ACTIVE) {
      await this.assertNoActiveOverlap(targetMin, targetMax, id);
    }

    const updated = await this.matrixRepo.update(id, dto);

    if (this.auditRepo) {
      await this.auditRepo.create({
        actorId: actor?.id,
        actorEmail: actor?.email,
        action: 'COMMISSION_TIER_UPDATED',
        entityType: 'CommissionMatrixTier',
        entityId: id,
        beforeState: {
          minSales: existing.minSales.toFixed(2),
          maxSales: existing.maxSales.toFixed(2),
          commissionRatePct: existing.commissionRatePct.toFixed(2),
          status: existing.status,
        },
        afterState: {
          minSales: updated.minSales.toFixed(2),
          maxSales: updated.maxSales.toFixed(2),
          commissionRatePct: updated.commissionRatePct.toFixed(2),
          status: updated.status,
        },
      });
    }

    return this.formatTier(updated);
  }

  async deactivateTier(
    id: string,
    actor?: { id?: string; email?: string }
  ): Promise<FormattedMatrixTierResponse> {
    const existing = await this.matrixRepo.findById(id);
    if (!existing) {
      throw ApiError.notFound(`Commission matrix tier with ID '${id}' was not found.`);
    }

    const updated = await this.matrixRepo.update(id, { status: MatrixTierStatus.INACTIVE });

    if (this.auditRepo) {
      await this.auditRepo.create({
        actorId: actor?.id,
        actorEmail: actor?.email,
        action: 'COMMISSION_TIER_DEACTIVATED',
        entityType: 'CommissionMatrixTier',
        entityId: id,
        beforeState: { status: existing.status },
        afterState: { status: MatrixTierStatus.INACTIVE },
      });
    }

    return this.formatTier(updated);
  }

  async activateTier(
    id: string,
    actor?: { id?: string; email?: string }
  ): Promise<FormattedMatrixTierResponse> {
    const existing = await this.matrixRepo.findById(id);
    if (!existing) {
      throw ApiError.notFound(`Commission matrix tier with ID '${id}' was not found.`);
    }

    // Must verify no collision with active tiers before reactivating
    const minSalesDec = new Decimal(existing.minSales.toString());
    const maxSalesDec = new Decimal(existing.maxSales.toString());
    await this.assertNoActiveOverlap(minSalesDec, maxSalesDec, id);

    const updated = await this.matrixRepo.update(id, { status: MatrixTierStatus.ACTIVE });

    if (this.auditRepo) {
      await this.auditRepo.create({
        actorId: actor?.id,
        actorEmail: actor?.email,
        action: 'COMMISSION_TIER_ACTIVATED',
        entityType: 'CommissionMatrixTier',
        entityId: id,
        beforeState: { status: existing.status },
        afterState: { status: MatrixTierStatus.ACTIVE },
      });
    }

    return this.formatTier(updated);
  }

  async listTiers(filters?: ListMatrixTiersQueryDto): Promise<{ items: FormattedMatrixTierResponse[]; total: number }> {
    const tiers = await this.matrixRepo.findMany(filters);
    return {
      items: tiers.map((t) => this.formatTier(t)),
      total: tiers.length,
    };
  }

  async deleteTier(id: string, actor?: { id?: string; email?: string }): Promise<void> {
    const existing = await this.matrixRepo.findById(id);
    if (!existing) {
      throw ApiError.notFound(`Commission matrix tier with ID '${id}' was not found.`);
    }

    await this.matrixRepo.delete(id);

    if (this.auditRepo) {
      await this.auditRepo.create({
        actorId: actor?.id,
        actorEmail: actor?.email,
        action: 'COMMISSION_TIER_DELETED',
        entityType: 'CommissionMatrixTier',
        entityId: id,
        beforeState: {
          minSales: existing.minSales.toFixed(2),
          maxSales: existing.maxSales.toFixed(2),
          commissionRatePct: existing.commissionRatePct.toFixed(2),
        },
      });
    }
  }

  /**
   * Deterministically resolves the configured commission rate for a given sales amount.
   * If the sales amount falls outside configured active ranges or into a gap, returns matched=false
   * without assuming a fallback rate (Documented Unresolved Decision).
   */
  async lookupApplicableTier(salesAmountStr: string): Promise<RateLookupResponse> {
    const sales = new Decimal(salesAmountStr);
    const activeTiers = await this.matrixRepo.findActiveTiers();

    for (const tier of activeTiers) {
      const min = new Decimal(tier.minSales.toString());
      const max = new Decimal(tier.maxSales.toString());

      if (sales.gte(min) && sales.lte(max)) {
        const formatted = this.formatTier(tier);
        return {
          salesAmount: sales.toFixed(2),
          matched: true,
          tier: formatted,
          commissionRatePct: formatted.commissionRatePct,
          commissionRate: formatted.commissionRate,
        };
      }
    }

    return {
      salesAmount: sales.toFixed(2),
      matched: false,
      tier: null,
      commissionRatePct: null,
      commissionRate: null,
      unresolvedReason: `Sales amount ₹${sales.toFixed(2)} does not fall into any active commission slab. Fallback rates for gaps or out-of-range sales are currently unresolved.`,
    };
  }
}

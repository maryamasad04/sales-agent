import { InvoiceStatus, Prisma } from '@prisma/client';
import Decimal from 'decimal.js';
import { prisma } from '../../config/prisma';
import { IInvoiceRepository, InvoiceWithItems } from '../invoices/invoices.repository';

export interface InvoiceAggregateRow {
  agentId: string;
  status: InvoiceStatus;
  subtotalSum: Decimal;
  invoiceCount: number;
}

export interface TrackingFilterCriteria {
  startDate: string; // "YYYY-MM-DD"
  endDate: string;   // "YYYY-MM-DD"
  agentIds?: string[];
  status?: InvoiceStatus;
}

export interface ITrackingRepository {
  aggregateInvoices(filters: TrackingFilterCriteria): Promise<InvoiceAggregateRow[]>;
}

export class PrismaTrackingRepository implements ITrackingRepository {
  async aggregateInvoices(filters: TrackingFilterCriteria): Promise<InvoiceAggregateRow[]> {
    const where: Prisma.SalesInvoiceWhereInput = {
      invoiceDate: {
        gte: new Date(filters.startDate),
        lte: new Date(filters.endDate),
      },
    };

    if (filters.status) {
      where.status = filters.status;
    }

    if (filters.agentIds && filters.agentIds.length > 0) {
      where.agentId = { in: filters.agentIds };
    }

    // Database-level aggregation avoiding loading full records into application memory
    const groups = await prisma.salesInvoice.groupBy({
      by: ['agentId', 'status'],
      _sum: {
        subtotalBeforeTax: true,
      },
      _count: {
        id: true,
      },
      where,
    });

    return groups.map((g) => ({
      agentId: g.agentId,
      status: g.status,
      subtotalSum: g._sum.subtotalBeforeTax
        ? new Decimal(g._sum.subtotalBeforeTax.toString())
        : new Decimal(0),
      invoiceCount: g._count.id,
    }));
  }
}

export class InMemoryTrackingRepository implements ITrackingRepository {
  private standaloneInvoices: InvoiceWithItems[] = [];

  constructor(private readonly invoiceRepo?: IInvoiceRepository) {}

  addInvoice(invoice: InvoiceWithItems): void {
    this.standaloneInvoices.push(invoice);
  }

  async aggregateInvoices(filters: TrackingFilterCriteria): Promise<InvoiceAggregateRow[]> {
    let sourceList: InvoiceWithItems[] = [];

    if (this.invoiceRepo) {
      const res = await this.invoiceRepo.findMany({
        page: 1,
        pageSize: 100000,
        startDate: filters.startDate,
        endDate: filters.endDate,
        status: filters.status,
      });
      sourceList = res.items;
    } else {
      sourceList = this.standaloneInvoices;
    }

    const start = new Date(filters.startDate);
    const end = new Date(filters.endDate);

    // Filter within inclusive date boundary
    const filtered = sourceList.filter((inv) => {
      const d = inv.invoiceDate;
      const invDateStr = d.toISOString().substring(0, 10);
      const inDateRange = invDateStr >= filters.startDate && invDateStr <= filters.endDate;
      if (!inDateRange) return false;

      if (filters.status && inv.status !== filters.status) {
        return false;
      }

      if (filters.agentIds && filters.agentIds.length > 0 && !filters.agentIds.includes(inv.agentId)) {
        return false;
      }

      return true;
    });

    // Group by agentId and status
    const groupMap = new Map<string, { agentId: string; status: InvoiceStatus; sum: Decimal; count: number }>();

    for (const inv of filtered) {
      const key = `${inv.agentId}::${inv.status}`;
      const existing = groupMap.get(key);
      const subtotal = new Decimal(inv.subtotalBeforeTax.toString());

      if (existing) {
        existing.sum = existing.sum.plus(subtotal);
        existing.count += 1;
      } else {
        groupMap.set(key, {
          agentId: inv.agentId,
          status: inv.status,
          sum: subtotal,
          count: 1,
        });
      }
    }

    return Array.from(groupMap.values()).map((g) => ({
      agentId: g.agentId,
      status: g.status,
      subtotalSum: g.sum,
      invoiceCount: g.count,
    }));
  }
}

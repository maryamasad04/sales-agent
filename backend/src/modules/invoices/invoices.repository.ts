import { randomUUID } from 'crypto';
import { InvoiceStatus, Prisma, SalesInvoice, SalesInvoiceItem } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { ListInvoicesQueryDto } from './invoices.validation';

export interface CalculatedInvoiceItemData {
  productId?: string | null;
  productName: string;
  quantity: Prisma.Decimal;
  unit: string;
  unitPrice: Prisma.Decimal;
  lineSubtotal: Prisma.Decimal;
  taxRatePct: Prisma.Decimal;
  taxAmount: Prisma.Decimal;
  lineTotal: Prisma.Decimal;
}

export interface CalculatedInvoiceHeaderData {
  invoiceNumber: string;
  invoiceDate: Date;
  customerName: string;
  customerEmail?: string | null;
  customerPhone?: string | null;
  agentId: string;
  subtotalBeforeTax: Prisma.Decimal;
  taxTotal: Prisma.Decimal;
  grandTotal: Prisma.Decimal;
  currency: string;
  status: InvoiceStatus;
  notes?: string | null;
}

export interface InvoiceWithItems extends SalesInvoice {
  items: SalesInvoiceItem[];
  agent?: {
    id: string;
    agentCode: string;
    firstName: string;
    lastName: string;
    email: string;
  };
}

export interface IInvoiceRepository {
  create(
    header: CalculatedInvoiceHeaderData,
    items: CalculatedInvoiceItemData[]
  ): Promise<InvoiceWithItems>;
  findById(id: string): Promise<InvoiceWithItems | null>;
  findByNumber(invoiceNumber: string): Promise<InvoiceWithItems | null>;
  findMany(filters: ListInvoicesQueryDto): Promise<{ items: InvoiceWithItems[]; total: number }>;
  countByPeriod(periodPrefix: string): Promise<number>;
}

export class PrismaInvoiceRepository implements IInvoiceRepository {
  async create(
    header: CalculatedInvoiceHeaderData,
    items: CalculatedInvoiceItemData[]
  ): Promise<InvoiceWithItems> {
    // Atomic database transaction guaranteeing header and items are persisted together
    return prisma.$transaction(async (tx) => {
      const createdInvoice = await tx.salesInvoice.create({
        data: {
          invoiceNumber: header.invoiceNumber,
          invoiceDate: header.invoiceDate,
          customerName: header.customerName,
          customerEmail: header.customerEmail || null,
          customerPhone: header.customerPhone || null,
          agentId: header.agentId,
          subtotalBeforeTax: header.subtotalBeforeTax,
          taxTotal: header.taxTotal,
          grandTotal: header.grandTotal,
          currency: header.currency || 'INR',
          status: header.status || InvoiceStatus.ISSUED,
          notes: header.notes || null,
          items: {
            create: items.map((item) => ({
              productId: item.productId || null,
              productName: item.productName,
              quantity: item.quantity,
              unit: item.unit || 'unit',
              unitPrice: item.unitPrice,
              lineSubtotal: item.lineSubtotal,
              taxRatePct: item.taxRatePct,
              taxAmount: item.taxAmount,
              lineTotal: item.lineTotal,
            })),
          },
        },
        include: {
          items: true,
          agent: {
            select: {
              id: true,
              agentCode: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
        },
      });

      return createdInvoice as InvoiceWithItems;
    });
  }

  async findById(id: string): Promise<InvoiceWithItems | null> {
    return prisma.salesInvoice.findUnique({
      where: { id },
      include: {
        items: true,
        agent: {
          select: {
            id: true,
            agentCode: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    }) as Promise<InvoiceWithItems | null>;
  }

  async findByNumber(invoiceNumber: string): Promise<InvoiceWithItems | null> {
    return prisma.salesInvoice.findUnique({
      where: { invoiceNumber },
      include: {
        items: true,
        agent: {
          select: {
            id: true,
            agentCode: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    }) as Promise<InvoiceWithItems | null>;
  }

  async findMany(filters: ListInvoicesQueryDto): Promise<{ items: InvoiceWithItems[]; total: number }> {
    const where: Prisma.SalesInvoiceWhereInput = {};

    if (filters.agentId) {
      where.agentId = filters.agentId;
    }

    if (filters.status) {
      where.status = filters.status;
    }

    if (filters.startDate || filters.endDate) {
      where.invoiceDate = {};
      if (filters.startDate) where.invoiceDate.gte = new Date(filters.startDate);
      if (filters.endDate) where.invoiceDate.lte = new Date(filters.endDate);
    }

    if (filters.search && filters.search.trim().length > 0) {
      where.OR = [
        { invoiceNumber: { contains: filters.search, mode: 'insensitive' } },
        { customerName: { contains: filters.search, mode: 'insensitive' } },
        { customerEmail: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    const skip = (filters.page - 1) * filters.pageSize;
    const [items, total] = await Promise.all([
      prisma.salesInvoice.findMany({
        where,
        skip,
        take: filters.pageSize,
        orderBy: { invoiceDate: 'desc' },
        include: {
          items: true,
          agent: {
            select: {
              id: true,
              agentCode: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
        },
      }),
      prisma.salesInvoice.count({ where }),
    ]);

    return { items: items as InvoiceWithItems[], total };
  }

  async countByPeriod(periodPrefix: string): Promise<number> {
    return prisma.salesInvoice.count({
      where: {
        invoiceNumber: { startsWith: periodPrefix },
      },
    });
  }
}

export class InMemoryInvoiceRepository implements IInvoiceRepository {
  private invoices: Map<string, InvoiceWithItems> = new Map();

  async create(
    header: CalculatedInvoiceHeaderData,
    items: CalculatedInvoiceItemData[]
  ): Promise<InvoiceWithItems> {
    const invoiceId = randomUUID();
    const now = new Date();

    const createdItems: SalesInvoiceItem[] = items.map((item) => ({
      id: randomUUID(),
      invoiceId,
      productId: item.productId || null,
      productName: item.productName,
      quantity: item.quantity,
      unit: item.unit || 'unit',
      unitPrice: item.unitPrice,
      lineSubtotal: item.lineSubtotal,
      taxRatePct: item.taxRatePct,
      taxAmount: item.taxAmount,
      lineTotal: item.lineTotal,
      createdAt: now,
      updatedAt: now,
    }));

    const invoice: InvoiceWithItems = {
      id: invoiceId,
      invoiceNumber: header.invoiceNumber,
      invoiceDate: header.invoiceDate,
      customerName: header.customerName,
      customerEmail: header.customerEmail || null,
      customerPhone: header.customerPhone || null,
      agentId: header.agentId,
      subtotalBeforeTax: header.subtotalBeforeTax,
      taxTotal: header.taxTotal,
      grandTotal: header.grandTotal,
      currency: header.currency || 'INR',
      status: header.status || InvoiceStatus.ISSUED,
      notes: header.notes || null,
      createdAt: now,
      updatedAt: now,
      items: createdItems,
    };

    this.invoices.set(invoiceId, invoice);
    return invoice;
  }

  async findById(id: string): Promise<InvoiceWithItems | null> {
    return this.invoices.get(id) || null;
  }

  async findByNumber(invoiceNumber: string): Promise<InvoiceWithItems | null> {
    for (const inv of this.invoices.values()) {
      if (inv.invoiceNumber.toLowerCase() === invoiceNumber.toLowerCase()) {
        return inv;
      }
    }
    return null;
  }

  async findMany(filters: ListInvoicesQueryDto): Promise<{ items: InvoiceWithItems[]; total: number }> {
    let list = Array.from(this.invoices.values());

    if (filters.agentId) {
      list = list.filter((i) => i.agentId === filters.agentId);
    }
    if (filters.status) {
      list = list.filter((i) => i.status === filters.status);
    }
    if (filters.startDate) {
      const start = new Date(filters.startDate);
      list = list.filter((i) => i.invoiceDate >= start);
    }
    if (filters.endDate) {
      const end = new Date(filters.endDate);
      list = list.filter((i) => i.invoiceDate <= end);
    }
    if (filters.search) {
      const q = filters.search.toLowerCase();
      list = list.filter(
        (i) =>
          i.invoiceNumber.toLowerCase().includes(q) ||
          i.customerName.toLowerCase().includes(q) ||
          (i.customerEmail && i.customerEmail.toLowerCase().includes(q))
      );
    }

    list.sort((a, b) => b.invoiceDate.getTime() - a.invoiceDate.getTime());
    const total = list.length;
    const skip = (filters.page - 1) * filters.pageSize;
    const items = list.slice(skip, skip + filters.pageSize);

    return { items, total };
  }

  async countByPeriod(periodPrefix: string): Promise<number> {
    let count = 0;
    for (const inv of this.invoices.values()) {
      if (inv.invoiceNumber.startsWith(periodPrefix)) {
        count++;
      }
    }
    return count;
  }
}

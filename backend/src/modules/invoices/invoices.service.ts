import { AgentStatus, InvoiceStatus, Prisma, ProductStatus } from '@prisma/client';
import Decimal from 'decimal.js';
import { ApiError, ApiErrorCode } from '../../shared/errors/api.error';
import { IAgentRepository } from '../agents/agents.repository';
import { IAuditRepository } from '../audit/audit.repository';
import { IProductRepository } from '../products/products.repository';
import {
  CalculatedInvoiceHeaderData,
  CalculatedInvoiceItemData,
  IInvoiceRepository,
  InvoiceWithItems,
} from './invoices.repository';
import {
  CreateInvoiceDto,
  CreateInvoiceItemDto,
  ListInvoicesQueryDto,
} from './invoices.validation';

export interface FormattedInvoiceItemResponse {
  id: string;
  productId: string | null;
  productName: string;
  quantity: string;
  unit: string;
  unitPrice: string;
  lineSubtotal: string;
  taxRatePct: string;
  taxAmount: string;
  lineTotal: string;
}

export interface FormattedInvoiceResponse {
  id: string;
  invoiceNumber: string;
  invoiceDate: string;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
  agentId: string;
  agent?: {
    id: string;
    agentCode: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  subtotalBeforeTax: string;
  taxTotal: string;
  grandTotal: string;
  currency: string;
  status: InvoiceStatus;
  notes: string | null;
  itemCount: number;
  items: FormattedInvoiceItemResponse[];
  createdAt: string;
  updatedAt: string;
}

export class InvoicesService {
  constructor(
    private readonly invoiceRepo: IInvoiceRepository,
    private readonly agentRepo: IAgentRepository,
    private readonly productRepo?: IProductRepository,
    private readonly auditRepo?: IAuditRepository
  ) {}

  public formatInvoice(invoice: InvoiceWithItems): FormattedInvoiceResponse {
    const items: FormattedInvoiceItemResponse[] = (invoice.items || []).map((item) => ({
      id: item.id,
      productId: item.productId,
      productName: item.productName,
      quantity: item.quantity.toFixed(2),
      unit: item.unit,
      unitPrice: item.unitPrice.toFixed(2),
      lineSubtotal: item.lineSubtotal.toFixed(2),
      taxRatePct: item.taxRatePct.toFixed(2),
      taxAmount: item.taxAmount.toFixed(2),
      lineTotal: item.lineTotal.toFixed(2),
    }));

    return {
      id: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      invoiceDate: invoice.invoiceDate.toISOString().substring(0, 10),
      customerName: invoice.customerName,
      customerEmail: invoice.customerEmail,
      customerPhone: invoice.customerPhone,
      agentId: invoice.agentId,
      agent: invoice.agent
        ? {
            id: invoice.agent.id,
            agentCode: invoice.agent.agentCode,
            firstName: invoice.agent.firstName,
            lastName: invoice.agent.lastName,
            email: invoice.agent.email,
          }
        : undefined,
      subtotalBeforeTax: invoice.subtotalBeforeTax.toFixed(2),
      taxTotal: invoice.taxTotal.toFixed(2),
      grandTotal: invoice.grandTotal.toFixed(2),
      currency: invoice.currency,
      status: invoice.status,
      notes: invoice.notes,
      itemCount: items.length,
      items,
      createdAt: invoice.createdAt.toISOString(),
      updatedAt: invoice.updatedAt.toISOString(),
    };
  }

  async createInvoice(
    dto: CreateInvoiceDto,
    actor?: { id?: string; email?: string }
  ): Promise<FormattedInvoiceResponse> {
    // 1. Verify Assigned Sales Agent exists and is ACTIVE
    const agent = await this.agentRepo.findById(dto.agentId);
    if (!agent) {
      throw ApiError.notFound(
        `Sales agent with ID '${dto.agentId}' was not found.`,
        ApiErrorCode.NOT_FOUND
      );
    }
    if (agent.status !== AgentStatus.ACTIVE) {
      throw ApiError.badRequest(
        `Sales agent with ID '${dto.agentId}' is not active and cannot be assigned to an invoice.`
      );
    }

    // 2. Validate line items and product references
    if (!dto.items || dto.items.length === 0) {
      throw ApiError.badRequest('Invoice must have at least one line item.');
    }

    const calculatedItems: CalculatedInvoiceItemData[] = [];
    let subtotalBeforeTaxDec = new Decimal(0);
    let taxTotalDec = new Decimal(0);

    for (const itemDto of dto.items) {
      let finalProductName = itemDto.productName;
      let finalUnitPriceDec = new Decimal(itemDto.unitPrice);

      if (itemDto.productId && this.productRepo) {
        const product = await this.productRepo.findById(itemDto.productId);
        if (!product) {
          throw ApiError.notFound(
            `Product with ID '${itemDto.productId}' was not found.`,
            ApiErrorCode.NOT_FOUND
          );
        }
        if (product.status !== ProductStatus.ACTIVE) {
          throw ApiError.badRequest(
            `Product '${product.name}' is inactive and cannot be added to an invoice.`
          );
        }
        if (!finalProductName || finalProductName.trim().length === 0) {
          finalProductName = product.name;
        }
      }

      const qtyDec = new Decimal(itemDto.quantity);
      if (qtyDec.lte(0)) {
        throw ApiError.badRequest(`Line item quantity must be strictly greater than zero.`);
      }
      if (finalUnitPriceDec.lte(0)) {
        throw ApiError.badRequest(`Line item unit price must be strictly greater than zero.`);
      }

      const lineSubtotalDec = qtyDec.times(finalUnitPriceDec).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
      const taxRateDec = itemDto.taxRatePct ? new Decimal(itemDto.taxRatePct) : new Decimal(0);
      const lineTaxDec = lineSubtotalDec
        .times(taxRateDec)
        .dividedBy(100)
        .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
      const lineTotalDec = lineSubtotalDec.plus(lineTaxDec).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

      subtotalBeforeTaxDec = subtotalBeforeTaxDec.plus(lineSubtotalDec);
      taxTotalDec = taxTotalDec.plus(lineTaxDec);

      calculatedItems.push({
        productId: itemDto.productId || null,
        productName: finalProductName,
        quantity: new Prisma.Decimal(qtyDec.toFixed(2)),
        unit: itemDto.unit || 'unit',
        unitPrice: new Prisma.Decimal(finalUnitPriceDec.toFixed(2)),
        lineSubtotal: new Prisma.Decimal(lineSubtotalDec.toFixed(2)),
        taxRatePct: new Prisma.Decimal(taxRateDec.toFixed(2)),
        taxAmount: new Prisma.Decimal(lineTaxDec.toFixed(2)),
        lineTotal: new Prisma.Decimal(lineTotalDec.toFixed(2)),
      });
    }

    const grandTotalDec = subtotalBeforeTaxDec.plus(taxTotalDec).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

    // 3. Resolve and validate invoice number
    let finalInvoiceNumber: string;
    if (dto.invoiceNumber && dto.invoiceNumber.trim().length > 0) {
      finalInvoiceNumber = dto.invoiceNumber.trim();
      const existing = await this.invoiceRepo.findByNumber(finalInvoiceNumber);
      if (existing) {
        throw ApiError.conflict(
          `Invoice number '${finalInvoiceNumber}' already exists.`,
          ApiErrorCode.DUPLICATE_RESOURCE
        );
      }
    } else {
      // Safe, auto-generated invoice numbering: INV-YYYYMM-XXXXX
      const periodPrefix = dto.invoiceDate.replace(/-/g, '').substring(0, 6); // YYYYMM
      const count = await this.invoiceRepo.countByPeriod(`INV-${periodPrefix}`);
      const seqStr = String(count + 1).padStart(5, '0');
      finalInvoiceNumber = `INV-${periodPrefix}-${seqStr}`;

      // Double-check uniqueness
      const existing = await this.invoiceRepo.findByNumber(finalInvoiceNumber);
      if (existing) {
        finalInvoiceNumber = `INV-${periodPrefix}-${String(count + 2).padStart(5, '0')}`;
      }
    }

    const headerData: CalculatedInvoiceHeaderData = {
      invoiceNumber: finalInvoiceNumber,
      invoiceDate: new Date(dto.invoiceDate),
      customerName: dto.customerName,
      customerEmail: dto.customerEmail || null,
      customerPhone: dto.customerPhone || null,
      agentId: dto.agentId,
      subtotalBeforeTax: new Prisma.Decimal(subtotalBeforeTaxDec.toFixed(2)),
      taxTotal: new Prisma.Decimal(taxTotalDec.toFixed(2)),
      grandTotal: new Prisma.Decimal(grandTotalDec.toFixed(2)),
      currency: dto.currency || 'INR',
      status: InvoiceStatus.ISSUED,
      notes: dto.notes || null,
    };

    // 4. Atomically persist invoice header and items
    const createdInvoice = await this.invoiceRepo.create(headerData, calculatedItems);

    // 5. Audit Logging
    if (this.auditRepo) {
      await this.auditRepo.create({
        actorId: actor?.id,
        actorEmail: actor?.email,
        action: 'SALES_INVOICE_CREATED',
        entityType: 'SalesInvoice',
        entityId: createdInvoice.id,
        afterState: {
          invoiceNumber: createdInvoice.invoiceNumber,
          customerName: createdInvoice.customerName,
          agentId: createdInvoice.agentId,
          subtotalBeforeTax: createdInvoice.subtotalBeforeTax.toFixed(2),
          taxTotal: createdInvoice.taxTotal.toFixed(2),
          grandTotal: createdInvoice.grandTotal.toFixed(2),
          itemCount: calculatedItems.length,
        },
      });
    }

    return this.formatInvoice(createdInvoice);
  }

  async getInvoiceById(id: string): Promise<FormattedInvoiceResponse> {
    const invoice = await this.invoiceRepo.findById(id);
    if (!invoice) {
      throw ApiError.notFound(`Sales invoice with ID '${id}' was not found.`);
    }
    return this.formatInvoice(invoice);
  }

  async getInvoiceByNumber(invoiceNumber: string): Promise<FormattedInvoiceResponse> {
    const invoice = await this.invoiceRepo.findByNumber(invoiceNumber);
    if (!invoice) {
      throw ApiError.notFound(`Sales invoice with number '${invoiceNumber}' was not found.`);
    }
    return this.formatInvoice(invoice);
  }

  async listInvoices(filters: ListInvoicesQueryDto): Promise<{
    items: FormattedInvoiceResponse[];
    total: number;
    page: number;
    pageSize: number;
  }> {
    const result = await this.invoiceRepo.findMany(filters);
    return {
      items: result.items.map((i) => this.formatInvoice(i)),
      total: result.total,
      page: filters.page,
      pageSize: filters.pageSize,
    };
  }
}

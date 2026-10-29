import { Product, ProductStatus } from '@prisma/client';
import { ApiError, ApiErrorCode } from '../../shared/errors/api.error';
import { IAuditRepository } from '../audit/audit.repository';
import { IProductRepository } from './products.repository';
import { CreateProductDto, ListProductsQueryDto, UpdateProductDto } from './products.validation';

export interface FormattedProductResponse {
  id: string;
  productCode: string;
  name: string;
  description: string | null;
  unitPrice: string;
  currency: string;
  status: ProductStatus;
  createdAt: string;
  updatedAt: string;
}

export class ProductsService {
  constructor(
    private readonly productRepo: IProductRepository,
    private readonly auditRepo?: IAuditRepository
  ) {}

  private formatProduct(p: Product): FormattedProductResponse {
    return {
      id: p.id,
      productCode: p.productCode,
      name: p.name,
      description: p.description,
      unitPrice: p.unitPrice.toFixed(2),
      currency: p.currency,
      status: p.status,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
    };
  }

  async createProduct(
    dto: CreateProductDto,
    actor?: { id?: string; email?: string }
  ): Promise<FormattedProductResponse> {
    const existing = await this.productRepo.findByCode(dto.productCode);
    if (existing) {
      throw ApiError.conflict(
        `Product code '${dto.productCode}' is already registered.`,
        ApiErrorCode.DUPLICATE_RESOURCE
      );
    }

    const created = await this.productRepo.create(dto);

    if (this.auditRepo) {
      await this.auditRepo.create({
        actorId: actor?.id,
        actorEmail: actor?.email,
        action: 'PRODUCT_CREATED',
        entityType: 'Product',
        entityId: created.id,
        afterState: {
          productCode: created.productCode,
          name: created.name,
          unitPrice: created.unitPrice.toFixed(2),
          status: created.status,
        },
      });
    }

    return this.formatProduct(created);
  }

  async getProductById(id: string): Promise<FormattedProductResponse> {
    const product = await this.productRepo.findById(id);
    if (!product) {
      throw ApiError.notFound(`Product with ID '${id}' was not found.`);
    }
    return this.formatProduct(product);
  }

  async updateProduct(
    id: string,
    dto: UpdateProductDto,
    actor?: { id?: string; email?: string }
  ): Promise<FormattedProductResponse> {
    const existing = await this.productRepo.findById(id);
    if (!existing) {
      throw ApiError.notFound(`Product with ID '${id}' was not found.`);
    }

    const updated = await this.productRepo.update(id, dto);

    if (this.auditRepo) {
      await this.auditRepo.create({
        actorId: actor?.id,
        actorEmail: actor?.email,
        action: 'PRODUCT_UPDATED',
        entityType: 'Product',
        entityId: id,
        beforeState: {
          name: existing.name,
          unitPrice: existing.unitPrice.toFixed(2),
          status: existing.status,
        },
        afterState: {
          name: updated.name,
          unitPrice: updated.unitPrice.toFixed(2),
          status: updated.status,
        },
      });
    }

    return this.formatProduct(updated);
  }

  async deactivateProduct(
    id: string,
    actor?: { id?: string; email?: string }
  ): Promise<FormattedProductResponse> {
    const existing = await this.productRepo.findById(id);
    if (!existing) {
      throw ApiError.notFound(`Product with ID '${id}' was not found.`);
    }

    const updated = await this.productRepo.update(id, { status: ProductStatus.INACTIVE });

    if (this.auditRepo) {
      await this.auditRepo.create({
        actorId: actor?.id,
        actorEmail: actor?.email,
        action: 'PRODUCT_DEACTIVATED',
        entityType: 'Product',
        entityId: id,
        beforeState: { status: existing.status },
        afterState: { status: ProductStatus.INACTIVE },
      });
    }

    return this.formatProduct(updated);
  }

  async activateProduct(
    id: string,
    actor?: { id?: string; email?: string }
  ): Promise<FormattedProductResponse> {
    const existing = await this.productRepo.findById(id);
    if (!existing) {
      throw ApiError.notFound(`Product with ID '${id}' was not found.`);
    }

    const updated = await this.productRepo.update(id, { status: ProductStatus.ACTIVE });

    if (this.auditRepo) {
      await this.auditRepo.create({
        actorId: actor?.id,
        actorEmail: actor?.email,
        action: 'PRODUCT_ACTIVATED',
        entityType: 'Product',
        entityId: id,
        beforeState: { status: existing.status },
        afterState: { status: ProductStatus.ACTIVE },
      });
    }

    return this.formatProduct(updated);
  }

  async listProducts(filters: ListProductsQueryDto): Promise<{
    items: FormattedProductResponse[];
    total: number;
    page: number;
    pageSize: number;
  }> {
    const result = await this.productRepo.findMany(filters);
    return {
      items: result.items.map((p) => this.formatProduct(p)),
      total: result.total,
      page: filters.page,
      pageSize: filters.pageSize,
    };
  }
}

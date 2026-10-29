import { randomUUID } from 'crypto';
import { Prisma, Product, ProductStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { CreateProductDto, ListProductsQueryDto, UpdateProductDto } from './products.validation';

export interface IProductRepository {
  create(data: CreateProductDto): Promise<Product>;
  findById(id: string): Promise<Product | null>;
  findByCode(code: string): Promise<Product | null>;
  update(id: string, data: UpdateProductDto): Promise<Product>;
  findMany(filters: ListProductsQueryDto): Promise<{ items: Product[]; total: number }>;
}

export class PrismaProductRepository implements IProductRepository {
  async create(data: CreateProductDto): Promise<Product> {
    return prisma.product.create({
      data: {
        productCode: data.productCode,
        name: data.name,
        description: data.description || null,
        unitPrice: new Prisma.Decimal(data.unitPrice),
        currency: data.currency || 'INR',
        status: ProductStatus.ACTIVE,
      },
    });
  }

  async findById(id: string): Promise<Product | null> {
    return prisma.product.findUnique({ where: { id } });
  }

  async findByCode(code: string): Promise<Product | null> {
    return prisma.product.findUnique({ where: { productCode: code } });
  }

  async update(id: string, data: UpdateProductDto): Promise<Product> {
    const updateData: Prisma.ProductUpdateInput = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.unitPrice !== undefined) updateData.unitPrice = new Prisma.Decimal(data.unitPrice);
    if (data.currency !== undefined) updateData.currency = data.currency;
    if (data.status !== undefined) updateData.status = data.status;

    return prisma.product.update({
      where: { id },
      data: updateData,
    });
  }

  async findMany(filters: ListProductsQueryDto): Promise<{ items: Product[]; total: number }> {
    const where: Prisma.ProductWhereInput = {};

    if (filters.status) {
      where.status = filters.status;
    }

    if (filters.search && filters.search.trim().length > 0) {
      where.OR = [
        { productCode: { contains: filters.search, mode: 'insensitive' } },
        { name: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    const skip = (filters.page - 1) * filters.pageSize;
    const [items, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip,
        take: filters.pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.product.count({ where }),
    ]);

    return { items, total };
  }
}

export class InMemoryProductRepository implements IProductRepository {
  private products: Map<string, Product> = new Map();

  async create(data: CreateProductDto): Promise<Product> {
    const product: Product = {
      id: randomUUID(),
      productCode: data.productCode,
      name: data.name,
      description: data.description || null,
      unitPrice: new Prisma.Decimal(data.unitPrice),
      currency: data.currency || 'INR',
      status: ProductStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.products.set(product.id, product);
    return product;
  }

  async findById(id: string): Promise<Product | null> {
    return this.products.get(id) || null;
  }

  async findByCode(code: string): Promise<Product | null> {
    for (const p of this.products.values()) {
      if (p.productCode.toLowerCase() === code.toLowerCase()) return p;
    }
    return null;
  }

  async update(id: string, data: UpdateProductDto): Promise<Product> {
    const existing = this.products.get(id);
    if (!existing) throw new Error('Product not found');

    const updated: Product = {
      ...existing,
      name: data.name !== undefined ? data.name : existing.name,
      description: data.description !== undefined ? data.description : existing.description,
      unitPrice: data.unitPrice !== undefined ? new Prisma.Decimal(data.unitPrice) : existing.unitPrice,
      currency: data.currency !== undefined ? data.currency : existing.currency,
      status: data.status !== undefined ? data.status : existing.status,
      updatedAt: new Date(),
    };
    this.products.set(id, updated);
    return updated;
  }

  async findMany(filters: ListProductsQueryDto): Promise<{ items: Product[]; total: number }> {
    let list = Array.from(this.products.values());
    if (filters.status) {
      list = list.filter((p) => p.status === filters.status);
    }
    if (filters.search) {
      const q = filters.search.toLowerCase();
      list = list.filter(
        (p) =>
          p.productCode.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          (p.description && p.description.toLowerCase().includes(q))
      );
    }
    const total = list.length;
    const skip = (filters.page - 1) * filters.pageSize;
    const items = list.slice(skip, skip + filters.pageSize);
    return { items, total };
  }
}

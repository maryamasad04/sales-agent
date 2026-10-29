import { Request, Response, NextFunction } from 'express';
import { ProductsService } from './products.service';
import { CreateProductDto, ListProductsQueryDto, UpdateProductDto } from './products.validation';

export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  public create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const dto = req.body as CreateProductDto;
      const product = await this.productsService.createProduct(dto);
      res.status(201).json(product);
    } catch (error) {
      next(error);
    }
  };

  public list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = req.query as unknown as ListProductsQueryDto;
      const result = await this.productsService.listProducts(query);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  public getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const product = await this.productsService.getProductById(req.params.productId);
      res.status(200).json(product);
    } catch (error) {
      next(error);
    }
  };

  public update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const dto = req.body as UpdateProductDto;
      const product = await this.productsService.updateProduct(req.params.productId, dto);
      res.status(200).json(product);
    } catch (error) {
      next(error);
    }
  };

  public deactivate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const product = await this.productsService.deactivateProduct(req.params.productId);
      res.status(200).json(product);
    } catch (error) {
      next(error);
    }
  };

  public activate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const product = await this.productsService.activateProduct(req.params.productId);
      res.status(200).json(product);
    } catch (error) {
      next(error);
    }
  };
}

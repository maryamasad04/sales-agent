import { NextFunction, Request, Response } from 'express';
import { SalesService } from './sales.service';
import { CreateSaleDto, ListSalesQueryDto, ManualAttributeDto } from './sales.validation';

export class SalesController {
  constructor(private readonly salesService: SalesService) {}

  public create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const dto = req.body as CreateSaleDto;
      const sale = await this.salesService.recordSale(dto);
      res.status(201).json(sale);
    } catch (error) {
      next(error);
    }
  };

  public list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = req.query as unknown as ListSalesQueryDto;
      const result = await this.salesService.listSales(query);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  public listPendingAttribution = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 20;
      const result = await this.salesService.listPendingAttribution(page, limit);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  public getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const sale = await this.salesService.getSaleById(req.params.saleId);
      res.status(200).json(sale);
    } catch (error) {
      next(error);
    }
  };

  public attribute = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const dto = req.body as ManualAttributeDto;
      const sale = await this.salesService.attributeSale(req.params.saleId, dto);
      res.status(200).json(sale);
    } catch (error) {
      next(error);
    }
  };
}

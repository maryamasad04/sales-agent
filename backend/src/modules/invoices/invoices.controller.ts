import { Request, Response, NextFunction } from 'express';
import { InvoicesService } from './invoices.service';
import { CreateInvoiceDto, ListInvoicesQueryDto } from './invoices.validation';

export class InvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  public create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const dto = req.body as CreateInvoiceDto;
      const actor = req.user ? { id: req.user.id, email: req.user.email } : undefined;
      const invoice = await this.invoicesService.createInvoice(dto, actor);
      res.status(201).json(invoice);
    } catch (error) {
      next(error);
    }
  };

  public list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = req.query as unknown as ListInvoicesQueryDto;
      const result = await this.invoicesService.listInvoices(query);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  public getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const invoice = await this.invoicesService.getInvoiceById(req.params.invoiceId);
      res.status(200).json(invoice);
    } catch (error) {
      next(error);
    }
  };

  public getByNumber = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const invoice = await this.invoicesService.getInvoiceByNumber(req.params.invoiceNumber);
      res.status(200).json(invoice);
    } catch (error) {
      next(error);
    }
  };
}

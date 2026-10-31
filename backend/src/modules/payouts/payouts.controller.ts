import { NextFunction, Request, Response } from 'express';
import { PayoutsService } from './payouts.service';
import {
  ListPayoutsQueryDto,
  RecordPayoutDto,
  ReversePayoutDto,
} from './payouts.validation';

export class PayoutsController {
  constructor(private readonly payoutsService: PayoutsService) {}

  public record = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const dto = req.body as RecordPayoutDto;
      // Enforce server-side authenticated identity: ignore client spoofing
      if (req.user?.id) {
        dto.recordedBy = req.user.id;
      }
      const result = await this.payoutsService.recordPayout(dto);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  };

  public reverse = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const dto = req.body as ReversePayoutDto;
      // Enforce server-side authenticated identity: ignore client spoofing
      if (req.user?.id) {
        dto.recordedBy = req.user.id;
      }
      const result = await this.payoutsService.reversePayout(req.params.payoutId, dto);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  public getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.payoutsService.getPayoutById(req.params.payoutId);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  public getAllocationBalance = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.payoutsService.getAllocationBalance(req.params.allocationId);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  public list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = req.query as unknown as ListPayoutsQueryDto;
      const result = await this.payoutsService.listPayouts(query);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };
}

import { NextFunction, Request, Response } from 'express';
import { CalculationsService } from './calculations.service';
import {
  ApproveCalculationDto,
  CreateCalculationDraftDto,
  ListCalculationsQueryDto,
  PreviewCalculationDto,
  RejectCalculationDto,
} from './calculations.validation';

export class CalculationsController {
  constructor(private readonly calcService: CalculationsService) {}

  public preview = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const dto = req.body as PreviewCalculationDto;
      const result = await this.calcService.previewCalculation(dto);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  public createDraft = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const dto = req.body as CreateCalculationDraftDto;
      const actorId = req.user?.id;
      const result = await this.calcService.createDraftCalculation(dto, actorId);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  };

  public getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.calcService.getCalculationById(req.params.calculationId);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  public approve = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const dto = req.body as ApproveCalculationDto;
      // Enforce server-side authenticated identity: ignore client spoofing
      if (req.user?.id) {
        dto.actorId = req.user.id;
      }
      const result = await this.calcService.approveCalculation(req.params.calculationId, dto);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  public reject = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const dto = req.body as RejectCalculationDto;
      // Enforce server-side authenticated identity: ignore client spoofing
      if (req.user?.id) {
        dto.actorId = req.user.id;
      }
      const result = await this.calcService.rejectCalculation(req.params.calculationId, dto);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  public list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = req.query as unknown as ListCalculationsQueryDto;
      const result = await this.calcService.listCalculations(query);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };
}

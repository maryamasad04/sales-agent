import { Request, Response, NextFunction } from 'express';
import { MatrixService } from './matrix.service';
import {
  CreateMatrixTierDto,
  ListMatrixTiersQueryDto,
  RateLookupQueryDto,
  UpdateMatrixTierDto,
} from './matrix.validation';

export class MatrixController {
  constructor(private readonly matrixService: MatrixService) {}

  public create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const dto = req.body as CreateMatrixTierDto;
      const actor = req.user ? { id: req.user.id, email: req.user.email } : undefined;
      const tier = await this.matrixService.createTier(dto, actor);
      res.status(201).json(tier);
    } catch (error) {
      next(error);
    }
  };

  public list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = req.query as unknown as ListMatrixTiersQueryDto;
      const result = await this.matrixService.listTiers(query);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  public getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tier = await this.matrixService.getTierById(req.params.tierId);
      res.status(200).json(tier);
    } catch (error) {
      next(error);
    }
  };

  public update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const dto = req.body as UpdateMatrixTierDto;
      const actor = req.user ? { id: req.user.id, email: req.user.email } : undefined;
      const tier = await this.matrixService.updateTier(req.params.tierId, dto, actor);
      res.status(200).json(tier);
    } catch (error) {
      next(error);
    }
  };

  public deactivate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const actor = req.user ? { id: req.user.id, email: req.user.email } : undefined;
      const tier = await this.matrixService.deactivateTier(req.params.tierId, actor);
      res.status(200).json(tier);
    } catch (error) {
      next(error);
    }
  };

  public activate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const actor = req.user ? { id: req.user.id, email: req.user.email } : undefined;
      const tier = await this.matrixService.activateTier(req.params.tierId, actor);
      res.status(200).json(tier);
    } catch (error) {
      next(error);
    }
  };

  public delete = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const actor = req.user ? { id: req.user.id, email: req.user.email } : undefined;
      await this.matrixService.deleteTier(req.params.tierId, actor);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  };

  public lookupRate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = req.query as unknown as RateLookupQueryDto;
      const result = await this.matrixService.lookupApplicableTier(query.salesAmount);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  public getCoverage = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.matrixService.getCoverage();
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };
}

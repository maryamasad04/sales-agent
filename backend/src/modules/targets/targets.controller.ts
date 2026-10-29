import { Request, Response, NextFunction } from 'express';
import { TargetsService } from './targets.service';
import { CreateTargetDto, ListTargetsQueryDto, UpdateTargetDto } from './targets.validation';

export class TargetsController {
  constructor(private readonly targetsService: TargetsService) {}

  public create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const dto = req.body as CreateTargetDto;
      const target = await this.targetsService.createTarget(dto);
      res.status(201).json(target);
    } catch (error) {
      next(error);
    }
  };

  public list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = req.query as unknown as ListTargetsQueryDto;
      const targets = await this.targetsService.listTargets(query);
      res.status(200).json(targets);
    } catch (error) {
      next(error);
    }
  };

  public getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const target = await this.targetsService.getTargetById(req.params.targetId);
      res.status(200).json(target);
    } catch (error) {
      next(error);
    }
  };

  public update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const dto = req.body as UpdateTargetDto;
      const target = await this.targetsService.updateTarget(req.params.targetId, dto);
      res.status(200).json(target);
    } catch (error) {
      next(error);
    }
  };
}

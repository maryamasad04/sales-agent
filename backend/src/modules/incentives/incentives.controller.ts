import { Request, Response, NextFunction } from 'express';
import { IncentivesService } from './incentives.service';
import { PreviewIncentiveDto } from './incentives.validation';

export class IncentivesController {
  constructor(private readonly incentivesService: IncentivesService) {}

  public preview = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const dto = req.body as PreviewIncentiveDto;
      const result = this.incentivesService.previewCalculation(dto);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };
}

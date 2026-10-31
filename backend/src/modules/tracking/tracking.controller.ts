import { NextFunction, Request, Response } from 'express';
import { TrackingService } from './tracking.service';
import { GetTrackingQueryDto } from './tracking.validation';

export class TrackingController {
  constructor(private readonly service: TrackingService) {}

  getTracking = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = req.query as unknown as GetTrackingQueryDto;
      const result = await this.service.getSalesTracking(query);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  getAgentTracking = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { agentId } = req.params;
      const query = req.query as unknown as Omit<GetTrackingQueryDto, 'agentId'>;
      const result = await this.service.getAgentSalesTracking(agentId, query);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  getSummary = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = req.query as unknown as GetTrackingQueryDto;
      const result = await this.service.getSalesTrackingSummary(query);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };
}

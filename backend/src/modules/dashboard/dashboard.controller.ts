import { NextFunction, Request, Response } from 'express';
import { DashboardService } from './dashboard.service';
import { GetDashboardQueryDto } from './dashboard.validation';

export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  public getManagerDashboard = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const query = req.query as unknown as GetDashboardQueryDto;
      const dashboard = await this.dashboardService.getManagerDashboard(query);
      res.status(200).json(dashboard);
    } catch (error) {
      next(error);
    }
  };
}

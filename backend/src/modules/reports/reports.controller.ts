import { NextFunction, Request, Response } from 'express';
import { ApiError } from '../../shared/errors/api.error';
import { ReportsService } from './reports.service';
import { GetAgentReportQueryDto } from './reports.validation';

export class ReportsController {
  constructor(private readonly service: ReportsService) {}

  getAgentReport = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const agentId = (req.params.agentId || req.query.agentId) as string;
      if (!agentId) {
        throw ApiError.badRequest('Agent ID must be provided in route parameter or query string.');
      }

      const query = req.query as unknown as GetAgentReportQueryDto;
      const report = await this.service.generateAgentReport(agentId, query);
      res.status(200).json(report);
    } catch (error) {
      next(error);
    }
  };
}

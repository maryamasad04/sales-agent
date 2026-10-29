import { Request, Response, NextFunction } from 'express';
import { AgentsService } from './agents.service';
import { CreateAgentDto, ListAgentsQueryDto, UpdateAgentDto } from './agents.validation';

export class AgentsController {
  constructor(private readonly agentsService: AgentsService) {}

  public create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const dto = req.body as CreateAgentDto;
      const agent = await this.agentsService.createAgent(dto);
      res.status(201).json(agent);
    } catch (error) {
      next(error);
    }
  };

  public list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = req.query as unknown as ListAgentsQueryDto;
      const result = await this.agentsService.listAgents(query);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  public getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const agent = await this.agentsService.getAgentById(req.params.agentId);
      res.status(200).json(agent);
    } catch (error) {
      next(error);
    }
  };

  public update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const dto = req.body as UpdateAgentDto;
      const agent = await this.agentsService.updateAgent(req.params.agentId, dto);
      res.status(200).json(agent);
    } catch (error) {
      next(error);
    }
  };

  public deactivate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const agent = await this.agentsService.deactivateAgent(req.params.agentId);
      res.status(200).json(agent);
    } catch (error) {
      next(error);
    }
  };

  public activate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const agent = await this.agentsService.activateAgent(req.params.agentId);
      res.status(200).json(agent);
    } catch (error) {
      next(error);
    }
  };
}

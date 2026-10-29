import { Request, Response, NextFunction } from 'express';
import { TeamsService } from './teams.service';
import { AssignMemberDto, CreateTeamDto, UpdateTeamDto } from './teams.validation';

export class TeamsController {
  constructor(private readonly teamsService: TeamsService) {}

  public create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const dto = req.body as CreateTeamDto;
      const team = await this.teamsService.createTeam(dto);
      res.status(201).json(team);
    } catch (error) {
      next(error);
    }
  };

  public list = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const teams = await this.teamsService.listTeams();
      res.status(200).json(teams);
    } catch (error) {
      next(error);
    }
  };

  public getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const team = await this.teamsService.getTeamById(req.params.teamId);
      res.status(200).json(team);
    } catch (error) {
      next(error);
    }
  };

  public update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const dto = req.body as UpdateTeamDto;
      const team = await this.teamsService.updateTeam(req.params.teamId, dto);
      res.status(200).json(team);
    } catch (error) {
      next(error);
    }
  };

  public assignMember = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const dto = req.body as AssignMemberDto;
      const membership = await this.teamsService.assignMember(req.params.teamId, dto);
      res.status(201).json(membership);
    } catch (error) {
      next(error);
    }
  };

  public endMembership = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const membership = await this.teamsService.endMembership(req.params.teamId, req.params.membershipId);
      res.status(200).json(membership);
    } catch (error) {
      next(error);
    }
  };

  public listMembers = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const members = await this.teamsService.listTeamMembers(req.params.teamId);
      res.status(200).json(members);
    } catch (error) {
      next(error);
    }
  };
}

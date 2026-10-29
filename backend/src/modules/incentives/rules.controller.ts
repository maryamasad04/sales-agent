import { NextFunction, Request, Response } from 'express';
import { RulesService } from './rules.service';
import {
  ApplicableRuleQueryDto,
  CreateRuleDto,
  ListRulesQueryDto,
  UpdateDraftRuleDto,
} from './rules.validation';

export class RulesController {
  constructor(private readonly rulesService: RulesService) {}

  public create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const dto = req.body as CreateRuleDto;
      const rule = await this.rulesService.createDraft(dto);
      res.status(201).json(rule);
    } catch (error) {
      next(error);
    }
  };

  public list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = req.query as unknown as ListRulesQueryDto;
      const result = await this.rulesService.listRules(query);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  public getApplicable = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = req.query as unknown as ApplicableRuleQueryDto;
      const rule = await this.rulesService.getApplicableRuleForPeriod(query.period, query.ruleName);
      res.status(200).json(rule);
    } catch (error) {
      next(error);
    }
  };

  public getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const rule = await this.rulesService.getRuleById(req.params.ruleId);
      res.status(200).json(rule);
    } catch (error) {
      next(error);
    }
  };

  public updateDraft = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const dto = req.body as UpdateDraftRuleDto;
      const rule = await this.rulesService.updateDraft(req.params.ruleId, dto);
      res.status(200).json(rule);
    } catch (error) {
      next(error);
    }
  };

  public publish = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const rule = await this.rulesService.publishRule(req.params.ruleId);
      res.status(200).json(rule);
    } catch (error) {
      next(error);
    }
  };
}

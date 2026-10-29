import { SalesTarget } from '@prisma/client';
import { ApiError, ApiErrorCode } from '../../shared/errors/api.error';
import { IAgentRepository } from '../agents/agents.repository';
import { ITeamRepository } from '../teams/teams.repository';
import { ITargetRepository } from './targets.repository';
import { CreateTargetDto, ListTargetsQueryDto, UpdateTargetDto } from './targets.validation';

export interface FormattedTargetResponse {
  id: string;
  teamId: string | null;
  agentId: string | null;
  period: string;
  targetAmount: string;
  currency: string;
  status: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export class TargetsService {
  constructor(
    private readonly targetRepo: ITargetRepository,
    private readonly teamRepo?: ITeamRepository,
    private readonly agentRepo?: IAgentRepository
  ) {}

  private formatTarget(t: SalesTarget): FormattedTargetResponse {
    return {
      id: t.id,
      teamId: t.teamId,
      agentId: t.agentId,
      period: t.period,
      targetAmount: t.targetAmount.toFixed(2),
      currency: t.currency,
      status: t.status,
      version: t.version,
      createdAt: t.createdAt.toISOString(),
      updatedAt: t.updatedAt.toISOString(),
    };
  }

  async createTarget(dto: CreateTargetDto): Promise<FormattedTargetResponse> {
    // 1. Team target validation
    if (dto.teamId) {
      if (this.teamRepo) {
        const team = await this.teamRepo.findTeamById(dto.teamId);
        if (!team) {
          throw ApiError.notFound(
            `Sales team with ID '${dto.teamId}' was not found.`,
            ApiErrorCode.NOT_FOUND
          );
        }
      }

      if (!dto.agentId) {
        const existing = await this.targetRepo.findByTeamAndPeriod(dto.teamId, dto.period);
        if (existing) {
          throw ApiError.conflict(
            `A target for team '${dto.teamId}' in period '${dto.period}' is already configured.`,
            ApiErrorCode.DUPLICATE_RESOURCE
          );
        }
      }
    }

    // 2. Agent target validation
    if (dto.agentId) {
      if (this.agentRepo) {
        const agent = await this.agentRepo.findById(dto.agentId);
        if (!agent) {
          throw ApiError.notFound(
            `Sales agent with ID '${dto.agentId}' was not found.`,
            ApiErrorCode.NOT_FOUND
          );
        }
      }

      const existingAgentTarget = await this.targetRepo.findByAgentAndPeriod(dto.agentId, dto.period);
      if (existingAgentTarget) {
        throw ApiError.conflict(
          `A target for agent '${dto.agentId}' in period '${dto.period}' is already configured.`,
          ApiErrorCode.DUPLICATE_RESOURCE
        );
      }
    }

    const created = await this.targetRepo.create(dto);
    return this.formatTarget(created);
  }

  async getTargetById(id: string): Promise<FormattedTargetResponse> {
    const target = await this.targetRepo.findById(id);
    if (!target) {
      throw ApiError.notFound(`Target with ID '${id}' was not found.`);
    }
    return this.formatTarget(target);
  }

  async updateTarget(id: string, dto: UpdateTargetDto): Promise<FormattedTargetResponse> {
    await this.getTargetById(id);
    const updated = await this.targetRepo.update(id, dto);
    return this.formatTarget(updated);
  }

  async listTargets(filters: ListTargetsQueryDto): Promise<FormattedTargetResponse[]> {
    const targets = await this.targetRepo.findMany(filters);
    return targets.map((t) => this.formatTarget(t));
  }
}

import { AgentStatus, SalesAgent } from '@prisma/client';
import { ApiError, ApiErrorCode } from '../../shared/errors/api.error';
import { IAgentRepository } from './agents.repository';
import { CreateAgentDto, ListAgentsQueryDto, UpdateAgentDto } from './agents.validation';

export class AgentsService {
  constructor(private readonly agentRepo: IAgentRepository) {}

  async createAgent(dto: CreateAgentDto): Promise<SalesAgent> {
    const existingCode = await this.agentRepo.findByCode(dto.agentCode);
    if (existingCode) {
      throw ApiError.conflict(
        `Agent code '${dto.agentCode}' is already registered.`,
        ApiErrorCode.DUPLICATE_RESOURCE
      );
    }

    const existingEmail = await this.agentRepo.findByEmail(dto.email);
    if (existingEmail) {
      throw ApiError.conflict(
        `Email '${dto.email}' is already registered to another agent.`,
        ApiErrorCode.DUPLICATE_RESOURCE
      );
    }

    if (dto.referralCode) {
      const existingReferral = await this.agentRepo.findByReferralCode(dto.referralCode);
      if (existingReferral) {
        throw ApiError.conflict(
          `Referral code '${dto.referralCode}' is already in use.`,
          ApiErrorCode.DUPLICATE_RESOURCE
        );
      }
    }

    return this.agentRepo.create(dto);
  }

  async getAgentById(id: string): Promise<SalesAgent> {
    const agent = await this.agentRepo.findById(id);
    if (!agent) {
      throw ApiError.notFound(`Sales agent with ID '${id}' was not found.`);
    }
    return agent;
  }

  async updateAgent(id: string, dto: UpdateAgentDto): Promise<SalesAgent> {
    await this.getAgentById(id);
    return this.agentRepo.update(id, dto);
  }

  async deactivateAgent(id: string): Promise<SalesAgent> {
    await this.getAgentById(id);
    // Deactivate agent without deleting financial history (Document 03 §5)
    return this.agentRepo.update(id, { status: AgentStatus.INACTIVE });
  }

  async activateAgent(id: string): Promise<SalesAgent> {
    await this.getAgentById(id);
    return this.agentRepo.update(id, { status: AgentStatus.ACTIVE });
  }

  async listAgents(filters: ListAgentsQueryDto): Promise<{ items: SalesAgent[]; total: number; page: number; pageSize: number }> {
    const result = await this.agentRepo.findMany(filters);
    return {
      ...result,
      page: filters.page,
      pageSize: filters.pageSize,
    };
  }
}

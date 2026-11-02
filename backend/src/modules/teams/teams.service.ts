import { AgentStatus, SalesTeam, SalesTeamMembership } from '@prisma/client';
import { ApiError, ApiErrorCode } from '../../shared/errors/api.error';
import { IAgentRepository } from '../agents/agents.repository';
import { ITeamRepository } from './teams.repository';
import { AssignMemberDto, CreateTeamDto, UpdateTeamDto } from './teams.validation';

export class TeamsService {
  constructor(
    private readonly teamRepo: ITeamRepository,
    private readonly agentRepo?: IAgentRepository
  ) {}

  private async validateTeamLead(agentId: string): Promise<void> {
    if (!this.agentRepo) return;
    const agent = await this.agentRepo.findById(agentId);
    if (!agent) {
      throw ApiError.notFound(
        `Sales agent with ID '${agentId}' was not found.`,
        ApiErrorCode.NOT_FOUND
      );
    }
    if (agent.status !== AgentStatus.ACTIVE) {
      throw ApiError.badRequest(
        `Sales agent with ID '${agentId}' is not active and cannot be assigned as team lead.`
      );
    }
  }

  private async enrichTeamLead(team: SalesTeam): Promise<SalesTeam> {
    if (!this.agentRepo || !team.teamLeadId || (team as any).teamLead) {
      return team;
    }
    const agent = await this.agentRepo.findById(team.teamLeadId);
    if (!agent) {
      return team;
    }
    return {
      ...team,
      teamLead: {
        id: agent.id,
        agentCode: agent.agentCode,
        firstName: agent.firstName,
        lastName: agent.lastName,
        email: agent.email,
      },
    } as unknown as SalesTeam;
  }

  async createTeam(dto: CreateTeamDto): Promise<SalesTeam> {
    const existing = await this.teamRepo.findTeamByName(dto.name);
    if (existing) {
      throw ApiError.conflict(`Team with name '${dto.name}' already exists.`, ApiErrorCode.DUPLICATE_RESOURCE);
    }
    if (dto.teamLeadId) {
      await this.validateTeamLead(dto.teamLeadId);
    }
    const created = await this.teamRepo.createTeam(dto);
    return this.enrichTeamLead(created);
  }

  async getTeamById(id: string): Promise<SalesTeam> {
    const team = await this.teamRepo.findTeamById(id);
    if (!team) {
      throw ApiError.notFound(`Sales team with ID '${id}' was not found.`);
    }
    return this.enrichTeamLead(team);
  }

  async updateTeam(id: string, dto: UpdateTeamDto): Promise<SalesTeam> {
    await this.getTeamById(id);
    if (dto.name) {
      const existing = await this.teamRepo.findTeamByName(dto.name);
      if (existing && existing.id !== id) {
        throw ApiError.conflict(`Another team with name '${dto.name}' already exists.`, ApiErrorCode.DUPLICATE_RESOURCE);
      }
    }
    if (dto.teamLeadId) {
      await this.validateTeamLead(dto.teamLeadId);
    }
    const updated = await this.teamRepo.updateTeam(id, dto);
    return this.enrichTeamLead(updated);
  }

  async listTeams(): Promise<SalesTeam[]> {
    const teams = await this.teamRepo.listTeams();
    return Promise.all(teams.map((t) => this.enrichTeamLead(t)));
  }

  async assignMember(teamId: string, dto: AssignMemberDto): Promise<SalesTeamMembership> {
    await this.getTeamById(teamId);

    // Verify foreign key: referenced sales agent must exist (Document 03 §10.4)
    if (this.agentRepo) {
      const agent = await this.agentRepo.findById(dto.agentId);
      if (!agent) {
        throw ApiError.notFound(
          `Sales agent with ID '${dto.agentId}' was not found.`,
          ApiErrorCode.NOT_FOUND
        );
      }
    }

    const startDate = new Date(dto.startDate);
    const endDate = dto.endDate ? new Date(dto.endDate) : null;

    // Document 03 §10.3: daterange(start_date, end_date, '[)') WITH &&
    const overlapping = await this.teamRepo.findOverlappingMembership(dto.agentId, startDate, endDate);
    if (overlapping) {
      const existingEnd = overlapping.endDate
        ? overlapping.endDate.toISOString().substring(0, 10)
        : 'open-ended';
      throw ApiError.conflict(
        `Agent '${dto.agentId}' already has an overlapping membership for interval [${overlapping.startDate.toISOString().substring(0, 10)}, ${existingEnd}).`,
        ApiErrorCode.CONFLICT
      );
    }

    return this.teamRepo.assignMember(teamId, dto);
  }

  async endMembership(teamId: string, membershipId: string): Promise<SalesTeamMembership> {
    await this.getTeamById(teamId);
    const membership = await this.teamRepo.findMembershipById(membershipId);
    if (!membership || membership.teamId !== teamId) {
      throw ApiError.notFound(`Team membership with ID '${membershipId}' was not found.`);
    }

    // Set end date to today to retain membership history without deleting (Document 03 §5)
    return this.teamRepo.endMembership(membershipId, new Date());
  }

  async listTeamMembers(teamId: string): Promise<SalesTeamMembership[]> {
    await this.getTeamById(teamId);
    return this.teamRepo.listTeamMembers(teamId);
  }
}

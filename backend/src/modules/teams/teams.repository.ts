import { randomUUID } from 'crypto';
import { Prisma, SalesTeam, SalesTeamMembership, TeamStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AssignMemberDto, CreateTeamDto, UpdateTeamDto } from './teams.validation';

/**
 * Checks whether two half-open date intervals [startA, endA) and [startB, endB) overlap.
 * Matching Document 03 §10.3: daterange(start_date, end_date, '[)') WITH &&
 */
export function doIntervalsOverlap(
  startA: Date,
  endA: Date | null,
  startB: Date,
  endB: Date | null
): boolean {
  const aBeforeB = endA !== null && endA <= startB;
  const bBeforeA = endB !== null && endB <= startA;
  return !aBeforeB && !bBeforeA;
}

export interface ITeamRepository {
  createTeam(data: CreateTeamDto): Promise<SalesTeam>;
  findTeamById(id: string): Promise<SalesTeam | null>;
  findTeamByName(name: string): Promise<SalesTeam | null>;
  updateTeam(id: string, data: UpdateTeamDto): Promise<SalesTeam>;
  listTeams(): Promise<SalesTeam[]>;
  assignMember(teamId: string, data: AssignMemberDto): Promise<SalesTeamMembership>;
  findMembershipById(membershipId: string): Promise<SalesTeamMembership | null>;
  findActiveMembershipForAgent(agentId: string, date: Date): Promise<SalesTeamMembership | null>;
  findOverlappingMembership(agentId: string, startDate: Date, endDate: Date | null): Promise<SalesTeamMembership | null>;
  endMembership(membershipId: string, endDate: Date): Promise<SalesTeamMembership>;
  listTeamMembers(teamId: string): Promise<SalesTeamMembership[]>;
}

export class PrismaTeamRepository implements ITeamRepository {
  async createTeam(data: CreateTeamDto): Promise<SalesTeam> {
    return prisma.salesTeam.create({
      data: {
        name: data.name,
        description: data.description,
        teamLeadId: data.teamLeadId || null,
        status: TeamStatus.ACTIVE,
      },
    });
  }

  async findTeamById(id: string): Promise<SalesTeam | null> {
    return prisma.salesTeam.findUnique({ where: { id } });
  }

  async findTeamByName(name: string): Promise<SalesTeam | null> {
    return prisma.salesTeam.findUnique({ where: { name } });
  }

  async updateTeam(id: string, data: UpdateTeamDto): Promise<SalesTeam> {
    return prisma.salesTeam.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.teamLeadId !== undefined ? { teamLeadId: data.teamLeadId } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
      },
    });
  }

  async listTeams(): Promise<SalesTeam[]> {
    return prisma.salesTeam.findMany({
      orderBy: { name: 'asc' },
    });
  }

  async assignMember(teamId: string, data: AssignMemberDto): Promise<SalesTeamMembership> {
    return prisma.salesTeamMembership.create({
      data: {
        teamId,
        agentId: data.agentId,
        startDate: new Date(data.startDate),
        endDate: data.endDate ? new Date(data.endDate) : null,
      },
    });
  }

  async findMembershipById(membershipId: string): Promise<SalesTeamMembership | null> {
    return prisma.salesTeamMembership.findUnique({
      where: { id: membershipId },
    });
  }

  async findActiveMembershipForAgent(agentId: string, date: Date): Promise<SalesTeamMembership | null> {
    return prisma.salesTeamMembership.findFirst({
      where: {
        agentId,
        startDate: { lte: date },
        OR: [{ endDate: null }, { endDate: { gte: date } }],
      },
    });
  }

  async findOverlappingMembership(
    agentId: string,
    startDate: Date,
    endDate: Date | null
  ): Promise<SalesTeamMembership | null> {
    const where: Prisma.SalesTeamMembershipWhereInput = {
      agentId,
      OR: [
        { endDate: null },
        { endDate: { gt: startDate } },
      ],
      ...(endDate ? { startDate: { lt: endDate } } : {}),
    };
    return prisma.salesTeamMembership.findFirst({ where });
  }

  async endMembership(membershipId: string, endDate: Date): Promise<SalesTeamMembership> {
    return prisma.salesTeamMembership.update({
      where: { id: membershipId },
      data: { endDate },
    });
  }

  async listTeamMembers(teamId: string): Promise<SalesTeamMembership[]> {
    return prisma.salesTeamMembership.findMany({
      where: { teamId },
      orderBy: { startDate: 'desc' },
    });
  }
}

export class InMemoryTeamRepository implements ITeamRepository {
  private teams: Map<string, SalesTeam> = new Map();
  private memberships: Map<string, SalesTeamMembership> = new Map();

  async createTeam(data: CreateTeamDto): Promise<SalesTeam> {
    const team: SalesTeam = {
      id: randomUUID(),
      name: data.name,
      description: data.description || null,
      teamLeadId: data.teamLeadId || null,
      status: TeamStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.teams.set(team.id, team);
    return team;
  }

  async findTeamById(id: string): Promise<SalesTeam | null> {
    return this.teams.get(id) || null;
  }

  async findTeamByName(name: string): Promise<SalesTeam | null> {
    for (const t of this.teams.values()) {
      if (t.name.toLowerCase() === name.toLowerCase()) return t;
    }
    return null;
  }

  async updateTeam(id: string, data: UpdateTeamDto): Promise<SalesTeam> {
    const existing = this.teams.get(id);
    if (!existing) throw new Error('Team not found');
    const updated: SalesTeam = {
      ...existing,
      name: data.name !== undefined ? data.name : existing.name,
      description: data.description !== undefined ? data.description : existing.description,
      teamLeadId: data.teamLeadId !== undefined ? data.teamLeadId : existing.teamLeadId,
      status: data.status !== undefined ? data.status : existing.status,
      updatedAt: new Date(),
    };
    this.teams.set(id, updated);
    return updated;
  }

  async listTeams(): Promise<SalesTeam[]> {
    return Array.from(this.teams.values()).sort((a, b) => a.name.localeCompare(b.name));
  }

  async assignMember(teamId: string, data: AssignMemberDto): Promise<SalesTeamMembership> {
    const membership: SalesTeamMembership = {
      id: randomUUID(),
      teamId,
      agentId: data.agentId,
      startDate: new Date(data.startDate),
      endDate: data.endDate ? new Date(data.endDate) : null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.memberships.set(membership.id, membership);
    return membership;
  }

  async findMembershipById(membershipId: string): Promise<SalesTeamMembership | null> {
    return this.memberships.get(membershipId) || null;
  }

  async findActiveMembershipForAgent(agentId: string, date: Date): Promise<SalesTeamMembership | null> {
    for (const m of this.memberships.values()) {
      if (m.agentId === agentId) {
        const afterStart = m.startDate <= date;
        const beforeEnd = !m.endDate || m.endDate >= date;
        if (afterStart && beforeEnd) return m;
      }
    }
    return null;
  }

  async findOverlappingMembership(
    agentId: string,
    startDate: Date,
    endDate: Date | null
  ): Promise<SalesTeamMembership | null> {
    for (const m of this.memberships.values()) {
      if (m.agentId === agentId && doIntervalsOverlap(m.startDate, m.endDate, startDate, endDate)) {
        return m;
      }
    }
    return null;
  }

  async endMembership(membershipId: string, endDate: Date): Promise<SalesTeamMembership> {
    const m = this.memberships.get(membershipId);
    if (!m) throw new Error('Membership not found');
    const updated: SalesTeamMembership = { ...m, endDate, updatedAt: new Date() };
    this.memberships.set(membershipId, updated);
    return updated;
  }

  async listTeamMembers(teamId: string): Promise<SalesTeamMembership[]> {
    return Array.from(this.memberships.values()).filter((m) => m.teamId === teamId);
  }
}

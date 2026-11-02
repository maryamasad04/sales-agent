import React, { useEffect, useState } from 'react';

interface TeamMasterProps {
  apiFetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
}

interface TeamItem {
  id: string;
  name: string;
  description: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  teamLead?: {
    id: string;
    agentCode: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  memberships?: any[];
  _count?: {
    memberships: number;
  };
  createdAt: string;
}

export const TeamMaster: React.FC<TeamMasterProps> = ({ apiFetch }) => {
  const [teams, setTeams] = useState<TeamItem[]>([]);
  const [agents, setAgents] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Create form state
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [name, setName] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [teamLeadId, setTeamLeadId] = useState<string>('');
  const [createLoading, setCreateLoading] = useState<boolean>(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createSuccess, setCreateSuccess] = useState<string | null>(null);

  const fetchTeams = async () => {
    setLoading(true);
    setError(null);
    try {
      const [teamsRes, agentsRes] = await Promise.all([
        apiFetch('/api/v1/teams'),
        apiFetch('/api/v1/agents?status=ACTIVE'),
      ]);

      const teamsData = await teamsRes.json();
      if (!teamsRes.ok) {
        throw new Error(teamsData.error?.message || teamsData.message || 'Failed to fetch sales teams');
      }
      const items: TeamItem[] = Array.isArray(teamsData) ? teamsData : (teamsData.items || []);
      setTeams(items);

      const agentsData = await agentsRes.json();
      if (agentsRes.ok) {
        const agentItems = Array.isArray(agentsData) ? agentsData : (agentsData.items || []);
        setAgents(agentItems);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error loading teams');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTeams();
  }, []);

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateLoading(true);
    setCreateError(null);
    setCreateSuccess(null);

    try {
      const res = await apiFetch('/api/v1/teams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || null,
          teamLeadId: teamLeadId || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || data.message || 'Failed to create sales team');
      }

      setCreateSuccess(`Team "${data.name || name}" successfully created!`);
      setName('');
      setDescription('');
      setTeamLeadId('');
      setShowCreateModal(false);
      await fetchTeams();
    } catch (err: unknown) {
      setCreateError(err instanceof Error ? err.message : 'Failed to create sales team');
    } finally {
      setCreateLoading(false);
    }
  };

  return (
    <div className="master-container" data-testid="team-master-section">
      <div className="master-header">
        <div>
          <h2>Sales Team Master</h2>
          <p className="master-subtitle">
            Organize sales agents into collaborative teams to evaluate shared target quotas and pool incentive allocations (DEC-002, DEC-003).
          </p>
        </div>

        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            setShowCreateModal(true);
            setCreateError(null);
            setCreateSuccess(null);
          }}
        >
          + Add New Team
        </button>
      </div>

      {createSuccess && (
        <div className="alert-banner alert-success" role="alert">
          <span>✓ {createSuccess}</span>
          <button type="button" className="alert-close" onClick={() => setCreateSuccess(null)}>✕</button>
        </div>
      )}

      {error && (
        <div className="alert-banner alert-error" role="alert">
          <span>⚠️ {error}</span>
          <button type="button" className="alert-close" onClick={() => setError(null)}>✕</button>
        </div>
      )}

      {/* Teams Table */}
      <div className="content-card table-card">
        <div className="table-responsive">
          <table className="clean-table">
            <thead>
              <tr>
                <th>Team Name</th>
                <th>Description</th>
                <th>Team Lead</th>
                <th>Active Members</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {teams.length > 0 ? (
                teams.map((team) => (
                  <tr key={team.id}>
                    <td>
                      <strong>{team.name}</strong>
                    </td>
                    <td>{team.description || '—'}</td>
                    <td>
                      {team.teamLead ? (
                        <div>
                          <strong>{team.teamLead.firstName} {team.teamLead.lastName}</strong>
                          <span className="cell-subtext">{team.teamLead.agentCode}</span>
                        </div>
                      ) : (
                        <span className="text-muted">Unassigned</span>
                      )}
                    </td>
                    <td>
                      <span className="count-badge">
                        {team._count?.memberships || team.memberships?.length || 0} Agents
                      </span>
                    </td>
                    <td>
                      <span className={`status-pill ${team.status.toLowerCase()}`}>
                        {team.status}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="empty-table-cell">
                    {loading ? (
                      'Loading sales teams...'
                    ) : error ? (
                      <span style={{ color: '#dc2626' }}>⚠️ {error}</span>
                    ) : (
                      'No sales teams found.'
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Team Modal */}
      {showCreateModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="modal-header">
              <h3>Create Sales Team</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setShowCreateModal(false)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateTeam} className="modal-form">
              {createError && (
                <div className="auth-error-banner" role="alert">
                  <span className="error-icon">⚠️</span>
                  <span>{createError}</span>
                </div>
              )}

              <div className="form-group">
                <label htmlFor="team-name-input">Team Name *</label>
                <input
                  id="team-name-input"
                  type="text"
                  className="modal-input"
                  placeholder="e.g. Enterprise North Sales"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="team-lead-select">Assign Team Lead (Optional)</label>
                <select
                  id="team-lead-select"
                  className="modal-input"
                  value={teamLeadId}
                  onChange={(e) => setTeamLeadId(e.target.value)}
                >
                  <option value="">-- No Team Lead --</option>
                  {agents.map((ag) => (
                    <option key={ag.id} value={ag.id}>
                      {ag.agentCode} - {ag.firstName} {ag.lastName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="team-desc-input">Description</label>
                <textarea
                  id="team-desc-input"
                  className="modal-input modal-textarea"
                  placeholder="Optional details regarding team territory or focus area..."
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setShowCreateModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={createLoading}
                >
                  {createLoading ? 'Creating...' : 'Create Team'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default TeamMaster;

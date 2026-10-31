import React, { useEffect, useState } from 'react';

interface TargetMasterProps {
  apiFetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
}

interface TargetItem {
  id: string;
  period: string;
  targetAmount: string;
  currency: string;
  status: 'ACTIVE' | 'INACTIVE';
  teamId: string | null;
  agentId: string | null;
  team?: { id: string; name: string } | null;
  agent?: { id: string; agentCode: string; firstName: string; lastName: string } | null;
  createdAt: string;
}

export const TargetMaster: React.FC<TargetMasterProps> = ({ apiFetch }) => {
  const [targets, setTargets] = useState<TargetItem[]>([]);
  const [teams, setTeams] = useState<any[]>([]);
  const [agents, setAgents] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [targetType, setTargetType] = useState<'TEAM' | 'AGENT'>('TEAM');
  const [selectedTeamId, setSelectedTeamId] = useState<string>('');
  const [selectedAgentId, setSelectedAgentId] = useState<string>('');
  const [period, setPeriod] = useState<string>('2026-10');
  const [targetAmount, setTargetAmount] = useState<string>('250000.00');
  const [createLoading, setCreateLoading] = useState<boolean>(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createSuccess, setCreateSuccess] = useState<string | null>(null);

  const fetchTargets = async () => {
    setLoading(true);
    setError(null);
    try {
      const [targetsRes, teamsRes, agentsRes] = await Promise.all([
        apiFetch('/api/v1/targets'),
        apiFetch('/api/v1/teams'),
        apiFetch('/api/v1/agents?status=ACTIVE'),
      ]);

      const targetsData = await targetsRes.json();
      if (!targetsRes.ok) {
        throw new Error(targetsData.error?.message || targetsData.message || 'Failed to fetch sales targets');
      }
      setTargets(targetsData.items || []);

      const teamsData = await teamsRes.json();
      if (teamsRes.ok && teamsData.items) {
        setTeams(teamsData.items);
        if (teamsData.items.length > 0 && !selectedTeamId) {
          setSelectedTeamId(teamsData.items[0].id);
        }
      }

      const agentsData = await agentsRes.json();
      if (agentsRes.ok && agentsData.items) {
        setAgents(agentsData.items);
        if (agentsData.items.length > 0 && !selectedAgentId) {
          setSelectedAgentId(agentsData.items[0].id);
        }
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error loading targets');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTargets();
  }, []);

  const handleCreateTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateLoading(true);
    setCreateError(null);
    setCreateSuccess(null);

    try {
      const payload: any = {
        period: period.trim(),
        targetAmount: targetAmount.trim(),
        currency: 'INR',
      };

      if (targetType === 'TEAM') {
        if (!selectedTeamId) throw new Error('Please select a team.');
        payload.teamId = selectedTeamId;
      } else {
        if (!selectedAgentId) throw new Error('Please select an agent.');
        payload.agentId = selectedAgentId;
      }

      const res = await apiFetch('/api/v1/targets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || data.message || 'Failed to create sales target');
      }

      setCreateSuccess(`Target for period ${period} (${formatCurrency(targetAmount)}) saved successfully!`);
      setShowCreateModal(false);
      fetchTargets();
    } catch (err: unknown) {
      setCreateError(err instanceof Error ? err.message : 'Failed to configure target');
    } finally {
      setCreateLoading(false);
    }
  };

  const formatCurrency = (val: string) => {
    const num = parseFloat(val);
    if (isNaN(num)) return val;
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(num);
  };

  return (
    <div className="master-container" data-testid="target-master-section">
      <div className="master-header">
        <div>
          <h2>Sales Targets</h2>
          <p className="master-subtitle">
            Configure monthly sales quotas for teams and agents to drive incentive pool qualification (DEC-002, Option A).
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
          + Set Target Quota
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

      {/* Targets Table */}
      <div className="content-card table-card">
        <div className="table-responsive">
          <table className="clean-table">
            <thead>
              <tr>
                <th>Period</th>
                <th>Target Type</th>
                <th>Assigned Entity</th>
                <th>Target Amount (Quota)</th>
                <th>Status</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {targets.length > 0 ? (
                targets.map((tgt) => (
                  <tr key={tgt.id}>
                    <td>
                      <strong className="code-pill">{tgt.period}</strong>
                    </td>
                    <td>
                      <span className="type-tag">{tgt.teamId ? 'TEAM' : 'AGENT'}</span>
                    </td>
                    <td>
                      {tgt.team ? (
                        <strong>Team: {tgt.team.name}</strong>
                      ) : tgt.agent ? (
                        <div>
                          <strong>{tgt.agent.firstName} {tgt.agent.lastName}</strong>
                          <span className="cell-subtext">{tgt.agent.agentCode}</span>
                        </div>
                      ) : (
                        <span className="text-muted">Unspecified</span>
                      )}
                    </td>
                    <td className="num-col font-medium highlight-green">
                      {formatCurrency(tgt.targetAmount)}
                    </td>
                    <td>
                      <span className={`status-pill ${tgt.status.toLowerCase()}`}>
                        {tgt.status}
                      </span>
                    </td>
                    <td>{tgt.createdAt?.substring(0, 10)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="empty-table-cell">
                    {loading ? 'Loading sales targets...' : 'No target quotas configured yet.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Target Modal */}
      {showCreateModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="modal-header">
              <h3>Configure Target Quota</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setShowCreateModal(false)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateTarget} className="modal-form">
              {createError && (
                <div className="auth-error-banner" role="alert">
                  <span className="error-icon">⚠️</span>
                  <span>{createError}</span>
                </div>
              )}

              <div className="form-row">
                <div className="form-group flex-1">
                  <label htmlFor="target-period-input">Target Period (YYYY-MM) *</label>
                  <input
                    id="target-period-input"
                    type="text"
                    className="modal-input"
                    placeholder="2026-10"
                    value={period}
                    onChange={(e) => setPeriod(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group flex-1">
                  <label htmlFor="target-amount-input">Target Amount (INR) *</label>
                  <input
                    id="target-amount-input"
                    type="number"
                    step="0.01"
                    min="1"
                    className="modal-input"
                    placeholder="e.g. 250000.00"
                    value={targetAmount}
                    onChange={(e) => setTargetAmount(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Target Scope *</label>
                <div className="radio-group-row">
                  <label className="radio-label">
                    <input
                      type="radio"
                      name="targetType"
                      value="TEAM"
                      checked={targetType === 'TEAM'}
                      onChange={() => setTargetType('TEAM')}
                    />
                    <span>Sales Team Quota</span>
                  </label>
                  <label className="radio-label">
                    <input
                      type="radio"
                      name="targetType"
                      value="AGENT"
                      checked={targetType === 'AGENT'}
                      onChange={() => setTargetType('AGENT')}
                    />
                    <span>Individual Agent Quota</span>
                  </label>
                </div>
              </div>

              {targetType === 'TEAM' ? (
                <div className="form-group">
                  <label htmlFor="target-team-select">Select Sales Team *</label>
                  <select
                    id="target-team-select"
                    className="modal-input"
                    value={selectedTeamId}
                    onChange={(e) => setSelectedTeamId(e.target.value)}
                    required
                  >
                    <option value="">-- Choose Sales Team --</option>
                    {teams.map((tm) => (
                      <option key={tm.id} value={tm.id}>
                        {tm.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="form-group">
                  <label htmlFor="target-agent-select">Select Sales Agent *</label>
                  <select
                    id="target-agent-select"
                    className="modal-input"
                    value={selectedAgentId}
                    onChange={(e) => setSelectedAgentId(e.target.value)}
                    required
                  >
                    <option value="">-- Choose Sales Agent --</option>
                    {agents.map((ag) => (
                      <option key={ag.id} value={ag.id}>
                        {ag.agentCode} - {ag.firstName} {ag.lastName}
                      </option>
                    ))}
                  </select>
                </div>
              )}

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
                  {createLoading ? 'Saving...' : 'Save Target Quota'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default TargetMaster;

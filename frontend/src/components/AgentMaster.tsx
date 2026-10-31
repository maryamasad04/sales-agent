import React, { useEffect, useState } from 'react';

interface AgentMasterProps {
  apiFetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
}

interface AgentItem {
  id: string;
  agentCode: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  referralCode: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  team?: {
    id: string;
    name: string;
  } | null;
  createdAt: string;
}

export const AgentMaster: React.FC<AgentMasterProps> = ({ apiFetch }) => {
  const [agents, setAgents] = useState<AgentItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Create form state
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [agentCode, setAgentCode] = useState<string>('');
  const [firstName, setFirstName] = useState<string>('');
  const [lastName, setLastName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [referralCode, setReferralCode] = useState<string>('');
  const [createLoading, setCreateLoading] = useState<boolean>(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createSuccess, setCreateSuccess] = useState<string | null>(null);

  const fetchAgents = async () => {
    setLoading(true);
    setError(null);
    try {
      let url = '/api/v1/agents?pageSize=100';
      if (statusFilter !== 'ALL') {
        url += `&status=${statusFilter}`;
      }
      if (search.trim()) {
        url += `&search=${encodeURIComponent(search.trim())}`;
      }
      const res = await apiFetch(url);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || data.message || 'Failed to fetch sales agents');
      }
      setAgents(data.items || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error fetching agents');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAgents();
  }, [statusFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchAgents();
  };

  const handleCreateAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateLoading(true);
    setCreateError(null);
    setCreateSuccess(null);

    try {
      const res = await apiFetch('/api/v1/agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentCode: agentCode.trim(),
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          email: email.trim(),
          phone: phone.trim() || null,
          referralCode: referralCode.trim() ? referralCode.trim() : null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || data.message || 'Failed to create sales agent');
      }

      setCreateSuccess(`Agent ${data.agentCode || agentCode} successfully created!`);
      setAgentCode('');
      setFirstName('');
      setLastName('');
      setEmail('');
      setPhone('');
      setReferralCode('');
      setShowCreateModal(false);
      fetchAgents();
    } catch (err: unknown) {
      setCreateError(err instanceof Error ? err.message : 'Failed to create sales agent');
    } finally {
      setCreateLoading(false);
    }
  };

  return (
    <div className="master-container" data-testid="agent-master-section">
      <div className="master-header">
        <div>
          <h2>Sales Agent Master</h2>
          <p className="master-subtitle">
            Manage channel and field sales agents, assign referral codes, and track activity status.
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
          + Add New Agent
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

      {/* Filter and Search Bar */}
      <div className="master-filter-card">
        <form onSubmit={handleSearchSubmit} className="search-filter-form">
          <div className="search-input-group">
            <input
              type="text"
              className="master-search-input"
              placeholder="Search by agent code, name, or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button type="submit" className="btn-secondary">Search</button>
          </div>

          <div className="filter-select-group">
            <label htmlFor="agent-status-filter">Status:</label>
            <select
              id="agent-status-filter"
              className="master-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active Only</option>
              <option value="INACTIVE">Inactive Only</option>
            </select>
            <button type="button" className="btn-secondary" onClick={fetchAgents}>
              Refresh
            </button>
          </div>
        </form>
      </div>

      {/* Agents Table */}
      <div className="content-card table-card">
        <div className="table-responsive">
          <table className="clean-table">
            <thead>
              <tr>
                <th>Agent Code</th>
                <th>Full Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Referral Code</th>
                <th>Team</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {agents.length > 0 ? (
                agents.map((agent) => (
                  <tr key={agent.id}>
                    <td>
                      <strong className="code-pill">{agent.agentCode}</strong>
                    </td>
                    <td>
                      <strong>{agent.firstName} {agent.lastName}</strong>
                    </td>
                    <td>{agent.email}</td>
                    <td>{agent.phone || '—'}</td>
                    <td>
                      {agent.referralCode ? (
                        <code className="referral-tag">{agent.referralCode}</code>
                      ) : (
                        <span style={{ color: 'var(--text-secondary)' }}>—</span>
                      )}
                    </td>
                    <td>{agent.team?.name || 'Unassigned'}</td>
                    <td>
                      <span className={`status-pill ${agent.status.toLowerCase()}`}>
                        {agent.status}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="empty-table-cell">
                    {loading ? 'Loading sales agents...' : 'No sales agents found.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Agent Modal */}
      {showCreateModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="modal-header">
              <h3>Register New Sales Agent</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setShowCreateModal(false)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateAgent} className="modal-form">
              {createError && (
                <div className="auth-error-banner" role="alert">
                  <span className="error-icon">⚠️</span>
                  <span>{createError}</span>
                </div>
              )}

              <div className="form-row">
                <div className="form-group flex-1">
                  <label htmlFor="agent-code-input">Agent Code *</label>
                  <input
                    id="agent-code-input"
                    type="text"
                    className="modal-input"
                    placeholder="e.g. AGT-009"
                    value={agentCode}
                    onChange={(e) => setAgentCode(e.target.value)}
                    required
                  />
                  <small className="field-hint">Alphanumeric, hyphens or underscores (2-30 chars)</small>
                </div>

                <div className="form-group flex-1">
                  <label htmlFor="agent-ref-input">Referral Code</label>
                  <input
                    id="agent-ref-input"
                    type="text"
                    className="modal-input"
                    placeholder="e.g. REF-AGT009"
                    value={referralCode}
                    onChange={(e) => setReferralCode(e.target.value)}
                  />
                  <small className="field-hint">Used for commercial sale attribution</small>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group flex-1">
                  <label htmlFor="agent-fname-input">First Name *</label>
                  <input
                    id="agent-fname-input"
                    type="text"
                    className="modal-input"
                    placeholder="First Name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group flex-1">
                  <label htmlFor="agent-lname-input">Last Name *</label>
                  <input
                    id="agent-lname-input"
                    type="text"
                    className="modal-input"
                    placeholder="Last Name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group flex-1">
                  <label htmlFor="agent-email-input">Email Address *</label>
                  <input
                    id="agent-email-input"
                    type="email"
                    className="modal-input"
                    placeholder="agent@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group flex-1">
                  <label htmlFor="agent-phone-input">Phone Number</label>
                  <input
                    id="agent-phone-input"
                    type="tel"
                    className="modal-input"
                    placeholder="+91 98765 43210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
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
                  {createLoading ? 'Saving...' : 'Register Agent'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AgentMaster;

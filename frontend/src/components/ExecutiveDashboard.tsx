import React, { useEffect, useState } from 'react';

interface ExecutiveDashboardProps {
  apiFetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  onNavigate: (tab: string) => void;
}

interface DashboardKPIs {
  totalSalesBeforeTax: string;
  totalInvoiceCount: number;
  qualifyingInvoiceCount: number;
  totalAgentsCount: number;
  totalTeamsCount: number;
  statusBreakdown?: {
    ISSUED?: { count: number; sales: string };
    PAID?: { count: number; sales: string };
    CANCELLED?: { count: number; sales: string };
  };
  targets?: {
    configured: boolean;
    totalTargetAmount: string | null;
    achievementAmount: string;
    achievementPct: string | null;
    achievementPctFormatted: string | null;
    remainingToTarget: string | null;
    targetMatchingSupported: boolean;
    note: string | null;
  };
}

interface TeamPerformanceItem {
  teamId: string;
  teamName: string;
  teamLead: { id: string; name: string; code: string } | null;
  agentCount: number;
  totalSalesBeforeTax: string;
  invoiceCount: number;
  target?: {
    configured: boolean;
    targetAmount: string | null;
    achievementAmount: string;
    achievementPctFormatted: string | null;
    remainingToTarget: string | null;
  };
}

interface AgentLeaderboardItem {
  rank: number;
  agentId: string;
  agentCode: string;
  fullName: string;
  email: string;
  team: { id: string; name: string } | null;
  totalSalesBeforeTax: string;
  invoiceCount: number;
  target?: {
    configured: boolean;
    targetAmount: string | null;
    achievementPctFormatted: string | null;
  };
}

interface RecentInvoiceItem {
  id: string;
  invoiceNumber: string;
  invoiceDate: string;
  customerName: string;
  subtotalBeforeTax: string;
  grandTotal: string;
  status: string;
  agent?: {
    firstName: string;
    lastName: string;
    agentCode: string;
  };
}

export const ExecutiveDashboard: React.FC<ExecutiveDashboardProps> = ({ apiFetch, onNavigate }) => {
  const [period, setPeriod] = useState<string>('2026-10');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [kpis, setKpis] = useState<DashboardKPIs | null>(null);
  const [teamPerformance, setTeamPerformance] = useState<TeamPerformanceItem[]>([]);
  const [agentLeaderboard, setAgentLeaderboard] = useState<AgentLeaderboardItem[]>([]);
  const [recentInvoices, setRecentInvoices] = useState<RecentInvoiceItem[]>([]);
  const [invoicesLoading, setInvoicesLoading] = useState<boolean>(false);

  const fetchDashboardData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/v1/dashboard?period=${period}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || data.message || `Failed to fetch dashboard metrics (${res.status})`);
      }
      setKpis(data.kpis || null);
      setTeamPerformance(data.teamPerformance || []);
      setAgentLeaderboard(data.agentLeaderboard || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error fetching dashboard metrics');
      setKpis(null);
    } finally {
      setLoading(false);
    }
  };

  const fetchRecentInvoices = async () => {
    setInvoicesLoading(true);
    try {
      const res = await apiFetch('/api/v1/invoices?page=1&pageSize=5');
      const data = await res.json();
      if (res.ok && data.items) {
        setRecentInvoices(data.items);
      }
    } catch {
      // Non-blocking for dashboard
    } finally {
      setInvoicesLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
    fetchRecentInvoices();
  }, [period]);

  const formatCurrency = (val: string | number | undefined | null) => {
    if (val === undefined || val === null || val === '') return '—';
    const num = typeof val === 'string' ? parseFloat(val) : val;
    if (isNaN(num)) return '—';
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(num);
  };

  const formatNumber = (val: number | undefined | null) => {
    if (val === undefined || val === null) return '—';
    return new Intl.NumberFormat('en-IN').format(val);
  };

  const paidSales = parseFloat(kpis?.statusBreakdown?.PAID?.sales || '0');
  const issuedSales = parseFloat(kpis?.statusBreakdown?.ISSUED?.sales || '0');
  const cancelledSales = parseFloat(kpis?.statusBreakdown?.CANCELLED?.sales || '0');
  const maxSales = Math.max(paidSales, issuedSales, cancelledSales, 1);

  return (
    <div className="dashboard-container" data-testid="executive-dashboard">
      {/* Dashboard Top Filter Bar */}
      <div className="dashboard-filter-header">
        <div className="filter-header-left">
          <h2>Sales Performance Overview</h2>
          <p className="filter-header-sub">
            Real-time financial metrics, target realization, and agent performance for accounting period <strong>{period}</strong>.
          </p>
        </div>

        <div className="filter-header-controls">
          <label htmlFor="dashboard-period-select" className="control-label">Period:</label>
          <input
            id="dashboard-period-select"
            type="text"
            className="filter-input-period"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            placeholder="YYYY-MM (e.g. 2026-10)"
          />
          <button
            type="button"
            className="filter-btn-refresh"
            onClick={fetchDashboardData}
            disabled={loading}
          >
            {loading ? 'Refreshing...' : 'Refresh Metrics'}
          </button>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="dashboard-error-alert" role="alert">
          <span className="error-icon" aria-hidden="true">⚠️</span>
          <div>
            <strong>Unable to load live dashboard metrics:</strong> {error}
            <p className="error-subnote">
              Please check your database connectivity or PostgreSQL configuration. Metrics will display as unavailable (—) until server returns valid data.
            </p>
          </div>
        </div>
      )}

      {/* Row 1: KPI Cards */}
      <div className="kpi-grid">
        {/* KPI 1: Total Sales Before Tax */}
        <div className="kpi-card">
          <div className="kpi-card-header">
            <span className="kpi-title">Total Sales Before Tax</span>
            <span className="kpi-badge-pill green">DEC-001 Basis</span>
          </div>
          <div className="kpi-value">
            {loading ? '...' : kpis ? formatCurrency(kpis.totalSalesBeforeTax) : '—'}
          </div>
          <div className="kpi-footer">
            <span>Net eligible commercial revenue (excluding tax)</span>
          </div>
        </div>

        {/* KPI 2: Total Invoices */}
        <div className="kpi-card">
          <div className="kpi-card-header">
            <span className="kpi-title">Total Invoices</span>
            <span className="kpi-badge-pill blue">
              {kpis ? `${kpis.qualifyingInvoiceCount || 0} Qualifying` : 'Invoices'}
            </span>
          </div>
          <div className="kpi-value">
            {loading ? '...' : kpis ? formatNumber(kpis.totalInvoiceCount) : '—'}
          </div>
          <div className="kpi-footer">
            <span>Processed commercial invoices in period</span>
          </div>
        </div>

        {/* KPI 3: Active Sales Agents */}
        <div className="kpi-card">
          <div className="kpi-card-header">
            <span className="kpi-title">Active Sales Agents</span>
            <span className="kpi-badge-pill green">Channel Field</span>
          </div>
          <div className="kpi-value">
            {loading ? '...' : kpis ? formatNumber(kpis.totalAgentsCount) : '—'}
          </div>
          <div className="kpi-footer">
            <span>Registered sales agents with activity</span>
          </div>
        </div>

        {/* KPI 4: Target Achievement */}
        <div className="kpi-card">
          <div className="kpi-card-header">
            <span className="kpi-title">Target Achievement</span>
            <span className={`kpi-badge-pill ${kpis?.targets?.configured ? 'green' : 'amber'}`}>
              {kpis?.targets?.configured ? 'Active Quota' : 'No Target'}
            </span>
          </div>
          <div className="kpi-value">
            {loading
              ? '...'
              : kpis?.targets?.configured
              ? kpis.targets.achievementPctFormatted || `${kpis.targets.achievementPct}%`
              : 'N/A'}
          </div>
          <div className="kpi-footer">
            <span>
              {kpis?.targets?.configured
                ? `Target: ${formatCurrency(kpis.targets.totalTargetAmount)}`
                : 'Quota not configured for period'}
            </span>
          </div>
        </div>
      </div>

      {/* Row 2: Sales Performance Chart & Target vs Actual */}
      <div className="dashboard-analytics-row">
        {/* Sales Performance Chart (Status Breakdown) */}
        <div className="content-card analytics-chart-card">
          <div className="card-header">
            <h3>Sales Performance by Invoice Status</h3>
            <span className="card-subtitle">Volume breakdown (PAID vs ISSUED vs CANCELLED)</span>
          </div>

          <div className="chart-wrapper">
            {kpis?.statusBreakdown ? (
              <div className="status-bars-container">
                {/* PAID bar */}
                <div className="status-bar-group">
                  <div className="bar-info-row">
                    <span className="bar-label">PAID (Settled)</span>
                    <span className="bar-amount">{formatCurrency(kpis.statusBreakdown.PAID?.sales || '0.00')}</span>
                  </div>
                  <div className="bar-track">
                    <div
                      className="bar-fill paid"
                      style={{ width: `${Math.min(100, (paidSales / maxSales) * 100)}%` }}
                    ></div>
                  </div>
                  <span className="bar-count">{kpis.statusBreakdown.PAID?.count || 0} Invoices</span>
                </div>

                {/* ISSUED bar */}
                <div className="status-bar-group">
                  <div className="bar-info-row">
                    <span className="bar-label">ISSUED (Pending Payment)</span>
                    <span className="bar-amount">{formatCurrency(kpis.statusBreakdown.ISSUED?.sales || '0.00')}</span>
                  </div>
                  <div className="bar-track">
                    <div
                      className="bar-fill issued"
                      style={{ width: `${Math.min(100, (issuedSales / maxSales) * 100)}%` }}
                    ></div>
                  </div>
                  <span className="bar-count">{kpis.statusBreakdown.ISSUED?.count || 0} Invoices</span>
                </div>

                {/* CANCELLED bar */}
                <div className="status-bar-group">
                  <div className="bar-info-row">
                    <span className="bar-label">CANCELLED / REFUNDED</span>
                    <span className="bar-amount">{formatCurrency(kpis.statusBreakdown.CANCELLED?.sales || '0.00')}</span>
                  </div>
                  <div className="bar-track">
                    <div
                      className="bar-fill cancelled"
                      style={{ width: `${Math.min(100, (cancelledSales / maxSales) * 100)}%` }}
                    ></div>
                  </div>
                  <span className="bar-count">{kpis.statusBreakdown.CANCELLED?.count || 0} Invoices</span>
                </div>
              </div>
            ) : (
              <div className="chart-empty-state">
                <p>{loading ? 'Loading performance breakdown...' : 'No sales records available for period'}</p>
              </div>
            )}
          </div>
        </div>

        {/* Target vs Actual Progress */}
        <div className="content-card target-vs-actual-card">
          <div className="card-header">
            <h3>Target versus Actual Sales</h3>
            <span className="card-subtitle">Collective period realization comparison</span>
          </div>

          {kpis?.targets?.configured ? (
            <div className="target-comparison-content">
              <div className="target-metrics-summary">
                <div className="target-stat">
                  <span className="stat-label">Target Goal</span>
                  <span className="stat-val">{formatCurrency(kpis.targets.totalTargetAmount)}</span>
                </div>
                <div className="target-stat">
                  <span className="stat-label">Actual Achieved</span>
                  <span className="stat-val highlight-green">{formatCurrency(kpis.targets.achievementAmount)}</span>
                </div>
                <div className="target-stat">
                  <span className="stat-label">Remaining to Target</span>
                  <span className="stat-val highlight-amber">
                    {formatCurrency(kpis.targets.remainingToTarget || '0.00')}
                  </span>
                </div>
              </div>

              <div className="target-progress-wrapper">
                <div className="progress-label-row">
                  <span>Achievement Rate</span>
                  <strong>{kpis.targets.achievementPctFormatted || `${kpis.targets.achievementPct}%`}</strong>
                </div>
                <div className="progress-bar-track">
                  <div
                    className="progress-bar-fill"
                    style={{
                      width: `${Math.min(100, parseFloat(kpis.targets.achievementPct || '0'))}%`,
                    }}
                  ></div>
                </div>
              </div>

              <div className="policy-note-box">
                <span className="note-icon">ℹ️</span>
                <span>
                  <strong>DEC-002 Formula Option A:</strong> Once the team target is achieved, the applicable configured incentive percentage applies to the entire eligible sales base.
                </span>
              </div>
            </div>
          ) : (
            <div className="chart-empty-state">
              <p>No target quota has been configured for period {period}.</p>
              <button
                type="button"
                className="action-link-btn"
                onClick={() => onNavigate('targets')}
              >
                Configure Period Target →
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Row 3: Team Performance & Agent Performance Leaderboard */}
      <div className="dashboard-performance-row">
        {/* Team Performance Table */}
        <div className="content-card table-card">
          <div className="card-header flex-between">
            <div>
              <h3>Team Performance</h3>
              <span className="card-subtitle">Sales volume and target realization by sales team</span>
            </div>
            <button
              type="button"
              className="action-link-btn"
              onClick={() => onNavigate('teams')}
            >
              View Team Master →
            </button>
          </div>

          <div className="table-responsive">
            <table className="clean-table">
              <thead>
                <tr>
                  <th>Team Name</th>
                  <th>Team Lead</th>
                  <th>Agents</th>
                  <th>Total Sales (Before Tax)</th>
                  <th>Invoices</th>
                  <th>Achievement</th>
                </tr>
              </thead>
              <tbody>
                {teamPerformance.length > 0 ? (
                  teamPerformance.map((team) => (
                    <tr key={team.teamId}>
                      <td>
                        <strong>{team.teamName}</strong>
                      </td>
                      <td>{team.teamLead?.name || '—'}</td>
                      <td>{team.agentCount}</td>
                      <td className="num-col font-medium">{formatCurrency(team.totalSalesBeforeTax)}</td>
                      <td className="num-col">{team.invoiceCount}</td>
                      <td>
                        <span className="status-pill green">
                          {team.target?.achievementPctFormatted || '—'}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="empty-table-cell">
                      {loading ? 'Loading team performance...' : 'No team performance records found for period.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Agent Leaderboard */}
        <div className="content-card table-card">
          <div className="card-header flex-between">
            <div>
              <h3>Agent Performance Leaderboard</h3>
              <span className="card-subtitle">Top contributing field agents ranked by sales</span>
            </div>
            <button
              type="button"
              className="action-link-btn"
              onClick={() => onNavigate('agents')}
            >
              View Agent Master →
            </button>
          </div>

          <div className="table-responsive">
            <table className="clean-table">
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Agent</th>
                  <th>Team</th>
                  <th>Total Sales (Before Tax)</th>
                  <th>Invoices</th>
                  <th>Achievement</th>
                </tr>
              </thead>
              <tbody>
                {agentLeaderboard.length > 0 ? (
                  agentLeaderboard.map((agent) => (
                    <tr key={agent.agentId}>
                      <td>
                        <span className={`rank-badge rank-${agent.rank}`}>#{agent.rank}</span>
                      </td>
                      <td>
                        <div>
                          <strong>{agent.fullName}</strong>
                          <span className="cell-subtext">{agent.agentCode}</span>
                        </div>
                      </td>
                      <td>{agent.team?.name || 'Independent'}</td>
                      <td className="num-col font-medium">{formatCurrency(agent.totalSalesBeforeTax)}</td>
                      <td className="num-col">{agent.invoiceCount}</td>
                      <td>
                        <span className="status-pill green">
                          {agent.target?.achievementPctFormatted || '—'}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="empty-table-cell">
                      {loading ? 'Loading agent performance...' : 'No agent performance records found for period.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Row 4: Recent Invoices Table */}
      <div className="content-card table-card">
        <div className="card-header flex-between">
          <div>
            <h3>Recent Sales Invoices</h3>
            <span className="card-subtitle">Latest commercial invoices contributing to commission base</span>
          </div>
          <button
            type="button"
            className="action-link-btn"
            onClick={() => onNavigate('invoices')}
          >
            Open Sales Invoices Module →
          </button>
        </div>

        <div className="table-responsive">
          <table className="clean-table">
            <thead>
              <tr>
                <th>Invoice #</th>
                <th>Date</th>
                <th>Customer</th>
                <th>Attributed Agent</th>
                <th>Subtotal (Before Tax)</th>
                <th>Grand Total</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {recentInvoices.length > 0 ? (
                recentInvoices.map((inv) => (
                  <tr key={inv.id}>
                    <td>
                      <strong>{inv.invoiceNumber}</strong>
                    </td>
                    <td>{inv.invoiceDate}</td>
                    <td>{inv.customerName}</td>
                    <td>
                      {inv.agent ? `${inv.agent.firstName} ${inv.agent.lastName}` : 'Unassigned'}
                    </td>
                    <td className="num-col font-medium">{formatCurrency(inv.subtotalBeforeTax)}</td>
                    <td className="num-col">{formatCurrency(inv.grandTotal)}</td>
                    <td>
                      <span className={`status-pill ${inv.status.toLowerCase()}`}>
                        {inv.status}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="empty-table-cell">
                    {invoicesLoading ? 'Loading recent invoices...' : 'No recent invoices found.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default ExecutiveDashboard;

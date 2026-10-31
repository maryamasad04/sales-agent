import React from 'react';

interface UserAccessProps {
  adminUser: {
    id?: string;
    email: string;
    firstName?: string;
    lastName?: string;
    role: string;
    status?: string;
  } | null;
  sessionToken: string | null;
}

export const UserAccess: React.FC<UserAccessProps> = ({ adminUser, sessionToken }) => {
  return (
    <div className="master-container" data-testid="user-access-section">
      <div className="master-header">
        <div>
          <h2>User and Access Management</h2>
          <p className="master-subtitle">
            Authenticated administrator session profile and Role-Based Authorization Policy (DEC-004).
          </p>
        </div>
      </div>

      {/* User Profile Card */}
      <div className="content-card profile-card">
        <div className="profile-header">
          <div className="profile-avatar">
            {adminUser?.firstName?.[0] || adminUser?.email?.[0]?.toUpperCase() || 'A'}
          </div>
          <div className="profile-info">
            <h3>{adminUser?.firstName ? `${adminUser.firstName} ${adminUser.lastName || ''}` : 'Administrator'}</h3>
            <span className="profile-email">{adminUser?.email || 'admin@salesagent.com'}</span>
            <div className="profile-badges">
              <span className="auth-role-tag" data-testid="auth-role-tag">{adminUser?.role || 'ADMIN'}</span>
              <span className="status-pill active">{adminUser?.status || 'ACTIVE'}</span>
            </div>
          </div>
        </div>

        <div className="profile-details-grid">
          <div className="detail-item">
            <span className="detail-label">Administrator ID</span>
            <span className="detail-value font-mono">{adminUser?.id || 'admin-local-session'}</span>
          </div>
          <div className="detail-item">
            <span className="detail-label">Session Token Status</span>
            <span className="detail-value highlight-green">
              {sessionToken ? 'Active Database-Backed Session' : 'No Token'}
            </span>
          </div>
          <div className="detail-item">
            <span className="detail-label">Storage Isolation</span>
            <span className="detail-value">Browser sessionStorage (Ephemeral)</span>
          </div>
          <div className="detail-item">
            <span className="detail-label">Origin Protection</span>
            <span className="detail-value">Strict Same-Origin (Authorization: Bearer)</span>
          </div>
        </div>
      </div>

      {/* Role-Based Access Control (RBAC) Matrix */}
      <div className="content-card table-card" style={{ marginTop: '1.5rem' }}>
        <div className="card-header">
          <h3>Enforced Role Permissions Matrix (DEC-004)</h3>
          <span className="card-subtitle">Server-side middleware security policies implemented in Phase 7.1</span>
        </div>

        <div className="table-responsive">
          <table className="clean-table">
            <thead>
              <tr>
                <th>Operation / Route Scope</th>
                <th>VIEWER</th>
                <th>PREPARER</th>
                <th>APPROVER</th>
                <th>ADMIN</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>Read Operational Data (GET)</strong>
                  <div className="cell-subtext">Dashboard, Invoices, Matrix, Reports, Tracking</div>
                </td>
                <td><span className="perm-tag allow">Allowed</span></td>
                <td><span className="perm-tag allow">Allowed</span></td>
                <td><span className="perm-tag allow">Allowed</span></td>
                <td><span className="perm-tag allow">Allowed</span></td>
              </tr>
              <tr>
                <td>
                  <strong>Draft Operational Records (POST/PUT)</strong>
                  <div className="cell-subtext">Create invoices, draft calculations, master items</div>
                </td>
                <td><span className="perm-tag deny">Forbidden</span></td>
                <td><span className="perm-tag allow">Allowed</span></td>
                <td><span className="perm-tag deny">Forbidden (4-Eyes)</span></td>
                <td><span className="perm-tag allow">Allowed</span></td>
              </tr>
              <tr>
                <td>
                  <strong>Approve Financial Calculations & Payouts</strong>
                  <div className="cell-subtext">Approve draft pool snapshots, record & reverse payouts</div>
                </td>
                <td><span className="perm-tag deny">Forbidden</span></td>
                <td><span className="perm-tag deny">Forbidden</span></td>
                <td><span className="perm-tag allow">Allowed</span></td>
                <td><span className="perm-tag allow">Allowed</span></td>
              </tr>
              <tr>
                <td>
                  <strong>Publish Incentive Rules</strong>
                  <div className="cell-subtext">Finalize Option A incentive rule definitions</div>
                </td>
                <td><span className="perm-tag deny">Forbidden</span></td>
                <td><span className="perm-tag deny">Forbidden</span></td>
                <td><span className="perm-tag allow">Allowed</span></td>
                <td><span className="perm-tag allow">Allowed</span></td>
              </tr>
              <tr>
                <td>
                  <strong>Administrative Lifecycle Control</strong>
                  <div className="cell-subtext">Deactivate agents, delete matrix tiers, purge sessions</div>
                </td>
                <td><span className="perm-tag deny">Forbidden</span></td>
                <td><span className="perm-tag deny">Forbidden</span></td>
                <td><span className="perm-tag deny">Forbidden</span></td>
                <td><span className="perm-tag allow">Allowed</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default UserAccess;

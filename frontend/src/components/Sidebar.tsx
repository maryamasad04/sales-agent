import React from 'react';

interface SidebarProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  adminUser: {
    id?: string;
    email: string;
    firstName?: string;
    lastName?: string;
    role: string;
  } | null;
  onLogout: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  adminUser,
  onLogout,
}) => {
  return (
    <aside className="app-sidebar" aria-label="Main Navigation">
      {/* Sidebar Brand Header */}
      <div className="sidebar-brand">
        <div className="brand-logo-badge">
          <span className="brand-badge-text">SA</span>
        </div>
        <div className="brand-info">
          <h1 className="brand-title">SALES AGENT</h1>
          <span className="brand-subtext">COMMISSION ENGINE</span>
        </div>
      </div>

      {/* Navigation Modules */}
      <nav className="sidebar-nav" aria-label="Application Modules">
        <div className="sidebar-section-title">CORE PLATFORM</div>

        <button
          type="button"
          className={`sidebar-link ${activeTab === 'dashboard' ? 'active' : ''}`}
          onClick={() => onTabChange('dashboard')}
        >
          <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="7" height="7" />
            <rect x="14" y="3" width="7" height="7" />
            <rect x="14" y="14" width="7" height="7" />
            <rect x="3" y="14" width="7" height="7" />
          </svg>
          <span className="link-label">Dashboard</span>
        </button>

        <button
          type="button"
          className={`sidebar-link ${activeTab === 'agents' ? 'active' : ''}`}
          onClick={() => onTabChange('agents')}
        >
          <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
          <span className="link-label">Sales Agent Master</span>
        </button>

        <button
          type="button"
          className={`sidebar-link ${activeTab === 'teams' ? 'active' : ''}`}
          onClick={() => onTabChange('teams')}
        >
          <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
          <span className="link-label">Sales Team Master</span>
        </button>

        <button
          type="button"
          className={`sidebar-link ${activeTab === 'products' ? 'active' : ''}`}
          onClick={() => onTabChange('products')}
        >
          <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m7.5 4.27 9 5.15" />
            <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
            <path d="m3.3 7 8.7 5 8.7-5" />
            <path d="M12 22V12" />
          </svg>
          <span className="link-label">Product Master</span>
        </button>

        <button
          type="button"
          className={`sidebar-link ${activeTab === 'matrix' ? 'active' : ''}`}
          onClick={() => onTabChange('matrix')}
        >
          <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="19" y1="5" x2="5" y2="19" />
            <circle cx="6.5" cy="6.5" r="2.5" />
            <circle cx="17.5" cy="17.5" r="2.5" />
          </svg>
          <span className="link-label">Sales Commission Matrix</span>
        </button>

        <button
          type="button"
          className={`sidebar-link ${activeTab === 'targets' ? 'active' : ''}`}
          onClick={() => onTabChange('targets')}
        >
          <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <circle cx="12" cy="12" r="6" />
            <circle cx="12" cy="12" r="2" />
          </svg>
          <span className="link-label">Sales Targets</span>
        </button>

        <button
          type="button"
          className={`sidebar-link ${activeTab === 'invoices' ? 'active' : ''}`}
          onClick={() => onTabChange('invoices')}
        >
          <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="16" y1="13" x2="8" y2="13" />
            <line x1="16" y1="17" x2="8" y2="17" />
            <polyline points="10 9 9 9 8 9" />
          </svg>
          <span className="link-label">Sales Invoices</span>
        </button>

        <button
          type="button"
          className={`sidebar-link ${activeTab === 'tracking' ? 'active' : ''}`}
          onClick={() => onTabChange('tracking')}
          data-testid="nav-tab-tracking"
        >
          <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
          </svg>
          <span className="link-label">Sales Tracking</span>
        </button>

        <button
          type="button"
          className={`sidebar-link ${activeTab === 'agent-report' ? 'active' : ''}`}
          onClick={() => onTabChange('agent-report')}
          data-testid="nav-tab-agent-report"
        >
          <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="12" y1="18" x2="12" y2="12" />
            <line x1="9" y1="18" x2="9" y2="15" />
            <line x1="15" y1="18" x2="15" y2="9" />
          </svg>
          <span className="link-label">Sales Agent Report</span>
        </button>

        <button
          type="button"
          className={`sidebar-link ${activeTab === 'manager-dashboard' ? 'active' : ''}`}
          onClick={() => onTabChange('manager-dashboard')}
          data-testid="nav-tab-manager-dashboard"
        >
          <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 3v18h18" />
            <path d="m19 9-5 5-4-4-3 3" />
          </svg>
          <span className="link-label">Sales Manager Dashboard</span>
        </button>

        <button
          type="button"
          className={`sidebar-link ${activeTab === 'user-access' ? 'active' : ''}`}
          onClick={() => onTabChange('user-access')}
        >
          <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
          <span className="link-label">User & Access Management</span>
        </button>

        <div className="sidebar-section-title" style={{ marginTop: '1.25rem' }}>
          ENGINE & FINANCIAL LEDGER
        </div>

        <button
          type="button"
          className={`sidebar-link ${activeTab === 'sales' ? 'active' : ''}`}
          onClick={() => onTabChange('sales')}
        >
          <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <path d="m10 15 5-3-5-3v6Z" />
          </svg>
          <span className="link-label">Sales & Attribution</span>
        </button>

        <button
          type="button"
          className={`sidebar-link ${activeTab === 'rules' ? 'active' : ''}`}
          onClick={() => onTabChange('rules')}
        >
          <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 2v20" />
            <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
          </svg>
          <span className="link-label">Incentive Rules</span>
        </button>

        <button
          type="button"
          className={`sidebar-link ${activeTab === 'calculations' ? 'active' : ''}`}
          onClick={() => onTabChange('calculations')}
        >
          <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect width="16" height="20" x="4" y="2" rx="2" />
            <line x1="8" y1="6" x2="16" y2="6" />
            <line x1="16" y1="14" x2="16" y2="18" />
            <path d="M16 10h.01" />
            <path d="M12 10h.01" />
            <path d="M8 10h.01" />
            <path d="M12 14h.01" />
            <path d="M8 14h.01" />
            <path d="M12 18h.01" />
            <path d="M8 18h.01" />
          </svg>
          <span className="link-label">Calculations & Approvals</span>
        </button>

        <button
          type="button"
          className={`sidebar-link ${activeTab === 'payouts' ? 'active' : ''}`}
          onClick={() => onTabChange('payouts')}
        >
          <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect width="20" height="14" x="2" y="5" rx="2" />
            <line x1="2" y1="10" x2="22" y2="10" />
          </svg>
          <span className="link-label">Payouts Ledger</span>
        </button>

        <button
          type="button"
          className={`sidebar-link ${activeTab === 'audit' ? 'active' : ''}`}
          onClick={() => onTabChange('audit')}
        >
          <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          </svg>
          <span className="link-label">Audit Trail</span>
        </button>

      </nav>

      {/* User Session Pill in Sidebar Footer */}
      {adminUser && (
        <div className="sidebar-footer-user">
          <div className="user-avatar-initials">
            {adminUser.firstName?.[0] || 'A'}
          </div>
          <div className="user-text-info">
            <span className="user-role-badge">{adminUser.role}</span>
            <span className="user-email-truncate" title={adminUser.email}>
              {adminUser.email}
            </span>
          </div>
          <button
            type="button"
            className="sidebar-logout-icon-btn"
            onClick={onLogout}
            title="Sign Out"
            aria-label="Sign Out"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </button>
        </div>
      )}
    </aside>
  );
};

export default Sidebar;

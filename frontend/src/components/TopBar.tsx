import React from 'react';

interface TopBarProps {
  activeTab: string;
  adminUser: {
    id?: string;
    email: string;
    firstName?: string;
    lastName?: string;
    role: string;
  } | null;
  onLogout: () => void;
}

const TAB_TITLES: Record<string, { title: string; category: string }> = {
  dashboard: { title: 'Executive Sales Dashboard', category: 'Operational Performance & KPIs' },
  agents: { title: 'Sales Agent Master', category: 'Agent Management & Profiles' },
  teams: { title: 'Sales Team Master', category: 'Team Hierarchy & Allocations' },
  products: { title: 'Product Master', category: 'Catalog & Unit Pricing' },
  matrix: { title: 'Sales Commission Matrix', category: 'Tier Slabs & Percentage Rules' },
  targets: { title: 'Sales Targets', category: 'Monthly Quotas & Goals' },
  invoices: { title: 'Sales Invoices', category: 'Billing & Commission Basis (DEC-001)' },
  tracking: { title: 'Sales Tracking', category: 'Real-Time Attributions & Matrix Matching' },
  'agent-report': { title: 'Sales Agent Performance Report', category: 'Detailed Performance Ledger' },
  'manager-dashboard': { title: 'Sales Manager Dashboard', category: 'Executive KPI Overview' },
  'user-access': { title: 'User & Access Management', category: 'Role-Based Access Control (DEC-004)' },
  sales: { title: 'Sales & Attribution', category: 'Referral Codes & Attribution Matching' },
  rules: { title: 'Incentive Rules', category: 'Formula Governance (Option A / DEC-002)' },
  calculations: { title: 'Calculations & Approvals', category: 'Proportional Pool Allocation (DEC-003)' },
  payouts: { title: 'Payouts Ledger', category: 'Settlement & Disbursal Records' },
  audit: { title: 'System Audit Trail', category: 'Immutable Compliance Logging' },
};

export const TopBar: React.FC<TopBarProps> = ({ activeTab, adminUser, onLogout }) => {
  const currentTabInfo = TAB_TITLES[activeTab] || {
    title: 'SALES AGENT',
    category: 'Enterprise Sales & Commission Management',
  };

  const [currentDate, setCurrentDate] = React.useState<string>(() => {
    return new Date().toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  });

  React.useEffect(() => {
    const updateDate = () => {
      setCurrentDate(
        new Date().toLocaleDateString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })
      );
    };
    const interval = setInterval(updateDate, 60000);
    return () => clearInterval(interval);
  }, []);

  return (
    <header className="app-topbar" aria-label="Top Navigation Bar">
      <div className="topbar-left">
        <h2 className="topbar-page-title">{currentTabInfo.title}</h2>
        <span className="topbar-page-subtitle">{currentTabInfo.category}</span>
      </div>

      <div className="topbar-right">
        {/* Dynamic Date Display */}
        <div className="topbar-date-badge" title="Current System Date" data-testid="topbar-date-badge">
          <svg className="calendar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
          <span data-testid="topbar-dynamic-date">{currentDate}</span>
        </div>

        {/* User Profile Container */}
        <div className="auth-header-container" data-testid="auth-header-container">
          {adminUser && (
            <div className="auth-user-badge" data-testid="auth-user-badge">
              <span className="auth-role-tag" data-testid="auth-role-tag">{adminUser.role}</span>
              <span className="auth-user-email" data-testid="auth-user-email">{adminUser.email}</span>
              <button
                type="button"
                className="auth-btn-secondary"
                data-testid="logout-btn"
                onClick={onLogout}
              >
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default TopBar;

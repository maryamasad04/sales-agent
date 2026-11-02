import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';
import App from './App';

describe('App Shell', () => {
  beforeEach(() => {
    sessionStorage.setItem('sa_session_token', 'test-session-jwt-123');
    sessionStorage.setItem('sa_admin_user', JSON.stringify({
      id: 'admin-uuid-001',
      email: 'admin@salesagent.com',
      firstName: 'Super',
      lastName: 'Admin',
      role: 'ADMIN',
      status: 'ACTIVE',
    }));
    vi.stubGlobal('fetch', vi.fn().mockImplementation(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({
          status: 'ok',
          app: 'SALES AGENT',
          version: '1.0.0',
          items: [],
        }),
      })
    ));
  });

  it('renders the product name SALES AGENT in title and brand bar and confirms absence of Platform Overview', async () => {
    render(<App />);

    expect(screen.getByText('SALES AGENT', { selector: '.brand-title' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/SALES AGENT/i);
    expect(screen.queryByText('Platform Overview')).not.toBeInTheDocument();
    expect(screen.queryByText('Clean Foundation')).not.toBeInTheDocument();
  });

  it('renders the Executive Sales Dashboard as default authenticated landing tab', async () => {
    render(<App />);

    expect(screen.getByTestId('dashboard-section')).toBeInTheDocument();
    expect(screen.getByText('Executive Sales Dashboard')).toBeInTheDocument();
    expect(screen.queryByText('Clean Foundation')).not.toBeInTheDocument();
  });

  it('displays the dynamic topbar date, theme-consistent role badge, and verifies removal of Foundation Ready badge', async () => {
    render(<App />);

    // Verify Foundation Ready badge is completely removed
    expect(screen.queryByTestId('status-badge')).not.toBeInTheDocument();
    expect(screen.queryByText('Foundation Ready')).not.toBeInTheDocument();

    // Verify dynamic runtime date
    const expectedDate = new Date().toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const dateElement = screen.getByTestId('topbar-dynamic-date');
    expect(dateElement).toBeInTheDocument();
    expect(dateElement).toHaveTextContent(expectedDate);

    // Verify theme-consistent ADMIN role tag
    const roleTag = screen.getByTestId('auth-role-tag');
    expect(roleTag).toBeInTheDocument();
    expect(roleTag).toHaveTextContent('ADMIN');
    expect(roleTag).toHaveClass('auth-role-tag');
  });

  it('renders the Commission Matrix navigation tab and switches to the matrix view with dynamic contextual status', async () => {
    render(<App />);

    const matrixTabBtn = screen.getByRole('button', { name: /Commission Matrix/i });
    expect(matrixTabBtn).toBeInTheDocument();

    fireEvent.click(matrixTabBtn);

    await waitFor(() => {
      expect(screen.getByTestId('commission-matrix-section')).toBeInTheDocument();
      expect(screen.getByTestId('matrix-status-banner')).toBeInTheDocument();
      expect(screen.queryByText(/Documented Unresolved Configuration/i)).not.toBeInTheDocument();
      expect(screen.getByText(/Configured Commission Slabs/i)).toBeInTheDocument();
      expect(screen.getByText(/Interactive Slab Lookup & Boundary Tester/i)).toBeInTheDocument();
    });
  });

  it('renders the Sales Invoices navigation tab and switches to the invoices view', async () => {
    render(<App />);

    const invoicesTabBtn = screen.getByRole('button', { name: /^Sales Invoices$/i });
    expect(invoicesTabBtn).toBeInTheDocument();

    fireEvent.click(invoicesTabBtn);

    await waitFor(() => {
      expect(screen.getByTestId('sales-invoices-section')).toBeInTheDocument();
      expect(screen.getByText(/Sales Invoice Workflow/i)).toBeInTheDocument();
      expect(screen.getByText(/Create Sales Invoice/i)).toBeInTheDocument();
      expect(screen.getByText(/Saved Sales Invoices/i)).toBeInTheDocument();
      expect(screen.getByText(/Invoice Line Items/i)).toBeInTheDocument();
      expect(screen.getByText(/Subtotal \(Before Tax\) — Commission Basis/i)).toBeInTheDocument();
    });
  });

  it('renders the Sales Tracking navigation tab and switches to the Sales Tracking view', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation((url: string) => {
      if (url.includes('/api/v1/tracking')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            reportingPeriod: {
              startDate: '2026-10-01',
              endDate: '2026-10-31',
              period: '2026-10',
              targetMatchingSupported: true,
              targetPeriod: '2026-10',
            },
            filterApplied: { agentId: null, teamId: null, status: null },
            summary: {
              totalSalesBeforeTax: '250000.00',
              totalInvoiceCount: 3,
              totalAgentsCount: 2,
              totalTargetAmount: '300000.00',
              totalAchievementPct: '83.33%',
              statusBreakdown: {
                ISSUED: { count: 1, sales: '100000.00' },
                PAID: { count: 2, sales: '150000.00' },
                CANCELLED: { count: 0, sales: '0.00' },
              },
            },
            agents: [
              {
                agentId: 'a1',
                agentCode: 'AGT-001',
                firstName: 'Vikram',
                lastName: 'Malhotra',
                fullName: 'Vikram Malhotra',
                email: 'vikram@example.com',
                team: { id: 't1', name: 'Alpha Sales' },
                invoiceCount: 2,
                totalSalesBeforeTax: '150000.00',
                target: {
                  configured: true,
                  targetAmount: '200000.00',
                  targetPeriod: '2026-10',
                  status: 'ACTIVE',
                  achievementAmount: '150000.00',
                  achievementPct: '75.00',
                  achievementPctFormatted: '75.00%',
                  remainingToTarget: '50000.00',
                  targetMatchingSupported: true,
                  note: null,
                },
                commissionMatrix: {
                  matched: true,
                  tier: {
                    id: 'tier1',
                    tierName: 'Tier 1',
                    minSales: '100000.00',
                    maxSales: '250000.00',
                    commissionRatePct: '10.00',
                    commissionRate: '0.1000',
                  },
                  commissionRatePct: '10.00',
                  commissionRate: '0.1000',
                },
                statusBreakdown: {
                  byStatus: {
                    ISSUED: { count: 1, sales: '100000.00' },
                    PAID: { count: 1, sales: '50000.00' },
                    CANCELLED: { count: 0, sales: '0.00' },
                  },
                },
              },
            ],
            statusPolicyNotice: 'Client Accounting Policy notice',
            documentation: {
              salesBasis: 'SalesInvoice.subtotalBeforeTax',
              targetMatchingRule: 'Monthly targets',
              commissionMatrixRule: 'Lookup service',
            },
          }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ status: 'ok', app: 'SALES AGENT', version: '1.0.0', items: [] }),
      });
    }));

    render(<App />);

    const trackingTabBtn = screen.getByRole('button', { name: /Sales Tracking/i });
    expect(trackingTabBtn).toBeInTheDocument();

    fireEvent.click(trackingTabBtn);

    await waitFor(() => {
      expect(screen.getByTestId('sales-tracking-section')).toBeInTheDocument();
      expect(screen.getByText(/Phase 4 — Sales Tracking/i)).toBeInTheDocument();
      expect(screen.getByText(/Authoritative Commission Basis/i)).toBeInTheDocument();
      expect(screen.getByText(/Vikram Malhotra/i)).toBeInTheDocument();
      expect(screen.getByText(/75.00%/i)).toBeInTheDocument();
      expect(screen.getByText(/Tier 1 \(10.00%\)/i)).toBeInTheDocument();
    });
  });

  it('renders the Sales Agent Report navigation tab and switches to the report view', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation((url: string) => {
      if (url.includes('/api/v1/agents')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            items: [
              {
                id: 'agent-123',
                agentCode: 'AGT-001',
                firstName: 'Alice',
                lastName: 'Smith',
                email: 'alice@example.com',
                team: { id: 'team-1', name: 'Alpha Sales' },
              },
            ],
          }),
        });
      }
      if (url.includes('/api/v1/reports/sales-agent')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            agent: {
              id: 'agent-123',
              agentCode: 'AGT-001',
              firstName: 'Alice',
              lastName: 'Smith',
              fullName: 'Alice Smith',
              email: 'alice@example.com',
              team: { id: 'team-1', name: 'Alpha Sales' },
            },
            period: {
              type: 'monthly',
              value: '2026-10',
              startDate: '2026-10-01',
              endDate: '2026-10-31',
            },
            filterStatus: 'ALL',
            performance: {
              salesBasis: 'SalesInvoice.subtotalBeforeTax',
              totalSalesBeforeTax: '180000.00',
              qualifyingInvoiceCount: 2,
              statusBreakdown: {
                ISSUED: { count: 1, sales: '60000.00' },
                PAID: { count: 1, sales: '120000.00' },
                CANCELLED: { count: 0, sales: '0.00' },
              },
            },
            target: {
              configured: true,
              targetAmount: '200000.00',
              targetPeriod: '2026-10',
              status: 'ACTIVE',
              achievementAmount: '180000.00',
              achievementPct: '90.00',
              achievementPctFormatted: '90.00%',
              remainingToTarget: '200000.00',
              targetMatchingSupported: true,
              note: null,
            },
            commission: {
              tierMatched: true,
              tier: {
                id: 'tier-1',
                tierName: 'Tier 1',
                minSales: '100000.00',
                maxSales: '200000.00',
                commissionRatePct: '10.00',
                commissionRate: '0.1000',
              },
              commissionRatePct: '10.00',
              commissionRate: '0.1000',
              commissionStatus: 'PENDING_POLICY_CONFIRMATION',
              calculatedCommissionAmount: null,
              provisionalCommissionAmount: '180000.00',
              explanation: 'Commission matrix slab Tier 1 matched at rate 10.00%.',
              unresolvedDecision: 'DEC-001 / Decision D1: Client Accounting Policy has not confirmed whether qualifying sales require PAID status.',
              teamPoolSeparationNotice: 'Individual agent commission from Commission Matrix is calculated separately from team incentive pool.',
            },
            invoices: [
              {
                id: 'inv-1',
                invoiceNumber: 'INV-202610-1001',
                invoiceDate: '2026-10-10T00:00:00.000Z',
                customerName: 'Acme Corp',
                subtotalBeforeTax: '120000.00',
                taxTotal: '21600.00',
                grandTotal: '141600.00',
                status: 'PAID',
              },
            ],
            policyNotes: {
              salesBasisNote: 'Sales aggregation strictly uses SalesInvoice.subtotalBeforeTax.',
              targetMatchingRule: 'Targets are configured by calendar month.',
              decisionD1Notice: 'Client Accounting Policy has not confirmed whether qualifying sales require PAID status.',
              teamPoolSeparation: 'Individual agent commission is calculated independently from team incentive pool.',
            },
          }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ status: 'ok', app: 'SALES AGENT', version: '1.0.0', items: [] }),
      });
    }));

    render(<App />);

    const reportTabBtn = screen.getByTestId('nav-tab-agent-report');
    expect(reportTabBtn).toBeInTheDocument();

    fireEvent.click(reportTabBtn);

    await waitFor(() => {
      expect(screen.getByTestId('sales-agent-report-section')).toBeInTheDocument();
      expect(screen.getByText(/Phase 5 — Sales Agent Report/i)).toBeInTheDocument();
      expect(screen.getByTestId('agent-report-controls')).toBeInTheDocument();
    });

    // Select agent
    const select = screen.getByTestId('report-agent-select');
    fireEvent.change(select, { target: { value: 'agent-123' } });

    // Generate report
    const generateBtn = screen.getByTestId('generate-report-btn');
    fireEvent.click(generateBtn);

    await waitFor(() => {
      expect(screen.getByTestId('report-content-wrapper')).toBeInTheDocument();
      expect(screen.getByTestId('agent-report-header')).toHaveTextContent(/Alice Smith/i);
      expect(screen.getByTestId('agent-report-header')).toHaveTextContent(/AGT-001/i);
      expect(screen.getByTestId('kpi-sales-before-tax')).toHaveTextContent('180000.00');
      expect(screen.getByTestId('kpi-invoice-count')).toHaveTextContent('2');
      expect(screen.getByTestId('kpi-target-achievement')).toHaveTextContent('90.00%');
      expect(screen.getByTestId('kpi-commission')).toHaveTextContent(/Pending Policy/i);
      expect(screen.getByTestId('unresolved-decision-alert')).toHaveTextContent(/Decision D1/i);
      expect(screen.getByTestId('report-invoices-card')).toHaveTextContent('INV-202610-1001');
      expect(screen.getByTestId('report-specifications-card')).toHaveTextContent(/SalesInvoice\.subtotalBeforeTax/i);
    });
  });

  it('renders the Sales Manager Dashboard navigation tab and displays dashboard metrics, tables, and charts', async () => {
    const mockDashboardData = {
      reportMetadata: {
        generatedAt: '2026-10-30T10:00:00.000Z',
        dashboardType: 'SALES_MANAGER_DASHBOARD',
        reportingPeriod: {
          startDate: '2026-10-01',
          endDate: '2026-10-31',
          period: '2026-10',
          targetMatchingSupported: true,
          targetPeriod: '2026-10',
        },
        filterApplied: {
          teamId: null,
          teamName: null,
          teamLeadId: null,
          teamLeadName: null,
          agentId: null,
          agentName: null,
          status: null,
        },
      },
      kpis: {
        totalSalesBeforeTax: '450000.00',
        salesBasis: 'SalesInvoice.subtotalBeforeTax',
        totalInvoiceCount: 6,
        qualifyingInvoiceCount: 6,
        statusBreakdown: {
          ISSUED: { count: 2, sales: '150000.00' },
          PAID: { count: 4, sales: '300000.00' },
          CANCELLED: { count: 0, sales: '0.00' },
        },
        targets: {
          configured: true,
          totalTargetAmount: '500000.00',
          achievementAmount: '450000.00',
          achievementPct: '90.00',
          achievementPctFormatted: '90.00%',
          remainingToTarget: '50000.00',
          targetMatchingSupported: true,
          note: null,
        },
        totalTeamsCount: 1,
        totalAgentsCount: 1,
        commission: {
          status: 'PENDING_POLICY_CONFIRMATION',
          policyNote: 'DEC-001: Individual commission calculation pending client confirmation.',
          teamPoolSeparationNotice: 'DEC-002: Individual commission isolated from team pool.',
        },
      },
      teamPerformance: [
        {
          teamId: 'team-alpha',
          teamName: 'Alpha Team',
          isIndependentGroup: false,
          teamLead: {
            id: 'lead-1',
            name: 'John Lead',
            code: 'TL-01',
          },
          agentCount: 2,
          totalSalesBeforeTax: '300000.00',
          invoiceCount: 4,
          target: {
            configured: true,
            targetAmount: '350000.00',
            achievementAmount: '300000.00',
            achievementPct: '85.71',
            achievementPctFormatted: '85.71%',
            remainingToTarget: '50000.00',
            targetMatchingSupported: true,
            status: 'ACTIVE',
            note: null,
          },
        },
      ],
      agentLeaderboard: [
        {
          rank: 1,
          agentId: 'agent-123',
          agentCode: 'AGT-001',
          fullName: 'Alice Smith',
          email: 'alice@example.com',
          team: { id: 'team-alpha', name: 'Alpha Team' },
          teamLead: { id: 'lead-1', name: 'John Lead' },
          totalSalesBeforeTax: '200000.00',
          invoiceCount: 3,
          target: {
            configured: true,
            targetAmount: '200000.00',
            achievementPct: '100.00',
            achievementPctFormatted: '100.00%',
            remainingToTarget: '0.00',
            targetMatchingSupported: true,
            note: null,
          },
          commission: {
            commissionStatus: 'PENDING_POLICY_CONFIRMATION',
            tierName: 'Tier 1',
            commissionRatePct: '10.00',
            calculatedCommissionAmount: null,
            provisionalCommissionAmount: '20000.00',
          },
        },
      ],
      charts: {
        teamSalesDistribution: [
          { teamId: 'team-alpha', teamName: 'Alpha Team', sales: '300000.00', percentage: '100.00' },
        ],
        topAgentsDistribution: [
          { agentId: 'agent-123', agentCode: 'AGT-001', fullName: 'Alice Smith', sales: '200000.00', target: '200000.00' },
        ],
        invoiceStatusDistribution: [
          { status: 'PAID', count: 4, sales: '300000.00', percentage: '66.67' },
          { status: 'ISSUED', count: 2, sales: '150000.00', percentage: '33.33' },
          { status: 'CANCELLED', count: 0, sales: '0.00', percentage: '0.00' },
        ],
        targetVsAchievement: {
          targetAmount: '500000.00',
          achievementAmount: '450000.00',
          achievementPct: '90.00',
        },
      },
      policyDisclaimers: {
        salesBasis: 'Financial metrics strictly use SalesInvoice.subtotalBeforeTax.',
        targetPolicy: 'Monthly targets match against period YYYY-MM.',
        commissionPolicy: 'DEC-001: Individual commission calculation pending client confirmation.',
        teamPoolSeparation: 'DEC-002: Individual commission isolated from team pool.',
      },
    };

    vi.stubGlobal('fetch', vi.fn().mockImplementation((url: string) => {
      if (url.includes('/api/v1/dashboard/sales-manager')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockDashboardData),
        });
      }
      if (url.includes('/api/v1/teams')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ items: [{ id: 'team-alpha', name: 'Alpha Team' }] }),
        });
      }
      if (url.includes('/api/v1/agents')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ items: [{ id: 'agent-123', agentCode: 'AGT-001', firstName: 'Alice', lastName: 'Smith' }] }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ status: 'ok', app: 'SALES AGENT', version: '1.0.0', items: [] }),
      });
    }));

    render(<App />);

    const dashTabBtn = screen.getByTestId('nav-tab-manager-dashboard');
    expect(dashTabBtn).toBeInTheDocument();

    fireEvent.click(dashTabBtn);

    await waitFor(() => {
      expect(screen.getByTestId('sales-manager-dashboard-section')).toBeInTheDocument();
      expect(screen.getByText(/Phase 6 — Sales Manager Dashboard/i)).toBeInTheDocument();
      expect(screen.getByTestId('dashboard-filter-panel')).toBeInTheDocument();
    });

    // Check KPIs
    await waitFor(() => {
      expect(screen.getByTestId('kpi-dash-sales')).toHaveTextContent('450000.00');
      expect(screen.getByTestId('kpi-dash-invoices')).toHaveTextContent('6');
      expect(screen.getByTestId('kpi-dash-targets')).toHaveTextContent('90.00%');
      expect(screen.getByTestId('kpi-dash-commission')).toHaveTextContent(/PENDING CONFIRMATION/i);
    });

    // Check Team Performance Table
    expect(screen.getByTestId('team-performance-table')).toBeInTheDocument();
    expect(screen.getAllByText('Alpha Team').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('John Lead').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('85.71%')).toBeInTheDocument();

    // Check Leaderboard Table
    expect(screen.getByTestId('agent-leaderboard-table')).toBeInTheDocument();
    expect(screen.getAllByText('Alice Smith').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/200000\.00/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('100.00%')).toBeInTheDocument();

    // Check Visualizations
    expect(screen.getByTestId('chart-team-sales')).toBeInTheDocument();
    expect(screen.getByTestId('chart-agent-sales')).toBeInTheDocument();
    expect(screen.getByTestId('chart-target-vs-achievement')).toBeInTheDocument();
    expect(screen.getByTestId('chart-status-distribution')).toBeInTheDocument();

    // Check Governance Notices
    expect(screen.getByTestId('dashboard-disclaimers')).toHaveTextContent(/DEC-001/i);
    expect(screen.getByTestId('dashboard-disclaimers')).toHaveTextContent(/DEC-002/i);
  });

  it('supports navigating from the agent leaderboard to the Sales Agent Report with preserved filters', async () => {
    const mockDashboardData = {
      reportMetadata: {
        generatedAt: '2026-10-30T10:00:00.000Z',
        dashboardType: 'SALES_MANAGER_DASHBOARD',
        reportingPeriod: {
          startDate: '2026-10-01',
          endDate: '2026-10-31',
          period: '2026-10',
          targetMatchingSupported: true,
          targetPeriod: '2026-10',
        },
        filterApplied: {
          teamId: null,
          teamName: null,
          teamLeadId: null,
          teamLeadName: null,
          agentId: null,
          agentName: null,
          status: null,
        },
      },
      kpis: {
        totalSalesBeforeTax: '200000.00',
        salesBasis: 'SalesInvoice.subtotalBeforeTax',
        totalInvoiceCount: 3,
        qualifyingInvoiceCount: 3,
        statusBreakdown: {
          ISSUED: { count: 1, sales: '50000.00' },
          PAID: { count: 2, sales: '150000.00' },
          CANCELLED: { count: 0, sales: '0.00' },
        },
        targets: {
          configured: true,
          totalTargetAmount: '200000.00',
          achievementAmount: '200000.00',
          achievementPct: '100.00',
          achievementPctFormatted: '100.00%',
          remainingToTarget: '0.00',
          targetMatchingSupported: true,
          note: null,
        },
        totalTeamsCount: 1,
        totalAgentsCount: 1,
        commission: {
          status: 'PENDING_POLICY_CONFIRMATION',
          policyNote: 'DEC-001',
          teamPoolSeparationNotice: 'DEC-002',
        },
      },
      teamPerformance: [],
      agentLeaderboard: [
        {
          rank: 1,
          agentId: 'agent-123',
          agentCode: 'AGT-001',
          fullName: 'Alice Smith',
          email: 'alice@example.com',
          team: { id: 'team-alpha', name: 'Alpha Team' },
          teamLead: { id: 'lead-1', name: 'John Lead' },
          totalSalesBeforeTax: '200000.00',
          invoiceCount: 3,
          target: {
            configured: true,
            targetAmount: '200000.00',
            achievementPct: '100.00',
            achievementPctFormatted: '100.00%',
            remainingToTarget: '0.00',
            targetMatchingSupported: true,
            note: null,
          },
          commission: {
            commissionStatus: 'PENDING_POLICY_CONFIRMATION',
            tierName: 'Tier 1',
            commissionRatePct: '10.00',
            calculatedCommissionAmount: null,
            provisionalCommissionAmount: '20000.00',
          },
        },
      ],
      charts: {
        teamSalesDistribution: [],
        topAgentsDistribution: [],
        invoiceStatusDistribution: [],
        targetVsAchievement: null,
      },
      policyDisclaimers: {
        salesBasis: 'Financial metrics strictly use SalesInvoice.subtotalBeforeTax.',
        targetPolicy: 'Monthly targets',
        commissionPolicy: 'DEC-001',
        teamPoolSeparation: 'DEC-002',
      },
    };

    vi.stubGlobal('fetch', vi.fn().mockImplementation((url: string) => {
      if (url.includes('/api/v1/dashboard/sales-manager')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockDashboardData),
        });
      }
      if (url.includes('/api/v1/agents')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            items: [{ id: 'agent-123', agentCode: 'AGT-001', firstName: 'Alice', lastName: 'Smith' }],
          }),
        });
      }
      if (url.includes('/api/v1/reports/sales-agent')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            agent: {
              id: 'agent-123',
              agentCode: 'AGT-001',
              firstName: 'Alice',
              lastName: 'Smith',
              fullName: 'Alice Smith',
              email: 'alice@example.com',
            },
            period: { type: 'monthly', value: '2026-10', startDate: '2026-10-01', endDate: '2026-10-31' },
            filterStatus: 'ALL',
            performance: {
              salesBasis: 'SalesInvoice.subtotalBeforeTax',
              totalSalesBeforeTax: '200000.00',
              qualifyingInvoiceCount: 3,
              statusBreakdown: { ISSUED: { count: 1, sales: '50000.00' }, PAID: { count: 2, sales: '150000.00' }, CANCELLED: { count: 0, sales: '0.00' } },
            },
            target: { configured: true, targetAmount: '200000.00', targetPeriod: '2026-10', status: 'ACTIVE', achievementAmount: '200000.00', achievementPct: '100.00', achievementPctFormatted: '100.00%', remainingToTarget: '0.00', targetMatchingSupported: true, note: null },
            commission: { tierMatched: true, tier: null, commissionRatePct: '10.00', commissionRate: '0.1000', commissionStatus: 'PENDING_POLICY_CONFIRMATION', calculatedCommissionAmount: null, provisionalCommissionAmount: '20000.00', explanation: 'Matched', unresolvedDecision: 'DEC-001', teamPoolSeparationNotice: 'DEC-002' },
            invoices: [],
            policyNotes: { salesBasisNote: 'Pre-tax', targetMatchingRule: 'Monthly', decisionD1Notice: 'DEC-001', teamPoolSeparation: 'DEC-002' },
          }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ status: 'ok', app: 'SALES AGENT', version: '1.0.0', items: [] }),
      });
    }));

    render(<App />);

    // Go to Manager Dashboard
    fireEvent.click(screen.getByTestId('nav-tab-manager-dashboard'));

    await waitFor(() => {
      expect(screen.getByText('Alice Smith')).toBeInTheDocument();
    });

    // Click "View Report" on agent row
    const viewReportBtn = screen.getByTestId('view-agent-report-agent-123');
    fireEvent.click(viewReportBtn);

    // Verify view transitioned to Sales Agent Report section and loads agent-123
    await waitFor(() => {
      expect(screen.getByTestId('sales-agent-report-section')).toBeInTheDocument();
      expect(screen.getByTestId('agent-report-header')).toHaveTextContent(/Alice Smith/i);
    });
  });

  describe('Phase 7.1 Frontend Authentication & Session Enforcement', () => {
    beforeEach(() => {
      sessionStorage.clear();
    });

    it('renders admin login controls in navbar when unauthenticated', async () => {
      render(<App />);

      expect(screen.getByTestId('auth-login-form')).toBeInTheDocument();
      expect(screen.getByTestId('login-email-input')).toBeInTheDocument();
      expect(screen.getByTestId('login-password-input')).toBeInTheDocument();
      expect(screen.getByTestId('login-submit-btn')).toHaveTextContent(/Sign In/i);
    });

    it('authenticates successfully and renders admin role badge and sign out button', async () => {
      vi.stubGlobal('fetch', vi.fn().mockImplementation((url: string) => {
        if (url.includes('/api/v1/auth/login')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve({
              token: 'test-session-jwt-123',
              admin: {
                id: 'admin-uuid-001',
                email: 'admin@salesagent.com',
                firstName: 'Super',
                lastName: 'Admin',
                role: 'ADMIN',
                status: 'ACTIVE',
              },
            }),
          });
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ status: 'ok', items: [] }),
        });
      }));

      render(<App />);

      fireEvent.change(screen.getByTestId('login-email-input'), { target: { value: 'admin@salesagent.com' } });
      fireEvent.change(screen.getByTestId('login-password-input'), { target: { value: 'Password123!' } });
      fireEvent.click(screen.getByTestId('login-submit-btn'));

      await waitFor(() => {
        expect(screen.getByTestId('auth-user-badge')).toBeInTheDocument();
        expect(screen.getByTestId('auth-role-tag')).toHaveTextContent('ADMIN');
        expect(screen.getByTestId('auth-user-email')).toHaveTextContent('admin@salesagent.com');
        expect(screen.getByTestId('logout-btn')).toBeInTheDocument();
      });

      expect(sessionStorage.getItem('sa_session_token')).toBe('test-session-jwt-123');
    });

    it('attaches Authorization Bearer header to protected business requests when authenticated', async () => {
      sessionStorage.setItem('sa_session_token', 'token-secured-xyz');
      sessionStorage.setItem('sa_admin_user', JSON.stringify({
        id: 'user-1',
        email: 'preparer@salesagent.com',
        role: 'PREPARER',
      }));

      let capturedHeaders: Headers | undefined;

      vi.stubGlobal('fetch', vi.fn().mockImplementation((url: string, init?: RequestInit) => {
        if (url.includes('/api/v1/commission-matrix')) {
          capturedHeaders = new Headers(init?.headers);
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve({
              items: [],
            }),
          });
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ status: 'ok', items: [] }),
        });
      }));

      render(<App />);

      fireEvent.click(screen.getByRole('button', { name: /Commission Matrix/i }));

      await waitFor(() => {
        expect(capturedHeaders).toBeDefined();
        expect(capturedHeaders?.get('Authorization')).toBe('Bearer token-secured-xyz');
      });
    });


    it('handles 401 Unauthorized by clearing session and displaying alert banner', async () => {
      sessionStorage.setItem('sa_session_token', 'expired-token');
      sessionStorage.setItem('sa_admin_user', JSON.stringify({
        id: 'user-1',
        email: 'viewer@salesagent.com',
        role: 'VIEWER',
      }));

      vi.stubGlobal('fetch', vi.fn().mockImplementation((url: string) => {
        if (url.includes('/api/v1/invoices')) {
          return Promise.resolve({
            ok: false,
            status: 401,
            json: () => Promise.resolve({ error: { code: 'UNAUTHENTICATED', message: 'Token expired' } }),
          });
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ status: 'ok', items: [] }),
        });
      }));

      render(<App />);

      fireEvent.click(screen.getByRole('button', { name: /^Sales Invoices$/i }));

      await waitFor(() => {
        expect(screen.getByTestId('auth-alert-banner')).toBeInTheDocument();
        expect(screen.getByText(/Your session has expired or is unauthorized/i)).toBeInTheDocument();
      });

      expect(sessionStorage.getItem('sa_session_token')).toBeNull();
    });

    it('handles 403 Forbidden by displaying forbidden alert banner', async () => {
      sessionStorage.setItem('sa_session_token', 'viewer-token');
      sessionStorage.setItem('sa_admin_user', JSON.stringify({
        id: 'viewer-1',
        email: 'viewer@salesagent.com',
        role: 'VIEWER',
      }));

      vi.stubGlobal('fetch', vi.fn().mockImplementation((url: string) => {
        if (url.includes('/api/v1/invoices')) {
          return Promise.resolve({
            ok: false,
            status: 403,
            json: () => Promise.resolve({ error: { code: 'FORBIDDEN', message: 'Read only access' } }),
          });
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ status: 'ok', items: [] }),
        });
      }));

      render(<App />);

      fireEvent.click(screen.getByRole('button', { name: /^Sales Invoices$/i }));

      await waitFor(() => {
        expect(screen.getByTestId('auth-alert-banner')).toBeInTheDocument();
        expect(screen.getByText(/Access Forbidden \(403\)/i)).toBeInTheDocument();
      });
    });

    it('allows signed-in user to sign out and clears session state', async () => {
      sessionStorage.setItem('sa_session_token', 'active-token');
      sessionStorage.setItem('sa_admin_user', JSON.stringify({
        id: 'admin-1',
        email: 'admin@salesagent.com',
        role: 'ADMIN',
      }));

      vi.stubGlobal('fetch', vi.fn().mockImplementation((url: string) => {
        if (url.includes('/api/v1/auth/logout')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve({ message: 'Successfully logged out.' }),
          });
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ status: 'ok', items: [] }),
        });
      }));

      render(<App />);

      expect(screen.getByTestId('auth-user-badge')).toBeInTheDocument();
      fireEvent.click(screen.getByTestId('logout-btn'));

      await waitFor(() => {
        expect(screen.getByTestId('auth-login-form')).toBeInTheDocument();
        expect(sessionStorage.getItem('sa_session_token')).toBeNull();
      });
    });
  });

  describe('Phase 7.2 UI Layout, Sidebar Modules & Executive Dashboard', () => {
    beforeEach(() => {
      sessionStorage.setItem('sa_session_token', 'test-session-jwt-123');
      sessionStorage.setItem('sa_admin_user', JSON.stringify({
        id: 'admin-uuid-001',
        email: 'admin@salesagent.com',
        firstName: 'Executive',
        lastName: 'Admin',
        role: 'ADMIN',
        status: 'ACTIVE',
      }));

      vi.stubGlobal('fetch', vi.fn().mockImplementation((url: string) => {
        if (url.includes('/api/v1/dashboard')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve({
              kpis: {
                totalSalesBeforeTax: '350000.00',
                totalInvoiceCount: 5,
                qualifyingInvoiceCount: 4,
                totalAgentsCount: 3,
                totalTeamsCount: 2,
                statusBreakdown: {
                  PAID: { count: 3, sales: '250000.00' },
                  ISSUED: { count: 1, sales: '100000.00' },
                  CANCELLED: { count: 1, sales: '0.00' },
                },
                targets: {
                  configured: true,
                  totalTargetAmount: '400000.00',
                  achievementAmount: '350000.00',
                  achievementPct: '87.50',
                  achievementPctFormatted: '87.50%',
                  remainingToTarget: '50000.00',
                  targetMatchingSupported: true,
                },
              },
              teamPerformance: [
                {
                  teamId: 'tm-1',
                  teamName: 'Enterprise Sales Alpha',
                  teamLead: { id: 'ag-1', name: 'Vikram Malhotra', code: 'AGT-001' },
                  agentCount: 3,
                  totalSalesBeforeTax: '350000.00',
                  invoiceCount: 5,
                  target: { achievementPctFormatted: '87.50%' },
                },
              ],
              agentLeaderboard: [
                {
                  rank: 1,
                  agentId: 'ag-1',
                  agentCode: 'AGT-001',
                  fullName: 'Vikram Malhotra',
                  email: 'vikram@example.com',
                  team: { id: 'tm-1', name: 'Enterprise Sales Alpha' },
                  totalSalesBeforeTax: '200000.00',
                  invoiceCount: 3,
                  target: { achievementPctFormatted: '100.00%' },
                },
              ],
            }),
          });
        }

        if (url.includes('/api/v1/invoices')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve({
              items: [
                {
                  id: 'inv-rec-1',
                  invoiceNumber: 'INV-2026-001',
                  invoiceDate: '2026-10-15',
                  customerName: 'Acme Global Corp',
                  subtotalBeforeTax: '150000.00',
                  grandTotal: '177000.00',
                  status: 'PAID',
                  agent: { firstName: 'Vikram', lastName: 'Malhotra', agentCode: 'AGT-001' },
                },
              ],
            }),
          });
        }

        if (url.includes('/api/v1/agents')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve({
              items: [
                {
                  id: 'ag-1',
                  agentCode: 'AGT-001',
                  firstName: 'Vikram',
                  lastName: 'Malhotra',
                  email: 'vikram@example.com',
                  phone: '+91 98765 43210',
                  referralCode: 'REF-VIKRAM',
                  status: 'ACTIVE',
                  createdAt: '2026-10-01',
                },
              ],
            }),
          });
        }

        if (url.includes('/api/v1/teams')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve({
              items: [
                {
                  id: 'tm-1',
                  name: 'Enterprise Sales Alpha',
                  description: 'Core North Territory Sales Team',
                  status: 'ACTIVE',
                  teamLead: { agentCode: 'AGT-001', firstName: 'Vikram', lastName: 'Malhotra' },
                  _count: { memberships: 3 },
                  createdAt: '2026-10-01',
                },
              ],
            }),
          });
        }

        if (url.includes('/api/v1/products')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve({
              items: [
                {
                  id: 'prd-1',
                  productCode: 'PRD-SAAS-01',
                  name: 'Enterprise Platform Subscription',
                  unitPrice: '25000.00',
                  currency: 'INR',
                  status: 'ACTIVE',
                  description: 'Annual corporate license',
                  createdAt: '2026-10-01',
                },
              ],
            }),
          });
        }

        if (url.includes('/api/v1/targets')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve({
              items: [
                {
                  id: 'tgt-1',
                  period: '2026-10',
                  targetAmount: '400000.00',
                  currency: 'INR',
                  status: 'ACTIVE',
                  teamId: 'tm-1',
                  team: { id: 'tm-1', name: 'Enterprise Sales Alpha' },
                  createdAt: '2026-10-01',
                },
              ],
            }),
          });
        }

        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ status: 'ok', items: [] }),
        });
      }));
    });

    it('renders the persistent left sidebar with all required modules', async () => {
      render(<App />);

      const sidebarNav = screen.getByRole('navigation', { name: /Application Modules/i });
      expect(within(sidebarNav).getByRole('button', { name: /^Dashboard$/i })).toBeInTheDocument();
      expect(within(sidebarNav).getByRole('button', { name: /Sales Agent Master/i })).toBeInTheDocument();
      expect(within(sidebarNav).getByRole('button', { name: /Sales Team Master/i })).toBeInTheDocument();
      expect(within(sidebarNav).getByRole('button', { name: /Product Master/i })).toBeInTheDocument();
      expect(within(sidebarNav).getByRole('button', { name: /Sales Commission Matrix/i })).toBeInTheDocument();
      expect(within(sidebarNav).getByRole('button', { name: /Sales Targets/i })).toBeInTheDocument();
      expect(within(sidebarNav).getByRole('button', { name: /Sales Invoices/i })).toBeInTheDocument();
      expect(within(sidebarNav).getByRole('button', { name: /Sales Tracking/i })).toBeInTheDocument();
      expect(within(sidebarNav).getByRole('button', { name: /Sales Agent Report/i })).toBeInTheDocument();
      expect(within(sidebarNav).getByRole('button', { name: /Sales Manager Dashboard/i })).toBeInTheDocument();
      expect(within(sidebarNav).getByRole('button', { name: /User & Access Management/i })).toBeInTheDocument();
    });

    it('opens Executive Dashboard and displays real calculated metrics from backend', async () => {
      render(<App />);

      fireEvent.click(screen.getByRole('button', { name: /^Dashboard$/i }));

      await waitFor(() => {
        expect(screen.getByTestId('executive-dashboard')).toBeInTheDocument();
      });
      expect(screen.getByText('Total Sales Before Tax')).toBeInTheDocument();
      expect(screen.getByText('Total Invoices')).toBeInTheDocument();
      expect(screen.getByText('Active Sales Agents')).toBeInTheDocument();
      expect(screen.getByText('Target Achievement')).toBeInTheDocument();
      await waitFor(() => {
        expect(screen.getAllByText('87.50%').length).toBeGreaterThan(0);
      });
      expect(screen.getAllByText('Enterprise Sales Alpha').length).toBeGreaterThan(0);
      expect(screen.getByText('Acme Global Corp')).toBeInTheDocument();
    });

    it('navigates to Sales Agent Master and displays agent records', async () => {
      render(<App />);

      fireEvent.click(screen.getByRole('button', { name: /Sales Agent Master/i }));

      await waitFor(() => {
        expect(screen.getByTestId('agent-master-section')).toBeInTheDocument();
        expect(screen.getByText('AGT-001')).toBeInTheDocument();
        expect(screen.getByText('Vikram Malhotra')).toBeInTheDocument();
        expect(screen.getByText('REF-VIKRAM')).toBeInTheDocument();
        expect(screen.getByText('+ Add New Agent')).toBeInTheDocument();
      });
    });

    it('verifies Referral Code is optional in Agent registration modal and other fields remain mandatory', async () => {
      render(<App />);

      fireEvent.click(screen.getByRole('button', { name: /Sales Agent Master/i }));

      await waitFor(() => {
        expect(screen.getByText('+ Add New Agent')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText('+ Add New Agent'));

      // Verify modal is open
      expect(screen.getByText('Register New Sales Agent')).toBeInTheDocument();

      // Verify mandatory fields have asterisk and required attribute
      expect(screen.getByText('Agent Code *')).toBeInTheDocument();
      expect(screen.getByLabelText(/Agent Code \*/i)).toBeRequired();

      expect(screen.getByText('First Name *')).toBeInTheDocument();
      expect(screen.getByLabelText(/First Name \*/i)).toBeRequired();

      expect(screen.getByText('Last Name *')).toBeInTheDocument();
      expect(screen.getByLabelText(/Last Name \*/i)).toBeRequired();

      expect(screen.getByText('Email Address *')).toBeInTheDocument();
      expect(screen.getByLabelText(/Email Address \*/i)).toBeRequired();

      // Verify Referral Code is optional: NO asterisk in label, NOT required
      expect(screen.getByText('Referral Code', { selector: 'label' })).toBeInTheDocument();
      expect(screen.queryByText(/Referral Code \*/i)).not.toBeInTheDocument();
      const referralInput = screen.getByLabelText(/^Referral Code$/i);
      expect(referralInput).not.toBeRequired();
    });

    it('navigates to Sales Team Master and displays team records', async () => {
      render(<App />);

      fireEvent.click(screen.getByRole('button', { name: /Sales Team Master/i }));

      await waitFor(() => {
        expect(screen.getByTestId('team-master-section')).toBeInTheDocument();
        expect(screen.getByText('Enterprise Sales Alpha')).toBeInTheDocument();
        expect(screen.getByText('Core North Territory Sales Team')).toBeInTheDocument();
        expect(screen.getByText('+ Add New Team')).toBeInTheDocument();
      });
    });

    it('navigates to Product Master and displays products catalog', async () => {
      render(<App />);

      fireEvent.click(screen.getByRole('button', { name: /Product Master/i }));

      await waitFor(() => {
        expect(screen.getByTestId('product-master-section')).toBeInTheDocument();
        expect(screen.getByText('PRD-SAAS-01')).toBeInTheDocument();
        expect(screen.getByText('Enterprise Platform Subscription')).toBeInTheDocument();
        expect(screen.getByText('+ Add New Product')).toBeInTheDocument();
      });
    });

    it('navigates to Sales Targets and displays target quotas', async () => {
      render(<App />);

      fireEvent.click(screen.getByRole('button', { name: /Sales Targets/i }));

      await waitFor(() => {
        expect(screen.getByTestId('target-master-section')).toBeInTheDocument();
        expect(screen.getByText('2026-10')).toBeInTheDocument();
        expect(screen.getByText('Team: Enterprise Sales Alpha')).toBeInTheDocument();
        expect(screen.getByText('+ Set Target Quota')).toBeInTheDocument();
      });
    });

    it('navigates to User & Access Management and displays DEC-004 permissions matrix', async () => {
      render(<App />);

      fireEvent.click(screen.getByRole('button', { name: /User & Access Management/i }));

      await waitFor(() => {
        const accessSection = screen.getByTestId('user-access-section');
        expect(accessSection).toBeInTheDocument();
        expect(screen.getByText(/Enforced Role Permissions Matrix \(DEC-004\)/i)).toBeInTheDocument();
        expect(within(accessSection).getByText('admin@salesagent.com')).toBeInTheDocument();
      });
    });

    it('displays readable error on unauthenticated login failure without bypassing auth', async () => {
      sessionStorage.clear();

      vi.stubGlobal('fetch', vi.fn().mockImplementation((url: string) => {
        if (url.includes('/api/v1/auth/login')) {
          return Promise.resolve({
            ok: false,
            status: 401,
            json: () => Promise.resolve({
              error: {
                code: 'UNAUTHENTICATED',
                message: 'Invalid email or password credentials.',
              },
            }),
          });
        }
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ status: 'ok' }) });
      }));

      render(<App />);

      expect(screen.getByTestId('login-portal')).toBeInTheDocument();
      fireEvent.change(screen.getByTestId('login-email-input'), { target: { value: 'admin@salesagent.com' } });
      fireEvent.change(screen.getByTestId('login-password-input'), { target: { value: 'WrongPass!' } });
      fireEvent.click(screen.getByTestId('login-submit-btn'));

      await waitFor(() => {
        expect(screen.getByTestId('login-error-text')).toBeInTheDocument();
        expect(screen.getByText(/Invalid email or password credentials/i)).toBeInTheDocument();
      });
    });
  });

  describe('Audited Modules UI Consistency & Governance Verification', () => {
    it('ensures enabled form fields are editable, not disabled, and accessible', async () => {
      vi.stubGlobal('fetch', vi.fn().mockImplementation((url: string) => {
        if (url.includes('/api/v1/tracking')) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({
              reportingPeriod: { startDate: '2026-10-01', endDate: '2026-10-31', period: '2026-10', targetMatchingSupported: true, targetPeriod: '2026-10' },
              filterApplied: { agentId: null, teamId: null, status: null },
              summary: {
                totalSalesBeforeTax: '100000.00',
                totalInvoiceCount: 1,
                totalAgentsCount: 1,
                totalTargetAmount: '150000.00',
                totalAchievementPct: '66.67%',
                statusBreakdown: { ISSUED: { count: 0, sales: '0.00' }, PAID: { count: 1, sales: '100000.00' }, CANCELLED: { count: 0, sales: '0.00' } },
              },
              agents: [],
              documentation: { salesBasis: 'SalesInvoice.subtotalBeforeTax', targetMatchingRule: 'Monthly targets', commissionMatrixRule: 'Lookup' },
            }),
          });
        }
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ status: 'ok', app: 'SALES AGENT', version: '1.0.0', items: [] }),
        });
      }));

      render(<App />);

      const trackingTabBtn = screen.getByRole('button', { name: /Sales Tracking/i });
      fireEvent.click(trackingTabBtn);

      await waitFor(() => {
        expect(screen.getByTestId('sales-tracking-section')).toBeInTheDocument();
      });

      // Verify Month input is enabled and editable
      const monthInput = screen.getByPlaceholderText('2026-10') as HTMLInputElement;
      expect(monthInput).toBeInTheDocument();
      expect(monthInput).toBeEnabled();
      expect(monthInput).not.toBeDisabled();
      expect(monthInput).toHaveClass('form-input');

      // Verify selects are enabled
      const selects = screen.getAllByRole('combobox');
      expect(selects.length).toBeGreaterThan(0);
      selects.forEach((select) => {
        expect(select).toBeEnabled();
      });
    });

    it('preserves provisional commission status without converting to approved or zero in Sales Agent Report', async () => {
      vi.stubGlobal('fetch', vi.fn().mockImplementation((url: string) => {
        if (url.includes('/api/v1/agents')) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({
              items: [
                { id: 'agt-1', agentCode: 'AGT-001', firstName: 'Priya', lastName: 'Sharma', email: 'priya@example.com' },
              ],
            }),
          });
        }
        if (url.includes('/api/v1/reports/sales-agent')) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({
              agent: { id: 'agt-1', agentCode: 'AGT-001', firstName: 'Priya', lastName: 'Sharma', fullName: 'Priya Sharma', email: 'priya@example.com' },
              period: { type: 'monthly', value: '2026-10', startDate: '2026-10-01', endDate: '2026-10-31' },
              filterStatus: 'ALL',
              performance: {
                salesBasis: 'SalesInvoice.subtotalBeforeTax',
                totalSalesBeforeTax: '250000.00',
                qualifyingInvoiceCount: 3,
                statusBreakdown: {
                  ISSUED: { count: 2, sales: '150000.00' },
                  PAID: { count: 1, sales: '100000.00' },
                  CANCELLED: { count: 0, sales: '0.00' },
                },
              },
              target: {
                configured: true,
                targetAmount: '300000.00',
                targetPeriod: '2026-10',
                status: 'ACTIVE',
                achievementAmount: '250000.00',
                achievementPct: '83.33',
                achievementPctFormatted: '83.33%',
                remainingToTarget: '50000.00',
                targetMatchingSupported: true,
                note: null,
              },
              commission: {
                tierMatched: true,
                tier: { id: 't2', tierName: 'Tier 2', minSales: '200000.00', maxSales: '400000.00', commissionRatePct: '12.00', commissionRate: '0.1200' },
                commissionRatePct: '12.00',
                commissionRate: '0.1200',
                commissionStatus: 'PENDING_POLICY_CONFIRMATION',
                calculatedCommissionAmount: null,
                provisionalCommissionAmount: '30000.00',
                explanation: 'Provisional calculation under pending policy.',
                unresolvedDecision: 'DEC-001 / Decision D1: Client Accounting Policy has not confirmed whether qualifying sales require PAID status.',
                teamPoolSeparationNotice: 'Separate from team pool.',
              },
              invoices: [],
              policyNotes: {
                salesBasisNote: 'Strict subtotalBeforeTax.',
                targetMatchingRule: 'Monthly targets.',
                decisionD1Notice: 'Pending policy.',
                teamPoolSeparation: 'Separate.',
              },
            }),
          });
        }
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ status: 'ok', app: 'SALES AGENT', version: '1.0.0', items: [] }),
        });
      }));

      render(<App />);

      const reportTabBtn = screen.getByRole('button', { name: /Sales Agent Report/i });
      fireEvent.click(reportTabBtn);

      await waitFor(() => {
        expect(screen.getByTestId('sales-agent-report-section')).toBeInTheDocument();
      });

      // Verify select is populated and select agent
      await waitFor(() => {
        expect(screen.getByTestId('report-agent-select')).toBeInTheDocument();
      });

      fireEvent.change(screen.getByTestId('report-agent-select'), { target: { value: 'agt-1' } });
      fireEvent.click(screen.getByTestId('generate-report-btn'));

      await waitFor(() => {
        expect(screen.getByTestId('report-content-wrapper')).toBeInTheDocument();
        // Verify Pending Policy and Provisional amount are rendered accurately without zeroing
        expect(screen.getByText('Pending Policy')).toBeInTheDocument();
        expect(screen.getByText(/Provisional: ₹30000.00/i)).toBeInTheDocument();
        expect(screen.getByTestId('unresolved-decision-alert')).toBeInTheDocument();
      });
    });
  });

  describe('Workstream A: Rebuilt Login Screen Layout & Accessibility Verification', () => {
    beforeEach(() => {
      sessionStorage.clear();
    });

    it('renders the vertically stacked login form with accessible labels, full-width button, and security notice', () => {
      render(<App />);

      // Form container
      const form = screen.getByTestId('auth-login-form');
      expect(form).toBeInTheDocument();

      // Accessible labels and inputs
      const emailInput = screen.getByTestId('login-email-input');
      const passwordInput = screen.getByTestId('login-password-input');
      const submitBtn = screen.getByTestId('login-submit-btn');

      expect(emailInput).toHaveAttribute('type', 'email');
      expect(emailInput).toHaveAttribute('id', 'login-email');
      expect(screen.getByLabelText(/Administrator Email/i)).toBe(emailInput);

      expect(passwordInput).toHaveAttribute('type', 'password');
      expect(passwordInput).toHaveAttribute('id', 'login-password');
      expect(screen.getByLabelText(/Password/i)).toBe(passwordInput);

      // Submit button positioned inside form with loading/text state
      expect(submitBtn).toBeInTheDocument();
      expect(submitBtn).toHaveTextContent(/Sign In/i);
      expect(submitBtn).toHaveAttribute('type', 'submit');

      // Security notice
      expect(screen.getByTestId('login-security-notice')).toHaveTextContent(
        /Protected by database-backed role authorization & session isolation/i
      );

      // Verify absence of outdated badges
      expect(screen.queryByTestId('status-badge')).not.toBeInTheDocument();
      expect(screen.queryByText('Foundation Ready')).not.toBeInTheDocument();
    });
  });

  describe('Workstream B: Configurable Commission Matrix Verification', () => {
    beforeEach(() => {
      sessionStorage.setItem('sa_session_token', 'test-session-jwt-123');
      sessionStorage.setItem('sa_admin_user', JSON.stringify({
        id: 'admin-uuid-001',
        email: 'admin@salesagent.com',
        role: 'ADMIN',
      }));
    });

    it('validates client-side boundary rules before submitting a new tier', async () => {
      vi.stubGlobal('fetch', vi.fn().mockImplementation((url: string) => {
        if (url.includes('/api/v1/commission-matrix')) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ items: [] }),
          });
        }
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ status: 'ok', items: [] }),
        });
      }));

      render(<App />);

      const matrixTabBtn = screen.getByRole('button', { name: /Commission Matrix/i });
      fireEvent.click(matrixTabBtn);

      await waitFor(() => {
        expect(screen.getByTestId('commission-matrix-section')).toBeInTheDocument();
      });

      // Attempt to submit invalid range: min (200000) >= max (100000)
      fireEvent.change(screen.getByTestId('matrix-min-sales-input'), { target: { value: '200000' } });
      fireEvent.change(screen.getByTestId('matrix-max-sales-input'), { target: { value: '100000' } });
      fireEvent.change(screen.getByTestId('matrix-rate-pct-input'), { target: { value: '10' } });
      fireEvent.click(screen.getByTestId('matrix-create-submit-btn'));

      expect(screen.getByTestId('matrix-error')).toHaveTextContent(
        /Maximum sales must be strictly greater than minimum sales/i
      );

      // Attempt to submit invalid rate > 100%
      fireEvent.change(screen.getByTestId('matrix-max-sales-input'), { target: { value: '300000' } });
      fireEvent.change(screen.getByTestId('matrix-rate-pct-input'), { target: { value: '115' } });
      fireEvent.click(screen.getByTestId('matrix-create-submit-btn'));

      expect(screen.getByTestId('matrix-error')).toHaveTextContent(
        /Commission rate percentage must be between 0.01% and 100.00%/i
      );
    });

    it('submits a new custom tier and refreshes the matrix list without permanent warning banner', async () => {
      let createdPayload: any = null;

      vi.stubGlobal('fetch', vi.fn().mockImplementation((url: string, init?: RequestInit) => {
        if (url.includes('/api/v1/commission-matrix') && init?.method === 'POST') {
          createdPayload = JSON.parse(init.body as string);
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({
              id: 'new-tier-uuid-1',
              tierName: createdPayload.tierName,
              minSales: createdPayload.minSales,
              maxSales: createdPayload.maxSales,
              commissionRatePct: createdPayload.commissionRatePct,
              commissionRate: '0.0800',
              status: 'ACTIVE',
            }),
          });
        }
        if (url.includes('/api/v1/commission-matrix/coverage')) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({
              tierCount: 1,
              activeTierCount: 1,
              lowestMinSales: '50000.00',
              highestMaxSales: '100000.00',
              hasGaps: false,
              uncoveredRanges: [],
              status: 'ACTIVE_CONTINUOUS',
              statusMessage: 'Active commission schedule is continuous.',
            }),
          });
        }
        if (url.includes('/api/v1/commission-matrix')) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({
              items: [
                {
                  id: 'tier-1',
                  tierName: 'Starter Tier',
                  minSales: '50000.00',
                  maxSales: '100000.00',
                  commissionRatePct: '8.00',
                  commissionRate: '0.0800',
                  status: 'ACTIVE',
                },
              ],
            }),
          });
        }
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ status: 'ok', items: [] }),
        });
      }));

      render(<App />);

      fireEvent.click(screen.getByRole('button', { name: /Commission Matrix/i }));

      await waitFor(() => {
        expect(screen.getByTestId('commission-matrix-section')).toBeInTheDocument();
        expect(screen.getByTestId('matrix-status-banner')).toBeInTheDocument();
        // Permanent warning banner must be gone
        expect(screen.queryByText(/Documented Unresolved Configuration/i)).not.toBeInTheDocument();
      });

      // Fill in and submit a custom tier (e.g. Starter Tier ₹50k-₹100k @ 8%)
      fireEvent.change(screen.getByTestId('matrix-tier-name-input'), { target: { value: 'Starter Tier' } });
      fireEvent.change(screen.getByTestId('matrix-min-sales-input'), { target: { value: '50000.00' } });
      fireEvent.change(screen.getByTestId('matrix-max-sales-input'), { target: { value: '100000.00' } });
      fireEvent.change(screen.getByTestId('matrix-rate-pct-input'), { target: { value: '8.00' } });
      fireEvent.click(screen.getByTestId('matrix-create-submit-btn'));

      await waitFor(() => {
        expect(createdPayload).toMatchObject({
          tierName: 'Starter Tier',
          minSales: '50000.00',
          maxSales: '100000.00',
          commissionRatePct: '8.00',
        });
        expect(screen.getByTestId('matrix-message')).toHaveTextContent(/Created commission tier 'Starter Tier'/i);
      });
    });

    it('confirms Platform Overview module is completely absent from the sidebar', () => {
      render(<App />);

      expect(screen.queryByRole('button', { name: /Platform Overview/i })).not.toBeInTheDocument();
      expect(screen.queryByText('Platform Overview')).not.toBeInTheDocument();
    });
  });

  describe('Sales Team Master: Team Retrieval & Creation Workflow', () => {
    beforeEach(() => {
      sessionStorage.setItem('sa_session_token', 'test-session-jwt-123');
      sessionStorage.setItem('sa_admin_user', JSON.stringify({
        id: 'admin-uuid-001',
        email: 'admin@salesagent.com',
        role: 'ADMIN',
      }));
    });

    it('renders created sales team retrieved from GET /api/v1/teams with team lead and member count', async () => {
      const mockTeams = [
        {
          id: 'team-1',
          name: 'Team Alpha',
          description: 'North region sales agents',
          status: 'ACTIVE',
          teamLeadId: 'lead-1',
          teamLead: {
            id: 'lead-1',
            agentCode: 'AGT-001',
            firstName: 'Vikram',
            lastName: 'Malhotra',
            email: 'vikram@salesagent.com',
          },
          memberships: [],
          _count: { memberships: 3 },
          createdAt: '2026-10-31T12:00:00.000Z',
        },
      ];

      vi.stubGlobal('fetch', vi.fn().mockImplementation((url: string) => {
        if (url.includes('/api/v1/teams')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve(mockTeams),
          });
        }
        if (url.includes('/api/v1/agents')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve({ items: [] }),
          });
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve({}),
        });
      }));

      render(<App />);

      fireEvent.click(screen.getByRole('button', { name: /Sales Team Master/i }));

      await waitFor(() => {
        expect(screen.getByTestId('team-master-section')).toBeInTheDocument();
        expect(screen.getByText('Team Alpha')).toBeInTheDocument();
        expect(screen.getByText('North region sales agents')).toBeInTheDocument();
        expect(screen.getByText('Vikram Malhotra')).toBeInTheDocument();
        expect(screen.getByText('AGT-001')).toBeInTheDocument();
        expect(screen.getByText('3 Agents')).toBeInTheDocument();
        expect(screen.getByText('ACTIVE')).toBeInTheDocument();
      });
    });

    it('displays "No sales teams found." when teams list is empty', async () => {
      vi.stubGlobal('fetch', vi.fn().mockImplementation((url: string) => {
        if (url.includes('/api/v1/teams')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve([]),
          });
        }
        if (url.includes('/api/v1/agents')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve({ items: [] }),
          });
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve({}),
        });
      }));

      render(<App />);

      fireEvent.click(screen.getByRole('button', { name: /Sales Team Master/i }));

      await waitFor(() => {
        expect(screen.getByTestId('team-master-section')).toBeInTheDocument();
        expect(screen.getByText('No sales teams found.')).toBeInTheDocument();
      });
    });
  });
});





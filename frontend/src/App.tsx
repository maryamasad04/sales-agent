import React, { useEffect, useState } from 'react';
import './App.css';
import { LoginScreen } from './components/LoginScreen';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { ExecutiveDashboard } from './components/ExecutiveDashboard';
import { AgentMaster } from './components/AgentMaster';
import { TeamMaster } from './components/TeamMaster';
import { ProductMaster } from './components/ProductMaster';
import { TargetMaster } from './components/TargetMaster';
import { UserAccess } from './components/UserAccess';

interface HealthResponse {
  status: string;
  app: string;
  version: string;
  timestamp?: string;
  uptime?: number;
}

interface InvoiceItemRow {
  productId: string;
  productName: string;
  quantity: string;
  unit: string;
  unitPrice: string;
  taxRatePct: string;
}

interface SavedInvoiceItem {
  id: string;
  productId: string | null;
  productName: string;
  quantity: string;
  unit: string;
  unitPrice: string;
  lineSubtotal: string;
  taxRatePct: string;
  taxAmount: string;
  lineTotal: string;
}

interface SavedInvoice {
  id: string;
  invoiceNumber: string;
  invoiceDate: string;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
  agentId: string;
  agent?: {
    id: string;
    agentCode: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  subtotalBeforeTax: string;
  taxTotal: string;
  grandTotal: string;
  currency: string;
  status: string;
  notes: string | null;
  itemCount: number;
  items: SavedInvoiceItem[];
  createdAt: string;
}

interface TrackingTargetInfo {
  configured: boolean;
  targetAmount: string | null;
  targetPeriod: string | null;
  status: string | null;
  achievementAmount: string;
  achievementPct: string | null;
  achievementPctFormatted: string | null;
  remainingToTarget: string | null;
  targetMatchingSupported: boolean;
  note: string | null;
}

interface TrackingCommissionMatrixInfo {
  matched: boolean;
  tier: {
    id: string;
    tierName: string | null;
    minSales: string;
    maxSales: string;
    commissionRatePct: string;
    commissionRate: string;
  } | null;
  commissionRatePct: string | null;
  commissionRate: string | null;
  unresolvedReason?: string;
}

interface TrackingAgentItem {
  agentId: string;
  agentCode: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  team: { id: string; name: string } | null;
  invoiceCount: number;
  totalSalesBeforeTax: string;
  target: TrackingTargetInfo;
  commissionMatrix: TrackingCommissionMatrixInfo;
  statusBreakdown: {
    byStatus: {
      ISSUED: { count: number; sales: string };
      PAID: { count: number; sales: string };
      CANCELLED: { count: number; sales: string };
    };
  };
}

interface TrackingSummary {
  totalSalesBeforeTax: string;
  totalInvoiceCount: number;
  totalAgentsCount: number;
  totalTargetAmount: string | null;
  totalAchievementPct: string | null;
  statusBreakdown: {
    ISSUED: { count: number; sales: string };
    PAID: { count: number; sales: string };
    CANCELLED: { count: number; sales: string };
  };
}

interface TrackingDataResponse {
  reportingPeriod: {
    startDate: string;
    endDate: string;
    period: string | null;
    targetMatchingSupported: boolean;
    targetPeriod: string | null;
  };
  filterApplied: {
    agentId: string | null;
    teamId: string | null;
    status: string | null;
  };
  summary: TrackingSummary;
  agents: TrackingAgentItem[];
  statusPolicyNotice: string;
  documentation: {
    salesBasis: string;
    targetMatchingRule: string;
    commissionMatrixRule: string;
  };
}

interface SalesAgentReportResponse {
  agent: {
    id: string;
    agentCode: string;
    firstName: string;
    lastName: string;
    fullName: string;
    email: string;
    team: { id: string; name: string } | null;
  };
  period: {
    type: 'monthly' | 'custom';
    value: string;
    startDate: string;
    endDate: string;
  };
  filterStatus: string;
  performance: {
    salesBasis: string;
    totalSalesBeforeTax: string;
    qualifyingInvoiceCount: number;
    statusBreakdown: {
      ISSUED: { count: number; sales: string };
      PAID: { count: number; sales: string };
      CANCELLED: { count: number; sales: string };
    };
  };
  target: {
    configured: boolean;
    targetAmount: string | null;
    targetPeriod: string | null;
    status: string | null;
    achievementAmount: string;
    achievementPct: string | null;
    achievementPctFormatted: string | null;
    remainingToTarget: string | null;
    targetMatchingSupported: boolean;
    note: string | null;
  };
  commission: {
    tierMatched: boolean;
    tier: {
      id: string;
      tierName: string | null;
      minSales: string;
      maxSales: string;
      commissionRatePct: string;
      commissionRate: string;
    } | null;
    commissionRatePct: string | null;
    commissionRate: string | null;
    commissionStatus?: 'CONFIRMED' | 'PENDING_POLICY_CONFIRMATION' | 'UNMATCHED_TIER';
    status?: 'CONFIRMED' | 'PENDING_POLICY_CONFIRMATION' | 'UNMATCHED_TIER';
    calculatedCommissionAmount?: string | null;
    commissionAmount?: string | null;
    provisionalCommissionAmount?: string | null;
    explanation: string;
    unresolvedDecision?: string | null;
    teamPoolSeparationNotice?: string;
    tierName?: string | null;
    tierRange?: { minSales: string; maxSales: string } | null;
  };
  invoices: Array<{
    id: string;
    invoiceNumber: string;
    invoiceDate: string;
    customerName: string;
    subtotalBeforeTax: string;
    taxTotal: string;
    grandTotal: string;
    status: string;
  }>;
  policyNotes?: {
    salesBasisNote?: string;
    targetMatchingRule?: string;
    decisionD1Notice?: string;
    teamPoolSeparation?: string;
  };
  policyDisclaimers?: {
    salesBasis?: string;
    targetPolicy?: string;
    commissionPolicy?: string;
    teamPoolSeparation?: string;
  };
}

interface SalesManagerDashboardResponse {
  reportMetadata: {
    generatedAt: string;
    dashboardType: string;
    reportingPeriod: {
      startDate: string;
      endDate: string;
      period: string | null;
      targetMatchingSupported: boolean;
      targetPeriod: string | null;
    };
    filterApplied: {
      teamId: string | null;
      teamName: string | null;
      teamLeadId: string | null;
      teamLeadName: string | null;
      agentId: string | null;
      agentName: string | null;
      status: string | null;
    };
  };
  kpis: {
    totalSalesBeforeTax: string;
    salesBasis: string;
    totalInvoiceCount: number;
    qualifyingInvoiceCount: number;
    statusBreakdown: {
      ISSUED: { count: number; sales: string };
      PAID: { count: number; sales: string };
      CANCELLED: { count: number; sales: string };
    };
    targets: {
      configured: boolean;
      totalTargetAmount: string | null;
      achievementAmount: string;
      achievementPct: string | null;
      achievementPctFormatted: string | null;
      remainingToTarget: string | null;
      targetMatchingSupported: boolean;
      note: string | null;
    };
    totalTeamsCount: number;
    totalAgentsCount: number;
    commission: {
      status: string;
      policyNote: string;
      teamPoolSeparationNotice: string;
    };
  };
  teamPerformance: Array<{
    teamId: string;
    teamName: string;
    isIndependentGroup?: boolean;
    teamLead: {
      id: string;
      name: string;
      code: string;
    } | null;
    agentCount: number;
    totalSalesBeforeTax: string;
    invoiceCount: number;
    target: {
      configured: boolean;
      targetAmount: string | null;
      achievementAmount: string;
      achievementPct: string | null;
      achievementPctFormatted: string | null;
      remainingToTarget: string | null;
      targetMatchingSupported: boolean;
      status: string | null;
      note: string | null;
    };
  }>;
  agentLeaderboard: Array<{
    rank: number;
    agentId: string;
    agentCode: string;
    fullName: string;
    email: string;
    team: { id: string; name: string } | null;
    teamLead: { id: string; name: string } | null;
    totalSalesBeforeTax: string;
    invoiceCount: number;
    target: {
      configured: boolean;
      targetAmount: string | null;
      achievementPct: string | null;
      achievementPctFormatted: string | null;
      remainingToTarget: string | null;
      targetMatchingSupported: boolean;
      note: string | null;
    };
    commission: {
      commissionStatus: string;
      tierName: string | null;
      commissionRatePct: string | null;
      calculatedCommissionAmount: string | null;
      provisionalCommissionAmount: string | null;
    };
  }>;
  charts: {
    teamSalesDistribution: Array<{
      teamId: string;
      teamName: string;
      sales: string;
      percentage: string;
    }>;
    topAgentsDistribution: Array<{
      agentId: string;
      agentCode: string;
      fullName: string;
      sales: string;
      target: string | null;
    }>;
    invoiceStatusDistribution: Array<{
      status: string;
      count: number;
      sales: string;
      percentage: string;
    }>;
    targetVsAchievement: {
      targetAmount: string;
      achievementAmount: string;
      achievementPct: string;
    } | null;
  };
  policyDisclaimers: {
    salesBasis: string;
    targetPolicy: string;
    commissionPolicy: string;
    teamPoolSeparation: string;
  };
}

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [health, setHealth] = useState<HealthResponse | null>(null);

  // Sales state
  const [sales, setSales] = useState<any[]>([]);
  const [pendingSales, setPendingSales] = useState<any[]>([]);
  const [resolveSaleId, setResolveSaleId] = useState<string>('');
  const [resolveAgentId, setResolveAgentId] = useState<string>('');
  const [resolveReason, setResolveReason] = useState<string>('');
  const [salesMessage, setSalesMessage] = useState<string>('');

  // Rules state
  const [rules, setRules] = useState<any[]>([]);
  const [ruleName, setRuleName] = useState<string>('ENTERPRISE_SALES_POOL');
  const [belowRate, setBelowRate] = useState<string>('0.1000');
  const [targetRate, setTargetRate] = useState<string>('0.2000');
  const [effectiveFrom, setEffectiveFrom] = useState<string>('2026-01-01');
  const [effectiveTo, setEffectiveTo] = useState<string>('2026-12-31');
  const [rulesMessage, setRulesMessage] = useState<string>('');

  // Calculations state
  const [calcTeamId, setCalcTeamId] = useState<string>('');
  const [calcPeriod, setCalcPeriod] = useState<string>('2026-10');
  const [calcPreview, setCalcPreview] = useState<any | null>(null);
  const [calcDraftId, setCalcDraftId] = useState<string>('');
  const [calcMessage, setCalcMessage] = useState<string>('');

  // Payouts state
  const [payoutAllocationId, setPayoutAllocationId] = useState<string>('');
  const [payoutAmount, setPayoutAmount] = useState<string>('10000.00');
  const [payoutPaidOn, setPayoutPaidOn] = useState<string>('2026-11-05');
  const [payoutRef, setPayoutRef] = useState<string>('NEFT-TRF-001');
  const [payoutBalanceInfo, setPayoutBalanceInfo] = useState<any | null>(null);
  const [payoutMessage, setPayoutMessage] = useState<string>('');

  // Audit state
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  // Commission Matrix state
  const [matrixTiers, setMatrixTiers] = useState<any[]>([]);
  const [matrixCoverage, setMatrixCoverage] = useState<any | null>(null);
  const [matrixLoading, setMatrixLoading] = useState<boolean>(false);
  const [matrixMessage, setMatrixMessage] = useState<string>('');
  const [matrixError, setMatrixError] = useState<string | null>(null);

  // Create tier form
  const [tierName, setTierName] = useState<string>('');
  const [minSales, setMinSales] = useState<string>('');
  const [maxSales, setMaxSales] = useState<string>('');
  const [commissionRatePct, setCommissionRatePct] = useState<string>('');

  // Edit tier form
  const [editingTierId, setEditingTierId] = useState<string | null>(null);
  const [editTierName, setEditTierName] = useState<string>('');
  const [editMinSales, setEditMinSales] = useState<string>('');
  const [editMaxSales, setEditMaxSales] = useState<string>('');
  const [editCommissionRatePct, setEditCommissionRatePct] = useState<string>('');

  // Rate lookup tool
  const [lookupSalesAmount, setLookupSalesAmount] = useState<string>('150000.00');
  const [lookupResult, setLookupResult] = useState<any | null>(null);
  const [lookupLoading, setLookupLoading] = useState<boolean>(false);

  // Invoices state
  const [invoices, setInvoices] = useState<SavedInvoice[]>([]);
  const [invoicesLoading, setInvoicesLoading] = useState<boolean>(false);
  const [invoicesMessage, setInvoicesMessage] = useState<string>('');
  const [invoicesError, setInvoicesError] = useState<string | null>(null);
  const [agentsList, setAgentsList] = useState<any[]>([]);
  const [productsList, setProductsList] = useState<any[]>([]);
  const [selectedInvoice, setSelectedInvoice] = useState<SavedInvoice | null>(null);

  // Create invoice form
  const [invNumber, setInvNumber] = useState<string>('');
  const [invDate, setInvDate] = useState<string>(new Date().toISOString().substring(0, 10));
  const [invCustomerName, setInvCustomerName] = useState<string>('');
  const [invCustomerEmail, setInvCustomerEmail] = useState<string>('');
  const [invCustomerPhone, setInvCustomerPhone] = useState<string>('');
  const [invAgentId, setInvAgentId] = useState<string>('');
  const [invNotes, setInvNotes] = useState<string>('');
  const [invItems, setInvItems] = useState<InvoiceItemRow[]>([
    { productId: '', productName: '', quantity: '1.00', unit: 'unit', unitPrice: '0.00', taxRatePct: '18.00' },
  ]);

  // Sales Tracking state
  const [trackingPeriod, setTrackingPeriod] = useState<string>('2026-10');
  const [trackingStartDate, setTrackingStartDate] = useState<string>('2026-10-01');
  const [trackingEndDate, setTrackingEndDate] = useState<string>('2026-10-31');
  const [trackingPeriodMode, setTrackingPeriodMode] = useState<'month' | 'custom'>('month');
  const [trackingAgentId, setTrackingAgentId] = useState<string>('');
  const [trackingTeamId, setTrackingTeamId] = useState<string>('');
  const [trackingStatus, setTrackingStatus] = useState<string>('');
  const [trackingData, setTrackingData] = useState<TrackingDataResponse | null>(null);
  const [trackingLoading, setTrackingLoading] = useState<boolean>(false);
  const [trackingError, setTrackingError] = useState<string | null>(null);
  const [trackingTeamsList, setTrackingTeamsList] = useState<any[]>([]);
  const [trackingAgentsList, setTrackingAgentsList] = useState<any[]>([]);

  // Sales Agent Report state
  const [reportAgentId, setReportAgentId] = useState<string>('');
  const [reportPeriod, setReportPeriod] = useState<string>('2026-10');
  const [reportPeriodMode, setReportPeriodMode] = useState<'month' | 'custom'>('month');
  const [reportStartDate, setReportStartDate] = useState<string>('2026-10-01');
  const [reportEndDate, setReportEndDate] = useState<string>('2026-10-31');
  const [reportStatus, setReportStatus] = useState<string>('');
  const [reportData, setReportData] = useState<SalesAgentReportResponse | null>(null);
  const [reportLoading, setReportLoading] = useState<boolean>(false);
  const [reportError, setReportError] = useState<string | null>(null);

  // Sales Manager Dashboard state
  const [dashPeriod, setDashPeriod] = useState<string>('2026-10');
  const [dashPeriodMode, setDashPeriodMode] = useState<'month' | 'custom'>('month');
  const [dashStartDate, setDashStartDate] = useState<string>('2026-10-01');
  const [dashEndDate, setDashEndDate] = useState<string>('2026-10-31');
  const [dashTeamId, setDashTeamId] = useState<string>('');
  const [dashTeamLeadId, setDashTeamLeadId] = useState<string>('');
  const [dashAgentId, setDashAgentId] = useState<string>('');
  const [dashStatus, setDashStatus] = useState<string>('');
  const [dashData, setDashData] = useState<SalesManagerDashboardResponse | null>(null);
  const [dashLoading, setDashLoading] = useState<boolean>(false);
  const [dashError, setDashError] = useState<string | null>(null);

  // Phase 7.1 Authentication & Session state
  const [sessionToken, setSessionToken] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem('sa_session_token');
    } catch {
      return null;
    }
  });
  const [adminUser, setAdminUser] = useState<{
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    role: string;
    status: string;
  } | null>(() => {
    try {
      const stored = sessionStorage.getItem('sa_admin_user');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [loginEmail, setLoginEmail] = useState<string>('admin@salesagent.com');
  const [loginPassword, setLoginPassword] = useState<string>('');
  const [loginLoading, setLoginLoading] = useState<boolean>(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [authAlert, setAuthAlert] = useState<{ type: 'warning' | 'error' | 'info'; message: string } | null>(null);

  // Authenticated safe API fetch helper (Phase 7.1)
  const apiFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const urlStr = typeof input === 'string' ? input : input.toString();
    const isSafeRelative = urlStr.startsWith('/') && !urlStr.startsWith('//');

    const headers = new Headers(init?.headers || {});
    if (isSafeRelative && sessionToken) {
      headers.set('Authorization', `Bearer ${sessionToken}`);
    }

    const response = await fetch(input, {
      ...init,
      headers,
    });

    if (response.status === 401 && !urlStr.includes('/api/v1/auth/login') && !urlStr.includes('/api/health')) {
      setSessionToken(null);
      setAdminUser(null);
      try {
        sessionStorage.removeItem('sa_session_token');
        sessionStorage.removeItem('sa_admin_user');
      } catch {
        // ignore
      }
      setAuthAlert({
        type: 'warning',
        message: 'Your session has expired or is unauthorized. Please sign in.',
      });
    } else if (response.status === 403) {
      setAuthAlert({
        type: 'error',
        message: 'Access Forbidden (403): Your administrator role lacks permission for this operation.',
      });
    }

    return response;
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError(null);
    try {
      const res = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error?.message || 'Authentication failed. Please verify credentials.');
        return;
      }
      const token = data.token;
      const admin = data.admin;
      setSessionToken(token);
      setAdminUser(admin);
      setActiveTab('dashboard');
      try {
        sessionStorage.setItem('sa_session_token', token);
        sessionStorage.setItem('sa_admin_user', JSON.stringify(admin));
      } catch {
        // ignore
      }
      setAuthAlert(null);
      setLoginPassword('');
    } catch (err: unknown) {
      setLoginError(err instanceof Error ? err.message : 'Login failed due to network error');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    if (sessionToken) {
      try {
        await fetch('/api/v1/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${sessionToken}` },
        });
      } catch {
        // ignore
      }
    }
    setSessionToken(null);
    setAdminUser(null);
    try {
      sessionStorage.removeItem('sa_session_token');
      sessionStorage.removeItem('sa_admin_user');
    } catch {
      // ignore
    }
    setAuthAlert({ type: 'info', message: 'Signed out successfully.' });
  };

  useEffect(() => {
    const fetchHealth = async () => {
      try {
        const response = await fetch('/api/health');
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data: HealthResponse = await response.json();
        setHealth(data);
      } catch (err: unknown) {
        console.warn('Backend health check unavailable:', err);
      }
    };

    fetchHealth();
  }, []);

  const fetchSalesData = async () => {
    try {
      const [salesRes, pendingRes] = await Promise.all([
        apiFetch('/api/v1/sales'),
        apiFetch('/api/v1/sales/pending-attribution'),
      ]);
      if (salesRes.ok) {
        const data = await salesRes.json();
        setSales(data.items || []);
      }
      if (pendingRes.ok) {
        const data = await pendingRes.json();
        setPendingSales(data.items || []);
      }
    } catch {
      // Ignored for offline test runner
    }
  };

  const handleResolveAttribution = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalesMessage('');
    try {
      const res = await apiFetch(`/api/v1/sales/${resolveSaleId}/attribution`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentId: resolveAgentId,
          reason: resolveReason,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSalesMessage(`Error: ${data.error?.message || 'Attribution failed'}`);
      } else {
        setSalesMessage(`Successfully attributed sale to ${data.currentAttribution?.agent?.firstName || resolveAgentId}!`);
        setResolveSaleId('');
        setResolveReason('');
        fetchSalesData();
      }
    } catch {
      setSalesMessage('Failed to submit attribution request');
    }
  };

  const fetchRulesData = async () => {
    try {
      const res = await apiFetch('/api/v1/incentive-rules');
      if (res.ok) {
        const data = await res.json();
        setRules(data.items || []);
      }
    } catch {
      // Ignored for offline test runner
    }
  };

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setRulesMessage('');
    try {
      const res = await apiFetch('/api/v1/incentive-rules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ruleName,
          belowTargetRate: belowRate,
          targetMetRate: targetRate,
          tierThresholdPct: '100.0000',
          effectiveFrom,
          effectiveTo: effectiveTo || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRulesMessage(`Error: ${data.error?.message || 'Creation failed'}`);
      } else {
        setRulesMessage(`Created rule '${data.ruleName}' version ${data.version} in DRAFT status!`);
        fetchRulesData();
      }
    } catch {
      setRulesMessage('Failed to create rule');
    }
  };

  const handlePublishRule = async (ruleId: string) => {
    try {
      const res = await apiFetch(`/api/v1/incentive-rules/${ruleId}/publish`, {
        method: 'POST',
      });
      const data = await res.json();
      if (res.ok) {
        setRulesMessage(`Rule version ${data.version} successfully PUBLISHED!`);
        fetchRulesData();
      } else {
        setRulesMessage(`Error: ${data.error?.message || 'Publish failed'}`);
      }
    } catch {
      setRulesMessage('Failed to publish rule');
    }
  };

  const handleRunPreview = async (e: React.FormEvent) => {
    e.preventDefault();
    setCalcMessage('');
    try {
      const res = await apiFetch('/api/v1/incentive-calculations/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teamId: calcTeamId, period: calcPeriod }),
      });
      const data = await res.json();
      if (res.ok) {
        setCalcPreview(data);
        setCalcMessage('Calculation preview generated successfully.');
      } else {
        setCalcMessage(`Error: ${data.error?.message || 'Preview calculation failed'}`);
      }
    } catch {
      setCalcMessage('Failed to generate calculation preview');
    }
  };

  const handleCreateDraftCalculation = async () => {
    try {
      const res = await apiFetch('/api/v1/incentive-calculations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teamId: calcTeamId, period: calcPeriod }),
      });
      const data = await res.json();
      if (res.ok) {
        setCalcDraftId(data.id);
        setCalcMessage(`Created calculation snapshot draft #${data.draftNumber} (ID: ${data.id})`);
      } else {
        setCalcMessage(`Error: ${data.error?.message || 'Creation failed'}`);
      }
    } catch {
      setCalcMessage('Failed to record calculation draft');
    }
  };

  const handleApproveCalculation = async (calcId: string) => {
    try {
      const res = await apiFetch(`/api/v1/incentive-calculations/${calcId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ignorePendingAttributions: true }),
      });
      const data = await res.json();
      if (res.ok) {
        setCalcMessage(`Calculation snapshot #${data.draftNumber} APPROVED! Record is now immutable.`);
        setCalcPreview(data);
      } else {
        setCalcMessage(`Error: ${data.error?.message || 'Approval failed'}`);
      }
    } catch {
      setCalcMessage('Failed to approve calculation');
    }
  };

  const handleRecordPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    setPayoutMessage('');
    try {
      const res = await apiFetch('/api/v1/payouts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          allocationId: payoutAllocationId,
          amount: payoutAmount,
          paidOn: payoutPaidOn,
          paymentReference: payoutRef,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setPayoutMessage(`Recorded payout of ₹${data.amount}! Status: ${data.allocationBalance?.allocationStatus}`);
        fetchPayoutBalance(payoutAllocationId);
      } else {
        setPayoutMessage(`Error: ${data.error?.message || 'Payout failed'}`);
      }
    } catch {
      setPayoutMessage('Failed to record payout');
    }
  };

  const fetchPayoutBalance = async (allocId: string) => {
    if (!allocId) return;
    try {
      const res = await apiFetch(`/api/v1/payouts/allocation/${allocId}/balance`);
      if (res.ok) {
        const data = await res.json();
        setPayoutBalanceInfo(data);
      }
    } catch {
      // Ignored for offline test runner
    }
  };

  const fetchAuditLogs = async () => {
    try {
      const res = await apiFetch('/api/v1/audit-logs');
      if (res.ok) {
        const data = await res.json();
        setAuditLogs(data.items || []);
      }
    } catch {
      // Ignored for offline test runner
    }
  };

  const fetchMatrixTiers = async () => {
    setMatrixLoading(true);
    setMatrixError(null);
    try {
      const res = await apiFetch('/api/v1/commission-matrix');
      if (res.ok) {
        const data = await res.json();
        setMatrixTiers(data.items || []);
      } else {
        const err = await res.json();
        setMatrixError(err.error?.message || 'Failed to fetch commission matrix');
      }

      try {
        const covRes = await apiFetch('/api/v1/commission-matrix/coverage');
        if (covRes.ok) {
          const covData = await covRes.json();
          setMatrixCoverage(covData);
        }
      } catch {
        // Optional coverage endpoint fallback
      }
    } catch {
      // Ignored for offline test runner
    } finally {
      setMatrixLoading(false);
    }
  };

  const handleCreateTier = async (e: React.FormEvent) => {
    e.preventDefault();
    setMatrixMessage('');
    setMatrixError(null);

    const minNum = parseFloat(minSales);
    const maxNum = parseFloat(maxSales);
    const rateNum = parseFloat(commissionRatePct);

    if (isNaN(minNum) || minNum < 0) {
      setMatrixError('Minimum sales must be a non-negative number');
      return;
    }
    if (isNaN(maxNum) || maxNum <= 0) {
      setMatrixError('Maximum sales must be a positive number');
      return;
    }
    if (maxNum <= minNum) {
      setMatrixError('Maximum sales must be strictly greater than minimum sales');
      return;
    }
    if (isNaN(rateNum) || rateNum <= 0 || rateNum > 100) {
      setMatrixError('Commission rate percentage must be between 0.01% and 100.00%');
      return;
    }

    try {
      const res = await apiFetch('/api/v1/commission-matrix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tierName: tierName ? tierName.trim() : null,
          minSales: minNum.toFixed(2),
          maxSales: maxNum.toFixed(2),
          commissionRatePct: rateNum.toFixed(2),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMatrixError(data.error?.message || 'Failed to create commission tier');
      } else {
        setMatrixMessage(`Created commission tier '${data.tierName || data.id}' (${data.commissionRatePct}%) successfully!`);
        setTierName('');
        setMinSales('');
        setMaxSales('');
        setCommissionRatePct('');
        fetchMatrixTiers();
      }
    } catch {
      setMatrixError('Network error while creating commission tier');
    }
  };

  const handleStartEdit = (tier: any) => {
    setEditingTierId(tier.id);
    setEditTierName(tier.tierName || '');
    setEditMinSales(tier.minSales);
    setEditMaxSales(tier.maxSales);
    setEditCommissionRatePct(tier.commissionRatePct);
  };

  const handleUpdateTier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTierId) return;
    setMatrixMessage('');
    setMatrixError(null);

    const minNum = parseFloat(editMinSales);
    const maxNum = parseFloat(editMaxSales);
    const rateNum = parseFloat(editCommissionRatePct);

    if (isNaN(minNum) || minNum < 0) {
      setMatrixError('Minimum sales must be a non-negative number');
      return;
    }
    if (isNaN(maxNum) || maxNum <= 0) {
      setMatrixError('Maximum sales must be a positive number');
      return;
    }
    if (maxNum <= minNum) {
      setMatrixError('Maximum sales must be strictly greater than minimum sales');
      return;
    }
    if (isNaN(rateNum) || rateNum <= 0 || rateNum > 100) {
      setMatrixError('Commission rate percentage must be between 0.01% and 100.00%');
      return;
    }

    try {
      const res = await apiFetch(`/api/v1/commission-matrix/${editingTierId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tierName: editTierName ? editTierName.trim() : null,
          minSales: minNum.toFixed(2),
          maxSales: maxNum.toFixed(2),
          commissionRatePct: rateNum.toFixed(2),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMatrixError(data.error?.message || 'Failed to update commission tier');
      } else {
        setMatrixMessage(`Updated tier '${data.tierName || data.id}' successfully!`);
        setEditingTierId(null);
        fetchMatrixTiers();
      }
    } catch {
      setMatrixError('Network error while updating commission tier');
    }
  };

  const handleToggleTierStatus = async (tierId: string, currentStatus: string) => {
    setMatrixMessage('');
    setMatrixError(null);
    const action = currentStatus === 'ACTIVE' ? 'deactivate' : 'activate';
    try {
      const res = await apiFetch(`/api/v1/commission-matrix/${tierId}/${action}`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) {
        setMatrixError(data.error?.message || `Failed to ${action} tier`);
      } else {
        setMatrixMessage(`Commission tier is now ${data.status}!`);
        fetchMatrixTiers();
      }
    } catch {
      setMatrixError(`Network error while toggling tier status`);
    }
  };

  const handleDeleteTier = async (tierId: string) => {
    setMatrixMessage('');
    setMatrixError(null);
    try {
      const res = await apiFetch(`/api/v1/commission-matrix/${tierId}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        setMatrixError('Failed to delete commission tier');
      } else {
        setMatrixMessage('Commission tier deleted successfully');
        fetchMatrixTiers();
      }
    } catch {
      setMatrixError('Network error while deleting tier');
    }
  };

  const handleLookupRate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupLoading(true);
    try {
      const res = await apiFetch(`/api/v1/commission-matrix/rate-lookup?salesAmount=${lookupSalesAmount}`);
      if (res.ok) {
        const data = await res.json();
        setLookupResult(data);
      }
    } catch {
      // Ignored for offline test runner
    } finally {
      setLookupLoading(false);
    }
  };

  const fetchInvoicesData = async () => {
    setInvoicesLoading(true);
    setInvoicesError(null);
    try {
      const [invRes, agRes, prRes] = await Promise.all([
        apiFetch('/api/v1/invoices'),
        apiFetch('/api/v1/agents?status=ACTIVE'),
        apiFetch('/api/v1/products?status=ACTIVE'),
      ]);
      if (invRes.ok) {
        const data = await invRes.json();
        setInvoices(data.items || []);
      }
      if (agRes.ok) {
        const data = await agRes.json();
        const activeAgents = data.items || [];
        setAgentsList(activeAgents);
        if (activeAgents.length > 0 && !invAgentId) {
          setInvAgentId(activeAgents[0].id);
        }
      }
      if (prRes.ok) {
        const data = await prRes.json();
        setProductsList(data.items || []);
      }
    } catch {
      // Offline fallback
    } finally {
      setInvoicesLoading(false);
    }
  };

  const handleAddItemRow = () => {
    setInvItems([
      ...invItems,
      { productId: '', productName: '', quantity: '1.00', unit: 'unit', unitPrice: '0.00', taxRatePct: '18.00' },
    ]);
  };

  const handleRemoveItemRow = (index: number) => {
    if (invItems.length <= 1) return;
    setInvItems(invItems.filter((_, i) => i !== index));
  };

  const handleItemChange = (index: number, field: keyof InvoiceItemRow, value: string) => {
    const updated = [...invItems];
    updated[index] = { ...updated[index], [field]: value };
    setInvItems(updated);
  };

  const handleProductSelect = (index: number, productId: string) => {
    const updated = [...invItems];
    if (!productId) {
      updated[index] = { ...updated[index], productId: '', productName: '', unitPrice: '0.00' };
    } else {
      const product = productsList.find((p) => p.id === productId);
      if (product) {
        updated[index] = {
          ...updated[index],
          productId: product.id,
          productName: product.name,
          unitPrice: product.unitPrice,
        };
      }
    }
    setInvItems(updated);
  };

  const calculatePreviewTotals = () => {
    let subtotal = 0;
    let taxTotal = 0;
    for (const item of invItems) {
      const q = parseFloat(item.quantity) || 0;
      const p = parseFloat(item.unitPrice) || 0;
      const t = parseFloat(item.taxRatePct) || 0;
      const lineSub = q * p;
      const lineTax = lineSub * (t / 100);
      subtotal += lineSub;
      taxTotal += lineTax;
    }
    return {
      subtotalBeforeTax: subtotal.toFixed(2),
      taxTotal: taxTotal.toFixed(2),
      grandTotal: (subtotal + taxTotal).toFixed(2),
    };
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setInvoicesMessage('');
    setInvoicesError(null);

    if (!invAgentId) {
      setInvoicesError('Please select an active sales agent.');
      return;
    }

    const payload = {
      invoiceNumber: invNumber.trim() || undefined,
      invoiceDate: invDate,
      customerName: invCustomerName.trim(),
      customerEmail: invCustomerEmail.trim() || undefined,
      customerPhone: invCustomerPhone.trim() || undefined,
      agentId: invAgentId,
      notes: invNotes.trim() || undefined,
      items: invItems.map((item) => ({
        productId: item.productId || undefined,
        productName: item.productName.trim() || 'Custom Item',
        quantity: item.quantity,
        unit: item.unit || 'unit',
        unitPrice: item.unitPrice,
        taxRatePct: item.taxRatePct || '0.00',
      })),
    };

    try {
      const res = await apiFetch('/api/v1/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setInvoicesError(data.error?.message || 'Failed to create sales invoice');
      } else {
        setInvoicesMessage(
          `Sales Invoice '${data.invoiceNumber}' created! Subtotal (Pre-Tax): ₹${data.subtotalBeforeTax}, Grand Total: ₹${data.grandTotal}`
        );
        // Reset form
        setInvNumber('');
        setInvCustomerName('');
        setInvCustomerEmail('');
        setInvCustomerPhone('');
        setInvNotes('');
        setInvItems([
          { productId: '', productName: '', quantity: '1.00', unit: 'unit', unitPrice: '0.00', taxRatePct: '18.00' },
        ]);
        fetchInvoicesData();
      }
    } catch {
      setInvoicesError('Network error while creating sales invoice');
    }
  };

  const handleViewInvoiceDetails = async (invoiceId: string) => {
    try {
      const res = await apiFetch(`/api/v1/invoices/${invoiceId}`);
      if (res.ok) {
        const data = await res.json();
        setSelectedInvoice(data);
      }
    } catch {
      // Offline fallback
    }
  };

  const fetchTeamsAndAgentsForTracking = async () => {
    try {
      const [teamsRes, agentsRes] = await Promise.all([
        apiFetch('/api/v1/teams'),
        apiFetch('/api/v1/agents'),
      ]);
      if (teamsRes.ok) {
        const data = await teamsRes.json();
        setTrackingTeamsList(Array.isArray(data) ? data : data.items || []);
      }
      if (agentsRes.ok) {
        const data = await agentsRes.json();
        const loaded = data.items || (Array.isArray(data) ? data : []);
        setTrackingAgentsList(loaded);
        if (loaded.length > 0 && !reportAgentId) {
          setReportAgentId(loaded[0].id);
        }
      }
    } catch {
      // Offline fallback
    }
  };

  const fetchTrackingData = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setTrackingLoading(true);
    setTrackingError(null);

    const params = new URLSearchParams();
    if (trackingPeriodMode === 'month') {
      if (trackingPeriod) params.append('period', trackingPeriod);
    } else {
      if (trackingStartDate) params.append('startDate', trackingStartDate);
      if (trackingEndDate) params.append('endDate', trackingEndDate);
    }

    if (trackingAgentId) params.append('agentId', trackingAgentId);
    if (trackingTeamId) params.append('teamId', trackingTeamId);
    if (trackingStatus) params.append('status', trackingStatus);

    try {
      const res = await apiFetch(`/api/v1/tracking?${params.toString()}`);
      const data = await res.json();
      if (!res.ok || !data?.summary) {
        setTrackingError(data?.error?.message || 'Failed to fetch sales tracking data');
      } else {
        setTrackingData(data);
      }
    } catch {
      setTrackingError('Network error while retrieving sales tracking records');
    } finally {
      setTrackingLoading(false);
    }
  };

  const fetchAgentReport = async (overrideAgentId?: string, e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const targetAgentId = overrideAgentId || reportAgentId;
    if (!targetAgentId) return;

    setReportLoading(true);
    setReportError(null);

    const params = new URLSearchParams();
    if (reportPeriodMode === 'month') {
      if (reportPeriod) params.append('period', reportPeriod);
    } else {
      if (reportStartDate) params.append('startDate', reportStartDate);
      if (reportEndDate) params.append('endDate', reportEndDate);
    }

    if (reportStatus) params.append('status', reportStatus);

    try {
      const res = await apiFetch(`/api/v1/reports/sales-agent/${targetAgentId}?${params.toString()}`);
      const data = await res.json();
      if (!res.ok || !data?.performance) {
        setReportError(data?.error?.message || 'Failed to fetch sales agent report');
      } else {
        setReportData(data);
      }
    } catch {
      setReportError('Network error while retrieving sales agent report');
    } finally {
      setReportLoading(false);
    }
  };

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    if (tab === 'sales') fetchSalesData();
    if (tab === 'rules') fetchRulesData();
    if (tab === 'matrix') fetchMatrixTiers();
    if (tab === 'invoices') fetchInvoicesData();
    if (tab === 'tracking') {
      fetchTrackingData();
      fetchTeamsAndAgentsForTracking();
    }
    if (tab === 'agent-report') {
      fetchTeamsAndAgentsForTracking().then(() => {
        if (trackingAgentsList.length > 0 && !reportAgentId) {
          const firstId = trackingAgentsList[0].id;
          setReportAgentId(firstId);
          fetchAgentReport(firstId);
        } else if (reportAgentId) {
          fetchAgentReport(reportAgentId);
        }
      });
    }
    if (tab === 'manager-dashboard') {
      fetchTeamsAndAgentsForTracking();
      fetchDashboardData();
    }
    if (tab === 'audit') fetchAuditLogs();
  };

  const fetchDashboardData = async (
    overrides?: {
      period?: string;
      startDate?: string;
      endDate?: string;
      teamId?: string;
      teamLeadId?: string;
      agentId?: string;
      status?: string;
      periodMode?: 'month' | 'custom';
    },
    e?: React.FormEvent
  ) => {
    if (e) e.preventDefault();
    setDashLoading(true);
    setDashError(null);

    const mode = overrides?.periodMode !== undefined ? overrides.periodMode : dashPeriodMode;
    const periodVal = overrides?.period !== undefined ? overrides.period : dashPeriod;
    const startVal = overrides?.startDate !== undefined ? overrides.startDate : dashStartDate;
    const endVal = overrides?.endDate !== undefined ? overrides.endDate : dashEndDate;
    const teamVal = overrides?.teamId !== undefined ? overrides.teamId : dashTeamId;
    const leadVal = overrides?.teamLeadId !== undefined ? overrides.teamLeadId : dashTeamLeadId;
    const agentVal = overrides?.agentId !== undefined ? overrides.agentId : dashAgentId;
    const statusVal = overrides?.status !== undefined ? overrides.status : dashStatus;

    const params = new URLSearchParams();
    if (mode === 'month') {
      if (periodVal) params.append('period', periodVal);
    } else {
      if (startVal) params.append('startDate', startVal);
      if (endVal) params.append('endDate', endVal);
    }

    if (teamVal) params.append('teamId', teamVal);
    if (leadVal) params.append('teamLeadId', leadVal);
    if (agentVal) params.append('agentId', agentVal);
    if (statusVal) params.append('status', statusVal);

    try {
      const res = await apiFetch(`/api/v1/dashboard/sales-manager?${params.toString()}`);
      const data = await res.json();
      if (!res.ok || !data?.kpis) {
        setDashError(data?.error?.message || 'Failed to fetch sales manager dashboard');
      } else {
        setDashData(data);
      }
    } catch {
      setDashError('Network error while retrieving sales manager dashboard');
    } finally {
      setDashLoading(false);
    }
  };

  const handleResetDashboardFilters = () => {
    setDashPeriod('2026-10');
    setDashPeriodMode('month');
    setDashStartDate('2026-10-01');
    setDashEndDate('2026-10-31');
    setDashTeamId('');
    setDashTeamLeadId('');
    setDashAgentId('');
    setDashStatus('');
    fetchDashboardData({
      period: '2026-10',
      periodMode: 'month',
      teamId: '',
      teamLeadId: '',
      agentId: '',
      status: '',
    });
  };

  const navigateToAgentReport = (targetAgentId: string) => {
    setReportAgentId(targetAgentId);
    if (dashPeriodMode === 'month') {
      setReportPeriodMode('month');
      setReportPeriod(dashPeriod);
    } else {
      setReportPeriodMode('custom');
      setReportStartDate(dashStartDate);
      setReportEndDate(dashEndDate);
    }
    setReportStatus(dashStatus);
    setActiveTab('agent-report');
    fetchAgentReport(targetAgentId);
  };

  if (!adminUser) {
    return (
      <LoginScreen
        loginEmail={loginEmail}
        setLoginEmail={setLoginEmail}
        loginPassword={loginPassword}
        setLoginPassword={setLoginPassword}
        loginLoading={loginLoading}
        loginError={loginError}
        handleLogin={handleLogin}
        health={health}
        authAlert={authAlert}
        setAuthAlert={setAuthAlert}
      />
    );
  }

  return (
    <div className="app-layout" data-testid="app-shell">
      <Sidebar
        activeTab={activeTab}
        onTabChange={handleTabChange}
        adminUser={adminUser}
        onLogout={handleLogout}
      />

      <div className="app-main-wrapper">
        <TopBar
          activeTab={activeTab}
          adminUser={adminUser}
          onLogout={handleLogout}
        />

        {authAlert && (
          <div className={`auth-alert-banner alert-${authAlert.type}`} data-testid="auth-alert-banner">
            <span>{authAlert.message}</span>
            <button className="auth-alert-dismiss" onClick={() => setAuthAlert(null)} aria-label="Dismiss alert">
              ✕
            </button>
          </div>
        )}

        <main className="app-content-body">
          {activeTab === 'dashboard' && (
            <div data-testid="dashboard-section">
              <ExecutiveDashboard apiFetch={apiFetch} onNavigate={handleTabChange} />
            </div>
          )}

          {activeTab === 'agents' && (
            <AgentMaster apiFetch={apiFetch} />
          )}

          {activeTab === 'teams' && (
            <TeamMaster apiFetch={apiFetch} />
          )}

          {activeTab === 'products' && (
            <ProductMaster apiFetch={apiFetch} />
          )}

          {activeTab === 'targets' && (
            <TargetMaster apiFetch={apiFetch} />
          )}

          {activeTab === 'user-access' && (
            <UserAccess adminUser={adminUser} sessionToken={sessionToken} />
          )}

        {activeTab === 'sales' && (
          <div className="admin-section">
            <div className="section-header">
              <h2 className="section-title">Sales Ledger & Attribution Resolution</h2>
              <p className="section-desc">Manage qualifying sales records and resolve ambiguous or unassigned attributions.</p>
            </div>

            {salesMessage && <div className="policy-warning-banner">{salesMessage}</div>}

            <div className="panel-card">
              <div className="panel-card-title">
                <span>Pending Attribution Resolution Queue</span>
                <span className="badge badge-warning">{pendingSales.length} Awaiting Resolution</span>
              </div>
              {pendingSales.length === 0 ? (
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>No unassigned sales pending administrator resolution.</p>
              ) : (
                <form onSubmit={handleResolveAttribution}>
                  <div className="form-grid">
                    <div className="form-group">
                      <label className="form-label">Unassigned Sale</label>
                      <select
                        className="form-select"
                        value={resolveSaleId}
                        onChange={(e) => setResolveSaleId(e.target.value)}
                        required
                      >
                        <option value="">Select a pending sale...</option>
                        {pendingSales.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.sourceTransactionId} — ₹{s.eligibleAmount} ({new Date(s.saleDate).toLocaleDateString()})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="form-group">
                      <label className="form-label">Assign to Agent UUID</label>
                      <input
                        className="form-input"
                        placeholder="Agent UUID..."
                        value={resolveAgentId}
                        onChange={(e) => setResolveAgentId(e.target.value)}
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">Mandatory Reason</label>
                      <input
                        className="form-input"
                        placeholder="Audit justification for resolution..."
                        value={resolveReason}
                        onChange={(e) => setResolveReason(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  <button type="submit" className="btn btn-primary">Resolve Attribution</button>
                </form>
              )}
            </div>

            <div className="panel-card">
              <div className="panel-card-title">Recent Ingested Sales</div>
              <div className="data-table-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Source TX</th>
                      <th>Date</th>
                      <th>Gross</th>
                      <th>Eligible</th>
                      <th>Attributed Agent</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sales.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>No sales records found.</td>
                      </tr>
                    ) : (
                      sales.map((s) => (
                        <tr key={s.id}>
                          <td><code>{s.sourceTransactionId}</code></td>
                          <td>{new Date(s.saleDate).toLocaleDateString()}</td>
                          <td>₹{s.grossAmount}</td>
                          <td><strong>₹{s.eligibleAmount}</strong></td>
                          <td>
                            {s.currentAttribution?.agent
                              ? `${s.currentAttribution.agent.agentCode} (${s.currentAttribution.agent.firstName})`
                              : <span style={{ color: 'var(--text-muted)' }}>Unassigned</span>}
                          </td>
                          <td>
                            <span className={`badge ${s.status === 'QUALIFYING' ? 'badge-success' : 'badge-warning'}`}>
                              {s.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'rules' && (
          <div className="admin-section">
            <div className="section-header">
              <h2 className="section-title">Configurable Incentive Rules</h2>
              <p className="section-desc">Define, version, and publish commission rules. Published rules are immutable snapshots.</p>
            </div>

            {rulesMessage && <div className="policy-warning-banner">{rulesMessage}</div>}

            <div className="panel-card">
              <div className="panel-card-title">Create Draft Rule Version</div>
              <form onSubmit={handleCreateRule}>
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Rule Name</label>
                    <input
                      className="form-input"
                      value={ruleName}
                      onChange={(e) => setRuleName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Below-Target Rate</label>
                    <input
                      className="form-input"
                      value={belowRate}
                      onChange={(e) => setBelowRate(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Target-Met Rate</label>
                    <input
                      className="form-input"
                      value={targetRate}
                      onChange={(e) => setTargetRate(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Effective From</label>
                    <input
                      className="form-input"
                      type="date"
                      value={effectiveFrom}
                      onChange={(e) => setEffectiveFrom(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Effective To</label>
                    <input
                      className="form-input"
                      type="date"
                      value={effectiveTo}
                      onChange={(e) => setEffectiveTo(e.target.value)}
                    />
                  </div>
                </div>
                <button type="submit" className="btn btn-primary">Create Draft Rule</button>
              </form>
            </div>

            <div className="panel-card">
              <div className="panel-card-title">Versioned Incentive Rules</div>
              <div className="data-table-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Rule Name</th>
                      <th>Version</th>
                      <th>Below Rate</th>
                      <th>Target Met Rate</th>
                      <th>Effective Period</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rules.length === 0 ? (
                      <tr>
                        <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>No rules configured.</td>
                      </tr>
                    ) : (
                      rules.map((r) => (
                        <tr key={r.id}>
                          <td><strong>{r.ruleName}</strong></td>
                          <td>v{r.version}</td>
                          <td>{(Number(r.belowTargetRate) * 100).toFixed(1)}%</td>
                          <td>{(Number(r.targetMetRate) * 100).toFixed(1)}%</td>
                          <td>{r.effectiveFrom} to {r.effectiveTo || 'Indefinite'}</td>
                          <td>
                            <span className={`badge ${r.status === 'PUBLISHED' ? 'badge-success' : r.status === 'DRAFT' ? 'badge-warning' : 'badge-info'}`}>
                              {r.status}
                            </span>
                          </td>
                          <td>
                            {r.status === 'DRAFT' && (
                              <button
                                className="btn btn-success"
                                style={{ padding: '0.25rem 0.65rem', fontSize: '0.75rem' }}
                                onClick={() => handlePublishRule(r.id)}
                              >
                                Publish
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'calculations' && (
          <div className="admin-section">
            <div className="section-header">
              <h2 className="section-title">Period Calculations & Approval Snapshots</h2>
              <p className="section-desc">Run calculation previews using confirmed Option A pool formula and approve immutable monthly snapshots.</p>
            </div>

            {calcMessage && <div className="policy-warning-banner">{calcMessage}</div>}

            <div className="panel-card">
              <div className="panel-card-title">Run Period Calculation Preview</div>
              <form onSubmit={handleRunPreview}>
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Team UUID</label>
                    <input
                      className="form-input"
                      placeholder="Sales Team UUID..."
                      value={calcTeamId}
                      onChange={(e) => setCalcTeamId(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Period (YYYY-MM)</label>
                    <input
                      className="form-input"
                      placeholder="e.g. 2026-10"
                      value={calcPeriod}
                      onChange={(e) => setCalcPeriod(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  <button type="submit" className="btn btn-primary">Run Calculation Preview</button>
                  {calcPreview && (
                    <button type="button" className="btn btn-secondary" onClick={handleCreateDraftCalculation}>
                      Save Calculation Draft
                    </button>
                  )}
                  {calcDraftId && (
                    <button type="button" className="btn btn-success" onClick={() => handleApproveCalculation(calcDraftId)}>
                      Approve & Lock Snapshot
                    </button>
                  )}
                </div>
              </form>
            </div>

            {calcPreview && (
              <div className="panel-card">
                <div className="panel-card-title">
                  <span>Calculation Preview Breakdown</span>
                  <span className={`badge ${calcPreview.status === 'APPROVED' ? 'badge-success' : 'badge-warning'}`}>
                    {calcPreview.status}
                  </span>
                </div>

                <div className="metric-grid">
                  <div className="metric-card">
                    <div className="metric-val">₹{calcPreview.eligibleSales}</div>
                    <div className="metric-lbl">Total Eligible Sales</div>
                  </div>
                  <div className="metric-card">
                    <div className="metric-val">₹{calcPreview.targetAmount}</div>
                    <div className="metric-lbl">Sales Target</div>
                  </div>
                  <div className="metric-card">
                    <div className="metric-val">{calcPreview.achievementPct}%</div>
                    <div className="metric-lbl">Achievement ({calcPreview.ruleTier})</div>
                  </div>
                  <div className="metric-card">
                    <div className="metric-val">₹{calcPreview.poolAmount}</div>
                    <div className="metric-lbl">Confirmed Pool (Option A)</div>
                  </div>
                </div>

                {calcPreview.policyWarnings?.length > 0 && (
                  <div className="policy-warning-banner">
                    {calcPreview.policyWarnings.map((w: string, idx: number) => <div key={idx}>⚠️ {w}</div>)}
                  </div>
                )}

                <div className="panel-card-title" style={{ fontSize: '0.95rem' }}>Proportional Allocation to Eligible Agents</div>
                <div className="data-table-container">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Agent Code</th>
                        <th>Attributed Sales</th>
                        <th>Raw Share</th>
                        <th>Rounding Adjustment</th>
                        <th>Final Allocated Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {calcPreview.allocations?.map((al: any) => (
                        <tr key={al.agentId || al.id}>
                          <td><strong>{al.agentCode}</strong></td>
                          <td>₹{al.attributedSalesAmount}</td>
                          <td>₹{al.rawShareAmount}</td>
                          <td>₹{al.roundingAdjustment}</td>
                          <td><strong style={{ color: 'var(--badge-text)' }}>₹{al.finalAmount}</strong></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'payouts' && (
          <div className="admin-section">
            <div className="section-header">
              <h2 className="section-title">Payouts Ledger & Disbursements</h2>
              <p className="section-desc">Record offline payouts against approved allocations. Track outstanding balances and reversals.</p>
            </div>

            {payoutMessage && <div className="policy-warning-banner">{payoutMessage}</div>}

            <div className="panel-card">
              <div className="panel-card-title">Record Payout Disbursement</div>
              <form onSubmit={handleRecordPayout}>
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Approved Allocation UUID</label>
                    <input
                      className="form-input"
                      placeholder="Allocation UUID..."
                      value={payoutAllocationId}
                      onChange={(e) => {
                        setPayoutAllocationId(e.target.value);
                        fetchPayoutBalance(e.target.value);
                      }}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Amount (₹)</label>
                    <input
                      className="form-input"
                      value={payoutAmount}
                      onChange={(e) => setPayoutAmount(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Paid On Date</label>
                    <input
                      className="form-input"
                      type="date"
                      value={payoutPaidOn}
                      onChange={(e) => setPayoutPaidOn(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Payment Reference</label>
                    <input
                      className="form-input"
                      value={payoutRef}
                      onChange={(e) => setPayoutRef(e.target.value)}
                    />
                  </div>
                </div>
                <button type="submit" className="btn btn-primary">Record Payout</button>
              </form>
            </div>

            {payoutBalanceInfo && (
              <div className="panel-card">
                <div className="panel-card-title">
                  <span>Allocation Balance Details</span>
                  <span className={`badge ${payoutBalanceInfo.allocationStatus === 'PAID' ? 'badge-success' : 'badge-warning'}`}>
                    {payoutBalanceInfo.allocationStatus}
                  </span>
                </div>
                <div className="metric-grid">
                  <div className="metric-card">
                    <div className="metric-val">₹{payoutBalanceInfo.approvedAmount}</div>
                    <div className="metric-lbl">Approved Allocation</div>
                  </div>
                  <div className="metric-card">
                    <div className="metric-val">₹{payoutBalanceInfo.totalPaidAmount}</div>
                    <div className="metric-lbl">Disbursed Total</div>
                  </div>
                  <div className="metric-card">
                    <div className="metric-val" style={{ color: Number(payoutBalanceInfo.outstandingBalance) > 0 ? '#fbbf24' : '#34d399' }}>
                      ₹{payoutBalanceInfo.outstandingBalance}
                    </div>
                    <div className="metric-lbl">Outstanding Balance</div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'audit' && (
          <div className="admin-section">
            <div className="section-header">
              <h2 className="section-title">Persistent Audit Trail</h2>
              <p className="section-desc">Immutable history of administrative and financial operations.</p>
            </div>

            <div className="panel-card">
              <div className="panel-card-title">Recent Audit Events</div>
              <div className="data-table-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Timestamp</th>
                      <th>Action</th>
                      <th>Entity Type</th>
                      <th>Entity ID</th>
                      <th>Actor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs.length === 0 ? (
                      <tr>
                        <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>No audit events recorded yet.</td>
                      </tr>
                    ) : (
                      auditLogs.map((log) => (
                        <tr key={log.id}>
                          <td>{new Date(log.createdAt).toLocaleString()}</td>
                          <td><strong>{log.action}</strong></td>
                          <td>{log.entityType}</td>
                          <td><code>{log.entityId}</code></td>
                          <td>{log.actorEmail || 'System'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
        {activeTab === 'matrix' && (
          <div className="admin-section" data-testid="commission-matrix-section">
            <div className="section-header">
              <h2 className="section-title">Sales Commission Matrix</h2>
              <p className="section-desc">
                Configure individual sales agent commission slabs and rates. The sales manager configures the tiers and rates required by the business.
              </p>
            </div>

            {/* Dynamic, Contextual Configuration Status */}
            <div
              className="policy-warning-banner matrix-status-banner"
              data-testid="matrix-status-banner"
              role="status"
              style={{
                background:
                  matrixCoverage?.status === 'ACTIVE_CONTINUOUS'
                    ? '#ecfdf5'
                    : matrixCoverage?.status === 'ACTIVE_WITH_GAPS'
                    ? '#fffbeb'
                    : '#f8fafc',
                borderColor:
                  matrixCoverage?.status === 'ACTIVE_CONTINUOUS'
                    ? '#a7f3d0'
                    : matrixCoverage?.status === 'ACTIVE_WITH_GAPS'
                    ? '#fde68a'
                    : '#e2e8f0',
                borderLeftColor:
                  matrixCoverage?.status === 'ACTIVE_CONTINUOUS'
                    ? '#10b981'
                    : matrixCoverage?.status === 'ACTIVE_WITH_GAPS'
                    ? '#f59e0b'
                    : '#64748b',
                color:
                  matrixCoverage?.status === 'ACTIVE_CONTINUOUS'
                    ? '#065f46'
                    : matrixCoverage?.status === 'ACTIVE_WITH_GAPS'
                    ? '#92400e'
                    : '#334155',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                <strong style={{ fontSize: '0.9rem' }}>
                  {matrixCoverage?.status === 'ACTIVE_CONTINUOUS'
                    ? '✓ Commission Matrix Status: Active & Continuous'
                    : matrixCoverage?.status === 'ACTIVE_WITH_GAPS'
                    ? '⚠️ Commission Matrix Status: Active with Uncovered Ranges'
                    : 'ℹ️ Commission Matrix Status: Configuration Required'}
                </strong>
                <span style={{ fontSize: '0.78rem', opacity: 0.9, fontWeight: 600 }}>
                  {matrixTiers.filter((t) => t.status === 'ACTIVE').length} Active Slabs Configured
                </span>
              </div>
              <p style={{ margin: 0 }}>
                {matrixCoverage?.statusMessage ||
                  'Configure qualifying sales ranges and commission percentages required by the business. Sales outside configured ranges will be reported as Configuration Required without an assumed default rate.'}
              </p>
              {matrixCoverage?.uncoveredRanges && matrixCoverage.uncoveredRanges.length > 0 && (
                <div style={{ marginTop: '0.6rem', paddingTop: '0.5rem', borderTop: '1px dashed rgba(0,0,0,0.12)' }}>
                  <span style={{ fontWeight: 600, fontSize: '0.8rem' }}>Uncovered Sales Ranges:</span>
                  <ul style={{ margin: '0.25rem 0 0 1.25rem', padding: 0, fontSize: '0.8rem' }}>
                    {matrixCoverage.uncoveredRanges.map((r: any, idx: number) => (
                      <li key={idx} style={{ marginBottom: '0.15rem' }}>
                        <strong>{r.label}</strong>: {r.description}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {matrixMessage && (
              <div
                data-testid="matrix-message"
                style={{
                  background: '#ecfdf5',
                  color: '#065f46',
                  padding: '0.85rem 1rem',
                  borderRadius: '8px',
                  marginBottom: '1rem',
                  border: '1px solid #a7f3d0',
                }}
              >
                {matrixMessage}
              </div>
            )}

            {matrixError && (
              <div
                data-testid="matrix-error"
                style={{
                  background: '#fef2f2',
                  color: '#b91c1c',
                  padding: '0.85rem 1rem',
                  borderRadius: '8px',
                  marginBottom: '1rem',
                  border: '1px solid #fecaca',
                }}
              >
                {matrixError}
              </div>
            )}

            <div className="metric-grid">
              <div className="metric-card">
                <div className="metric-val">{matrixTiers.length}</div>
                <div className="metric-lbl">Total Configured Slabs</div>
              </div>
              <div className="metric-card">
                <div className="metric-val">{matrixTiers.filter((t) => t.status === 'ACTIVE').length}</div>
                <div className="metric-lbl">Active Slabs</div>
              </div>
              <div className="metric-card">
                <div className="metric-val">
                  {matrixTiers.length > 0 ? `₹${Number(matrixTiers[0].minSales).toLocaleString('en-IN')}` : 'N/A'}
                </div>
                <div className="metric-lbl">Lowest Slab Min</div>
              </div>
              <div className="metric-card">
                <div className="metric-val">
                  {matrixTiers.length > 0
                    ? `₹${Number(matrixTiers[matrixTiers.length - 1].maxSales).toLocaleString('en-IN')}`
                    : 'N/A'}
                </div>
                <div className="metric-lbl">Highest Slab Max</div>
              </div>
            </div>

            {/* Configured Tiers Table */}
            <div className="panel-card" style={{ marginBottom: '1.5rem' }}>
              <div className="panel-card-title">Configured Commission Slabs</div>
              {matrixLoading ? (
                <p style={{ color: 'var(--text-secondary)', padding: '1rem' }}>Loading commission matrix...</p>
              ) : (
                <div className="data-table-container">
                  <table className="data-table" data-testid="matrix-tiers-table">
                    <thead>
                      <tr>
                        <th>Slab Name</th>
                        <th>Qualifying Sales Range (₹)</th>
                        <th>Rate (%)</th>
                        <th>Rate Factor</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {matrixTiers.length === 0 ? (
                        <tr>
                          <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: '1.5rem' }}>
                            No commission tiers configured yet. Use the form below to configure commission tiers.
                          </td>
                        </tr>
                      ) : (
                        matrixTiers.map((t) => (
                          <tr key={t.id} data-testid={`matrix-tier-row-${t.id}`}>
                            <td><strong>{t.tierName || 'Unnamed Slab'}</strong></td>
                            <td>
                              <code>₹{Number(t.minSales).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</code> — <code>₹{Number(t.maxSales).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</code>
                            </td>
                            <td><strong style={{ color: '#065f46' }}>{t.commissionRatePct}%</strong></td>
                            <td><code>{t.commissionRate}</code></td>
                            <td>
                              <span className={`badge ${t.status === 'ACTIVE' ? 'badge-success' : 'badge-warning'}`}>
                                {t.status}
                              </span>
                            </td>
                            <td style={{ display: 'flex', gap: '0.5rem' }}>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                data-testid={`edit-tier-btn-${t.id}`}
                                onClick={() => handleStartEdit(t)}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                data-testid={`toggle-tier-btn-${t.id}`}
                                onClick={() => handleToggleTierStatus(t.id, t.status)}
                              >
                                {t.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                data-testid={`delete-tier-btn-${t.id}`}
                                onClick={() => handleDeleteTier(t.id)}
                              >
                                Delete
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Edit Form if editing */}
            {editingTierId && (
              <div className="panel-card" style={{ marginBottom: '1.5rem', border: '1px solid #10b981' }}>
                <div className="panel-card-title">Edit Commission Slab</div>
                <form onSubmit={handleUpdateTier} data-testid="matrix-edit-form">
                  <div className="form-grid">
                    <div className="form-group">
                      <label className="form-label">Slab Name</label>
                      <input
                        className="form-input"
                        data-testid="matrix-edit-name-input"
                        value={editTierName}
                        onChange={(e) => setEditTierName(e.target.value)}
                        placeholder="e.g. Standard Slab 1"
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Minimum Sales (₹) *</label>
                      <input
                        className="form-input"
                        data-testid="matrix-edit-min-input"
                        value={editMinSales}
                        onChange={(e) => setEditMinSales(e.target.value)}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Maximum Sales (₹) *</label>
                      <input
                        className="form-input"
                        data-testid="matrix-edit-max-input"
                        value={editMaxSales}
                        onChange={(e) => setEditMaxSales(e.target.value)}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Commission Rate (%) *</label>
                      <input
                        className="form-input"
                        data-testid="matrix-edit-rate-input"
                        value={editCommissionRatePct}
                        onChange={(e) => setEditCommissionRatePct(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem' }}>
                    <button type="submit" className="btn btn-primary" data-testid="matrix-edit-submit-btn">Save Changes</button>
                    <button type="button" className="btn btn-secondary" onClick={() => setEditingTierId(null)}>Cancel</button>
                  </div>
                </form>
              </div>
            )}

            {/* Create Tier Form */}
            <div className="panel-card" style={{ marginBottom: '1.5rem' }}>
              <div className="panel-card-title">Add New Commission Slab</div>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '1rem' }}>
                Specify minimum qualifying sales, maximum qualifying sales, and commission percentage. The system safeguards against overlapping active ranges.
              </p>
              <form onSubmit={handleCreateTier} data-testid="matrix-create-form">
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Slab Name (Optional)</label>
                    <input
                      className="form-input"
                      data-testid="matrix-tier-name-input"
                      value={tierName}
                      onChange={(e) => setTierName(e.target.value)}
                      placeholder="e.g. Performance Tier A"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Minimum Sales (₹) *</label>
                    <input
                      className="form-input"
                      data-testid="matrix-min-sales-input"
                      value={minSales}
                      onChange={(e) => setMinSales(e.target.value)}
                      placeholder="100000.00"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Maximum Sales (₹) *</label>
                    <input
                      className="form-input"
                      data-testid="matrix-max-sales-input"
                      value={maxSales}
                      onChange={(e) => setMaxSales(e.target.value)}
                      placeholder="200000.00"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Commission Rate (%) *</label>
                    <input
                      className="form-input"
                      data-testid="matrix-rate-pct-input"
                      value={commissionRatePct}
                      onChange={(e) => setCommissionRatePct(e.target.value)}
                      placeholder="10.00"
                      required
                    />
                  </div>
                </div>
                <button type="submit" className="btn btn-primary" data-testid="matrix-create-submit-btn" style={{ marginTop: '1rem' }}>
                  Add Range Configuration
                </button>
              </form>
            </div>

            {/* Interactive Slab Lookup Tester */}
            <div className="panel-card">
              <div className="panel-card-title">Interactive Slab Lookup & Boundary Tester</div>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '1rem', textAlign: 'left' }}>
                Test an agent sales total against active commission slabs to verify matched percentage or unresolved gap status.
              </p>
              <form onSubmit={handleLookupRate} style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-end', marginBottom: '1rem' }}>
                <div className="form-group" style={{ flex: 1, textAlign: 'left' }}>
                  <label className="form-label">Agent Period Sales Total (₹)</label>
                  <input
                    className="form-input"
                    data-testid="matrix-lookup-sales-input"
                    value={lookupSalesAmount}
                    onChange={(e) => setLookupSalesAmount(e.target.value)}
                    placeholder="225000.00"
                    required
                  />
                </div>
                <button type="submit" className="btn btn-secondary" data-testid="matrix-lookup-btn" disabled={lookupLoading}>
                  {lookupLoading ? 'Evaluating...' : 'Test Commission Slab'}
                </button>
              </form>

              {lookupResult && (
                <div
                  data-testid="matrix-lookup-result"
                  style={{
                    background: lookupResult.matched ? '#ecfdf5' : '#fffbeb',
                    border: `1px solid ${lookupResult.matched ? '#a7f3d0' : '#fde68a'}`,
                    borderRadius: '8px',
                    padding: '1rem',
                    textAlign: 'left',
                  }}
                >
                  {lookupResult.matched ? (
                    <div>
                      <div style={{ color: '#065f46', fontWeight: 600, marginBottom: '0.25rem' }}>
                        ✓ Matched Active Slab: {lookupResult.tier?.tierName || lookupResult.tier?.id}
                      </div>
                      <div style={{ fontSize: '0.9rem', color: '#0f172a' }}>
                        Range: <code>₹{Number(lookupResult.tier?.minSales).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</code> — <code>₹{Number(lookupResult.tier?.maxSales).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</code>
                      </div>
                      <div style={{ fontSize: '0.9rem', color: '#0f172a', marginTop: '0.25rem' }}>
                        Applicable Commission: <strong style={{ color: '#065f46' }}>{lookupResult.commissionRatePct}%</strong> (Rate factor: <code>{lookupResult.commissionRate}</code>)
                      </div>
                      <div style={{ fontSize: '0.9rem', color: '#0f172a', marginTop: '0.25rem' }}>
                        Estimated Commission: <strong>₹{(Number(lookupResult.salesAmount) * Number(lookupResult.commissionRatePct) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div style={{ color: '#92400e', fontWeight: 600, marginBottom: '0.25rem' }}>
                        ⚠️ Configuration Required (Uncovered Range)
                      </div>
                      <p style={{ color: '#92400e', fontSize: '0.85rem', margin: 0 }}>
                        {lookupResult.unresolvedReason}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'invoices' && (
          <div className="admin-section" data-testid="sales-invoices-section">
            <div className="section-header">
              <h2 className="section-title">Sales Invoice Workflow</h2>
              <p className="section-desc">
                Create and manage customer sales invoices with verified item lines, sales agent assignment, and server-side precision.
              </p>
            </div>

            <div className="policy-warning-banner" role="alert">
              <strong>ℹ️ Downstream Commission Foundation:</strong> Invoices preserve <strong>Subtotal Before Tax</strong> as a distinct, queryable field. In Phase 4, the Sales Agent Report will directly utilize sales before tax for commission qualification without polluting calculations with tax amounts.
            </div>

            {invoicesMessage && (
              <div style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#34d399', padding: '0.85rem 1rem', borderRadius: '8px', marginBottom: '1rem', border: '1px solid rgba(16, 185, 129, 0.3)' }}>
                {invoicesMessage}
              </div>
            )}

            {invoicesError && (
              <div style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#f87171', padding: '0.85rem 1rem', borderRadius: '8px', marginBottom: '1rem', border: '1px solid rgba(239, 68, 68, 0.3)' }}>
                {invoicesError}
              </div>
            )}

            {/* Metrics Grid */}
            <div className="metric-grid">
              <div className="metric-card">
                <div className="metric-val">{invoices.length}</div>
                <div className="metric-lbl">Total Invoices</div>
              </div>
              <div className="metric-card">
                <div className="metric-val">{invoices.filter((i) => i.status === 'ISSUED').length}</div>
                <div className="metric-lbl">Issued Invoices</div>
              </div>
              <div className="metric-card">
                <div className="metric-val">
                  ₹{invoices.reduce((acc, inv) => acc + Number(inv.subtotalBeforeTax || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
                <div className="metric-lbl">Total Sales (Before Tax)</div>
              </div>
              <div className="metric-card">
                <div className="metric-val">
                  ₹{invoices.reduce((acc, inv) => acc + Number(inv.grandTotal || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
                <div className="metric-lbl">Grand Total (With Tax)</div>
              </div>
            </div>

            {/* Create Invoice Form */}
            <div className="panel-card" style={{ marginBottom: '1.5rem' }}>
              <div className="panel-card-title">Create Sales Invoice</div>
              <form onSubmit={handleCreateInvoice}>
                <div className="form-grid" style={{ marginBottom: '1rem' }}>
                  <div className="form-group">
                    <label className="form-label">Invoice Date *</label>
                    <input
                      className="form-input"
                      type="date"
                      value={invDate}
                      onChange={(e) => setInvDate(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Customer Name *</label>
                    <input
                      className="form-input"
                      placeholder="e.g. Acme Industries Ltd"
                      value={invCustomerName}
                      onChange={(e) => setInvCustomerName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Assigned Sales Agent *</label>
                    <select
                      className="form-input"
                      value={invAgentId}
                      onChange={(e) => setInvAgentId(e.target.value)}
                      required
                    >
                      {agentsList.length === 0 ? (
                        <option value="">No active agents available</option>
                      ) : (
                        agentsList.map((agent) => (
                          <option key={agent.id} value={agent.id}>
                            {agent.agentCode} — {agent.firstName} {agent.lastName}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Invoice Number (Optional)</label>
                    <input
                      className="form-input"
                      placeholder="e.g. INV-2026-001 (auto-generates if blank)"
                      value={invNumber}
                      onChange={(e) => setInvNumber(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Customer Email</label>
                    <input
                      className="form-input"
                      type="email"
                      placeholder="finance@customer.com"
                      value={invCustomerEmail}
                      onChange={(e) => setInvCustomerEmail(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Customer Phone</label>
                    <input
                      className="form-input"
                      placeholder="+919876543210"
                      value={invCustomerPhone}
                      onChange={(e) => setInvCustomerPhone(e.target.value)}
                    />
                  </div>
                </div>

                {/* Line Items Editor */}
                <div style={{ textAlign: 'left', marginBottom: '0.75rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                    <label className="form-label" style={{ margin: 0, fontWeight: 700 }}>Invoice Line Items *</label>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={handleAddItemRow}
                      style={{ fontSize: '0.8rem', padding: '0.3rem 0.75rem' }}
                    >
                      + Add Item Line
                    </button>
                  </div>

                  <div className="data-table-container">
                    <table className="invoice-items-table">
                      <thead>
                        <tr>
                          <th style={{ width: '22%' }}>Product / Master</th>
                          <th style={{ width: '25%' }}>Description / Name</th>
                          <th style={{ width: '10%' }}>Qty</th>
                          <th style={{ width: '8%' }}>Unit</th>
                          <th style={{ width: '12%' }}>Unit Price (₹)</th>
                          <th style={{ width: '10%' }}>Tax %</th>
                          <th style={{ width: '8%' }}>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {invItems.map((item, index) => (
                          <tr key={index}>
                            <td>
                              <select
                                className="invoice-input"
                                value={item.productId}
                                onChange={(e) => handleProductSelect(index, e.target.value)}
                              >
                                <option value="">-- Custom Item --</option>
                                {productsList.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.productCode} ({p.name})
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td>
                              <input
                                className="invoice-input"
                                placeholder="Item name..."
                                value={item.productName}
                                onChange={(e) => handleItemChange(index, 'productName', e.target.value)}
                                required
                              />
                            </td>
                            <td>
                              <input
                                className="invoice-input"
                                value={item.quantity}
                                onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                                required
                              />
                            </td>
                            <td>
                              <input
                                className="invoice-input"
                                value={item.unit}
                                onChange={(e) => handleItemChange(index, 'unit', e.target.value)}
                              />
                            </td>
                            <td>
                              <input
                                className="invoice-input"
                                value={item.unitPrice}
                                onChange={(e) => handleItemChange(index, 'unitPrice', e.target.value)}
                                required
                              />
                            </td>
                            <td>
                              <input
                                className="invoice-input"
                                value={item.taxRatePct}
                                onChange={(e) => handleItemChange(index, 'taxRatePct', e.target.value)}
                                placeholder="18.00"
                              />
                            </td>
                            <td>
                              <button
                                type="button"
                                className="btn btn-danger"
                                style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}
                                onClick={() => handleRemoveItemRow(index)}
                                disabled={invItems.length <= 1}
                              >
                                ✕
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Realtime Totals Preview */}
                {(() => {
                  const totals = calculatePreviewTotals();
                  return (
                    <div className="invoice-summary-box">
                      <div className="summary-row subtotal-highlight">
                        <span>Subtotal (Before Tax) — Commission Basis:</span>
                        <span>₹{totals.subtotalBeforeTax}</span>
                      </div>
                      <div className="summary-row">
                        <span>Tax Total:</span>
                        <span>₹{totals.taxTotal}</span>
                      </div>
                      <div className="summary-row grand-total">
                        <span>Invoice Grand Total (Tax Inclusive):</span>
                        <span>₹{totals.grandTotal}</span>
                      </div>
                    </div>
                  );
                })()}

                <div className="form-group" style={{ marginTop: '1rem', textAlign: 'left' }}>
                  <label className="form-label">Notes / Payment Terms (Optional)</label>
                  <input
                    className="form-input"
                    placeholder="e.g. Net 30 payment terms"
                    value={invNotes}
                    onChange={(e) => setInvNotes(e.target.value)}
                  />
                </div>

                <button type="submit" className="btn btn-primary" style={{ marginTop: '1.25rem' }}>
                  Create & Persist Sales Invoice
                </button>
              </form>
            </div>

            {/* Saved Invoices Table */}
            <div className="panel-card">
              <div className="panel-card-title">Saved Sales Invoices</div>
              {invoicesLoading ? (
                <p style={{ color: 'var(--text-secondary)', padding: '1rem' }}>Loading invoices...</p>
              ) : invoices.length === 0 ? (
                <p style={{ color: 'var(--text-secondary)', padding: '1rem' }}>No sales invoices created yet.</p>
              ) : (
                <div className="data-table-container">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Invoice #</th>
                        <th>Date</th>
                        <th>Customer</th>
                        <th>Sales Agent</th>
                        <th>Subtotal (Pre-Tax)</th>
                        <th>Tax Total</th>
                        <th>Grand Total</th>
                        <th>Status</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoices.map((inv) => (
                        <tr key={inv.id}>
                          <td><strong>{inv.invoiceNumber}</strong></td>
                          <td>{inv.invoiceDate}</td>
                          <td>{inv.customerName}</td>
                          <td>{inv.agent ? `${inv.agent.firstName} ${inv.agent.lastName}` : inv.agentId}</td>
                          <td style={{ color: '#60a5fa', fontWeight: 600 }}>₹{inv.subtotalBeforeTax}</td>
                          <td>₹{inv.taxTotal}</td>
                          <td><strong>₹{inv.grandTotal}</strong></td>
                          <td>
                            <span className="badge badge-success">{inv.status}</span>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-secondary"
                              style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem' }}
                              onClick={() => handleViewInvoiceDetails(inv.id)}
                            >
                              View Details
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Details Modal */}
            {selectedInvoice && (
              <div className="modal-backdrop" onClick={() => setSelectedInvoice(null)}>
                <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
                  <div className="modal-header">
                    <div>
                      <h3 className="modal-title">Invoice {selectedInvoice.invoiceNumber}</h3>
                      <span className="badge badge-success" style={{ marginTop: '0.25rem' }}>
                        {selectedInvoice.status}
                      </span>
                    </div>
                    <button className="close-btn" onClick={() => setSelectedInvoice(null)}>✕</button>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1.25rem' }}>
                    <div>
                      <strong style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>CUSTOMER</strong>
                      <div style={{ fontWeight: 600 }}>{selectedInvoice.customerName}</div>
                      {selectedInvoice.customerEmail && <div style={{ fontSize: '0.85rem' }}>{selectedInvoice.customerEmail}</div>}
                      {selectedInvoice.customerPhone && <div style={{ fontSize: '0.85rem' }}>{selectedInvoice.customerPhone}</div>}
                    </div>
                    <div>
                      <strong style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>SALES AGENT</strong>
                      <div style={{ fontWeight: 600 }}>
                        {selectedInvoice.agent
                          ? `${selectedInvoice.agent.firstName} ${selectedInvoice.agent.lastName} (${selectedInvoice.agent.agentCode})`
                          : selectedInvoice.agentId}
                      </div>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                        Date: {selectedInvoice.invoiceDate}
                      </div>
                    </div>
                  </div>

                  <div className="data-table-container" style={{ marginBottom: '1rem' }}>
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Product / Item</th>
                          <th>Qty</th>
                          <th>Unit Price</th>
                          <th>Subtotal</th>
                          <th>Tax Rate</th>
                          <th>Tax Amount</th>
                          <th>Line Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedInvoice.items.map((item, idx) => (
                          <tr key={item.id}>
                            <td>{idx + 1}</td>
                            <td>{item.productName}</td>
                            <td>{item.quantity} {item.unit}</td>
                            <td>₹{item.unitPrice}</td>
                            <td>₹{item.lineSubtotal}</td>
                            <td>{item.taxRatePct}%</td>
                            <td>₹{item.taxAmount}</td>
                            <td><strong>₹{item.lineTotal}</strong></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="invoice-summary-box">
                    <div className="summary-row subtotal-highlight">
                      <span>Subtotal (Before Tax):</span>
                      <span>₹{selectedInvoice.subtotalBeforeTax}</span>
                    </div>
                    <div className="summary-row">
                      <span>Tax Total:</span>
                      <span>₹{selectedInvoice.taxTotal}</span>
                    </div>
                    <div className="summary-row grand-total">
                      <span>Grand Total:</span>
                      <span>₹{selectedInvoice.grandTotal}</span>
                    </div>
                  </div>

                  {selectedInvoice.notes && (
                    <div style={{ marginTop: '1rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                      <strong>Notes:</strong> {selectedInvoice.notes}
                    </div>
                  )}

                  <div style={{ marginTop: '1.25rem', textAlign: 'right' }}>
                    <button className="btn btn-secondary" onClick={() => setSelectedInvoice(null)}>
                      Close
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'tracking' && (
          <div className="admin-section" data-testid="sales-tracking-section">
            <div className="section-header">
              <h2 className="section-title">Phase 4 — Sales Tracking</h2>
              <p className="section-desc">
                Database-backed sales aggregation by reporting period, configured monthly target comparison, and Commission Matrix slab resolution.
              </p>
            </div>

            {/* Policy & Authority Banner */}
            <div className="policy-warning-banner" role="alert">
              <strong>⚖️ DEC-001 Policy Notice:</strong> Sales tracking aggregates strictly on <strong>SalesInvoice.subtotalBeforeTax</strong> (net of indirect taxes), serving as the authoritative qualification base for Phase 5 reporting. Invoice qualification rules remain open under client accounting policy (Decision D1).
            </div>

            {trackingError && (
              <div style={{ background: '#fef2f2', color: '#991b1b', padding: '0.85rem 1rem', borderRadius: '8px', marginBottom: '1rem', border: '1px solid #fecaca', fontSize: '0.875rem' }}>
                <strong>Error:</strong> {trackingError}
              </div>
            )}

            {/* Filter Controls Panel */}
            <div className="tracking-filter-panel">
              <form onSubmit={fetchTrackingData}>
                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginBottom: '1rem' }}>
                  <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Period Type:</span>
                  <button
                    type="button"
                    className={`btn ${trackingPeriodMode === 'month' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
                    onClick={() => setTrackingPeriodMode('month')}
                  >
                    Calendar Month (Targets Supported)
                  </button>
                  <button
                    type="button"
                    className={`btn ${trackingPeriodMode === 'custom' ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
                    onClick={() => setTrackingPeriodMode('custom')}
                  >
                    Custom Date Range
                  </button>
                </div>

                <div className="filter-row-grid">
                  {trackingPeriodMode === 'month' ? (
                    <div className="form-group">
                      <label className="form-label">Month (YYYY-MM) *</label>
                      <input
                        className="form-input"
                        type="text"
                        placeholder="2026-10"
                        value={trackingPeriod}
                        onChange={(e) => setTrackingPeriod(e.target.value)}
                        required
                      />
                    </div>
                  ) : (
                    <>
                      <div className="form-group">
                        <label className="form-label">Start Date *</label>
                        <input
                          className="form-input"
                          type="date"
                          value={trackingStartDate}
                          onChange={(e) => setTrackingStartDate(e.target.value)}
                          required
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">End Date *</label>
                        <input
                          className="form-input"
                          type="date"
                          value={trackingEndDate}
                          onChange={(e) => setTrackingEndDate(e.target.value)}
                          required
                        />
                      </div>
                    </>
                  )}

                  <div className="form-group">
                    <label className="form-label">Sales Agent</label>
                    <select
                      className="form-select"
                      value={trackingAgentId}
                      onChange={(e) => setTrackingAgentId(e.target.value)}
                    >
                      <option value="">All Sales Agents</option>
                      {trackingAgentsList.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.agentCode} — {a.firstName} {a.lastName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Sales Team</label>
                    <select
                      className="form-select"
                      value={trackingTeamId}
                      onChange={(e) => setTrackingTeamId(e.target.value)}
                    >
                      <option value="">All Sales Teams</option>
                      {trackingTeamsList.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Invoice Status</label>
                    <select
                      className="form-select"
                      value={trackingStatus}
                      onChange={(e) => setTrackingStatus(e.target.value)}
                    >
                      <option value="">All Statuses (Default)</option>
                      <option value="ISSUED">ISSUED Only</option>
                      <option value="PAID">PAID Only</option>
                      <option value="CANCELLED">CANCELLED Only</option>
                    </select>
                  </div>

                  <div className="form-group" style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      type="submit"
                      className="btn btn-primary"
                      style={{ flex: 1, height: '38px', whiteSpace: 'nowrap' }}
                      disabled={trackingLoading}
                    >
                      {trackingLoading ? 'Tracking...' : 'Apply Filters'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ height: '38px' }}
                      onClick={() => {
                        setTrackingPeriod('2026-10');
                        setTrackingStartDate('2026-10-01');
                        setTrackingEndDate('2026-10-31');
                        setTrackingPeriodMode('month');
                        setTrackingAgentId('');
                        setTrackingTeamId('');
                        setTrackingStatus('');
                      }}
                    >
                      Reset
                    </button>
                  </div>
                </div>

                {trackingPeriodMode === 'custom' && (
                  <div style={{ marginTop: '0.75rem', fontSize: '0.825rem', color: '#92400e', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '8px', padding: '0.65rem 0.85rem' }}>
                    ⚠️ <strong>Target Configuration Notice:</strong> Sales targets are configured on calendar months ('YYYY-MM'). Custom or partial date ranges report actual sales before tax and invoice counts, but leave target comparisons unconfigured without confirmed proration rules.
                  </div>
                )}
              </form>
            </div>

            {/* Loading State */}
            {trackingLoading && (
              <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                <span className="status-dot" style={{ display: 'inline-block', marginRight: '0.5rem' }}></span>
                Aggregating database invoices and matching targets...
              </div>
            )}

            {/* Content when data is loaded */}
            {!trackingLoading && trackingData && trackingData.summary && (
              <>
                {/* KPI Summary Cards */}
                <div className="tracking-kpi-grid">
                  <div className="tracking-kpi-card">
                    <span className="tracking-kpi-lbl">Total Sales (Before Tax)</span>
                    <div className="tracking-kpi-val highlight">₹{trackingData.summary.totalSalesBeforeTax}</div>
                    <span className="tracking-kpi-sub">Authoritative Commission Basis</span>
                  </div>

                  <div className="tracking-kpi-card">
                    <span className="tracking-kpi-lbl">Qualifying Invoices</span>
                    <div className="tracking-kpi-val">{trackingData.summary.totalInvoiceCount}</div>
                    <span className="tracking-kpi-sub">Across {trackingData.summary.totalAgentsCount} tracked agent{trackingData.summary.totalAgentsCount === 1 ? '' : 's'}</span>
                  </div>

                  <div className="tracking-kpi-card">
                    <span className="tracking-kpi-lbl">Configured Period Targets</span>
                    <div className="tracking-kpi-val">
                      {trackingData.summary.totalTargetAmount ? `₹${trackingData.summary.totalTargetAmount}` : '—'}
                    </div>
                    <span className="tracking-kpi-sub">
                      {trackingData.reportingPeriod.targetMatchingSupported ? `Month ${trackingData.reportingPeriod.targetPeriod}` : 'Custom Range (Unprorated)'}
                    </span>
                  </div>

                  <div className="tracking-kpi-card">
                    <span className="tracking-kpi-lbl">Overall Target Achievement</span>
                    <div className="tracking-kpi-val">
                      {trackingData.summary.totalAchievementPct || 'N/A'}
                    </div>
                    <span className="tracking-kpi-sub">
                      {trackingData.summary.totalAchievementPct ? 'Collective Achievement' : 'Zero or unconfigured target'}
                    </span>
                  </div>
                </div>

                {/* Invoice Status Breakdown Bar */}
                <div className="status-pill-row">
                  <span style={{ fontWeight: 600, color: 'var(--text-secondary)', marginRight: '0.5rem' }}>Status Breakdown:</span>
                  <span className="status-pill issued">
                    ISSUED: ₹{trackingData.summary.statusBreakdown.ISSUED?.sales || '0.00'} ({trackingData.summary.statusBreakdown.ISSUED?.count || 0} inv)
                  </span>
                  <span className="status-pill paid">
                    PAID: ₹{trackingData.summary.statusBreakdown.PAID?.sales || '0.00'} ({trackingData.summary.statusBreakdown.PAID?.count || 0} inv)
                  </span>
                  <span className="status-pill cancelled">
                    CANCELLED: ₹{trackingData.summary.statusBreakdown.CANCELLED?.sales || '0.00'} ({trackingData.summary.statusBreakdown.CANCELLED?.count || 0} inv)
                  </span>
                </div>

                {/* Agent Tracking Table */}
                <div className="panel-card" style={{ marginTop: '1.5rem' }}>
                  <div className="panel-card-title">
                    <span>Agent Sales Performance ({trackingData.reportingPeriod.startDate} to {trackingData.reportingPeriod.endDate})</span>
                    <span className="badge badge-info">{trackingData.agents.length} Agent{trackingData.agents.length === 1 ? '' : 's'}</span>
                  </div>

                  {trackingData.agents.length === 0 ? (
                    <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                      No qualifying sales invoices found for the selected reporting period and filter criteria.
                    </div>
                  ) : (
                    <div className="data-table-container">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Agent</th>
                            <th>Team</th>
                            <th>Invoices</th>
                            <th>Sales Before Tax</th>
                            <th>Target</th>
                            <th>Achievement %</th>
                            <th>Remaining</th>
                            <th>Commission Slab</th>
                            <th>Status Breakdown</th>
                          </tr>
                        </thead>
                        <tbody>
                          {trackingData.agents.map((item) => (
                            <tr key={item.agentId}>
                              <td>
                                <strong>{item.fullName}</strong>
                                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                  <code>{item.agentCode}</code> &bull; {item.email}
                                </div>
                              </td>
                              <td>
                                {item.team ? (
                                  <span style={{ fontWeight: 500 }}>{item.team.name}</span>
                                ) : (
                                  <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>Independent</span>
                                )}
                              </td>
                              <td>
                                <strong>{item.invoiceCount}</strong>
                              </td>
                              <td>
                                <strong style={{ color: '#065f46', fontSize: '0.95rem' }}>
                                  ₹{item.totalSalesBeforeTax}
                                </strong>
                              </td>
                              <td>
                                {item.target.configured && item.target.targetAmount ? (
                                  <span>₹{item.target.targetAmount}</span>
                                ) : (
                                  <span className="badge-target-missing" title={item.target.note || undefined}>
                                    {item.target.targetMatchingSupported ? 'Not Configured' : 'Custom Range'}
                                  </span>
                                )}
                              </td>
                              <td>
                                {item.target.achievementPctFormatted ? (
                                  <span
                                    className={
                                      Number(item.target.achievementPct || 0) >= 100
                                        ? 'badge-target-met'
                                        : 'badge-target-pending'
                                    }
                                  >
                                    {item.target.achievementPctFormatted}
                                  </span>
                                ) : (
                                  <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>—</span>
                                )}
                              </td>
                              <td>
                                {item.target.configured && item.target.targetAmount ? (
                                  item.target.remainingToTarget === '0.00' ? (
                                    <span className="badge-target-met">Target Met</span>
                                  ) : (
                                    <span>₹{item.target.remainingToTarget}</span>
                                  )
                                ) : (
                                  <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>—</span>
                                )}
                              </td>
                              <td>
                                {item.commissionMatrix.matched && item.commissionMatrix.tier ? (
                                  <span className="badge-slab-matched" title={`Range: ₹${item.commissionMatrix.tier.minSales} – ₹${item.commissionMatrix.tier.maxSales}`}>
                                    {item.commissionMatrix.tier.tierName || 'Matched Slab'} ({item.commissionMatrix.commissionRatePct}%)
                                  </span>
                                ) : (
                                  <span
                                    className="badge-slab-unmatched"
                                    title={item.commissionMatrix.unresolvedReason || 'Unmatched slab'}
                                  >
                                    Unmatched Slab
                                  </span>
                                )}
                              </td>
                              <td>
                                <div style={{ fontSize: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                                  {Number(item.statusBreakdown.byStatus.ISSUED?.count || 0) > 0 && (
                                    <span style={{ color: '#1d4ed8', fontWeight: 500 }}>
                                      ISSUED: ₹{item.statusBreakdown.byStatus.ISSUED.sales}
                                    </span>
                                  )}
                                  {Number(item.statusBreakdown.byStatus.PAID?.count || 0) > 0 && (
                                    <span style={{ color: '#065f46', fontWeight: 600 }}>
                                      PAID: ₹{item.statusBreakdown.byStatus.PAID.sales}
                                    </span>
                                  )}
                                  {Number(item.statusBreakdown.byStatus.CANCELLED?.count || 0) > 0 && (
                                    <span style={{ color: '#b91c1c' }}>
                                      CANCELLED: ₹{item.statusBreakdown.byStatus.CANCELLED.sales}
                                    </span>
                                  )}
                                  {item.invoiceCount === 0 && (
                                    <span style={{ color: 'var(--text-muted)' }}>0 Invoices</span>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Documentation & Regulatory Details */}
                <div className="panel-card" style={{ marginTop: '1.5rem', textAlign: 'left' }}>
                  <div className="panel-card-title">Accounting & Audit Specifications</div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                    <p><strong>• Sales Basis Rule:</strong> {trackingData.documentation.salesBasis}</p>
                    <p style={{ marginTop: '0.5rem' }}><strong>• Target Matching Rule:</strong> {trackingData.documentation.targetMatchingRule}</p>
                    <p style={{ marginTop: '0.5rem' }}><strong>• Commission Slab Lookup Rule:</strong> {trackingData.documentation.commissionMatrixRule}</p>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {activeTab === 'agent-report' && (
          <div className="section" data-testid="sales-agent-report-section">
            <div className="section-header">
              <h2>Phase 5 — Sales Agent Report</h2>
              <p>Individual agent performance, monthly target achievement, and commission matrix evaluation.</p>
            </div>

            {/* Filter / Selector Bar */}
            <form onSubmit={(e) => fetchAgentReport(undefined, e)} className="tracking-filter-panel" data-testid="agent-report-controls">
              <div className="filter-row-grid">
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                    Select Sales Agent
                  </label>
                  <select
                    className="input"
                    data-testid="report-agent-select"
                    value={reportAgentId}
                    onChange={(e) => {
                      setReportAgentId(e.target.value);
                      if (e.target.value) {
                        fetchAgentReport(e.target.value);
                      }
                    }}
                    style={{ width: '100%', padding: '0.55rem' }}
                  >
                    <option value="">-- Choose Sales Agent --</option>
                    {trackingAgentsList.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.agentCode} - {a.firstName} {a.lastName} {a.team ? `(${a.team.name})` : '(Independent)'}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                    Period Mode
                  </label>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      type="button"
                      className={`btn ${reportPeriodMode === 'month' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ padding: '0.55rem 0.75rem', fontSize: '0.8rem', flex: 1 }}
                      onClick={() => setReportPeriodMode('month')}
                      data-testid="report-mode-monthly"
                    >
                      Monthly
                    </button>
                    <button
                      type="button"
                      className={`btn ${reportPeriodMode === 'custom' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ padding: '0.55rem 0.75rem', fontSize: '0.8rem', flex: 1 }}
                      onClick={() => setReportPeriodMode('custom')}
                      data-testid="report-mode-custom"
                    >
                      Custom
                    </button>
                  </div>
                </div>

                {reportPeriodMode === 'month' ? (
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                      Reporting Period (YYYY-MM)
                    </label>
                    <input
                      type="text"
                      className="input"
                      placeholder="YYYY-MM (e.g. 2026-10)"
                      value={reportPeriod}
                      onChange={(e) => setReportPeriod(e.target.value)}
                      style={{ width: '100%', padding: '0.55rem' }}
                      data-testid="report-period-input"
                    />
                  </div>
                ) : (
                  <>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                        Start Date
                      </label>
                      <input
                        type="date"
                        className="input"
                        value={reportStartDate}
                        onChange={(e) => setReportStartDate(e.target.value)}
                        style={{ width: '100%', padding: '0.55rem' }}
                        data-testid="report-start-date"
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                        End Date
                      </label>
                      <input
                        type="date"
                        className="input"
                        value={reportEndDate}
                        onChange={(e) => setReportEndDate(e.target.value)}
                        style={{ width: '100%', padding: '0.55rem' }}
                        data-testid="report-end-date"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                    Invoice Status Filter
                  </label>
                  <select
                    className="input"
                    value={reportStatus}
                    onChange={(e) => setReportStatus(e.target.value)}
                    style={{ width: '100%', padding: '0.55rem' }}
                    data-testid="report-status-filter"
                  >
                    <option value="">All Invoices (Sales Basis: Subtotal)</option>
                    <option value="PAID">PAID Only (Confirmed Commission Policy)</option>
                    <option value="ISSUED">ISSUED Only (Pending Confirmation)</option>
                    <option value="CANCELLED">CANCELLED (Zero Value Basis)</option>
                  </select>
                </div>

                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={reportLoading || !reportAgentId}
                    style={{ flex: 1, padding: '0.6rem 1rem' }}
                    data-testid="generate-report-btn"
                  >
                    {reportLoading ? 'Loading...' : 'Generate Report'}
                  </button>
                </div>
              </div>
            </form>

            {reportError && (
              <div className="alert alert-error" style={{ marginBottom: '1.5rem', textAlign: 'left' }} data-testid="report-error-alert">
                <strong>Report Retrieval Error:</strong> {reportError}
              </div>
            )}

            {!reportData && !reportLoading && !reportError && (
              <div className="panel-card" style={{ padding: '3rem', textAlign: 'center' }} data-testid="report-empty-placeholder">
                <p style={{ color: 'var(--text-secondary)', fontSize: '1.05rem', marginBottom: '1rem' }}>
                  Select a sales agent and period above, then click <strong>Generate Report</strong> to view individual performance and commission calculations.
                </p>
                <span className="badge-slab-matched">Authoritative Sales Tracking Data</span>
              </div>
            )}

            {reportData && (
              <div data-testid="report-content-wrapper">
                {/* Header Card */}
                <div className="agent-report-header" data-testid="agent-report-header">
                  <div className="agent-profile-info">
                    <div className="agent-avatar-circle">
                      {(reportData.agent?.firstName?.[0] || reportData.agent?.fullName?.[0] || 'A')}
                      {(reportData.agent?.lastName?.[0] || '')}
                    </div>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <h3 style={{ margin: 0, fontSize: '1.35rem', color: 'var(--text-primary)' }}>
                          {reportData.agent?.fullName || `${reportData.agent?.firstName || ''} ${reportData.agent?.lastName || ''}`.trim()}
                        </h3>
                        <span className="report-chip" style={{ color: '#0f3e2e', fontWeight: 600 }}>
                          {reportData.agent?.agentCode}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                        {reportData.agent?.email} &bull; {reportData.agent?.team ? (
                          <span style={{ color: '#1d4ed8', fontWeight: 500 }}>Team: {reportData.agent.team.name}</span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)' }}>Independent Agent</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="report-metadata-chips">
                    <div className="report-chip">
                      <strong>Period:</strong> {reportData.period?.type === 'monthly' ? reportData.period.value : `${reportData.period?.startDate} to ${reportData.period?.endDate}`}
                    </div>
                    <div className="report-chip">
                      <strong>Status Filter:</strong> {reportData.filterStatus || 'ALL'}
                    </div>
                    <div className="report-chip">
                      <strong>Sales Basis:</strong> subtotalBeforeTax
                    </div>
                  </div>
                </div>

                {/* KPI Cards Grid */}
                <div className="stats-grid" style={{ marginBottom: '1.5rem' }}>
                  <div className="stat-card" data-testid="kpi-sales-before-tax">
                    <div className="stat-label">Sales Before Tax</div>
                    <div className="stat-value" style={{ color: '#065f46' }}>
                      ₹{reportData.performance?.totalSalesBeforeTax || '0.00'}
                    </div>
                    <div className="stat-desc">
                      Subtotal basis excluding GST
                    </div>
                  </div>

                  <div className="stat-card" data-testid="kpi-invoice-count">
                    <div className="stat-label">Qualifying Invoices</div>
                    <div className="stat-value" style={{ color: '#0f172a' }}>
                      {reportData.performance?.qualifyingInvoiceCount ?? 0}
                    </div>
                    <div className="stat-desc">
                      PAID: {reportData.performance?.statusBreakdown?.PAID?.count ?? 0} | ISSUED: {reportData.performance?.statusBreakdown?.ISSUED?.count ?? 0}
                    </div>
                  </div>

                  <div className="stat-card" data-testid="kpi-target-achievement">
                    <div className="stat-label">Target Achievement</div>
                    {reportData.target?.targetMatchingSupported ? (
                      reportData.target.configured ? (
                        <>
                          <div className="stat-value" style={{ color: '#065f46' }}>
                            {reportData.target.achievementPctFormatted}
                          </div>
                          <div className="stat-desc">
                            Target: ₹{reportData.target.targetAmount} {reportData.target.remainingToTarget !== '0.00' ? `(Rem: ₹${reportData.target.remainingToTarget})` : '(Met)'}
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="stat-value" style={{ color: 'var(--text-muted)' }}>None Set</div>
                          <div className="stat-desc">No target configured for {reportData.period?.value}</div>
                        </>
                      )
                    ) : (
                      <>
                        <div className="stat-value" style={{ color: '#b45309', fontSize: '1.3rem' }}>Custom Period</div>
                        <div className="stat-desc">Targets are configured monthly only</div>
                      </>
                    )}
                  </div>

                  <div className="stat-card" data-testid="kpi-commission">
                    <div className="stat-label">Commission Status</div>
                    {(reportData.commission?.status === 'CONFIRMED' || reportData.commission?.commissionStatus === 'CONFIRMED') ? (
                      <>
                        <div className="stat-value" style={{ color: '#065f46' }}>
                          ₹{reportData.commission.calculatedCommissionAmount || reportData.commission.commissionAmount || '0.00'}
                        </div>
                        <div className="stat-desc">
                          <span className="badge-commission-confirmed">CONFIRMED (Rate: {reportData.commission.commissionRatePct}%)</span>
                        </div>
                      </>
                    ) : (reportData.commission?.status === 'PENDING_POLICY_CONFIRMATION' || reportData.commission?.commissionStatus === 'PENDING_POLICY_CONFIRMATION') ? (
                      <>
                        <div className="stat-value" style={{ color: '#b45309', fontSize: '1.2rem' }}>
                          Pending Policy
                        </div>
                        <div className="stat-desc">
                          <span className="badge-commission-pending">
                            Provisional: ₹{reportData.commission.provisionalCommissionAmount || '0.00'} ({reportData.commission.commissionRatePct}%)
                          </span>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="stat-value" style={{ color: '#b91c1c', fontSize: '1.2rem' }}>
                          Unmatched Slab
                        </div>
                        <div className="stat-desc">
                          <span className="badge-commission-unmatched">No Active Tier Matches</span>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Commission Assessment & Policy Warning */}
                <div className="panel-card" style={{ marginBottom: '1.5rem', textAlign: 'left' }} data-testid="commission-policy-panel">
                  <div className="panel-card-title">Commission Matrix Evaluation & Governance</div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginTop: '0.75rem' }}>
                    <div style={{ padding: '0.75rem', background: '#f8fafc', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Applicable Commission Slab</div>
                      <div style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)', marginTop: '0.25rem' }}>
                        {reportData.commission?.tier ? (
                          `${reportData.commission.tier.tierName || 'Configured Tier'}: ₹${reportData.commission.tier.minSales} – ₹${reportData.commission.tier.maxSales}`
                        ) : reportData.commission?.tierRange ? (
                          `${reportData.commission.tierName || 'Configured Tier'}: ₹${reportData.commission.tierRange.minSales} – ₹${reportData.commission.tierRange.maxSales}`
                        ) : (
                          <span style={{ color: '#b91c1c' }}>No Tier Matched</span>
                        )}
                      </div>
                    </div>

                    <div style={{ padding: '0.75rem', background: '#f8fafc', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Configured Rate</div>
                      <div style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)', marginTop: '0.25rem' }}>
                        {reportData.commission?.commissionRatePct ? `${reportData.commission.commissionRatePct}%` : 'N/A'}
                      </div>
                    </div>

                    <div style={{ padding: '0.75rem', background: '#f8fafc', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Calculation Status</div>
                      <div style={{ marginTop: '0.25rem' }}>
                        {(reportData.commission?.status === 'CONFIRMED' || reportData.commission?.commissionStatus === 'CONFIRMED') && (
                          <span className="badge-commission-confirmed">CONFIRMED</span>
                        )}
                        {(reportData.commission?.status === 'PENDING_POLICY_CONFIRMATION' || reportData.commission?.commissionStatus === 'PENDING_POLICY_CONFIRMATION') && (
                          <span className="badge-commission-pending">PENDING CONFIRMATION</span>
                        )}
                        {(reportData.commission?.status === 'UNMATCHED_TIER' || reportData.commission?.commissionStatus === 'UNMATCHED_TIER') && (
                          <span className="badge-commission-unmatched">UNMATCHED TIER</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div style={{ marginTop: '1rem', fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                    <p><strong>Commission Determination:</strong> {reportData.commission?.explanation}</p>
                    {reportData.commission?.teamPoolSeparationNotice && (
                      <p style={{ marginTop: '0.5rem', color: 'var(--text-secondary)' }}>
                        <strong>Team Incentive Pool Rule:</strong> {reportData.commission.teamPoolSeparationNotice}
                      </p>
                    )}
                  </div>

                  {reportData.commission?.unresolvedDecision && (
                    <div className="policy-callout-box" data-testid="unresolved-decision-alert">
                      <strong>⚠️ Governance Notice (Decision D1 / DEC-001):</strong> {reportData.commission.unresolvedDecision}
                      <div style={{ marginTop: '0.35rem', fontSize: '0.8rem', opacity: 0.9 }}>
                        To view confirmed commission payout, filter by <code>PAID</code> status. Under unconfirmed status filters, commission is presented provisionally and cannot be approved.
                      </div>
                    </div>
                  )}

                  {reportData.target && !reportData.target.targetMatchingSupported && (
                    <div className="policy-callout-box info" data-testid="unsupported-target-alert">
                      <strong>ℹ️ Target Governance Notice:</strong> {reportData.target.note}
                    </div>
                  )}
                </div>

                {/* Status Breakdown Row */}
                <div className="status-pill-row" style={{ marginBottom: '1.5rem' }}>
                  <span style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>Invoice Status Sourcing:</span>
                  <span className="status-pill paid">
                    PAID: {reportData.performance?.statusBreakdown?.PAID?.count ?? 0} invoices (₹{reportData.performance?.statusBreakdown?.PAID?.sales || '0.00'})
                  </span>
                  <span className="status-pill issued">
                    ISSUED: {reportData.performance?.statusBreakdown?.ISSUED?.count ?? 0} invoices (₹{reportData.performance?.statusBreakdown?.ISSUED?.sales || '0.00'})
                  </span>
                  <span className="status-pill cancelled">
                    CANCELLED: {reportData.performance?.statusBreakdown?.CANCELLED?.count ?? 0} invoices (₹{reportData.performance?.statusBreakdown?.CANCELLED?.sales || '0.00'})
                  </span>
                </div>

                {/* Invoices List Table */}
                <div className="panel-card" style={{ textAlign: 'left', marginBottom: '1.5rem' }} data-testid="report-invoices-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                    <div className="panel-card-title">Contributing Invoices ({reportData.invoices?.length || 0})</div>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      Strict Basis: SalesInvoice.subtotalBeforeTax
                    </span>
                  </div>

                  {(!reportData.invoices || reportData.invoices.length === 0) ? (
                    <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                      No invoices recorded for this agent in the selected period.
                    </div>
                  ) : (
                    <div className="table-responsive">
                      <table className="data-table" data-testid="report-invoices-table">
                        <thead>
                          <tr>
                            <th>Invoice #</th>
                            <th>Date</th>
                            <th>Customer</th>
                            <th style={{ textAlign: 'right' }}>Subtotal Before Tax</th>
                            <th style={{ textAlign: 'right' }}>Tax (GST)</th>
                            <th style={{ textAlign: 'right' }}>Grand Total</th>
                            <th style={{ textAlign: 'center' }}>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {reportData.invoices.map((inv) => (
                            <tr key={inv.id}>
                              <td style={{ fontWeight: 600 }}>{inv.invoiceNumber}</td>
                              <td>{new Date(inv.invoiceDate).toLocaleDateString()}</td>
                              <td>{inv.customerName}</td>
                              <td style={{ textAlign: 'right', fontWeight: 600, color: '#065f46' }}>
                                ₹{inv.subtotalBeforeTax}
                              </td>
                              <td style={{ textAlign: 'right', color: 'var(--text-muted)' }}>
                                ₹{inv.taxTotal}
                              </td>
                              <td style={{ textAlign: 'right', color: 'var(--text-secondary)' }}>
                                ₹{inv.grandTotal}
                              </td>
                              <td style={{ textAlign: 'center' }}>
                                <span className={`status-pill ${inv.status.toLowerCase()}`}>
                                  {inv.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Audit & Compliance Specifications */}
                <div className="panel-card" style={{ textAlign: 'left' }} data-testid="report-specifications-card">
                  <div className="panel-card-title">Audit & Compliance Specifications</div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                    <p><strong>• Sales Basis Rule:</strong> {reportData.policyNotes?.salesBasisNote || reportData.policyDisclaimers?.salesBasis}</p>
                    <p style={{ marginTop: '0.5rem' }}><strong>• Target Matching Rule:</strong> {reportData.policyNotes?.targetMatchingRule || reportData.policyDisclaimers?.targetPolicy}</p>
                    <p style={{ marginTop: '0.5rem' }}><strong>• Decision D1 / Accounting Policy:</strong> {reportData.policyNotes?.decisionD1Notice || reportData.policyDisclaimers?.commissionPolicy}</p>
                    <p style={{ marginTop: '0.5rem' }}><strong>• Incentive Pool Isolation:</strong> {reportData.policyNotes?.teamPoolSeparation || reportData.policyDisclaimers?.teamPoolSeparation || 'Individual commission is isolated from team incentive pool.'}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'manager-dashboard' && (
          <div className="section" data-testid="sales-manager-dashboard-section">
            <div className="section-header">
              <h2>Phase 6 — Sales Manager Dashboard</h2>
              <p>Executive performance overview, team target tracking, agent leaderboard, and governance metrics.</p>
            </div>

            {/* Filter Controls Panel */}
            <form onSubmit={(e) => fetchDashboardData(undefined, e)} className="dashboard-filter-panel" data-testid="dashboard-filter-panel">
              <div className="dashboard-filter-grid">
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                    Period Mode
                  </label>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      type="button"
                      className={`btn ${dashPeriodMode === 'month' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ padding: '0.55rem 0.75rem', fontSize: '0.8rem', flex: 1 }}
                      onClick={() => setDashPeriodMode('month')}
                      data-testid="dash-mode-monthly"
                    >
                      Monthly
                    </button>
                    <button
                      type="button"
                      className={`btn ${dashPeriodMode === 'custom' ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ padding: '0.55rem 0.75rem', fontSize: '0.8rem', flex: 1 }}
                      onClick={() => setDashPeriodMode('custom')}
                      data-testid="dash-mode-custom"
                    >
                      Custom
                    </button>
                  </div>
                </div>

                {dashPeriodMode === 'month' ? (
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                      Reporting Month (YYYY-MM)
                    </label>
                    <input
                      type="text"
                      className="input"
                      placeholder="YYYY-MM (e.g. 2026-10)"
                      value={dashPeriod}
                      onChange={(e) => setDashPeriod(e.target.value)}
                      style={{ width: '100%', padding: '0.55rem' }}
                      data-testid="dash-period-input"
                    />
                  </div>
                ) : (
                  <>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                        Start Date
                      </label>
                      <input
                        type="date"
                        className="input"
                        value={dashStartDate}
                        onChange={(e) => setDashStartDate(e.target.value)}
                        style={{ width: '100%', padding: '0.55rem' }}
                        data-testid="dash-start-date"
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                        End Date
                      </label>
                      <input
                        type="date"
                        className="input"
                        value={dashEndDate}
                        onChange={(e) => setDashEndDate(e.target.value)}
                        style={{ width: '100%', padding: '0.55rem' }}
                        data-testid="dash-end-date"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                    Sales Team
                  </label>
                  <select
                    className="input"
                    value={dashTeamId}
                    onChange={(e) => setDashTeamId(e.target.value)}
                    style={{ width: '100%', padding: '0.55rem' }}
                    data-testid="dash-team-select"
                  >
                    <option value="">All Sales Teams</option>
                    {trackingTeamsList.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                    Team Lead
                  </label>
                  <select
                    className="input"
                    value={dashTeamLeadId}
                    onChange={(e) => setDashTeamLeadId(e.target.value)}
                    style={{ width: '100%', padding: '0.55rem' }}
                    data-testid="dash-teamlead-select"
                  >
                    <option value="">All Team Leads</option>
                    {trackingTeamsList
                      .filter((t) => t.teamLeadId)
                      .map((t) => {
                        const leadAgent = trackingAgentsList.find((a) => a.id === t.teamLeadId);
                        const leadLabel = leadAgent
                          ? `${leadAgent.firstName} ${leadAgent.lastName} (${t.name})`
                          : `Lead (${t.name})`;
                        return (
                          <option key={t.id} value={t.teamLeadId}>
                            {leadLabel}
                          </option>
                        );
                      })}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                    Sales Agent
                  </label>
                  <select
                    className="input"
                    value={dashAgentId}
                    onChange={(e) => setDashAgentId(e.target.value)}
                    style={{ width: '100%', padding: '0.55rem' }}
                    data-testid="dash-agent-select"
                  >
                    <option value="">All Sales Agents</option>
                    {trackingAgentsList.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.agentCode} - {a.firstName} {a.lastName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                    Invoice Status
                  </label>
                  <select
                    className="input"
                    value={dashStatus}
                    onChange={(e) => setDashStatus(e.target.value)}
                    style={{ width: '100%', padding: '0.55rem' }}
                    data-testid="dash-status-select"
                  >
                    <option value="">All Invoices (Pre-tax Subtotal)</option>
                    <option value="PAID">PAID Only (Confirmed Commission Policy)</option>
                    <option value="ISSUED">ISSUED Only (Pending Confirmation)</option>
                    <option value="CANCELLED">CANCELLED (Zero Value Basis)</option>
                  </select>
                </div>

                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={dashLoading}
                    style={{ flex: 2, padding: '0.6rem 0.75rem', fontSize: '0.85rem' }}
                    data-testid="apply-dashboard-filters"
                  >
                    {dashLoading ? 'Loading...' : 'Apply Filters'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleResetDashboardFilters}
                    disabled={dashLoading}
                    style={{ flex: 1, padding: '0.6rem 0.75rem', fontSize: '0.85rem' }}
                    data-testid="reset-dashboard-filters"
                  >
                    Reset
                  </button>
                </div>
              </div>
            </form>

            {dashError && (
              <div className="alert alert-error" style={{ marginBottom: '1.5rem', textAlign: 'left' }} data-testid="dashboard-error-alert">
                <strong>Dashboard Data Error:</strong> {dashError}
              </div>
            )}

            {dashLoading && !dashData && (
              <div className="panel-card" style={{ padding: '3rem', textAlign: 'center' }}>
                <p style={{ color: 'var(--text-secondary)' }}>Loading Manager Dashboard analytics...</p>
              </div>
            )}

            {dashData && (
              <div data-testid="dashboard-content-wrapper">
                {/* Active Period & Filters Banner */}
                <div className="status-pill-row" style={{ marginBottom: '1.5rem', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>Selected Period:</span>
                    <span className="report-chip" style={{ color: '#065f46', fontWeight: 600 }}>
                      {dashData.reportMetadata.reportingPeriod.period
                        ? `Monthly: ${dashData.reportMetadata.reportingPeriod.period}`
                        : `Custom: ${dashData.reportMetadata.reportingPeriod.startDate} to ${dashData.reportMetadata.reportingPeriod.endDate}`}
                    </span>
                    {dashData.reportMetadata.filterApplied.teamName && (
                      <span className="report-chip" style={{ color: '#1d4ed8', fontWeight: 500 }}>
                        Team: {dashData.reportMetadata.filterApplied.teamName}
                      </span>
                    )}
                    {dashData.reportMetadata.filterApplied.teamLeadName && (
                      <span className="report-chip" style={{ color: '#0f3e2e', fontWeight: 500 }}>
                        Lead: {dashData.reportMetadata.filterApplied.teamLeadName}
                      </span>
                    )}
                    {dashData.reportMetadata.filterApplied.agentName && (
                      <span className="report-chip" style={{ color: '#b45309', fontWeight: 500 }}>
                        Agent: {dashData.reportMetadata.filterApplied.agentName}
                      </span>
                    )}
                    {dashData.reportMetadata.filterApplied.status && (
                      <span className="report-chip" style={{ color: '#b91c1c', fontWeight: 500 }}>
                        Status: {dashData.reportMetadata.filterApplied.status}
                      </span>
                    )}
                  </div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Sales Basis: {dashData.kpis.salesBasis}
                  </span>
                </div>

                {/* KPI Cards Grid */}
                <div className="stats-grid" style={{ marginBottom: '1.5rem' }}>
                  <div className="stat-card" data-testid="kpi-dash-sales">
                    <div className="stat-label">Total Sales Before Tax</div>
                    <div className="stat-value" style={{ color: '#065f46' }}>
                      ₹{dashData.kpis.totalSalesBeforeTax}
                    </div>
                    <div className="stat-desc">
                      Pre-tax subtotal across active filters
                    </div>
                  </div>

                  <div className="stat-card" data-testid="kpi-dash-invoices">
                    <div className="stat-label">Invoices Count</div>
                    <div className="stat-value" style={{ color: '#0f172a' }}>
                      {dashData.kpis.totalInvoiceCount}
                    </div>
                    <div className="stat-desc" style={{ display: 'flex', gap: '0.35rem', marginTop: '0.35rem' }}>
                      <span style={{ color: '#065f46', fontWeight: 600 }}>PAID: {dashData.kpis.statusBreakdown.PAID.count}</span> &bull;
                      <span style={{ color: '#1d4ed8', fontWeight: 600 }}>ISSUED: {dashData.kpis.statusBreakdown.ISSUED.count}</span> &bull;
                      <span style={{ color: '#b91c1c', fontWeight: 600 }}>CAN: {dashData.kpis.statusBreakdown.CANCELLED.count}</span>
                    </div>
                  </div>

                  <div className="stat-card" data-testid="kpi-dash-targets">
                    <div className="stat-label">Target Achievement</div>
                    {dashData.kpis.targets.targetMatchingSupported ? (
                      dashData.kpis.targets.configured ? (
                        <>
                          <div className="stat-value" style={{ color: '#065f46' }}>
                            {dashData.kpis.targets.achievementPctFormatted}
                          </div>
                          <div className="stat-desc">
                            Target: ₹{dashData.kpis.targets.totalTargetAmount} {dashData.kpis.targets.remainingToTarget !== '0.00' ? `(Rem: ₹${dashData.kpis.targets.remainingToTarget})` : '(Met)'}
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="stat-value" style={{ color: 'var(--text-muted)' }}>Not Configured</div>
                          <div className="stat-desc">No active target for period</div>
                        </>
                      )
                    ) : (
                      <>
                        <div className="stat-value" style={{ color: '#b45309', fontSize: '1.25rem' }}>Custom Range</div>
                        <div className="stat-desc">Targets supported on monthly basis only</div>
                      </>
                    )}
                  </div>

                  <div className="stat-card" data-testid="kpi-dash-teams-agents">
                    <div className="stat-label">Teams & Agents</div>
                    <div className="stat-value" style={{ color: '#0f172a' }}>
                      {dashData.kpis.totalTeamsCount} <span style={{ fontSize: '1rem', fontWeight: 500 }}>Teams</span> &bull; {dashData.kpis.totalAgentsCount} <span style={{ fontSize: '1rem', fontWeight: 500 }}>Agents</span>
                    </div>
                    <div className="stat-desc">
                      Represented in selected reporting period
                    </div>
                  </div>

                  <div className="stat-card" data-testid="kpi-dash-commission">
                    <div className="stat-label">Commission Governance</div>
                    <div className="stat-value" style={{ fontSize: '1.15rem', color: dashData.kpis.commission.status === 'CONFIRMED' ? '#065f46' : '#b45309' }}>
                      {dashData.kpis.commission.status === 'CONFIRMED' ? 'CONFIRMED' : 'PENDING CONFIRMATION'}
                    </div>
                    <div className="stat-desc">
                      {dashData.kpis.commission.status === 'CONFIRMED' ? 'PAID rule confirmed' : 'DEC-001 policy pending'}
                    </div>
                  </div>
                </div>

                {/* Visualizations / Charts Grid */}
                <div className="dashboard-chart-grid">
                  {/* Chart 1: Sales by Team */}
                  <div className="chart-card" data-testid="chart-team-sales">
                    <div className="chart-title">Sales by Team</div>
                    <div className="chart-subtitle">Pre-tax sales contribution across active sales teams</div>

                    {dashData.charts.teamSalesDistribution.length === 0 ? (
                      <div style={{ color: 'var(--text-muted)', padding: '1rem 0' }}>No team sales recorded in this period.</div>
                    ) : (
                      dashData.charts.teamSalesDistribution.map((t) => (
                        <div key={t.teamId} className="bar-row">
                          <div className="bar-meta">
                            <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{t.teamName}</span>
                            <span style={{ color: '#065f46', fontWeight: 600 }}>₹{t.sales} ({t.percentage}%)</span>
                          </div>
                          <div className="bar-track">
                            <div className="bar-fill primary" style={{ width: `${Math.min(parseFloat(t.percentage) || 0, 100)}%` }}></div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Chart 2: Top Performing Agents */}
                  <div className="chart-card" data-testid="chart-agent-sales">
                    <div className="chart-title">Top Performing Agents</div>
                    <div className="chart-subtitle">Leading sales agents by subtotal revenue before tax</div>

                    {dashData.charts.topAgentsDistribution.length === 0 ? (
                      <div style={{ color: 'var(--text-muted)', padding: '1rem 0' }}>No agent sales recorded in this period.</div>
                    ) : (
                      dashData.charts.topAgentsDistribution.map((a, idx) => (
                        <div key={a.agentId} className="bar-row">
                          <div className="bar-meta">
                            <span>
                              <strong style={{ color: '#0f3e2e' }}>#{idx + 1}</strong> {a.fullName} <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>({a.agentCode})</span>
                            </span>
                            <span style={{ color: '#065f46', fontWeight: 600 }}>₹{a.sales}</span>
                          </div>
                          <div className="bar-track">
                            <div
                              className="bar-fill success"
                              style={{
                                width: `${
                                  parseFloat(dashData.kpis.totalSalesBeforeTax) > 0
                                    ? Math.min((parseFloat(a.sales) / parseFloat(dashData.kpis.totalSalesBeforeTax)) * 100, 100)
                                    : 0
                                }%`,
                              }}
                            ></div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Chart 3: Invoice Status Distribution */}
                  <div className="chart-card" data-testid="chart-status-distribution">
                    <div className="chart-title">Invoice Status Distribution</div>
                    <div className="chart-subtitle">Revenue volume by invoice status (PAID vs ISSUED vs CANCELLED)</div>

                    <div className="status-meter-bar">
                      {dashData.charts.invoiceStatusDistribution.map((s) => (
                        <div
                          key={s.status}
                          className={`meter-segment ${s.status.toLowerCase()}`}
                          style={{ width: `${Math.max(parseFloat(s.percentage) || 0, 0)}%` }}
                          title={`${s.status}: ₹${s.sales} (${s.percentage}%)`}
                        ></div>
                      ))}
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.75rem' }}>
                      {dashData.charts.invoiceStatusDistribution.map((s) => (
                        <div key={s.status} style={{ fontSize: '0.8rem' }}>
                          <span className={`status-pill ${s.status.toLowerCase()}`}>
                            {s.status}: {s.count} inv (₹{s.sales} &bull; {s.percentage}%)
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Chart 4: Target vs Achievement */}
                  <div className="chart-card" data-testid="chart-target-vs-achievement">
                    <div className="chart-title">Target vs. Achievement</div>
                    <div className="chart-subtitle">Period target progress comparison</div>

                    {dashData.charts.targetVsAchievement ? (
                      <div style={{ padding: '0.5rem 0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Configured Target:</span>
                          <span style={{ fontWeight: 600 }}>₹{dashData.charts.targetVsAchievement.targetAmount}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Actual Sales Achieved:</span>
                          <span style={{ fontWeight: 600, color: '#065f46' }}>₹{dashData.charts.targetVsAchievement.achievementAmount}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Overall Progress:</span>
                          <span style={{ fontWeight: 700, color: '#065f46' }}>{dashData.charts.targetVsAchievement.achievementPct}%</span>
                        </div>
                        <div className="bar-track" style={{ height: '10px', marginTop: '0.75rem' }}>
                          <div
                            className="bar-fill primary"
                            style={{ width: `${Math.min(parseFloat(dashData.charts.targetVsAchievement.achievementPct) || 0, 100)}%` }}
                          ></div>
                        </div>
                      </div>
                    ) : (
                      <div style={{ color: 'var(--text-muted)', padding: '1.5rem 0', fontSize: '0.85rem' }}>
                        {dashData.kpis.targets.note || 'Target comparison unavailable for selected filters/period.'}
                      </div>
                    )}
                  </div>
                </div>

                {/* Team Performance Table */}
                <div className="panel-card" style={{ textAlign: 'left', marginBottom: '1.5rem' }} data-testid="team-performance-panel">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                    <div className="panel-card-title">Team Performance Overview ({dashData.teamPerformance.length})</div>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      Authoritative Basis: SalesInvoice.subtotalBeforeTax
                    </span>
                  </div>

                  {dashData.teamPerformance.length === 0 ? (
                    <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                      No teams match the selected filter criteria.
                    </div>
                  ) : (
                    <div className="table-responsive">
                      <table className="data-table" data-testid="team-performance-table">
                        <thead>
                          <tr>
                            <th>Team Name</th>
                            <th>Team Lead</th>
                            <th style={{ textAlign: 'center' }}>Agents</th>
                            <th style={{ textAlign: 'right' }}>Sales Before Tax</th>
                            <th style={{ textAlign: 'right' }}>Configured Target</th>
                            <th style={{ textAlign: 'right' }}>Achievement %</th>
                            <th style={{ textAlign: 'right' }}>Remaining Target</th>
                            <th style={{ textAlign: 'center' }}>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {dashData.teamPerformance.map((t) => (
                            <tr key={t.teamId}>
                              <td style={{ fontWeight: 600 }}>
                                {t.teamName}
                                {t.isIndependentGroup && (
                                  <span style={{ marginLeft: '0.5rem', fontSize: '0.7rem', color: '#b45309' }}>[Unassigned]</span>
                                )}
                              </td>
                              <td>
                                {t.teamLead ? (
                                  <span>{t.teamLead.name} <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>({t.teamLead.code})</span></span>
                                ) : (
                                  <span style={{ color: 'var(--text-muted)' }}>None</span>
                                )}
                              </td>
                              <td style={{ textAlign: 'center' }}>{t.agentCount}</td>
                              <td style={{ textAlign: 'right', fontWeight: 600, color: '#065f46' }}>
                                ₹{t.totalSalesBeforeTax}
                              </td>
                              <td style={{ textAlign: 'right' }}>
                                {t.target.configured && t.target.targetAmount ? `₹${t.target.targetAmount}` : (
                                  <span style={{ color: 'var(--text-muted)' }}>None Set</span>
                                )}
                              </td>
                              <td style={{ textAlign: 'right' }}>
                                {t.target.achievementPctFormatted ? (
                                  <span style={{ color: '#065f46', fontWeight: 600 }}>{t.target.achievementPctFormatted}</span>
                                ) : (
                                  <span style={{ color: 'var(--text-muted)' }}>N/A</span>
                                )}
                              </td>
                              <td style={{ textAlign: 'right' }}>
                                {t.target.remainingToTarget ? `₹${t.target.remainingToTarget}` : (
                                  <span style={{ color: 'var(--text-muted)' }}>N/A</span>
                                )}
                              </td>
                              <td style={{ textAlign: 'center' }}>
                                {!t.isIndependentGroup && (
                                  <button
                                    type="button"
                                    className="action-link-btn"
                                    onClick={() => {
                                      setDashTeamId(t.teamId);
                                      fetchDashboardData({ teamId: t.teamId });
                                    }}
                                    data-testid={`filter-team-${t.teamId}`}
                                    title="Filter dashboard to this team"
                                  >
                                    Filter Team
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Sales Agent Leaderboard */}
                <div className="panel-card" style={{ textAlign: 'left', marginBottom: '1.5rem' }} data-testid="agent-leaderboard-panel">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                    <div className="panel-card-title">Sales Agent Leaderboard ({dashData.agentLeaderboard.length})</div>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      Ranked by Sales Before Tax (Tie-break: Invoices DESC, Code ASC)
                    </span>
                  </div>

                  {dashData.agentLeaderboard.length === 0 ? (
                    <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                      No agents found for the selected filter parameters.
                    </div>
                  ) : (
                    <div className="table-responsive">
                      <table className="data-table" data-testid="agent-leaderboard-table">
                        <thead>
                          <tr>
                            <th style={{ textAlign: 'center' }}>Rank</th>
                            <th>Agent</th>
                            <th>Team / Team Lead</th>
                            <th style={{ textAlign: 'right' }}>Sales Before Tax</th>
                            <th style={{ textAlign: 'center' }}>Invoices</th>
                            <th style={{ textAlign: 'right' }}>Target</th>
                            <th style={{ textAlign: 'right' }}>Achievement %</th>
                            <th style={{ textAlign: 'center' }}>Commission Status</th>
                            <th style={{ textAlign: 'center' }}>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {dashData.agentLeaderboard.map((ag) => (
                            <tr key={ag.agentId}>
                              <td style={{ textAlign: 'center' }}>
                                <span
                                  className={`leaderboard-rank-badge ${
                                    ag.rank === 1
                                      ? 'leaderboard-rank-1'
                                      : ag.rank === 2
                                      ? 'leaderboard-rank-2'
                                      : ag.rank === 3
                                      ? 'leaderboard-rank-3'
                                      : ''
                                  }`}
                                >
                                  {ag.rank}
                                </span>
                              </td>
                              <td>
                                <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{ag.fullName}</div>
                                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                  {ag.agentCode} &bull; {ag.email}
                                </div>
                              </td>
                              <td>
                                {ag.team ? (
                                  <div>
                                    <div style={{ color: '#1d4ed8', fontWeight: 500 }}>{ag.team.name}</div>
                                    {ag.teamLead && (
                                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                        Lead: {ag.teamLead.name}
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <span style={{ color: 'var(--text-muted)' }}>Independent</span>
                                )}
                              </td>
                              <td style={{ textAlign: 'right', fontWeight: 600, color: '#065f46' }}>
                                ₹{ag.totalSalesBeforeTax}
                              </td>
                              <td style={{ textAlign: 'center' }}>{ag.invoiceCount}</td>
                              <td style={{ textAlign: 'right' }}>
                                {ag.target.configured && ag.target.targetAmount ? `₹${ag.target.targetAmount}` : (
                                  <span style={{ color: 'var(--text-muted)' }}>None Set</span>
                                )}
                              </td>
                              <td style={{ textAlign: 'right' }}>
                                {ag.target.achievementPctFormatted ? (
                                  <span style={{ color: '#065f46', fontWeight: 600 }}>{ag.target.achievementPctFormatted}</span>
                                ) : (
                                  <span style={{ color: 'var(--text-muted)' }}>N/A</span>
                                )}
                              </td>
                              <td style={{ textAlign: 'center' }}>
                                {ag.commission.commissionStatus === 'CONFIRMED' && (
                                  <span className="badge-commission-confirmed">
                                    CONFIRMED (₹{ag.commission.calculatedCommissionAmount})
                                  </span>
                                )}
                                {ag.commission.commissionStatus === 'PENDING_POLICY_CONFIRMATION' && (
                                  <span className="badge-commission-pending">
                                    PENDING (Prov: ₹{ag.commission.provisionalCommissionAmount})
                                  </span>
                                )}
                                {ag.commission.commissionStatus === 'UNMATCHED_TIER' && (
                                  <span className="badge-commission-unmatched">UNMATCHED</span>
                                )}
                              </td>
                              <td style={{ textAlign: 'center' }}>
                                <button
                                  type="button"
                                  className="action-link-btn"
                                  onClick={() => navigateToAgentReport(ag.agentId)}
                                  data-testid={`view-agent-report-${ag.agentId}`}
                                  title="Open individual Sales Agent Report"
                                >
                                  View Report
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Audit & Policy Specifications */}
                <div className="panel-card" style={{ textAlign: 'left' }} data-testid="dashboard-disclaimers">
                  <div className="panel-card-title">Audit & Compliance Specifications</div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                    <p><strong>• Sales Basis Rule:</strong> {dashData.policyDisclaimers.salesBasis}</p>
                    <p style={{ marginTop: '0.5rem' }}><strong>• Target Policy:</strong> {dashData.policyDisclaimers.targetPolicy}</p>
                    <p style={{ marginTop: '0.5rem' }}><strong>• Decision D1 (Commission Eligibility):</strong> {dashData.policyDisclaimers.commissionPolicy}</p>
                    <p style={{ marginTop: '0.5rem' }}><strong>• Incentive Pool Isolation:</strong> {dashData.policyDisclaimers.teamPoolSeparation}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="footer">
        <p>SALES AGENT v1.0.0 &bull; Secure Commission Engine</p>
      </footer>
      </div>
    </div>
  );
};

export default App;

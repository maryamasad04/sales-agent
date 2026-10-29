import React, { useEffect, useState } from 'react';
import './App.css';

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

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<string>('overview');
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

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
  const [matrixLoading, setMatrixLoading] = useState<boolean>(false);
  const [matrixMessage, setMatrixMessage] = useState<string>('');
  const [matrixError, setMatrixError] = useState<string | null>(null);

  // Create tier form
  const [tierName, setTierName] = useState<string>('Tier 1');
  const [minSales, setMinSales] = useState<string>('100000.00');
  const [maxSales, setMaxSales] = useState<string>('200000.00');
  const [commissionRatePct, setCommissionRatePct] = useState<string>('10.00');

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
        if (err instanceof Error) {
          setError(err.message);
        } else {
          setError('Failed to reach backend');
        }
      } finally {
        setLoading(false);
      }
    };

    fetchHealth();
  }, []);

  const fetchSalesData = async () => {
    try {
      const [salesRes, pendingRes] = await Promise.all([
        fetch('/api/v1/sales'),
        fetch('/api/v1/sales/pending-attribution'),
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
      const res = await fetch(`/api/v1/sales/${resolveSaleId}/attribution`, {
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
      const res = await fetch('/api/v1/incentive-rules');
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
      const res = await fetch('/api/v1/incentive-rules', {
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
      const res = await fetch(`/api/v1/incentive-rules/${ruleId}/publish`, {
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
      const res = await fetch('/api/v1/incentive-calculations/preview', {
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
      const res = await fetch('/api/v1/incentive-calculations', {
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
      const res = await fetch(`/api/v1/incentive-calculations/${calcId}/approve`, {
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
      const res = await fetch('/api/v1/payouts', {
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
      const res = await fetch(`/api/v1/payouts/allocation/${allocId}/balance`);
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
      const res = await fetch('/api/v1/audit-logs');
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
      const res = await fetch('/api/v1/commission-matrix');
      if (res.ok) {
        const data = await res.json();
        setMatrixTiers(data.items || []);
      } else {
        const err = await res.json();
        setMatrixError(err.error?.message || 'Failed to fetch commission matrix');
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
    try {
      const res = await fetch('/api/v1/commission-matrix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tierName: tierName || null,
          minSales,
          maxSales,
          commissionRatePct,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMatrixError(data.error?.message || 'Failed to create commission tier');
      } else {
        setMatrixMessage(`Created commission tier '${data.tierName || data.id}' (${data.commissionRatePct}%) successfully!`);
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
    try {
      const res = await fetch(`/api/v1/commission-matrix/${editingTierId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tierName: editTierName || null,
          minSales: editMinSales,
          maxSales: editMaxSales,
          commissionRatePct: editCommissionRatePct,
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
      const res = await fetch(`/api/v1/commission-matrix/${tierId}/${action}`, {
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
      const res = await fetch(`/api/v1/commission-matrix/${tierId}`, {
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
      const res = await fetch(`/api/v1/commission-matrix/rate-lookup?salesAmount=${lookupSalesAmount}`);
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
        fetch('/api/v1/invoices'),
        fetch('/api/v1/agents?status=ACTIVE'),
        fetch('/api/v1/products?status=ACTIVE'),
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
      const res = await fetch('/api/v1/invoices', {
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
      const res = await fetch(`/api/v1/invoices/${invoiceId}`);
      if (res.ok) {
        const data = await res.json();
        setSelectedInvoice(data);
      }
    } catch {
      // Offline fallback
    }
  };

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    if (tab === 'sales') fetchSalesData();
    if (tab === 'rules') fetchRulesData();
    if (tab === 'matrix') fetchMatrixTiers();
    if (tab === 'invoices') fetchInvoicesData();
    if (tab === 'audit') fetchAuditLogs();
  };

  return (
    <div className="app-shell" data-testid="app-shell">
      <header className="navbar">
        <div className="brand">
          <div className="brand-icon">SA</div>
          <span className="brand-title">SALES AGENT</span>
        </div>
        <div className="status-badge" data-testid="status-badge">
          <span className="status-dot"></span>
          <span>Foundation Ready</span>
        </div>
      </header>

      <main className="main-content">
        <nav className="nav-tabs" aria-label="Application Modules">
          <button
            className={`nav-tab ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => handleTabChange('overview')}
          >
            Overview
          </button>
          <button
            className={`nav-tab ${activeTab === 'sales' ? 'active' : ''}`}
            onClick={() => handleTabChange('sales')}
          >
            Sales & Attribution
          </button>
          <button
            className={`nav-tab ${activeTab === 'rules' ? 'active' : ''}`}
            onClick={() => handleTabChange('rules')}
          >
            Incentive Rules
          </button>
          <button
            className={`nav-tab ${activeTab === 'matrix' ? 'active' : ''}`}
            onClick={() => handleTabChange('matrix')}
          >
            Commission Matrix
          </button>
          <button
            className={`nav-tab ${activeTab === 'invoices' ? 'active' : ''}`}
            onClick={() => handleTabChange('invoices')}
          >
            Sales Invoices
          </button>
          <button
            className={`nav-tab ${activeTab === 'calculations' ? 'active' : ''}`}
            onClick={() => handleTabChange('calculations')}
          >
            Calculations & Approvals
          </button>
          <button
            className={`nav-tab ${activeTab === 'payouts' ? 'active' : ''}`}
            onClick={() => handleTabChange('payouts')}
          >
            Payouts Ledger
          </button>
          <button
            className={`nav-tab ${activeTab === 'audit' ? 'active' : ''}`}
            onClick={() => handleTabChange('audit')}
          >
            Audit Trail
          </button>
        </nav>

        {activeTab === 'overview' && (
          <>
            <div className="hero-pill">Enterprise Sales & Commission Engine</div>
            <h1 className="hero-title">
              Welcome to <span className="gradient-text">SALES AGENT</span>
            </h1>
            <p className="hero-description">
              A high-performance, standalone sales management and dynamic commission calculation system.
              Architected for precision, transparency, and scalable performance.
            </p>

            <section className="cards-grid">
              <article className="card">
                <div className="card-tag">Architecture</div>
                <h2 className="card-title">Clean Foundation</h2>
                <p className="card-desc">
                  TypeScript-first monorepo structure separating React client and Express API with shared type safety.
                </p>
              </article>

              <article className="card">
                <div className="card-tag">Persistence</div>
                <h2 className="card-title">PostgreSQL + Prisma</h2>
                <p className="card-desc">
                  Structured database migration pipeline and schema management configured for PostgreSQL.
                </p>
              </article>

              <article className="card">
                <div className="card-tag">Reliability</div>
                <h2 className="card-title">Automated Testing</h2>
                <p className="card-desc">
                  Integrated Vitest test suites verifying API health endpoints and client shell rendering.
                </p>
              </article>
            </section>

            <aside className="backend-status-card" aria-label="Backend Service Status">
              <div className="backend-info">
                <span className="backend-label">Backend Health Endpoint:</span>
                <code className="backend-endpoint">GET /api/health</code>
              </div>
              <div className="backend-status">
                {loading && <span style={{ color: 'var(--text-secondary)' }}>Checking connection...</span>}
                {!loading && health && (
                  <span style={{ color: 'var(--badge-text)', fontWeight: 600 }}>
                    ● Connected ({health.app} v{health.version})
                  </span>
                )}
                {!loading && error && (
                  <span style={{ color: 'var(--accent-secondary)', fontWeight: 600 }}>
                    ✕ Backend offline ({error})
                  </span>
                )}
              </div>
            </aside>
          </>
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
                Configure individual sales agent commission slabs and rates. Separate from team incentive-pool calculation.
              </p>
            </div>

            {/* Documented Unresolved Decision Banner */}
            <div className="policy-warning-banner" role="alert">
              <strong>⚠️ Documented Unresolved Configuration:</strong> The client has specified 3 example tiers (₹1,00,000–₹2,00,000 @ 10%, ₹2,00,001–₹2,50,000 @ 12%, ₹2,50,001–₹3,00,000 @ 15%). The remaining slabs up to ₹10,00,000 and handling for gaps/below-minimum sales remain unresolved pending client confirmation. Unconfigured sales will <em>not</em> default to an assumed fallback rate.
            </div>

            {matrixMessage && (
              <div style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#34d399', padding: '0.85rem 1rem', borderRadius: '8px', marginBottom: '1rem', border: '1px solid rgba(16, 185, 129, 0.3)' }}>
                {matrixMessage}
              </div>
            )}

            {matrixError && (
              <div style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#f87171', padding: '0.85rem 1rem', borderRadius: '8px', marginBottom: '1rem', border: '1px solid rgba(239, 68, 68, 0.3)' }}>
                {matrixError}
              </div>
            )}

            <div className="metric-grid">
              <div className="metric-card">
                <div className="metric-val">{matrixTiers.length}</div>
                <div className="metric-lbl">Total Slabs</div>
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
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Slab Name</th>
                        <th>Sales Range (₹)</th>
                        <th>Rate (%)</th>
                        <th>Rate (Fraction)</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {matrixTiers.length === 0 ? (
                        <tr>
                          <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: '1.5rem' }}>
                            No commission tiers configured yet. Add range configurations below.
                          </td>
                        </tr>
                      ) : (
                        matrixTiers.map((t) => (
                          <tr key={t.id}>
                            <td><strong>{t.tierName || 'Unnamed Slab'}</strong></td>
                            <td>
                              <code>₹{Number(t.minSales).toLocaleString('en-IN')}</code> — <code>₹{Number(t.maxSales).toLocaleString('en-IN')}</code>
                            </td>
                            <td><strong style={{ color: '#34d399' }}>{t.commissionRatePct}%</strong></td>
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
                                onClick={() => handleStartEdit(t)}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => handleToggleTierStatus(t.id, t.status)}
                              >
                                {t.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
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

            {/* Edit Modal/Card if editing */}
            {editingTierId && (
              <div className="panel-card" style={{ marginBottom: '1.5rem', border: '1px solid rgba(99, 102, 241, 0.4)' }}>
                <div className="panel-card-title">Edit Commission Slab</div>
                <form onSubmit={handleUpdateTier}>
                  <div className="form-grid">
                    <div className="form-group">
                      <label className="form-label">Slab Name</label>
                      <input
                        className="form-input"
                        value={editTierName}
                        onChange={(e) => setEditTierName(e.target.value)}
                        placeholder="e.g. Tier 1 (₹1L to ₹2L)"
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Minimum Sales (₹)</label>
                      <input
                        className="form-input"
                        value={editMinSales}
                        onChange={(e) => setEditMinSales(e.target.value)}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Maximum Sales (₹)</label>
                      <input
                        className="form-input"
                        value={editMaxSales}
                        onChange={(e) => setEditMaxSales(e.target.value)}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Commission Rate (%)</label>
                      <input
                        className="form-input"
                        value={editCommissionRatePct}
                        onChange={(e) => setEditCommissionRatePct(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem' }}>
                    <button type="submit" className="btn btn-primary">Save Changes</button>
                    <button type="button" className="btn btn-secondary" onClick={() => setEditingTierId(null)}>Cancel</button>
                  </div>
                </form>
              </div>
            )}

            {/* Create Tier Form */}
            <div className="panel-card" style={{ marginBottom: '1.5rem' }}>
              <div className="panel-card-title">Add New Commission Slab</div>
              <form onSubmit={handleCreateTier}>
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">Slab Name (Optional)</label>
                    <input
                      className="form-input"
                      value={tierName}
                      onChange={(e) => setTierName(e.target.value)}
                      placeholder="e.g. Tier 1 (₹1L to ₹2L)"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Minimum Sales (₹)</label>
                    <input
                      className="form-input"
                      value={minSales}
                      onChange={(e) => setMinSales(e.target.value)}
                      placeholder="100000.00"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Maximum Sales (₹)</label>
                    <input
                      className="form-input"
                      value={maxSales}
                      onChange={(e) => setMaxSales(e.target.value)}
                      placeholder="200000.00"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Commission Rate (%)</label>
                    <input
                      className="form-input"
                      value={commissionRatePct}
                      onChange={(e) => setCommissionRatePct(e.target.value)}
                      placeholder="10.00"
                      required
                    />
                  </div>
                </div>
                <button type="submit" className="btn btn-primary" style={{ marginTop: '1rem' }}>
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
                    value={lookupSalesAmount}
                    onChange={(e) => setLookupSalesAmount(e.target.value)}
                    placeholder="225000.00"
                    required
                  />
                </div>
                <button type="submit" className="btn btn-secondary" disabled={lookupLoading}>
                  {lookupLoading ? 'Evaluating...' : 'Test Commission Slab'}
                </button>
              </form>

              {lookupResult && (
                <div style={{
                  background: lookupResult.matched ? 'rgba(16, 185, 129, 0.08)' : 'rgba(245, 158, 11, 0.08)',
                  border: `1px solid ${lookupResult.matched ? 'rgba(16, 185, 129, 0.3)' : 'rgba(245, 158, 11, 0.3)'}`,
                  borderRadius: '8px',
                  padding: '1rem',
                  textAlign: 'left',
                }}>
                  {lookupResult.matched ? (
                    <div>
                      <div style={{ color: '#34d399', fontWeight: 600, marginBottom: '0.25rem' }}>
                        ✓ Matched Active Slab: {lookupResult.tier?.tierName || lookupResult.tier?.id}
                      </div>
                      <div style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                        Range: <code>₹{Number(lookupResult.tier?.minSales).toLocaleString('en-IN')}</code> — <code>₹{Number(lookupResult.tier?.maxSales).toLocaleString('en-IN')}</code>
                      </div>
                      <div style={{ fontSize: '0.9rem', color: 'var(--text-primary)', marginTop: '0.25rem' }}>
                        Applicable Commission: <strong style={{ color: '#34d399' }}>{lookupResult.commissionRatePct}%</strong> (Rate factor: <code>{lookupResult.commissionRate}</code>)
                      </div>
                      <div style={{ fontSize: '0.9rem', color: 'var(--text-primary)', marginTop: '0.25rem' }}>
                        Estimated Commission: <strong>₹{(Number(lookupResult.salesAmount) * Number(lookupResult.commissionRatePct) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div style={{ color: '#fbbf24', fontWeight: 600, marginBottom: '0.25rem' }}>
                        ⚠️ Unresolved Sales Slab
                      </div>
                      <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', margin: 0 }}>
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
      </main>

      <footer className="footer">
        <p>SALES AGENT v1.0.0 &bull; Secure Commission Engine</p>
      </footer>
    </div>
  );
};

export default App;

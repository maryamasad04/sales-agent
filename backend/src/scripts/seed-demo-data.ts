import 'dotenv/config';
import {
  AdminRole,
  AgentStatus,
  AllocationMethod,
  AllocationStatus,
  ApprovalDecision,
  AttributionMethod,
  CalculationStatus,
  PoolFormulaType,
  InvoiceStatus,
  MatrixTierStatus,
  PayoutStatus,
  PeriodState,
  Prisma,
  ProductStatus,
  RuleStatus,
  SaleChannel,
  SaleStatus,
  TeamStatus,
  ValueBasis,
} from '@prisma/client';
import Decimal from 'decimal.js';
import { prisma } from '../config/prisma';
import { calculatePeriodIncentive } from '../engine';

export async function seedDemoData() {
  console.log('====================================================');
  console.log('STARTING REALISTIC DEMO DATA POPULATION (DEC-002, DEC-003)');
  console.log('====================================================\n');

  // Find system administrator for audit/approval attribution
  const admin = await prisma.administrator.findFirst({
    where: { role: AdminRole.ADMIN },
  });
  if (!admin) {
    throw new Error('No administrator found. Please ensure database has been seeded with an administrator.');
  }

  // ----------------------------------------------------
  // 1. PRODUCT MASTER (4 realistic products)
  // ----------------------------------------------------
  console.log('1. Populating Product Master...');
  const demoProducts = [
    {
      productCode: 'PRD-DEMO-001',
      name: 'Enterprise Cloud Suite',
      description: '[DEMO DATA] Full-stack enterprise cloud workflow license',
      unitPrice: new Prisma.Decimal('50000.00'),
      currency: 'INR',
      status: ProductStatus.ACTIVE,
    },
    {
      productCode: 'PRD-DEMO-002',
      name: 'AI Sales Copilot License',
      description: '[DEMO DATA] Predictive sales analytics & lead scoring copilot',
      unitPrice: new Prisma.Decimal('25000.00'),
      currency: 'INR',
      status: ProductStatus.ACTIVE,
    },
    {
      productCode: 'PRD-DEMO-003',
      name: 'Annual Premium Support',
      description: '[DEMO DATA] 24/7 dedicated enterprise support & SLA agreement',
      unitPrice: new Prisma.Decimal('15000.00'),
      currency: 'INR',
      status: ProductStatus.ACTIVE,
    },
    {
      productCode: 'PRD-DEMO-004',
      name: 'Security Compliance Module',
      description: '[DEMO DATA] SOC2 & ISO 27001 real-time audit compliance monitor',
      unitPrice: new Prisma.Decimal('10000.00'),
      currency: 'INR',
      status: ProductStatus.ACTIVE,
    },
  ];

  const createdProducts: Record<string, string> = {};
  for (const p of demoProducts) {
    const existing = await prisma.product.findUnique({ where: { productCode: p.productCode } });
    if (!existing) {
      const created = await prisma.product.create({ data: p });
      createdProducts[p.productCode] = created.id;
      console.log(`   + Created Product: ${p.productCode} (${p.name}) - ₹${p.unitPrice}`);
    } else {
      createdProducts[p.productCode] = existing.id;
      console.log(`   * Product already exists: ${p.productCode}`);
    }
  }

  // ----------------------------------------------------
  // 2. SALES AGENT MASTER (2 demo agents)
  // ----------------------------------------------------
  console.log('\n2. Populating Sales Agent Master...');
  const existingVikram = await prisma.salesAgent.findUnique({ where: { agentCode: 'AGT-001' } });
  const existingRohan = await prisma.salesAgent.findUnique({ where: { agentCode: 'AGT-OPT01' } });

  if (!existingVikram) {
    throw new Error('Expected baseline agent AGT-001 (Vikram Malhotra) was not found.');
  }

  const demoAgents = [
    {
      agentCode: 'AGT-DEMO01',
      firstName: 'Priya',
      lastName: 'Nair',
      email: 'priya.nair@demo-salesagent.com',
      phone: '+91 98765 22001',
      referralCode: 'REF-PRIYA-DEMO',
      status: AgentStatus.ACTIVE,
    },
    {
      agentCode: 'AGT-DEMO02',
      firstName: 'Ananya',
      lastName: 'Rao',
      email: 'ananya.rao@demo-salesagent.com',
      phone: '+91 98765 22002',
      referralCode: 'REF-ANANYA-DEMO',
      status: AgentStatus.ACTIVE,
    },
  ];

  const agentMap: Record<string, string> = {
    'AGT-001': existingVikram.id,
  };
  if (existingRohan) {
    agentMap['AGT-OPT01'] = existingRohan.id;
  }

  for (const a of demoAgents) {
    const existing = await prisma.salesAgent.findUnique({ where: { agentCode: a.agentCode } });
    if (!existing) {
      const created = await prisma.salesAgent.create({ data: a });
      agentMap[a.agentCode] = created.id;
      console.log(`   + Created Demo Agent: ${a.agentCode} (${a.firstName} ${a.lastName})`);
    } else {
      agentMap[a.agentCode] = existing.id;
      console.log(`   * Agent already exists: ${a.agentCode}`);
    }
  }

  // ----------------------------------------------------
  // 3. SALES TEAM MASTER & MEMBERSHIPS
  // ----------------------------------------------------
  console.log('\n3. Populating Sales Teams & Memberships...');
  let teamAlpha = await prisma.salesTeam.findUnique({ where: { name: 'Team Alpha' } });
  if (!teamAlpha) {
    teamAlpha = await prisma.salesTeam.create({
      data: {
        name: 'Team Alpha',
        description: 'Primary corporate solutions sales team',
        teamLeadId: existingVikram.id,
        status: TeamStatus.ACTIVE,
      },
    });
    console.log(`   + Created Team: Team Alpha (Lead: Vikram Malhotra)`);
  } else {
    console.log(`   * Team Alpha exists (Lead ID: ${teamAlpha.teamLeadId})`);
  }

  let teamBeta = await prisma.salesTeam.findUnique({ where: { name: 'Team Beta (Demo)' } });
  if (!teamBeta) {
    teamBeta = await prisma.salesTeam.create({
      data: {
        name: 'Team Beta (Demo)',
        description: '[DEMO DATA] Mid-market expansion sales team',
        teamLeadId: existingRohan ? existingRohan.id : agentMap['AGT-DEMO01'],
        status: TeamStatus.ACTIVE,
      },
    });
    console.log(`   + Created Team: Team Beta (Demo)`);
  } else {
    console.log(`   * Team Beta (Demo) exists`);
  }

  // Assign memberships for Team Alpha: Vikram Malhotra & Priya Nair
  const alphaMembers = [existingVikram.id, agentMap['AGT-DEMO01']];
  for (const agentId of alphaMembers) {
    const existing = await prisma.salesTeamMembership.findFirst({
      where: {
        teamId: teamAlpha.id,
        agentId,
        OR: [{ endDate: null }, { endDate: { gte: new Date('2026-10-01') } }],
      },
    });
    if (!existing) {
      await prisma.salesTeamMembership.create({
        data: {
          teamId: teamAlpha.id,
          agentId,
          startDate: new Date('2026-01-01'),
          endDate: null,
        },
      });
      console.log(`   + Assigned Agent ${agentId} to Team Alpha`);
    }
  }

  // Assign memberships for Team Beta (Demo): Rohan Sharma & Ananya Rao
  const betaMembers = [
    ...(existingRohan ? [existingRohan.id] : []),
    agentMap['AGT-DEMO02'],
  ];
  for (const agentId of betaMembers) {
    const existing = await prisma.salesTeamMembership.findFirst({
      where: {
        teamId: teamBeta.id,
        agentId,
        OR: [{ endDate: null }, { endDate: { gte: new Date('2026-10-01') } }],
      },
    });
    if (!existing) {
      await prisma.salesTeamMembership.create({
        data: {
          teamId: teamBeta.id,
          agentId,
          startDate: new Date('2026-01-01'),
          endDate: null,
        },
      });
      console.log(`   + Assigned Agent ${agentId} to Team Beta (Demo)`);
    }
  }

  // ----------------------------------------------------
  // 4. SALES COMMISSION MATRIX TIERS
  // ----------------------------------------------------
  console.log('\n4. Populating Commission Matrix Tiers...');
  // Baseline Tier 1 exists at [100,000.00, 200,000.00] @ 10.00%
  const demoTiers = [
    {
      tierName: 'Base Tier (Demo)',
      minSales: new Prisma.Decimal('0.00'),
      maxSales: new Prisma.Decimal('99999.99'),
      commissionRatePct: new Prisma.Decimal('5.00'),
      status: MatrixTierStatus.ACTIVE,
    },
    {
      tierName: 'Growth Tier (Demo)',
      minSales: new Prisma.Decimal('200000.01'),
      maxSales: new Prisma.Decimal('500000.00'),
      commissionRatePct: new Prisma.Decimal('15.00'),
      status: MatrixTierStatus.ACTIVE,
    },
    {
      tierName: 'Elite Tier (Demo)',
      minSales: new Prisma.Decimal('500000.01'),
      maxSales: new Prisma.Decimal('1000000.00'),
      commissionRatePct: new Prisma.Decimal('20.00'),
      status: MatrixTierStatus.ACTIVE,
    },
  ];

  for (const dt of demoTiers) {
    const existing = await prisma.commissionMatrixTier.findFirst({
      where: { tierName: dt.tierName },
    });
    if (!existing) {
      await prisma.commissionMatrixTier.create({ data: dt });
      console.log(`   + Created Tier: ${dt.tierName} [₹${dt.minSales} - ₹${dt.maxSales}] @ ${dt.commissionRatePct}%`);
    } else {
      console.log(`   * Tier already exists: ${dt.tierName}`);
    }
  }

  // ----------------------------------------------------
  // 5. SALES TARGETS (Period: 2026-10)
  // ----------------------------------------------------
  console.log('\n5. Populating Sales Targets (2026-10)...');
  const demoTargets = [
    // Team Alpha Target
    {
      teamId: teamAlpha.id,
      agentId: null,
      period: '2026-10',
      targetAmount: new Prisma.Decimal('300000.00'),
      currency: 'INR',
    },
    // Team Beta Target
    {
      teamId: teamBeta.id,
      agentId: null,
      period: '2026-10',
      targetAmount: new Prisma.Decimal('200000.00'),
      currency: 'INR',
    },
    // Agent Targets
    {
      teamId: null,
      agentId: existingVikram.id,
      period: '2026-10',
      targetAmount: new Prisma.Decimal('150000.00'),
      currency: 'INR',
    },
    {
      teamId: null,
      agentId: agentMap['AGT-DEMO01'],
      period: '2026-10',
      targetAmount: new Prisma.Decimal('150000.00'),
      currency: 'INR',
    },
    ...(existingRohan
      ? [
          {
            teamId: null,
            agentId: existingRohan.id,
            period: '2026-10',
            targetAmount: new Prisma.Decimal('100000.00'),
            currency: 'INR',
          },
        ]
      : []),
    {
      teamId: null,
      agentId: agentMap['AGT-DEMO02'],
      period: '2026-10',
      targetAmount: new Prisma.Decimal('100000.00'),
      currency: 'INR',
    },
  ];

  const targetIds: Record<string, string> = {};
  for (const t of demoTargets) {
    const existing = await prisma.salesTarget.findFirst({
      where: {
        teamId: t.teamId,
        agentId: t.agentId,
        period: t.period,
      },
    });
    if (!existing) {
      const created = await prisma.salesTarget.create({
        data: {
          teamId: t.teamId,
          agentId: t.agentId,
          period: t.period,
          targetAmount: t.targetAmount,
          currency: t.currency,
        },
      });
      const key = t.teamId ? `TEAM_${t.teamId}` : `AGENT_${t.agentId}`;
      targetIds[key] = created.id;
      console.log(`   + Created Target: Period ${t.period} - Target ₹${t.targetAmount}`);
    } else {
      const key = t.teamId ? `TEAM_${t.teamId}` : `AGENT_${t.agentId}`;
      targetIds[key] = existing.id;
      console.log(`   * Target already exists for Period ${t.period}`);
    }
  }

  // ----------------------------------------------------
  // 6. SALES INVOICES (4 realistic invoices)
  // ----------------------------------------------------
  console.log('\n6. Populating Sales Invoices (2026-10)...');
  const demoInvoices = [
    {
      invoiceNumber: 'INV-DEMO-202610-00001',
      invoiceDate: new Date('2026-10-05T00:00:00.000Z'),
      customerName: 'TechCorp India Pvt Ltd',
      customerEmail: 'billing@techcorp.in',
      customerPhone: '+91 99880 11001',
      agentId: existingVikram.id,
      currency: 'INR',
      status: InvoiceStatus.PAID,
      notes: '[DEMO DATA] Enterprise cloud rollout invoice for Q4 expansion',
      items: [
        {
          productId: createdProducts['PRD-DEMO-001'],
          productName: 'Enterprise Cloud Suite',
          quantity: new Prisma.Decimal('2.00'),
          unit: 'license',
          unitPrice: new Prisma.Decimal('50000.00'),
          lineSubtotal: new Prisma.Decimal('100000.00'),
          taxRatePct: new Prisma.Decimal('18.00'),
          taxAmount: new Prisma.Decimal('18000.00'),
          lineTotal: new Prisma.Decimal('118000.00'),
        },
        {
          productId: createdProducts['PRD-DEMO-003'],
          productName: 'Annual Premium Support',
          quantity: new Prisma.Decimal('1.00'),
          unit: 'year',
          unitPrice: new Prisma.Decimal('15000.00'),
          lineSubtotal: new Prisma.Decimal('15000.00'),
          taxRatePct: new Prisma.Decimal('18.00'),
          taxAmount: new Prisma.Decimal('2700.00'),
          lineTotal: new Prisma.Decimal('17700.00'),
        },
      ],
      subtotalBeforeTax: new Prisma.Decimal('115000.00'),
      taxTotal: new Prisma.Decimal('20700.00'),
      grandTotal: new Prisma.Decimal('135700.00'),
    },
    {
      invoiceNumber: 'INV-DEMO-202610-00002',
      invoiceDate: new Date('2026-10-12T00:00:00.000Z'),
      customerName: 'Apex Financial Services',
      customerEmail: 'accounts@apexfinancial.com',
      customerPhone: '+91 99880 11002',
      agentId: agentMap['AGT-DEMO01'],
      currency: 'INR',
      status: InvoiceStatus.PAID,
      notes: '[DEMO DATA] AI Sales Copilot licenses and compliance monitor for branch network',
      items: [
        {
          productId: createdProducts['PRD-DEMO-002'],
          productName: 'AI Sales Copilot License',
          quantity: new Prisma.Decimal('4.00'),
          unit: 'license',
          unitPrice: new Prisma.Decimal('25000.00'),
          lineSubtotal: new Prisma.Decimal('100000.00'),
          taxRatePct: new Prisma.Decimal('18.00'),
          taxAmount: new Prisma.Decimal('18000.00'),
          lineTotal: new Prisma.Decimal('118000.00'),
        },
        {
          productId: createdProducts['PRD-DEMO-004'],
          productName: 'Security Compliance Module',
          quantity: new Prisma.Decimal('2.00'),
          unit: 'instance',
          unitPrice: new Prisma.Decimal('10000.00'),
          lineSubtotal: new Prisma.Decimal('20000.00'),
          taxRatePct: new Prisma.Decimal('18.00'),
          taxAmount: new Prisma.Decimal('3600.00'),
          lineTotal: new Prisma.Decimal('23600.00'),
        },
      ],
      subtotalBeforeTax: new Prisma.Decimal('120000.00'),
      taxTotal: new Prisma.Decimal('21600.00'),
      grandTotal: new Prisma.Decimal('141600.00'),
    },
    {
      invoiceNumber: 'INV-DEMO-202610-00003',
      invoiceDate: new Date('2026-10-18T00:00:00.000Z'),
      customerName: 'Zenith Global Logistics',
      customerEmail: 'procurement@zenithlogistics.in',
      customerPhone: '+91 99880 11003',
      agentId: existingRohan ? existingRohan.id : agentMap['AGT-DEMO01'],
      currency: 'INR',
      status: InvoiceStatus.PAID,
      notes: '[DEMO DATA] Cloud infra setup and copilot integration for fleet dispatchers',
      items: [
        {
          productId: createdProducts['PRD-DEMO-001'],
          productName: 'Enterprise Cloud Suite',
          quantity: new Prisma.Decimal('1.00'),
          unit: 'license',
          unitPrice: new Prisma.Decimal('50000.00'),
          lineSubtotal: new Prisma.Decimal('50000.00'),
          taxRatePct: new Prisma.Decimal('18.00'),
          taxAmount: new Prisma.Decimal('9000.00'),
          lineTotal: new Prisma.Decimal('59000.00'),
        },
        {
          productId: createdProducts['PRD-DEMO-002'],
          productName: 'AI Sales Copilot License',
          quantity: new Prisma.Decimal('2.00'),
          unit: 'license',
          unitPrice: new Prisma.Decimal('25000.00'),
          lineSubtotal: new Prisma.Decimal('50000.00'),
          taxRatePct: new Prisma.Decimal('18.00'),
          taxAmount: new Prisma.Decimal('9000.00'),
          lineTotal: new Prisma.Decimal('59000.00'),
        },
      ],
      subtotalBeforeTax: new Prisma.Decimal('100000.00'),
      taxTotal: new Prisma.Decimal('18000.00'),
      grandTotal: new Prisma.Decimal('118000.00'),
    },
    {
      invoiceNumber: 'INV-DEMO-202610-00004',
      invoiceDate: new Date('2026-10-24T00:00:00.000Z'),
      customerName: 'Horizon Retail Ventures',
      customerEmail: 'finance@horizonretail.com',
      customerPhone: '+91 99880 11004',
      agentId: agentMap['AGT-DEMO02'],
      currency: 'INR',
      status: InvoiceStatus.ISSUED,
      notes: '[DEMO DATA] Store management copilot package with premium SLA',
      items: [
        {
          productId: createdProducts['PRD-DEMO-002'],
          productName: 'AI Sales Copilot License',
          quantity: new Prisma.Decimal('2.00'),
          unit: 'license',
          unitPrice: new Prisma.Decimal('25000.00'),
          lineSubtotal: new Prisma.Decimal('50000.00'),
          taxRatePct: new Prisma.Decimal('18.00'),
          taxAmount: new Prisma.Decimal('9000.00'),
          lineTotal: new Prisma.Decimal('59000.00'),
        },
        {
          productId: createdProducts['PRD-DEMO-003'],
          productName: 'Annual Premium Support',
          quantity: new Prisma.Decimal('1.00'),
          unit: 'year',
          unitPrice: new Prisma.Decimal('15000.00'),
          lineSubtotal: new Prisma.Decimal('15000.00'),
          taxRatePct: new Prisma.Decimal('18.00'),
          taxAmount: new Prisma.Decimal('2700.00'),
          lineTotal: new Prisma.Decimal('17700.00'),
        },
      ],
      subtotalBeforeTax: new Prisma.Decimal('65000.00'),
      taxTotal: new Prisma.Decimal('11700.00'),
      grandTotal: new Prisma.Decimal('76700.00'),
    },
  ];

  for (const inv of demoInvoices) {
    const existing = await prisma.salesInvoice.findUnique({
      where: { invoiceNumber: inv.invoiceNumber },
    });
    if (!existing) {
      await prisma.salesInvoice.create({
        data: {
          invoiceNumber: inv.invoiceNumber,
          invoiceDate: inv.invoiceDate,
          customerName: inv.customerName,
          customerEmail: inv.customerEmail,
          customerPhone: inv.customerPhone,
          agentId: inv.agentId,
          subtotalBeforeTax: inv.subtotalBeforeTax,
          taxTotal: inv.taxTotal,
          grandTotal: inv.grandTotal,
          currency: inv.currency,
          status: inv.status,
          notes: inv.notes,
          items: {
            create: inv.items,
          },
        },
      });
      console.log(`   + Created Invoice: ${inv.invoiceNumber} - Total ₹${inv.grandTotal} (${inv.status})`);
    } else {
      console.log(`   * Invoice already exists: ${inv.invoiceNumber}`);
    }
  }

  // ----------------------------------------------------
  // 7. SALES RECORDS & ATTRIBUTIONS (for Calculation Engine)
  // ----------------------------------------------------
  console.log('\n7. Populating Qualifying Sales Transactions & Attributions...');
  const demoTransactions = [
    {
      sourceTransactionId: 'TXN-DEMO-202610-001',
      businessOwnerRef: 'BO-DEMO-1001',
      saleDate: new Date('2026-10-05T10:00:00.000Z'),
      grossAmount: new Prisma.Decimal('135700.00'),
      eligibleAmount: new Prisma.Decimal('115000.00'),
      currency: 'INR',
      status: SaleStatus.QUALIFYING,
      channel: SaleChannel.MANUAL,
      agentId: existingVikram.id,
      method: AttributionMethod.MANUAL_ASSIGNMENT,
      notes: '[DEMO DATA] Linked to INV-DEMO-202610-00001 (Vikram Malhotra)',
    },
    {
      sourceTransactionId: 'TXN-DEMO-202610-002',
      businessOwnerRef: 'BO-DEMO-1002',
      saleDate: new Date('2026-10-12T14:30:00.000Z'),
      grossAmount: new Prisma.Decimal('141600.00'),
      eligibleAmount: new Prisma.Decimal('120000.00'),
      currency: 'INR',
      status: SaleStatus.QUALIFYING,
      channel: SaleChannel.REFERRAL,
      agentId: agentMap['AGT-DEMO01'],
      method: AttributionMethod.REFERRAL_CODE,
      referralCode: 'REF-PRIYA-DEMO',
      notes: '[DEMO DATA] Linked to INV-DEMO-202610-00002 (Priya Nair)',
    },
    {
      sourceTransactionId: 'TXN-DEMO-202610-003',
      businessOwnerRef: 'BO-DEMO-1003',
      saleDate: new Date('2026-10-18T11:15:00.000Z'),
      grossAmount: new Prisma.Decimal('118000.00'),
      eligibleAmount: new Prisma.Decimal('100000.00'),
      currency: 'INR',
      status: SaleStatus.QUALIFYING,
      channel: SaleChannel.MANUAL,
      agentId: existingRohan ? existingRohan.id : agentMap['AGT-DEMO01'],
      method: AttributionMethod.MANUAL_ASSIGNMENT,
      notes: '[DEMO DATA] Linked to INV-DEMO-202610-00003 (Rohan Sharma)',
    },
    {
      sourceTransactionId: 'TXN-DEMO-202610-004',
      businessOwnerRef: 'BO-DEMO-1004',
      saleDate: new Date('2026-10-24T16:45:00.000Z'),
      grossAmount: new Prisma.Decimal('76700.00'),
      eligibleAmount: new Prisma.Decimal('65000.00'),
      currency: 'INR',
      status: SaleStatus.QUALIFYING,
      channel: SaleChannel.REFERRAL,
      agentId: agentMap['AGT-DEMO02'],
      method: AttributionMethod.REFERRAL_CODE,
      referralCode: 'REF-ANANYA-DEMO',
      notes: '[DEMO DATA] Linked to INV-DEMO-202610-00004 (Ananya Rao)',
    },
  ];

  for (const txn of demoTransactions) {
    const existing = await prisma.salesRecord.findFirst({
      where: { sourceTransactionId: txn.sourceTransactionId },
    });
    if (!existing) {
      await prisma.salesRecord.create({
        data: {
          sourceSystem: 'SALES_INVOICE_BILLING',
          sourceTransactionId: txn.sourceTransactionId,
          businessOwnerRef: txn.businessOwnerRef,
          saleDate: txn.saleDate,
          grossAmount: txn.grossAmount,
          eligibleAmount: txn.eligibleAmount,
          currency: txn.currency,
          status: txn.status,
          channel: txn.channel,
          notes: txn.notes,
          attributions: {
            create: {
              agentId: txn.agentId,
              method: txn.method,
              referralCode: txn.referralCode || null,
              reason: 'Direct verified sales conversion',
              assignedBy: admin.id,
              isCurrent: true,
            },
          },
        },
      });
      console.log(`   + Created Qualifying Sale: ${txn.sourceTransactionId} (₹${txn.eligibleAmount})`);
    } else {
      console.log(`   * Sale already exists: ${txn.sourceTransactionId}`);
    }
  }

  // ----------------------------------------------------
  // 8. PUBLISHED INCENTIVE RULE VERSION
  // ----------------------------------------------------
  console.log('\n8. Populating Incentive Rule Version...');
  let demoRule = await prisma.incentiveRuleVersion.findFirst({
    where: { ruleName: 'Standard Incentive Policy 2026 (Demo)' },
  });

  if (!demoRule) {
    demoRule = await prisma.incentiveRuleVersion.create({
      data: {
        ruleName: 'Standard Incentive Policy 2026 (Demo)',
        version: 1,
        formulaType: PoolFormulaType.PERCENTAGE_OF_ELIGIBLE_SALES,
        valueBasis: ValueBasis.NET,
        belowTargetRate: new Prisma.Decimal('0.0500'), // 5%
        targetMetRate: new Prisma.Decimal('0.1000'),   // 10%
        tierThresholdPct: new Prisma.Decimal('100.00'),
        effectiveFrom: new Date('2026-01-01T00:00:00.000Z'),
        effectiveTo: null,
        status: RuleStatus.PUBLISHED,
        publishedAt: new Date('2026-01-01T00:00:00.000Z'),
        createdBy: admin.id,
      },
    });
    console.log(`   + Published Rule: ${demoRule.ruleName} (Below Target: 5%, Target Met: 10%)`);
  } else {
    console.log(`   * Rule already exists: ${demoRule.ruleName}`);
  }

  // ----------------------------------------------------
  // 9. INCENTIVE CALCULATION & APPROVAL (using Real Engine)
  // ----------------------------------------------------
  console.log('\n9. Executing Real Calculation Engine for Team Alpha (2026-10)...');
  // Team Alpha Target: ₹300,000.00
  // Qualifying sales in period: Vikram (₹115,000) + Priya (₹120,000) = ₹235,000.00
  // Achievement: 78.33% (below target)
  // Rate: 5% (below target rate)
  // Pool Amount: 5% * 235,000 = ₹11,750.00
  // Vikram Allocation: (115/235) * 11,750 = ₹5,750.00
  // Priya Allocation: (120/235) * 11,750 = ₹6,000.00

  const teamAlphaTarget = await prisma.salesTarget.findFirst({
    where: { teamId: teamAlpha.id, period: '2026-10' },
  });

  const existingCalc = await prisma.incentiveCalculation.findFirst({
    where: { teamId: teamAlpha.id, period: '2026-10' },
    include: { allocations: true },
  });

  let calculationId = existingCalc?.id;
  let vikramAllocationId = existingCalc?.allocations.find((a) => a.agentId === existingVikram.id)?.id;

  if (!existingCalc && teamAlphaTarget) {
    const engineOutput = calculatePeriodIncentive({
      targetAmount: '300000.00',
      eligibleSales: '235000.00',
      rule: {
        formulaType: PoolFormulaType.PERCENTAGE_OF_ELIGIBLE_SALES,
        belowTargetRate: '0.0500',
        targetMetRate: '0.1000',
        tierThresholdPct: '100.00',
      },
      allocation: {
        method: AllocationMethod.SALES_CONTRIBUTION,
        agents: [
          {
            agentId: existingVikram.id,
            agentCode: 'AGT-001',
            eligibleSalesAmount: '115000.00',
          },
          {
            agentId: agentMap['AGT-DEMO01'],
            agentCode: 'AGT-DEMO01',
            eligibleSalesAmount: '120000.00',
          },
        ],
      },
    });

    console.log(`   -> Engine calculated pool: ₹${engineOutput.pool.poolAmount} (${engineOutput.rateSelection.ruleTier} @ ${engineOutput.rateSelection.applicableRate})`);

    const createdCalc = await prisma.incentiveCalculation.create({
      data: {
        teamId: teamAlpha.id,
        ruleVersionId: demoRule.id,
        targetId: teamAlphaTarget.id,
        period: '2026-10',
        draftNumber: 1,
        targetAmount: new Prisma.Decimal('300000.00'),
        eligibleSales: new Prisma.Decimal('235000.00'),
        eligibleSaleCount: 2,
        achievementPct: new Prisma.Decimal(engineOutput.achievement.achievementPct.toString()),
        ruleTier: engineOutput.rateSelection.ruleTier || 'BELOW_TARGET',
        rate: new Prisma.Decimal(engineOutput.rateSelection.applicableRate.toString()),
        poolBasisType: 'ELIGIBLE_SALES_NET',
        poolBasisAmount: new Prisma.Decimal('235000.00'),
        poolUnrounded: new Prisma.Decimal(engineOutput.pool.poolUnrounded.toString()),
        poolAmount: new Prisma.Decimal(engineOutput.pool.poolAmount.toString()),
        allocationMethod: AllocationMethod.SALES_CONTRIBUTION,
        status: CalculationStatus.APPROVED,
        approvedAt: new Date('2026-10-26T15:00:00.000Z'),
        approvedBy: admin.id,
        sourceHash: 'DEMO-CALC-HASH-202610-ALPHA',
        allocations: {
          create: (engineOutput.allocation?.shares || []).map((alloc) => ({
            agentId: alloc.agentId,
            attributedSalesAmount: new Prisma.Decimal(alloc.attributedSalesAmount.toString()),
            rawShareAmount: new Prisma.Decimal(alloc.rawShareAmount.toString()),
            truncatedAmount: new Prisma.Decimal(alloc.truncatedAmount.toString()),
            roundingAdjustment: new Prisma.Decimal(alloc.roundingAdjustment.toString()),
            amount: new Prisma.Decimal(alloc.finalAmount.toString()),
            status: AllocationStatus.APPROVED,
          })),
        },
      },
      include: { allocations: true },
    });

    calculationId = createdCalc.id;
    vikramAllocationId = createdCalc.allocations.find((a) => a.agentId === existingVikram.id)?.id;
    console.log(`   + Created & Approved Calculation: Team Alpha (Pool ₹${createdCalc.poolAmount})`);
  } else {
    console.log(`   * Calculation already exists for Team Alpha (2026-10)`);
  }

  // ----------------------------------------------------
  // 10. PAYOUTS LEDGER (1 recorded payout for Vikram)
  // ----------------------------------------------------
  console.log('\n10. Populating Payouts Ledger...');
  if (vikramAllocationId) {
    const existingPayout = await prisma.payout.findFirst({
      where: { allocationId: vikramAllocationId },
    });

    if (!existingPayout) {
      await prisma.payout.create({
        data: {
          allocationId: vikramAllocationId,
          amount: new Prisma.Decimal('5750.00'),
          paidOn: new Date('2026-10-28T00:00:00.000Z'),
          paymentReference: 'PAY-DEMO-202610-001',
          status: PayoutStatus.RECORDED,
          recordedBy: admin.id,
          notes: '[DEMO DATA] October 2026 incentive payout via NEFT Transfer Ref #HDFC-99214',
        },
      });

      // Update allocation status to PAID
      await prisma.incentiveAllocation.update({
        where: { id: vikramAllocationId },
        data: { status: AllocationStatus.PAID },
      });

      console.log(`   + Recorded Payout: ₹5,750.00 to Vikram Malhotra (PAY-DEMO-202610-001)`);
    } else {
      console.log(`   * Payout already exists: ${existingPayout.paymentReference}`);
    }
  }

  console.log('\n====================================================');
  console.log('DEMO DATA SETUP COMPLETE!');
  console.log('====================================================\n');
}

if (require.main === module) {
  seedDemoData()
    .catch((err) => {
      console.error('[DEMO_SEED_ERROR]', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

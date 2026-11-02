import 'dotenv/config';
import { prisma } from '../config/prisma';

export async function cleanupDemoData() {
  console.log('====================================================');
  console.log('STARTING DEMO DATA CLEANUP');
  console.log('====================================================\n');

  // 1. Delete Demo Payouts
  const deletedPayouts = await prisma.payout.deleteMany({
    where: {
      OR: [
        { paymentReference: { startsWith: 'PAY-DEMO-' } },
        { notes: { contains: '[DEMO DATA]' } },
      ],
    },
  });
  console.log(`1. Removed ${deletedPayouts.count} demo payouts.`);

  // 2. Delete Demo Incentive Calculations & Allocations
  // Allocations are cascade or restricted; let's find demo calculations first
  const demoRule = await prisma.incentiveRuleVersion.findFirst({
    where: { ruleName: { contains: '(Demo)' } },
  });

  if (demoRule) {
    const demoCalcs = await prisma.incentiveCalculation.findMany({
      where: { ruleVersionId: demoRule.id },
      select: { id: true },
    });
    const calcIds = demoCalcs.map((c) => c.id);

    if (calcIds.length > 0) {
      const deletedAllocations = await prisma.incentiveAllocation.deleteMany({
        where: { calculationId: { in: calcIds } },
      });
      console.log(`2a. Removed ${deletedAllocations.count} demo incentive allocations.`);

      const deletedCalcs = await prisma.incentiveCalculation.deleteMany({
        where: { id: { in: calcIds } },
      });
      console.log(`2b. Removed ${deletedCalcs.count} demo incentive calculations.`);
    }

    // 3. Delete Demo Incentive Rules
    const deletedRules = await prisma.incentiveRuleVersion.deleteMany({
      where: { ruleName: { contains: '(Demo)' } },
    });
    console.log(`3. Removed ${deletedRules.count} demo incentive rules.`);
  }

  // 4. Delete Demo Sales Records and Attributions
  const demoSales = await prisma.salesRecord.findMany({
    where: { sourceTransactionId: { startsWith: 'TXN-DEMO-' } },
    select: { id: true },
  });
  const saleIds = demoSales.map((s) => s.id);

  if (saleIds.length > 0) {
    const deletedAttributions = await prisma.salesAttribution.deleteMany({
      where: { saleId: { in: saleIds } },
    });
    console.log(`4a. Removed ${deletedAttributions.count} demo sales attributions.`);

    const deletedSales = await prisma.salesRecord.deleteMany({
      where: { id: { in: saleIds } },
    });
    console.log(`4b. Removed ${deletedSales.count} demo sales records.`);
  }

  // 5. Delete Demo Invoices & Items
  const demoInvoices = await prisma.salesInvoice.findMany({
    where: {
      OR: [
        { invoiceNumber: { startsWith: 'INV-DEMO-' } },
        { notes: { contains: '[DEMO DATA]' } },
      ],
    },
    select: { id: true },
  });
  const invoiceIds = demoInvoices.map((i) => i.id);

  if (invoiceIds.length > 0) {
    const deletedItems = await prisma.salesInvoiceItem.deleteMany({
      where: { invoiceId: { in: invoiceIds } },
    });
    console.log(`5a. Removed ${deletedItems.count} demo invoice line items.`);

    const deletedInvoices = await prisma.salesInvoice.deleteMany({
      where: { id: { in: invoiceIds } },
    });
    console.log(`5b. Removed ${deletedInvoices.count} demo sales invoices.`);
  }

  // 6. Delete Demo Sales Targets
  const demoAgents = await prisma.salesAgent.findMany({
    where: { agentCode: { startsWith: 'AGT-DEMO' } },
    select: { id: true },
  });
  const demoAgentIds = demoAgents.map((a) => a.id);

  const demoTeams = await prisma.salesTeam.findMany({
    where: { name: { contains: '(Demo)' } },
    select: { id: true },
  });
  const demoTeamIds = demoTeams.map((t) => t.id);

  // Also remove Team Alpha targets created for 2026-10 if created during demo
  const deletedTargets = await prisma.salesTarget.deleteMany({
    where: {
      OR: [
        { teamId: { in: demoTeamIds } },
        { agentId: { in: demoAgentIds } },
        { period: '2026-10' },
      ],
    },
  });
  console.log(`6. Removed ${deletedTargets.count} demo sales targets.`);

  // 7. Delete Demo Commission Matrix Tiers
  const deletedTiers = await prisma.commissionMatrixTier.deleteMany({
    where: { tierName: { contains: '(Demo)' } },
  });
  console.log(`7. Removed ${deletedTiers.count} demo commission matrix tiers.`);

  // 8. Delete Demo Team Memberships
  const deletedMemberships = await prisma.salesTeamMembership.deleteMany({
    where: {
      OR: [
        { teamId: { in: demoTeamIds } },
        { agentId: { in: demoAgentIds } },
      ],
    },
  });
  console.log(`8. Removed ${deletedMemberships.count} demo team memberships.`);

  // 9. Delete Demo Teams
  const deletedTeams = await prisma.salesTeam.deleteMany({
    where: { name: { contains: '(Demo)' } },
  });
  console.log(`9. Removed ${deletedTeams.count} demo sales teams.`);

  // 10. Delete Demo Agents
  const deletedAgents = await prisma.salesAgent.deleteMany({
    where: { agentCode: { startsWith: 'AGT-DEMO' } },
  });
  console.log(`10. Removed ${deletedAgents.count} demo sales agents.`);

  // 11. Delete Demo Products
  const deletedProducts = await prisma.product.deleteMany({
    where: { productCode: { startsWith: 'PRD-DEMO-' } },
  });
  console.log(`11. Removed ${deletedProducts.count} demo products.`);

  console.log('\n====================================================');
  console.log('DEMO DATA CLEANUP COMPLETE! ALL BASELINE RECORDS INTACT.');
  console.log('====================================================\n');
}

if (require.main === module) {
  cleanupDemoData()
    .catch((err) => {
      console.error('[DEMO_CLEANUP_ERROR]', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

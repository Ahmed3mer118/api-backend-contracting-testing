import { salesService } from '../sales/sales.service.js';
import { purchaseService } from '../purchases/purchase.service.js';
import { contractorService, supplierService } from '../parties/party.service.js';
import { expenseService } from '../expenses/expense.service.js';
import { bankService } from '../banks/bank.service.js';
import { assetService } from '../assets/asset.service.js';
import { inventoryService } from '../inventory/inventory.service.js';
import { query } from '../../../config/database.js';

async function getTaxRate(projectId) {
  const result = await query(
    `SELECT value FROM construction_settings WHERE key = 'tax_rate' LIMIT 1`
  );
  if (!result.rows[0]?.value) return 0;
  const val = result.rows[0].value;
  const rate = typeof val === 'object' ? val.rate : val;
  return Number(rate) || 0;
}

export class ReportService {
  async getProfitReport(projectId, filters = {}) {
    const [
      salesTotals,
      purchaseTotals,
      contractorTotals,
      supplierTotals,
      expenseTotals,
      bankSummary,
      assetTotals,
    ] = await Promise.all([
      salesService.getTotals(projectId, filters),
      purchaseService.getTotals(projectId, filters),
      contractorService.getTotals(projectId, filters),
      supplierService.getTotals(projectId, filters),
      expenseService.getTotals(projectId, filters),
      bankService.getSummary(projectId, filters),
      assetService.getTotals(projectId, filters),
    ]);

    const revenue = Number(salesTotals.totalSales ?? 0);
    const costOfRevenue =
      Number(purchaseTotals.totalPurchases ?? 0) +
      Number(contractorTotals.totalPayments ?? 0) +
      Number(supplierTotals.totalPayments ?? 0);
    const latheDepreciation = Number(assetTotals.totalDepreciation ?? 0);
    const grossProfit = revenue - costOfRevenue - latheDepreciation;

    const generalExpenses = Number(expenseTotals.totalPayments ?? 0);
    const bankInterestCommissions =
      Number(bankSummary.total_interest ?? 0) + Number(bankSummary.total_expenses ?? 0);
    const furnitureDepreciation = 0;

    const netProfitBeforeTax =
      grossProfit - generalExpenses - bankInterestCommissions - furnitureDepreciation;

    const taxRate = await getTaxRate(projectId);
    const tax = netProfitBeforeTax > 0 ? netProfitBeforeTax * taxRate : 0;
    const netProfitAfterTax = netProfitBeforeTax - tax;

    const totalBankExpenses =
      Number(bankSummary.total_expenses ?? 0) + Number(bankSummary.total_withdrawals ?? 0);
    const netProfitLegacy = grossProfit - generalExpenses - totalBankExpenses - latheDepreciation;

    return {
      filters,
      sales: salesTotals,
      purchases: purchaseTotals,
      contractors: contractorTotals,
      suppliers: supplierTotals,
      expenses: expenseTotals,
      banks: bankSummary,
      assets: assetTotals,
      grossProfit,
      netProfit: netProfitAfterTax,
      netProfitLegacy,
      incomeStatement: {
        revenue,
        costOfRevenue,
        latheDepreciation,
        grossProfit,
        generalExpenses,
        bankInterestCommissions,
        furnitureDepreciation,
        netProfitBeforeTax,
        taxRate,
        tax,
        netProfitAfterTax,
      },
    };
  }

  async getFullReports(projectId, filters = {}) {
    const profit = await this.getProfitReport(projectId, filters);
    const [assets, banks, inventoryEntries, inventoryTotal] = await Promise.all([
      assetService.list(projectId, filters),
      bankService.list(projectId, filters),
      inventoryService.listEntries(projectId, filters),
      inventoryService.getGrandTotal(projectId, filters),
    ]);

    const inventoryItems = [];
    for (const entry of inventoryEntries) {
      for (const item of entry.items ?? []) {
        inventoryItems.push({
          warehouse: entry.warehouse_name_ar,
          entry_date: entry.entry_date,
          item_name: item.item_name_ar,
          category: item.category,
          quantity_in: item.quantity_in,
          quantity_out: item.quantity_out,
          remaining: item.remaining,
          unit: item.unit,
          line_total: item.line_total,
        });
      }
    }

    const bankRows = [];
    for (const bank of banks) {
      for (const tx of bank.transactions ?? []) {
        const deposit = tx.type === 'deposit' ? Number(tx.amount) : 0;
        const withdrawal = tx.type === 'withdrawal' ? Number(tx.amount) : 0;
        const expenseAmt = Number(tx.expense_amount ?? (tx.type === 'expense' ? tx.amount : 0));
        const interestAmt = Number(tx.interest_amount ?? (tx.type === 'interest' ? tx.amount : 0));
        const movement = deposit || withdrawal;
        bankRows.push({
          seq: bankRows.length + 1,
          client_name: tx.client_name,
          bank_name: bank.name_ar,
          deposit,
          withdrawal,
          expense_amount: expenseAmt,
          interest_amount: interestAmt,
          transaction_date: tx.transaction_date,
          balance: movement - (expenseAmt + interestAmt),
        });
      }
    }

    const totalAssetsValue = assets.reduce((s, a) => s + Number(a.netAsset ?? a.value ?? 0), 0);
    const totalBankBalance = banks.reduce((s, b) => s + Number(b.balance ?? 0), 0);
    const inventoryValue = Number(inventoryTotal?.grandTotal ?? 0);

    return {
      ...profit,
      lists: {
        inventory: inventoryItems,
        assets,
        banks: bankRows,
      },
      balanceSheet: {
        assets: {
          banks: totalBankBalance,
          inventory: inventoryValue,
          fixedAssets: totalAssetsValue,
          total: totalBankBalance + inventoryValue + totalAssetsValue,
        },
        liabilities: {
          suppliersDue: Number(profit.suppliers.totalDue ?? 0),
          total: Number(profit.suppliers.totalDue ?? 0),
        },
        equity: {
          netProfit: profit.incomeStatement.netProfitAfterTax,
        },
      },
    };
  }

  async getDailyJournalSummary(projectId, filters = {}) {
    const profitReport = await this.getProfitReport(projectId, filters);
    return { projectId, ...profitReport };
  }
}

export const reportService = new ReportService();

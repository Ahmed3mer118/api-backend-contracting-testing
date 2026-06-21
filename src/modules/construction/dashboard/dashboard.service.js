import { reportService } from '../reports/report.service.js';
import { projectService } from '../projects/project.service.js';

function bankExpenses(banks) {
  return Number(banks?.total_expenses ?? 0) + Number(banks?.total_withdrawals ?? 0);
}

export class DashboardService {
  async getOverview(filters = {}) {
    const { fromDate, toDate } = filters;
    const reportFilters = { fromDate, toDate };

    const projects = await projectService.getAll(filters);
    const reports = await Promise.all(
      projects.map((project) => reportService.getProfitReport(project.id, reportFilters))
    );

    const projectSummaries = projects.map((project, index) => {
      const report = reports[index];
      return {
        project,
        grossProfit: report.grossProfit,
        netProfit: report.netProfit,
        totalSales: report.sales.totalSales,
        totalPurchases: report.purchases.totalPurchases,
        totalContractors: report.contractors.totalPayments,
        totalSuppliers: report.suppliers.totalPayments,
        totalExpenses: report.expenses.totalPayments,
        totalDepreciation: report.assets.totalDepreciation,
        totalBankExpenses: bankExpenses(report.banks),
      };
    });

    const totals = projectSummaries.reduce(
      (acc, s) => ({
        grossProfit: acc.grossProfit + s.grossProfit,
        netProfit: acc.netProfit + s.netProfit,
        totalSales: acc.totalSales + s.totalSales,
        totalPurchases: acc.totalPurchases + s.totalPurchases,
        totalContractors: acc.totalContractors + s.totalContractors,
        totalSuppliers: acc.totalSuppliers + s.totalSuppliers,
        totalExpenses: acc.totalExpenses + s.totalExpenses,
        totalDepreciation: acc.totalDepreciation + s.totalDepreciation,
        totalBankExpenses: acc.totalBankExpenses + s.totalBankExpenses,
      }),
      {
        grossProfit: 0,
        netProfit: 0,
        totalSales: 0,
        totalPurchases: 0,
        totalContractors: 0,
        totalSuppliers: 0,
        totalExpenses: 0,
        totalDepreciation: 0,
        totalBankExpenses: 0,
      }
    );

    return { projects: projectSummaries, totals, projectCount: projects.length };
  }
}

export const dashboardService = new DashboardService();

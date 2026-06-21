/**
 * Construction module business calculations
 */

export function calculateDepreciation(assetValue, depreciationRate) {
  return Number(assetValue) * Number(depreciationRate);
}

export function calculateNetAsset(assetValue, totalDepreciation) {
  return Number(assetValue) - Number(totalDepreciation);
}

export function calculatePurchaseRunningTotal(items) {
  let total = 0;
  return items.map((item, index) => {
    total += Number(item.amount);
    return { ...item, runningTotal: total, rowNumber: index + 1 };
  });
}

export function calculateWarehouseRemaining(quantityIn, quantityOut) {
  return Number(quantityIn) - Number(quantityOut);
}

export function calculateGrossProfit({ totalSales, totalPurchases, totalContractors, totalSuppliers }) {
  return Number(totalSales) - (Number(totalPurchases) + Number(totalContractors) + Number(totalSuppliers));
}

export function calculateNetProfit({ grossProfit, totalGeneralExpenses, totalBankExpenses, totalDepreciation }) {
  return Number(grossProfit) - (Number(totalGeneralExpenses) + Number(totalBankExpenses) + Number(totalDepreciation));
}

export function sumByField(rows, field) {
  return rows.reduce((sum, row) => sum + Number(row[field] || 0), 0);
}

export function groupTotals(rows, groupField, amountFields) {
  const groups = {};
  rows.forEach((row) => {
    const key = row[groupField];
    if (!groups[key]) {
      groups[key] = Object.fromEntries(amountFields.map((f) => [f, 0]));
    }
    amountFields.forEach((f) => {
      groups[key][f] += Number(row[f] || 0);
    });
  });
  return groups;
}

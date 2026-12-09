import type { Snapshot } from '../../database/ledger'
import { acquisitionCost, completedSale } from '../../domain/records'

export function summarize({ purchases, sales, expenses }: Snapshot, start = '', end = '') {
  const inPeriod = (date: string) => (!start || date >= start) && (!end || date <= end)
  const units = new Map(purchases.map((unit) => [unit.id, unit]))
  const completed = sales.filter(completedSale)
  const saleByUnit = new Map(completed.flatMap((sale) => sale.unitId ? [[sale.unitId, sale] as const] : []))
  const available = purchases.filter((unit) => !unit.voided && !unit.unverified && !saleByUnit.has(unit.id))
  const periodSales = completed.filter((sale) => inPeriod(sale.date))
  const periodPurchases = purchases.filter((purchase) => !purchase.voided && inPeriod(purchase.date))

  let revenue = 0n
  let matchedRevenue = 0n
  let cogs = 0n
  let selling = 0n
  let matchedSales = 0
  let completeDirectCosts = 0
  for (const sale of periodSales) {
    revenue += BigInt(sale.price)
    const unit = units.get(sale.unitId ?? "")
    if (!unit) continue
    matchedSales++
    matchedRevenue += BigInt(sale.price)
    cogs += BigInt(acquisitionCost(unit))
    selling += BigInt(sale.sellingCosts ?? 0)
    if (unit.acquisitionCosts !== null && sale.sellingCosts !== null) completeDirectCosts++
  }

  const matchedSaleIds = new Set(completed.filter((sale) => sale.unitId).map((sale) => sale.id))
  const direct = expenses.filter((expense) => !expense.voided && expense.directSaleId && matchedSaleIds.has(expense.directSaleId) && inPeriod(expense.date))
    .reduce((total, expense) => total + BigInt(expense.amount), 0n)
  const operating = expenses.filter((expense) => !expense.voided && !expense.directSaleId && inPeriod(expense.date))
    .reduce((total, expense) => total + BigInt(expense.amount), 0n)
  const gross = matchedRevenue - cogs
  return {
    available, saleByUnit, revenue, cogs, gross, operating, direct, matchedSales, completeDirectCosts,
    soldCount: periodSales.length,
    purchaseCount: periodPurchases.length,
    purchaseSpending: periodPurchases.reduce((total, unit) => total + BigInt(acquisitionCost(unit)), 0n),
    inventoryValue: available.reduce((total, unit) => total + BigInt(acquisitionCost(unit)), 0n),
    contribution: gross - selling - direct,
    afterKnownCosts: gross - selling - direct - operating,
  }
}

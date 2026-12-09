import type { Snapshot } from '../../database/ledger'
import { completedSale, manilaDate, php } from '../../domain/records'
import { inventoryAgeDays } from './inventory-aging'
import { summarize } from './summary'

const cameraBrands = [
  'Blackmagic', 'Canon', 'DJI', 'Fujifilm', 'GoPro', 'Hasselblad', 'Kodak', 'Leica',
  'Nikon', 'Olympus', 'OM System', 'Panasonic', 'Pentax', 'Ricoh', 'Sigma', 'Sony',
]

function countBy(labels: string[]) {
  const counts = new Map<string, { label: string; count: number }>()
  for (const label of labels) {
    const key = label.toLocaleLowerCase('en-PH')
    const previous = counts.get(key)
    if (previous) previous.count++
    else counts.set(key, { label, count: 1 })
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
}

function brandOf(name: string) {
  const firstWords = name.toLowerCase()
  return cameraBrands.find((brand) => firstWords === brand.toLowerCase()
    || firstWords.startsWith(brand.toLowerCase() + ' ')) ?? 'Not recorded'
}

export function buildDashboard(snapshot: Snapshot, today = manilaDate(), start = '', end = '') {
  const inPeriod = (date: string) => (!start || date >= start) && (!end || date <= end)
  const totals = summarize(snapshot, start, end)
  const purchases = snapshot.purchases.filter((item) => !item.voided && inPeriod(item.date))
  const sales = snapshot.sales.filter(completedSale).filter((item) => !item.voided && inPeriod(item.date))
  const expenses = snapshot.expenses.filter((item) => !item.voided && inPeriod(item.date))
  const names = new Map(snapshot.purchases.map((unit) => [unit.id, unit.name]))
  const months = new Map<string, bigint>()
  const models: string[] = []
  const platforms: string[] = []
  for (const sale of sales) {
    const month = sale.date.slice(0, 7)
    months.set(month, (months.get(month) ?? 0n) + BigInt(sale.price))
    models.push(names.get(sale.unitId ?? "") ?? sale.name ?? 'Not recorded')
    const platform = 'platform' in sale && typeof sale.platform === 'string' ? sale.platform.trim() : ''
    platforms.push(platform || 'Not recorded')
  }
  const monthlyRevenue = [...months.keys()].sort().map((label) => ({ label, amount: months.get(label) ?? 0n }))
  const inventoryAging = ['0–30 days', '31–60 days', '61–90 days', '91+ days'].map((label) => ({ label, count: 0 }))
  for (const item of totals.available) {
    const days = inventoryAgeDays(item.date, today)
    const bucket = days <= 30 ? 0 : days <= 60 ? 1 : days <= 90 ? 2 : 3
    inventoryAging[bucket].count++
  }

  const recentActivities = [
    ...purchases.map(({ id, name, date, price, createdAt }) => ({
      id, label: name, type: 'Purchase', date, amount: BigInt(price), createdAt,
    })),
    ...sales.map(({ id, unitId, name, date, price, createdAt }) => ({
      id, label: names.get(unitId ?? "") ?? name ?? 'Unlinked sale', type: 'Sale', date, amount: BigInt(price), createdAt,
    })),
    ...expenses.map(({ id, name, date, amount, createdAt }) => ({
      id, label: name, type: 'Expense', date, amount: BigInt(amount), createdAt,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, 6)

  const insights: string[] = []
  if (sales.length) insights.push(`${sales.length} completed sales generated ${php(totals.revenue)} in the selected period.`)
  const missingCosts = totals.soldCount - totals.completeDirectCosts
  if (missingCosts) insights.push(`${missingCosts} completed sales are missing a verified unit or some direct costs. Reported profit is partial.`)
  const aging = inventoryAging[3].count
  if (aging) insights.push(`${aging} available items have been held for more than 90 days.`)
  return {
    monthlyRevenue, recentActivities, inventoryAging, insights,
    topModels: countBy(models).slice(0, 6),
    salesByBrand: countBy(models.map(brandOf)),
    salesByPlatform: countBy(platforms),
    averageSellingPrice: sales.length ? (totals.revenue + BigInt(Math.floor(sales.length / 2))) / BigInt(sales.length) : null,
    completeness: {
      matchedSales: totals.matchedSales, totalSales: totals.soldCount, completeDirectCosts: totals.completeDirectCosts,
    },
  }
}

import { describe, expect, it } from 'vitest'
import type { Snapshot } from '../../src/database/ledger'
import { buildDashboard } from '../../src/services/analytics/dashboard'

const createdAt = '2025-03-01T00:00:00Z'
const sample: Snapshot = {
  purchases: [
    { id: 'a', name: 'Sony A6000', date: '2025-02-01', price: 1800000, acquisitionCosts: 0, source: 'manual', createdAt },
    { id: 'b', name: 'sony a6000', date: '2025-02-02', price: 1800000, acquisitionCosts: null, source: 'manual', createdAt },
    { id: 'c', name: 'Canon M50', date: '2024-12-30', price: 2000000, acquisitionCosts: 0, source: 'manual', createdAt },
  ],
  sales: [
    { id: 'd', unitId: 'a', date: '2025-02-28', price: 2500001, sellingCosts: 20000, source: 'manual', createdAt },
    { id: 'e', unitId: 'b', date: '2025-03-01', price: 2500000, sellingCosts: null, source: 'manual', createdAt },
  ],
  expenses: [],
}

describe('dashboard analytics', () => {
  it('rounds average centavos, groups case variants, and never fabricates platforms', () => {
    const report = buildDashboard(sample, '2025-04-01')
    expect(report.averageSellingPrice).toBe(2500001n)
    expect(report.monthlyRevenue).toEqual([{ label: '2025-02', amount: 2500001n }, { label: '2025-03', amount: 2500000n }])
    expect(report.topModels).toEqual([{ label: 'Sony A6000', count: 2 }])
    expect(report.salesByBrand).toEqual([{ label: 'Sony', count: 2 }])
    expect(report.salesByPlatform).toEqual([{ label: 'Not recorded', count: 2 }])
    expect(report.completeness).toEqual({ matchedSales: 2, totalSales: 2, completeDirectCosts: 1 })
  })

  it('filters activities by reporting dates but retains present inventory aging', () => {
    const report = buildDashboard(sample, '2025-04-01', '2025-03-01', '2025-03-31')
    expect(report.monthlyRevenue).toEqual([{ label: '2025-03', amount: 2500000n }])
    expect(report.recentActivities.map(({ id }) => id)).toEqual(['e'])
    expect(report.inventoryAging[3].count).toBe(1)
    expect(buildDashboard(sample, '2025-04-01', '2025-04-01').averageSellingPrice).toBeNull()
  })
})

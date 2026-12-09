import { expect, test } from 'vitest'
import { reportingWeek } from '../../src/services/analytics/reporting-week'
import { buildReviewState } from '../../src/services/import-export/review-state'
import { previewSheets } from '../../src/services/import-export/workbook'

test('Manila reporting weeks begin on Monday and previous weeks end on Sunday across years', () => {
  expect(reportingWeek('2026-01-04')).toEqual({ start: '2025-12-29', end: '2026-01-04' })
  expect(reportingWeek('2026-01-05', true)).toEqual({ start: '2025-12-29', end: '2026-01-04' })
  expect(reportingWeek('2026-01-05')).toEqual({ start: '2026-01-05', end: '2026-01-05' })
})

test('sold historical units no longer need current-stock verification', () => {
  const { rows } = previewSheets('synthetic.xlsx', [
    { sheet: 'Purchases', data: [['ID', 'Item', 'Date', 'Amount'], ['P1', 'Synthetic Camera', '2025-01-01', '10']] },
  ])
  const historical = { rowId: rows[0].id, key: rows[0].identity!, file: 'synthetic.xlsx', sheet: 'Purchases', row: 2 }
  const purchase = { id: 'unit', source: 'historical' as const, historical, unverified: true,
    date: '2025-01-01', name: 'Synthetic Camera', price: 1000, acquisitionCosts: null, createdAt: '2025-01-01T00:00:00Z' }
  const sale = { id: 'sale', unitId: purchase.id, date: '2025-01-02', price: 2000, sellingCosts: null,
    createdAt: '2025-01-02T00:00:00Z', source: 'manual' as const }
  const unsold = buildReviewState(rows, [], { purchases: [purchase], sales: [], expenses: [] })
  expect(unsold.rows.filter(unsold.needsAttention)).toHaveLength(1)
  const sold = buildReviewState(rows, [], { purchases: [purchase], sales: [sale], expenses: [] })
  expect(sold.rows.filter(sold.needsAttention)).toHaveLength(0)
})

import { expect, test } from 'vitest'
import type { Purchase, Sale } from '../../src/domain/records'
import { recordCompleteness } from '../../src/services/analytics/record-completeness'

test('groups unknown fields by record and ignores zero costs and non-completed sales', () => {
  const base = { date: '2025-01-01', createdAt: '2025-01-01T00:00:00.000Z', source: 'manual' as const }
  const unit = { ...base, id: 'unit', name: 'Synthetic Camera', price: 10000, acquisitionCosts: 0 } satisfies Purchase
  const sale = { ...base, id: 'sale', unitId: unit.id, price: 25000, sellingCosts: 0, payment: 'paid', platform: 'Local' } satisfies Sale
  const failed = { ...sale, id: 'failed', outcome: 'failed' as const, price: null, sellingCosts: null }
  const unknown = { ...sale, id: 'unknown', unitId: undefined, sellingCosts: null, payment: 'unknown' as const, platform: ' ' }
  const purchases = [unit, { ...unit, id: 'missing', acquisitionCosts: null }]
  expect(recordCompleteness({ purchases, sales: [sale, failed, unknown], expenses: [] })).toMatchObject([
    { id: 'missing', missing: ['Additional acquisition costs'] },
    { id: 'unknown', missing: ['Verified inventory link', 'Direct selling costs', 'Confirmed payment status', 'Sales platform'] },
  ])
})

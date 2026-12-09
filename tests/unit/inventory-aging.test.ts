import { expect, test } from 'vitest'
import type { Purchase } from '../../src/domain/records'
import { agingInventory, agingThresholds, defaultThresholds } from '../../src/services/analytics/inventory-aging'

test('aging includes exact boundaries and shows one highest milestone per unit', () => {
  const unit = { id: 'synthetic', name: 'Synthetic camera', date: '2025-01-01',
    createdAt: '2025-01-01T00:00:00Z', price: 10000, acquisitionCosts: null, source: 'manual' } satisfies Purchase
  expect(agingInventory([unit], '2025-01-30', defaultThresholds)).toEqual([])
  expect(agingInventory([unit], '2025-01-31', defaultThresholds)).toMatchObject([{ age: 30, threshold: 30 }])
  expect(agingInventory([unit], '2025-03-02', defaultThresholds)).toMatchObject([{ age: 60, threshold: 60 }])
  expect(agingInventory([unit], '2025-04-01', defaultThresholds)).toMatchObject([{ age: 90, threshold: 90 }])
  expect(agingInventory([unit], '2025-01-03', [1, 2, 3])).toMatchObject([{ age: 2, threshold: 2 }])
  expect(agingThresholds.safeParse([30, 30, 90]).success).toBe(false)
  expect(agingThresholds.safeParse([0, 30, 90]).success).toBe(false)
})

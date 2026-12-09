import { expect, test } from 'vitest'
import { manilaDate, php, purchaseInput } from '../../src/domain/records'

const sample = {
  id: '126099f1-e181-42ec-8368-69b55a8b6841', name: 'Synthetic camera',
  date: '2025-01-01', price: '0.10', acquisitionCosts: '',
}

test('money parsing is exact and blank costs are unknown, not zero', () => {
  expect(purchaseInput.parse(sample)).toMatchObject({ price: 10, acquisitionCosts: null })
  expect(purchaseInput.parse({ ...sample, acquisitionCosts: '0' }).acquisitionCosts).toBe(0)
  expect(php(-900719925474099312n)).toBe('−₱9,007,199,254,740,993.12')
})

test.each(['1e3', '-1', '1.001', '1000000000'])('rejects malformed money %s', (price) => {
  expect(purchaseInput.safeParse({ ...sample, price }).success).toBe(false)
})

test('rejects invalid calendar dates and uses Manila rollover', () => {
  expect(purchaseInput.safeParse({ ...sample, date: '2025-02-30' }).success).toBe(false)
  expect(manilaDate(new Date('2025-01-01T16:00:00Z'))).toBe('2025-01-02')
})

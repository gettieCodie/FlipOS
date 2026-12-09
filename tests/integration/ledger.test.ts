import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { createLedger } from '../../src/database/ledger'
import { summarize } from '../../src/services/analytics/summary'

let ledger: ReturnType<typeof createLedger>
const purchase = {
  name: 'Synthetic Camera A', price: '18000.10', acquisitionCosts: '100.20', date: '2025-01-01',
}
const sale = { price: '25000.45', sellingCosts: '200.05', date: '2025-02-01' }

beforeEach(() => { ledger = createLedger(crypto.randomUUID()) })
afterEach(async () => { await ledger.db.delete() })

test('reloads transactions and separates COGS, operating costs and available stock', async () => {
  const first = crypto.randomUUID()
  await ledger.logPurchase({ ...purchase, id: first })
  await ledger.logPurchase({ ...purchase, id: crypto.randomUUID(), acquisitionCosts: '' })
  await ledger.logSale({ ...sale, unitId: first, id: crypto.randomUUID() })
  await ledger.logExpense({ id: crypto.randomUUID(), name: 'Synthetic stall fee', amount: '50.01', date: sale.date })
  const name = ledger.db.name
  ledger.db.close()
  ledger = createLedger(name)
  const snapshot = await ledger.read()
  expect(summarize(snapshot, '2025-02-01', '2025-02-28')).toMatchObject({
    revenue: 2500045n, cogs: 1810030n, gross: 690015n, contribution: 670010n,
    operating: 5001n, afterKnownCosts: 665009n, purchaseSpending: 0n,
    inventoryValue: 1800010n, soldCount: 1, matchedSales: 1, completeDirectCosts: 1,
  })
  expect(summarize(snapshot).available).toHaveLength(1)
})

test('prevents duplicate transaction IDs and competing sales', async () => {
  const unitId = crypto.randomUUID()
  const record = { ...purchase, id: unitId }
  await ledger.logPurchase(record)
  await expect(ledger.logPurchase(record)).rejects.toThrow()
  const competing = await Promise.allSettled([
    ledger.logSale({ ...sale, id: crypto.randomUUID(), unitId }),
    ledger.logSale({ ...sale, id: crypto.randomUUID(), unitId }),
  ])
  expect(competing.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
  expect((await ledger.read()).sales).toHaveLength(1)
})

test('rejects an unknown unit and a sale preceding acquisition without writing', async () => {
  const unitId = crypto.randomUUID()
  const record = { ...sale, unitId, id: crypto.randomUUID(), date: '2024-12-31' }
  await expect(ledger.logSale(record)).rejects.toThrow('no longer exists')
  await ledger.logPurchase({ ...purchase, id: unitId })
  await expect(ledger.logSale(record)).rejects.toThrow('predate')
  expect((await ledger.read()).sales).toEqual([])
})

test('keeps unknown direct costs visible and represents a loss', async () => {
  const unitId = crypto.randomUUID()
  await ledger.logPurchase({ ...purchase, id: unitId, acquisitionCosts: '' })
  await ledger.logSale({ ...sale, unitId, id: crypto.randomUUID(), price: '17000.00', sellingCosts: '' })
  expect(summarize(await ledger.read())).toMatchObject({
    completeDirectCosts: 0, matchedSales: 1, afterKnownCosts: -100010n,
  })
})

test('the current schema opens a version 1 ledger without rewriting existing rows', async () => {
  const v1 = new Dexie(ledger.db.name)
  v1.version(1).stores({ purchases: 'id,date', sales: 'id,&unitId,date', expenses: 'id,date' })
  const record = {
    id: crypto.randomUUID(), name: 'Synthetic v1 unit', date: '2025-01-01',
    price: 4205, acquisitionCosts: null, createdAt: '2025-01-01T00:00:00.000Z', source: 'manual',
  }
  await v1.table('purchases').add(record)
  v1.close()
  expect((await ledger.read()).purchases).toEqual([record])
  expect(await ledger.db.conversations.count()).toBe(0)
})

test('v4 preserves legacy historical purchases but does not treat them as verified stock', async () => {
  const previous = new Dexie(ledger.db.name)
  previous.version(1).stores({ purchases: 'id,date', sales: 'id,&unitId,date', expenses: 'id,date' })
  previous.version(2).stores({ conversations: 'id,updatedAt', messages: 'id,conversationId', drafts: 'id,conversationId,messageId' })
  previous.version(3).stores({
    purchases: 'id,date,&historical.key', sales: 'id,&unitId,date,&historical.key', expenses: 'id,date,&historical.key',
  })
  const row = { id: crypto.randomUUID(), name: 'Synthetic legacy unit', date: '2025-01-01',
    price: 4205, acquisitionCosts: null, createdAt: '2025-01-01T00:00:00.000Z' }
  await previous.table('purchases').bulkAdd([
    { ...row, source: 'historical', historical: { key: 'test', rowId: 'test', file: 'Synthetic.xlsx', sheet: 'Purchases', row: 2 } },
    { ...row, id: crypto.randomUUID(), source: 'manual' },
  ])
  previous.close()
  const records = await ledger.read()
  expect(records.purchases).toHaveLength(2)
  expect(records.purchases.find((record) => record.source === 'historical')).toMatchObject({ id: row.id, unverified: true })
  expect(summarize(records).available.map((record) => record.source)).toEqual(['manual'])
})

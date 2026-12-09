import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { expect, test } from 'vitest'
import { createLedger } from '../../src/database/ledger'
import { createVoidRecord } from '../../src/database/void-record'
import { summarize } from '../../src/services/analytics/summary'
import { captureLedger, restoreLedger } from '../../src/services/backup/archive'

test('voids are audited and release one unit without losing its original sale', async () => {
  const database = createLedger(crypto.randomUUID())
  const restored = createLedger(crypto.randomUUID())
  const voidRecord = createVoidRecord(database)
  const unitId = crypto.randomUUID()
  const saleId = crypto.randomUUID()
  const expenseId = crypto.randomUUID()
  const date = '2025-01-01'
  try {
    await database.logPurchase({ id: unitId, name: 'Synthetic camera', date, price: '100', acquisitionCosts: '0' })
    await database.logSale({ id: saleId, unitId, date, price: '150', sellingCosts: '0' })
    await database.logExpense({ id: expenseId, name: 'Synthetic duplicate fee', date, amount: '10', directSaleId: saleId })
    await expect(voidRecord({ kind: 'purchase', recordId: unitId, reason: 'Duplicate' })).rejects.toThrow('active sale')
    await expect(voidRecord({ kind: 'sale', recordId: saleId, reason: 'Duplicate' })).rejects.toThrow('linked expenses')
    await voidRecord({ kind: 'expense', recordId: expenseId, reason: 'Fee entered in error' })
    expect(summarize(await database.read()).afterKnownCosts).toBe(5000n)
    expect(await Promise.all([
      voidRecord({ kind: 'sale', recordId: saleId, reason: 'Sale entered in error' }),
      voidRecord({ kind: 'sale', recordId: saleId, reason: 'Repeated request' }),
    ])).toEqual([true, false])
    expect(summarize(await database.read())).toMatchObject({ revenue: 0n, cogs: 0n, available: [{ id: unitId }] })
    const newSale = { unitId, date, price: '160', sellingCosts: '0' }
    const next = await Promise.allSettled([database.logSale({ ...newSale, id: crypto.randomUUID() }),
      database.logSale({ ...newSale, id: crypto.randomUUID() })])
    expect(next.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
    const snapshot = await database.read()
    expect(snapshot.sales.find((sale) => sale.id === saleId)).toMatchObject({
      unitId, price: 15000, voided: { reason: 'Sale entered in error' },
    })
    expect(summarize(snapshot)).toMatchObject({ revenue: 16000n, available: [], soldCount: 1 })
    await restoreLedger(await captureLedger(database), restored)
    expect(summarize(await restored.read())).toMatchObject({ revenue: 16000n, available: [], soldCount: 1 })
    const independent = crypto.randomUUID()
    await database.logPurchase({ id: independent, name: 'Synthetic duplicate unit', date, price: '25', acquisitionCosts: '0' })
    await voidRecord({ kind: 'purchase', recordId: independent, reason: 'Duplicate purchase' })
    expect(summarize(await database.read()).purchaseSpending).toBe(10000n)
    await expect(database.logSale({ ...newSale, unitId: independent, id: crypto.randomUUID() })).rejects.toThrow('was voided')
  } finally { await database.db.delete(); await restored.db.delete() }
})


test('legacy unique unit links migrate to the active-sale index without losing a sale', async () => {
  const name = crypto.randomUUID()
  const previous = new Dexie(name)
  previous.version(7).stores({ purchases: 'id,date,&historical.key', sales: 'id,&unitId,date,&historical.key' })
  const unitId = crypto.randomUUID()
  const saleId = crypto.randomUUID()
  const date = '2025-01-01'
  const metadata = { date, source: 'manual', createdAt: date + 'T00:00:00Z' }
  await previous.table('purchases').add({ ...metadata, id: unitId, name: 'Legacy synthetic unit', price: 10000, acquisitionCosts: 0 })
  await previous.table('sales').add({ ...metadata, id: saleId, unitId, price: 15000, sellingCosts: 0 })
  previous.close()
  const database = createLedger(name)
  try {
    expect(await database.db.sales.get({ activeUnitId: unitId })).toMatchObject({ id: saleId, unitId, price: 15000 })
    await expect(database.logSale({ id: crypto.randomUUID(), unitId, date, price: '160', sellingCosts: '0' })).rejects.toThrow('already sold')
  } finally { await database.db.delete() }
})

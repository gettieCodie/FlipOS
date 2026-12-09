import 'fake-indexeddb/auto'
import { expect, test } from 'vitest'
import { createLedger } from '../../src/database/ledger'
import { createRecordCorrections } from '../../src/database/record-corrections'
import { summarize } from '../../src/services/analytics/summary'
import { captureLedger, restoreLedger } from '../../src/services/backup/archive'

test('audits corrections, rejects stale writes, and preserves sale identity and amounts', async () => {
  const database = createLedger(crypto.randomUUID())
  const restored = createLedger(crypto.randomUUID())
  const correct = createRecordCorrections(database)
  const unitId = crypto.randomUUID()
  const saleId = crypto.randomUUID()
  try {
    await database.logPurchase({ id: unitId, name: 'Synthetic camera', date: '2025-01-01', price: '100', acquisitionCosts: '' })
    await database.logSale({ id: saleId, unitId, date: '2025-01-02', price: '150', sellingCosts: '' })
    const purchase = { kind: 'purchase', recordId: unitId, reason: 'Verified receipt',
      expected: { acquisitionCosts: null }, values: { acquisitionCosts: '5.01' } }
    await expect(correct({ ...purchase, reason: ' ' })).rejects.toThrow()
    await expect(correct({ ...purchase, values: { acquisitionCosts: '-5' } })).rejects.toThrow()
    expect(await correct(purchase)).toBe(true)
    await expect(correct(purchase)).rejects.toThrow('record changed')
    expect(await correct({ ...purchase, expected: { acquisitionCosts: 501 } })).toBe(false)
    const sale = { kind: 'sale', recordId: saleId, reason: 'Verified fee statement',
      expected: { sellingCosts: null, payment: 'unknown', platform: '' },
      values: { sellingCosts: '2.01', payment: 'paid', platform: 'Local' } }
    expect(await correct(sale)).toBe(true)
    const snapshot = await database.read()
    expect(snapshot.sales[0]).toMatchObject({ id: saleId, price: 15000, unitId, sellingCosts: 201, payment: 'paid' })
    expect(summarize(snapshot)).toMatchObject({ revenue: 15000n, cogs: 10501n, afterKnownCosts: 4298n, completeDirectCosts: 1 })
    const history = await database.db.recordCorrections.toArray()
    expect(history).toHaveLength(2)
    expect(history.find((entry) => entry.recordId === unitId)).toMatchObject({
      before: { acquisitionCosts: null }, after: { acquisitionCosts: 501 }, reason: 'Verified receipt',
    })
    await restoreLedger(await captureLedger(database), restored)
    expect(await restored.db.recordCorrections.toArray()).toEqual(history)
    expect(await restored.read()).toEqual(snapshot)
  } finally { await database.db.delete(); await restored.db.delete() }
})

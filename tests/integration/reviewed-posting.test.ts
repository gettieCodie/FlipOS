import 'fake-indexeddb/auto'
import { expect, test } from 'vitest'
import { createLedger } from '../../src/database/ledger'
import { summarize } from '../../src/services/analytics/summary'
import { captureLedger, restoreLedger } from '../../src/services/backup/archive'
import { createHistoryRepository } from '../../src/services/import-export/history'
import { createReviewedPosting } from '../../src/services/import-export/post-reviewed'
import { previewSheets } from '../../src/services/import-export/workbook'

test('posts approved rows once, preserves source and reports known profit', async () => {
  const ledger = createLedger(crypto.randomUUID())
  const restored = createLedger(crypto.randomUUID())
  const history = createHistoryRepository(crypto.randomUUID())
  const post = createReviewedPosting(ledger, history).postRow
  try {
    const headings = ['ID', 'Item', 'Date', 'Amount', 'Additional Cost']
    const batch = previewSheets('synthetic.xlsx', [
      { sheet: 'Purchases', data: [headings, ['P1', 'Camera', '2025-01-01', '18000.10']] },
      { sheet: 'Sales', data: [headings, ['S1', 'Camera', '2025-01-02', '25000.25', '0']] },
      { sheet: 'Expenses', data: [headings, ['E1', 'Shipping', '2025-01-02', '200.05']] },
    ])
    await history.confirm(batch)
    const [purchase, sale, expense] = batch.rows.map((row) => ({ rowId: row.id, confirmed: true as const }))
    await expect(post(sale)).rejects.toThrow('exact inventory unit')
    expect((await ledger.read()).sales).toEqual([])
    const [unit, retry] = await Promise.all([post(purchase), post(purchase)])
    expect(retry).toMatchObject({ id: unit.id })
    expect([unit.status, retry.status].sort()).toEqual(['already-posted', 'posted'])
    const completed = await post({ ...sale, unitId: unit.id })
    await expect(post(expense)).rejects.toThrow('classification')
    await post({ ...expense, expense: { kind: 'selling', saleId: completed.id } })
    const snapshot = await ledger.read()
    expect(snapshot.purchases).toMatchObject([{ source: 'historical', acquisitionCosts: null, historical: { file: 'synthetic.xlsx', sheet: 'Purchases', row: 2 } }])
    expect(summarize(snapshot)).toMatchObject({ revenue: 2500025n, gross: 700015n, contribution: 680010n, operating: 0n, soldCount: 1 })
    await restoreLedger(await captureLedger(ledger), restored)
    expect(await createReviewedPosting(restored, history).postRow(purchase)).toMatchObject({ id: unit.id, status: 'already-posted' })
    expect(await history.read()).toHaveLength(3)
  } finally {
    await ledger.db.delete()
    await restored.db.delete()
    await history.db.delete()
  }
})

test('blocks conflicting revisions and incomplete transactions without posting', async () => {
  const ledger = createLedger(crypto.randomUUID())
  const history = createHistoryRepository(crypto.randomUUID())
  const post = createReviewedPosting(ledger, history).postRow
  try {
    const batch = previewSheets('synthetic.xlsx', [{ sheet: 'Purchases', data: [
      ['ID', 'Item', 'Date', 'Amount'],
      ['P1', 'Camera', '2025-01-01', '100'],
      ['P1', 'Camera', '2025-01-01', '101'],
      ['P2', 'Camera', '2025-01-02'],
    ] }])
    await history.confirm(batch)
    await expect(post({ rowId: batch.rows[0].id, confirmed: true })).rejects.toThrow('conflicting revisions')
    await expect(post({ rowId: batch.rows[2].id, confirmed: true })).rejects.toThrow('missing required')
    expect((await ledger.read()).purchases).toEqual([])
  } finally {
    await ledger.db.delete()
    await history.db.delete()
  }
})

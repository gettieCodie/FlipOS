import 'fake-indexeddb/auto'
import { expect, test } from 'vitest'
import { createLedger } from '../../src/database/ledger'
import { summarize } from '../../src/services/analytics/summary'
import { captureLedger, restoreLedger } from '../../src/services/backup/archive'
import { createHistoryRepository } from '../../src/services/import-export/history'
import { createReviewedPosting } from '../../src/services/import-export/post-reviewed'
import { previewSheets } from '../../src/services/import-export/workbook'

test('bulk import is atomic, counts completed revenue without guessed costs, and reconciles the original sale', async () => {
  const database = createLedger(crypto.randomUUID())
  const history = createHistoryRepository(crypto.randomUUID())
  const restored = createLedger(crypto.randomUUID())
  const posting = createReviewedPosting(database, history)
  const workbook = previewSheets('Synthetic historic.xlsx', [
    { sheet: 'Purchases', data: [['ID', 'Item', 'Date', 'Amount'], ['P1', 'Synthetic camera', '2025-01-01', '18000']] },
    { sheet: 'Sales', data: [['ID', 'Item', 'Date', 'Amount', 'Status'], ['S1', 'Synthetic camera', '2025-01-02', '25000', 'successful'], ['S2', 'Synthetic camera', '2025-01-03', null, 'swap']] },
    { sheet: 'Inventory', data: [['Inventory ID', 'Item'], ['I1', 'Synthetic camera']] },
    { sheet: 'Candidate Links', data: [['Purchase ID', 'Sale ID'], ['P1', 'S1']] },
  ])
  const [purchase, sale, swap, inventory, candidate] = workbook.rows
  const confirm = ({ id }: typeof purchase) => ({ rowId: id, confirmed: true as const })
  try {
    expect(await history.confirm(workbook)).toEqual({ added: 5, duplicates: 0 })
    expect(await history.confirm(workbook)).toEqual({ added: 0, duplicates: 5 })
    expect(candidate.issues).toEqual([])
    await expect(posting.postBatch([purchase, sale, inventory].map(confirm))).rejects.toThrow('Only reviewed transaction')
    expect(await database.read()).toEqual({ purchases: [], sales: [], expenses: [] })
    const [unit, completed] = await posting.postBatch([purchase, sale, swap].map(confirm))
    expect(summarize(await database.read())).toMatchObject({ revenue: 2500000n, soldCount: 1, matchedSales: 0,
      gross: 0n, available: [], inventoryValue: 0n })
    await posting.updateRows([candidate.id], { match: 'rejected' })
    expect((await database.read()).sales).toHaveLength(2)
    expect((await database.read()).sales).toContainEqual(expect.objectContaining({ outcome: 'swap', price: null }))
    await posting.matchSale(candidate.id, completed.id, unit.id)
    await posting.matchSale(candidate.id, completed.id, unit.id)
    expect(await database.db.historicalReviews.get(candidate.id)).toMatchObject({ match: 'resolved' })
    expect(summarize(await database.read())).toMatchObject({ revenue: 2500000n, matchedSales: 1, gross: 700000n, completeDirectCosts: 0 })
    await expect(posting.verifyStock(inventory.id, unit.id)).rejects.toThrow('already been sold')
    await restoreLedger(await captureLedger(database), restored)
    expect(await restored.db.historicalReviews.get(candidate.id)).toMatchObject({ unitId: unit.id, saleId: completed.id })
    expect((await restored.read()).purchases[0].acquisitionCosts).toBeNull()
    expect(await posting.postRow(confirm(sale))).toMatchObject({ id: completed.id, status: 'already-posted' })
    expect(await history.read()).toHaveLength(5)
  } finally {
    await database.db.delete()
    await history.db.delete()
    await restored.db.delete()
  }
})

test('stores a correction separately and persists skipped rows without altering source data', async () => {
  const database = createLedger(crypto.randomUUID())
  const history = createHistoryRepository(crypto.randomUUID())
  const posting = createReviewedPosting(database, history)
  try {
    const workbook = previewSheets('Synthetic.xlsx', [{ sheet: 'Purchases', data: [['ID', 'Item'], ['P1', 'Synthetic camera']] }])
    await history.confirm(workbook)
    const row = workbook.rows[0]
    await posting.updateRows([row.id], { disposition: 'skipped', edit: {
      item: 'Corrected camera', date: '2025-01-01', amount: 1800000, additionalCost: null,
    } })
    await expect(posting.postRow({ rowId: row.id, confirmed: true })).rejects.toThrow('Return this row')
    await posting.updateRows([row.id], { disposition: undefined })
    await posting.postRow({ rowId: row.id, confirmed: true })
    expect((await history.read())[0]).toMatchObject({ item: 'Synthetic camera', amount: null })
    const [unit] = (await database.read()).purchases
    expect(unit).toMatchObject({ name: 'Corrected camera', price: 1800000, unverified: true })
    await posting.verifyStock(row.id, unit.id)
    expect(summarize(await database.read()).available).toMatchObject([{ id: unit.id, unverified: false }])
  } finally {
    await database.db.delete()
    await history.db.delete()
  }
})

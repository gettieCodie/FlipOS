import 'fake-indexeddb/auto'
import { expect, test } from 'vitest'
import { createLedger } from '../../src/database/ledger'
import { localProvider, matchingUnits } from '../../src/services/ai/providers'
import { summarize } from '../../src/services/analytics/summary'

test('multi-clause Taglish extracts three structured drafts with no guessed match', async () => {
  const proposals = await localProvider('Today bumili ako ng Fujifilm XT100 for 18k. Nabenta ko yung Sony A6000 for 25k. Nagastos ako ng 200 sa shipping.', '2025-01-02')
  expect(proposals.map(({ kind, name, amount }) => [kind, name, amount])).toEqual([
    ['purchase', 'Fujifilm X-T100', '18000'], ['sale', 'Sony A6000', '25000'], ['expense', 'shipping', '200'],
  ])
  expect(matchingUnits('Sony A6000', [{ name: 'Sony A6000', id: 1 }, { name: 'Sony A6000', id: 2 }])).toHaveLength(2)
})

test('confirm is atomic, preserves provenance, and is idempotent across retries', async () => {
  const ledger = createLedger(crypto.randomUUID())
  try {
    const message = await ledger.addMessage(null, 'Bumili ako ng Sony A6000 for 18k.', '2025-01-02')
    const run = await ledger.startAttempt(message.id)
    const proposals = await localProvider(message.text, message.date)
    await ledger.finishAttempt(message, run!.attempt, proposals, 'Draft', 'ready')
    const [draft] = await ledger.db.drafts.toArray()
    const values = { name: 'Sony A6000', amount: 'oops', date: message.date, unitId: '', directSaleId: '', extraCost: '' }
    await expect(ledger.decideDraft(draft.id, values)).rejects.toThrow()
    expect(await ledger.db.drafts.get(draft.id)).toMatchObject({ state: 'proposed' })
    expect((await ledger.read()).purchases).toEqual([])
    const valid = { ...values, amount: '18000' }
    expect(await Promise.all([ledger.decideDraft(draft.id, valid), ledger.decideDraft(draft.id, valid)])).toEqual([true, false])
    const snapshot = await ledger.read()
    expect(snapshot.purchases).toMatchObject([{ id: draft.id, source: 'conversation', messageId: message.id, conversationId: message.conversationId }])
    expect(summarize(snapshot).inventoryValue).toBe(1800000n)
  } finally { await ledger.db.delete() }
})

test('local extraction handles grouped integers and does not guess payment or malformed amounts', async () => {
  const [sale, purchase] = await localProvider('Sold Sony A6000 for 25,000, not fully paid. Bought camera for 1,2,3.', '2025-01-02')
  expect(sale).toMatchObject({ amount: '25000', payment: 'unknown' })
  expect(purchase.amount).toBeNull()
  expect(await localProvider("I didn't buy a camera. Hindi bumili ako ng Sony for 18k.", '2025-01-02')).toEqual([])
})

test('batch confirmation rolls back all related records on an invalid final draft', async () => {
  const ledger = createLedger(crypto.randomUUID())
  try {
    const message = await ledger.addMessage(null, 'Bumili ako ng Sony A6000 for 18k. Nagastos ako ng 200 sa shipping.', '2025-01-02')
    const run = await ledger.startAttempt(message.id)
    await ledger.finishAttempt(message, run!.attempt, await localProvider(message.text, message.date), 'Draft', 'ready')
    const drafts = await ledger.db.drafts.toArray()
    const entries = drafts.map(({ id, proposal }) => ({
      id, entry: { name: proposal.name!, amount: proposal.amount!, date: message.date, unitId: '', directSaleId: '', extraCost: '' },
    }))
    const purchaseFirst = entries.sort((a, b) => a.entry.name.localeCompare(b.entry.name))
    const invalid = purchaseFirst.map((item) => item.entry.name === 'shipping' ? { ...item, entry: { ...item.entry, amount: 'invalid' } } : item)
    await expect(ledger.confirmBatch(invalid)).rejects.toThrow()
    expect(await ledger.read()).toEqual({ purchases: [], sales: [], expenses: [] })
    expect(await ledger.confirmBatch(purchaseFirst)).toBe(true)
    expect(await ledger.confirmBatch(purchaseFirst)).toBe(false)
  } finally { await ledger.db.delete() }
})

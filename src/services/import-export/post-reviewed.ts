import { z } from 'zod'
import { ledger, type createLedger } from '../../database/ledger'
import { reviewDecision, type ReviewDecision } from '../../domain/history-review'
import { completedSale, historicalOrigin, manilaDate, saleInput } from '../../domain/records'
import { historyRepository, type createHistoryRepository } from './history'
import type { HistoricalRow } from './workbook'

const approval = z.strictObject({
  rowId: z.string().min(1),
  confirmed: z.literal(true),
  unitId: z.uuid().optional(),
  outcome: z.enum(['completed', 'failed', 'pending', 'swap']).optional(),
  expense: z.discriminatedUnion('kind', [
    z.strictObject({ kind: z.literal('operating') }),
    z.strictObject({ kind: z.literal('selling'), saleId: z.uuid() }),
  ]).optional(),
})
type Approval = z.input<typeof approval>

export function pesos(centavos: number) {
  if (!Number.isSafeInteger(centavos) || centavos < 0) throw new Error('Invalid staged centavo amount.')
  return `${Math.floor(centavos / 100)}.${String(centavos % 100).padStart(2, '0')}`
}

export function withReview(row: HistoricalRow, decision?: ReviewDecision) {
  return { ...row, ...decision?.edit }
}

export function sourceCounts(rows: HistoricalRow[]) {
  const counts = new Map<string, number>()
  for (const row of rows) if (row.identity) counts.set(row.identity, (counts.get(row.identity) ?? 0) + 1)
  return counts
}

export function readyForBatch(row: HistoricalRow) {
  return Boolean(row.item && row.item.length <= 100 && row.date && row.date <= manilaDate() &&
    ((row.kind === 'purchase' && row.amount !== null) ||
      (row.kind === 'sale' && row.outcome && (row.outcome !== 'completed' || (row.amount !== null && row.amount > 0)))))
}

export function createReviewedPosting(database: ReturnType<typeof createLedger>, history: ReturnType<typeof createHistoryRepository>) {
  const { db } = database
  async function postBatch(inputs: Approval[]) {
    const approvals = z.array(approval).min(1).max(5000).parse(inputs)
    const staged = await history.read()
    const rows = new Map(staged.map((row) => [row.id, row]))
    const counts = sourceCounts(staged)
    return db.transaction('rw', [db.purchases, db.sales, db.expenses, db.historicalReviews], async () => {
      const results = []
      for (const decision of approvals) {
        const original = rows.get(decision.rowId)
        if (!original) throw new Error('The staged row could not be found.')
        const state = await db.historicalReviews.get(original.id)
        const row = withReview(original, state)
        const { kind } = row
        if (kind !== 'purchase' && kind !== 'sale' && kind !== 'expense') throw new Error('Only reviewed transaction rows can be posted.')
        const origin = historicalOrigin.parse({
          key: row.identity ?? row.id, rowId: row.id, file: row.sourceFile, sheet: row.sourceSheet, row: row.sourceRow,
        })
        const table = kind === 'purchase' ? db.purchases : kind === 'sale' ? db.sales : db.expenses
        const prior = await table.where('historical.key').equals(origin.key).first()
        if (prior) {
          if (prior.historical?.rowId !== origin.rowId) throw new Error('A different revision of this source row is already posted.')
          results.push({ id: prior.id, kind, status: 'already-posted' as const })
          continue
        }
        if (state?.disposition === 'skipped' || state?.disposition === 'discarded') throw new Error('Return this row to staging before posting.')
        if (row.identity && (counts.get(row.identity) ?? 0) > 1) {
          const alternatives = staged.filter((candidate) => candidate.identity === row.identity && candidate.id !== row.id)
          const choices = await db.historicalReviews.bulkGet(alternatives.map(({ id }) => id))
          if (!choices.every((choice) => choice?.disposition === 'discarded')) throw new Error('Discard the conflicting revisions you do not want before posting.')
        }
        const outcome = decision.outcome ?? row.outcome ?? (decision.unitId ? 'completed' : undefined)
        const unpricedNonordinary = kind === 'sale' && outcome && outcome !== 'completed'
        if (!row.date || !row.item || (row.amount === null && !unpricedNonordinary)) throw new Error('The staged row is missing required transaction details.')
        const id = crypto.randomUUID()
        const date = row.date
        const amount = row.amount === null ? undefined : pesos(row.amount)
        const costs = row.additionalCost === null ? '' : pesos(row.additionalCost)
        if (kind === 'purchase') {
          await database.logPurchase({ id, date, name: row.item, price: amount, acquisitionCosts: costs }, origin)
          await db.purchases.update(id, { unverified: true })
        } else if (kind === 'sale') {
          if (!outcome) throw new Error('Choose the exact inventory unit or confirm the sale outcome before posting.')
          if (outcome === 'completed' && decision.unitId) {
            await database.logSale({ id, date, unitId: decision.unitId, price: amount, sellingCosts: costs }, origin)
            await db.sales.update(id, { name: row.item, outcome })
          } else {
            if (decision.unitId) throw new Error('Only completed sales can be assigned an inventory unit.')
            const historicalSale = saleInput.omit({ unitId: true, price: true }).extend({
              name: z.string().trim().min(1).max(100),
            }).parse({ id, date, sellingCosts: costs, name: row.item })
            if (outcome === 'completed' && (row.amount === null || row.amount <= 0)) throw new Error('Completed sales require a positive recorded amount.')
            await db.sales.add({ ...historicalSale, price: row.amount, outcome, source: 'historical',
              historical: origin, createdAt: new Date().toISOString() })
          }
        } else {
          if (!decision.expense) throw new Error('Choose an expense classification before posting.')
          await database.logExpense({ id, date, name: row.item, amount,
            directSaleId: decision.expense.kind === 'selling' ? decision.expense.saleId : undefined }, origin)
        }
        if (state?.disposition === 'failed') await db.historicalReviews.put({ ...state, disposition: undefined })
        results.push({ id, kind, status: 'posted' as const })
      }
      return results
    })
  }

  async function updateRows(ids: string[], changes: Omit<ReviewDecision, 'id'>) {
    await db.transaction('rw', [db.purchases, db.sales, db.expenses, db.historicalReviews], async () => {
      for (const id of ids) {
        const existing = await db.historicalReviews.get(id)
        const posted = await Promise.all([db.purchases, db.sales, db.expenses].map((table) =>
          table.filter((record) => record.historical?.rowId === id).first()))
        if (posted.some(Boolean) || existing?.match === 'resolved') throw new Error('Posted or resolved rows cannot be changed here.')
        await db.historicalReviews.put(reviewDecision.parse({ ...existing, ...changes, id }))
      }
    })
  }

  async function matchSale(reviewId: string, saleId: string, unitId: string) {
    const review = await history.db.rows.get(reviewId)
    if (!review || (review.kind !== 'sale' && review.kind !== 'candidate link')) throw new Error('This sale review could not be found.')
    const sourceRows = review.kind === 'sale' ? [review] : (await history.read()).filter((row) =>
      row.kind === 'sale' && row.externalId && row.externalId.toLowerCase() === review.candidateSaleId?.toLowerCase())
    await db.transaction('rw', db.sales, db.purchases, db.historicalReviews, async () => {
      const previous = await db.historicalReviews.get(reviewId)
      if (previous?.match === 'resolved') {
        if (previous.saleId === saleId && previous.unitId === unitId) return
        throw new Error('This review is already resolved.')
      }
      const sale = await db.sales.get(saleId)
      const unit = await db.purchases.get(unitId)
      if (!sale?.historical || !sourceRows.some((row) => row.id === sale.historical?.rowId) || !completedSale(sale) || !unit || unit.voided || sale.date < unit.date) throw new Error('Choose a completed historical sale and a valid earlier purchase.')
      if (sale.unitId && sale.unitId !== unitId) throw new Error('This sale already has a verified unit.')
      const assigned = await db.sales.get({ activeUnitId: unitId })
      if (assigned && assigned.id !== saleId) throw new Error('This physical unit already belongs to another sale.')
      await db.sales.update(saleId, { unitId, activeUnitId: unitId })
      await db.historicalReviews.put(reviewDecision.parse({ id: reviewId, match: 'resolved', saleId, unitId }))
    })
  }

  async function verifyStock(reviewId: string, unitId: string) {
    const row = await history.db.rows.get(reviewId)
    if (row?.kind !== 'inventory' && row?.kind !== 'purchase') throw new Error('Choose a historical inventory reference or purchase.')
    await db.transaction('rw', db.purchases, db.sales, db.historicalReviews, async () => {
      const previous = await db.historicalReviews.get(reviewId)
      if (previous?.match === 'resolved') {
        if (previous.unitId === unitId) return
        throw new Error('This reference is already associated with a unit.')
      }
      const purchase = await db.purchases.get(unitId)
      if (!purchase?.historical || purchase.voided || (row.kind === 'purchase' && purchase.historical.rowId !== row.id)) {
        throw new Error('Select a posted historical purchase.')
      }
      if (await db.sales.get({ activeUnitId: unitId })) throw new Error('This physical unit has already been sold.')
      await db.purchases.update(unitId, { unverified: false })
      await db.historicalReviews.put(reviewDecision.parse({ id: reviewId, match: 'resolved', unitId }))
    })
  }

  return { postBatch, updateRows, matchSale, verifyStock, postRow: async (input: Approval) => (await postBatch([input]))[0] }
}

export const reviewedPosting = createReviewedPosting(ledger, historyRepository)
export const postReviewedRow = reviewedPosting.postRow

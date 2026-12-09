import type { Snapshot } from '../../database/ledger'
import type { ReviewDecision } from '../../domain/history-review'
import { completedSale } from '../../domain/records'
import { readyForBatch, withReview } from './post-reviewed'
import type { HistoricalRow } from './workbook'

export const isTransaction = (row: HistoricalRow) => ['purchase', 'sale', 'expense'].includes(row.kind)

export function buildReviewState(originals: HistoricalRow[], reviewDecisions: ReviewDecision[], records?: Snapshot) {
  const decisions = new Map(reviewDecisions.map((decision) => [decision.id, decision]))
  const rows = originals.map((row) => withReview(row, decisions.get(row.id)))
  const posted = new Map([...(records?.purchases ?? []), ...(records?.sales ?? []), ...(records?.expenses ?? [])]
    .flatMap((record) => record.historical ? [[record.historical.key, record] as const] : []))
  const prior = (row: HistoricalRow) => posted.get(row.identity ?? row.id)
  const identities = new Map<string, number>()
  for (const row of rows) {
    if (row.identity && decisions.get(row.id)?.disposition !== 'discarded') identities.set(row.identity, (identities.get(row.identity) ?? 0) + 1)
  }

  const purchaseNames = new Map(records?.purchases.map(({ id, name }) => [id, name]))
  const signature = (kind: string, name: string | undefined, date: string, amount: number | null) =>
    JSON.stringify([kind, name?.trim().toLowerCase(), date, amount])
  const manualSignatures = new Set([
    ...(records?.purchases ?? []).filter((row) => !row.historical).map((row) => signature('purchase', row.name, row.date, row.price)),
    ...(records?.sales ?? []).filter((row) => !row.historical).map((row) => signature('sale', purchaseNames.get(row.unitId ?? ''), row.date, row.price)),
    ...(records?.expenses ?? []).filter((row) => !row.historical).map((row) => signature('expense', row.name, row.date, row.amount)),
  ])
  const resemblesExisting = (row: HistoricalRow) => Boolean(row.item && row.date &&
    manualSignatures.has(signature(row.kind, row.item, row.date, row.amount)))

  function state(row: HistoricalRow) {
    if (prior(row)?.historical?.rowId === row.id) return 'Imported'
    if (decisions.get(row.id)?.disposition === 'discarded') return 'Discarded'
    if (decisions.get(row.id)?.disposition === 'skipped') return 'Skipped'
    if (resemblesExisting(row) || prior(row) || (row.identity && (identities.get(row.identity) ?? 0) > 1)) return 'Potential duplicate'
    if (decisions.get(row.id)?.disposition === 'failed') return 'Failed'
    return readyForBatch(row) ? 'Ready to import' : 'Requires review'
  }

  const unresolvedSales = new Set(records?.sales.filter((sale) => completedSale(sale) && !sale.unitId).map((sale) => sale.id))
  const soldIds = new Set(records?.sales.filter(completedSale).map((sale) => sale.unitId))
  const unverifiedUnits = new Set(records?.purchases.filter((purchase) => !purchase.voided && purchase.unverified && !soldIds.has(purchase.id)).map((purchase) => purchase.id))
  const needsReconciliation = (row: HistoricalRow) => !isTransaction(row) ||
    (row.kind === 'purchase' && state(row) === 'Imported' && (unverifiedUnits.has(prior(row)?.id ?? '') || decisions.get(row.id)?.match === 'resolved')) ||
    (row.kind === 'sale' && state(row) === 'Imported' && (unresolvedSales.has(prior(row)?.id ?? '') || decisions.get(row.id)?.match === 'resolved'))
  const needsAttention = (row: HistoricalRow) =>
    (isTransaction(row) && ['Requires review', 'Potential duplicate', 'Failed'].includes(state(row))) ||
    (needsReconciliation(row) && !decisions.get(row.id)?.match)
  return { decisions, rows, prior, resemblesExisting, state, needsReconciliation, needsAttention }
}

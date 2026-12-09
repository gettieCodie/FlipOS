import { useState } from 'react'
import type { Snapshot } from '../../database/ledger'
import { acquisitionCost, completedSale, php } from '../../domain/records'
import { RecordDrawer } from '../../features/records/RecordDrawer'
import { reviewedPosting } from './post-reviewed'
import type { HistoricalRow } from './workbook'

export function ReconcileMatch({ row, rows, records, onClose }: {
  row: HistoricalRow; rows: HistoricalRow[]; records: Snapshot; onClose: () => void
}) {
  const [search, setSearch] = useState('')
  const [selection, setSelection] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const fromSource = (kind: 'sale' | 'purchase', ref: string | null) =>
    ref ? rows.filter((entry) => entry.kind === kind && entry.externalId?.toLowerCase() === ref.toLowerCase()) : []
  const saleSources = row.kind === 'sale' ? [row] : fromSource('sale', row.candidateSaleId)
  const purchaseSources = fromSource('purchase', row.candidatePurchaseId)
  const sale = records.sales.find((record) => saleSources.some((original) => original.id === record.historical?.rowId))
  const proposed = records.purchases.find((record) => purchaseSources.some((original) => original.id === record.historical?.rowId))
  const occupied = new Set(records.sales.filter(completedSale).filter((record) => record.id !== sale?.id).map((record) => record.unitId))
  const units = records.purchases.filter((unit) => !unit.voided && sale && unit.date <= sale.date && !occupied.has(unit.id) && (!sale.unitId || sale.unitId === unit.id) &&
    (unit.id === selection || [unit.name, unit.id, unit.historical?.file ?? ''].some((value) =>
      value.toLowerCase().includes(search.trim().toLowerCase()))))
  const selected = records.purchases.find(({ id }) => id === selection)
  const canLink = sale && completedSale(sale)

  async function decide(reject: boolean) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      if (reject) await reviewedPosting.updateRows([row.id], { match: 'rejected' })
      else if (sale && selected) await reviewedPosting.matchSale(row.id, sale.id, selected.id)
      onClose()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not save the reconciliation decision.')
    } finally { setBusy(false) }
  }

  return <RecordDrawer title="Verify inventory match" description={row.sourceFile + ' / ' + row.sourceSheet + ' / Row ' + row.sourceRow} onClose={onClose}>
    <div className="grid gap-3 sm:grid-cols-2">
      <section className="panel">
        <h3>Historical sale</h3>
        <p>{sale?.name ?? saleSources[0]?.item ?? row.candidateSaleId ?? 'Sale reference not found'}</p>
        {sale && <p>{sale.date} / {sale.price === null ? 'Amount unknown' : php(sale.price)} / {sale.outcome ?? 'completed'}</p>}
        {sale?.historical && <p>{sale.historical.sheet} / Row {sale.historical.row}</p>}
        {saleSources.length > 1 && !sale && <p>Multiple source revisions found. Resolve the sale in Import Center first.</p>}
        <p>{sale?.unitId ? 'Already matched to unit ' + sale.unitId : sale ? 'No verified acquisition cost' : 'Post the sale before linking it.'}</p>
      </section>
      <section className="panel">
        <h3>Candidate purchase</h3>
        <p>{row.candidatePurchaseId ? 'Workbook proposed ' + row.candidatePurchaseId : 'No workbook candidate'}</p>
        {proposed ? <><p>{proposed.name} / {proposed.date} / {php(proposed.price)}</p>
          <p>{proposed.historical?.sheet} / Row {proposed.historical?.row} / Unit {proposed.id}</p>
          {purchaseSources.find((source) => source.id === proposed.historical?.rowId)?.condition && <p>Condition: {purchaseSources.find((source) => source.id === proposed.historical?.rowId)?.condition}</p>}
          {purchaseSources.find((source) => source.id === proposed.historical?.rowId)?.supplier && <p>Supplier: {purchaseSources.find((source) => source.id === proposed.historical?.rowId)?.supplier}</p>}
          <p>Additional costs: {proposed.acquisitionCosts === null ? 'Unknown' : php(proposed.acquisitionCosts)}</p>
          {occupied.has(proposed.id) ? <p>Assigned to another sale.</p> : canLink && units.includes(proposed) &&
            <button type="button" className="secondary" onClick={() => setSelection(proposed.id)}>Select proposed purchase</button>}
        </> : purchaseSources.map((purchase) => <p key={purchase.id}>{purchase.item ?? 'Unknown item'} / {purchase.sourceSheet} row {purchase.sourceRow} (staged)</p>)}
      </section>
    </div>
    {canLink && <>
      <label>Search inventory units<input value={search} onChange={(event) => setSearch(event.target.value)} /></label>
      <label>Exact purchase unit<select value={selection} onChange={(event) => setSelection(event.target.value)}>
        <option value="">Choose a unit</option>
        {units.map((unit) => <option key={unit.id} value={unit.id}>{unit.name} / {unit.date} / {php(unit.price)} / {unit.id.slice(0, 8)}</option>)}
      </select></label>
      {selected && sale && completedSale(sale) && <p>Recorded revenue will not change. Projected contribution after known direct costs: {
        php(BigInt(sale.price) - BigInt(acquisitionCost(selected)) - BigInt(sale.sellingCosts ?? 0) -
          records.expenses.filter((expense) => !expense.voided && expense.directSaleId === sale.id).reduce((total, expense) => total + BigInt(expense.amount), 0n))
      }. {selected.acquisitionCosts === null || sale.sellingCosts === null ? 'Some costs are unknown; this is partial.' : 'Operating expenses are not included.'}</p>}
    </>}
    <div className="flex flex-wrap gap-2">
      <button className="primary" type="button" disabled={!canLink || !selection || busy} onClick={() => void decide(false)}>Confirm match</button>
      {row.kind === 'candidate link' && <button className="secondary" type="button" disabled={busy} onClick={() => void decide(true)}>Reject candidate</button>}
      <button className="secondary" type="button" disabled={busy} onClick={onClose}>Review later</button>
    </div>
    {error && <p role="alert">{error}</p>}
  </RecordDrawer>
}

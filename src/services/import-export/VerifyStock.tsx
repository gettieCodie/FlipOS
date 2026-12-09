import { completedSale } from '../../domain/records'
import { useState, type FormEvent } from 'react'
import type { Snapshot } from '../../database/ledger'
import { php } from '../../domain/records'
import { RecordDrawer } from '../../features/records/RecordDrawer'
import { reviewedPosting } from './post-reviewed'
import type { HistoricalRow } from './workbook'

export function VerifyStock({ row, records, onClose }: { row: HistoricalRow; records: Snapshot; onClose: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const sold = new Set(records.sales.filter(completedSale).map((sale) => sale.unitId))
  const units = records.purchases.filter((unit) => unit.historical && !unit.voided && !sold.has(unit.id) &&
    (row.kind !== 'purchase' || row.id === unit.historical.rowId))

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      await reviewedPosting.verifyStock(row.id, String(form.get('unit')))
      onClose()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to verify this unit.') }
    finally { setBusy(false) }
  }

  return <RecordDrawer title="Verify current stock" description={row.sourceFile + ' / ' + row.sourceSheet + ' / Row ' + row.sourceRow} onClose={onClose}>
    <p>{row.item ?? 'Item unknown'}{row.candidatePurchaseId ? ' / Purchase reference: ' + row.candidatePurchaseId : ''}</p>
    <p>This associates the reference with an existing purchase. It does not create another unit or add a new cost.</p>
    {!units.length && <p>Post the corresponding purchase before verifying this reference.</p>}
    <form onSubmit={submit}><fieldset disabled={busy}>
      <label>Posted historical purchase<select name="unit" required defaultValue="">
        <option value="">Choose the physical unit</option>
        {units.map((unit) => <option key={unit.id} value={unit.id}>{unit.name} / {unit.date} / {php(unit.price)} / {unit.id.slice(0, 8)}</option>)}
      </select></label>
      <label><input type="checkbox" className="!min-h-0 !w-auto" required /> I verified that this exact unit is currently available.</label>
      <button type="submit" className="primary" disabled={!units.length}>Verify stock</button>
    </fieldset></form>
    {error && <p role="alert">{error}</p>}
  </RecordDrawer>
}

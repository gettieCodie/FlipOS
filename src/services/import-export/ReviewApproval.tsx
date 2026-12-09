import { useRef, useState, type FormEvent } from 'react'
import { ZodError } from 'zod'
import type { Snapshot } from '../../database/ledger'
import { acquisitionCost, completedSale, manilaDate, php } from '../../domain/records'
import { postReviewedRow, pesos, reviewedPosting } from './post-reviewed'
import { reviewEdit } from '../../domain/history-review'
import { RecordDrawer } from '../../features/records/RecordDrawer'
import type { HistoricalRow } from './workbook'

export function ReviewApproval({ row, records, onClose, onPosted }: {
  row: HistoricalRow; records: Snapshot; onClose: () => void; onPosted: () => void
}) {
  const saving = useRef(false)
  const [mode, setMode] = useState<'post' | 'edit'>('post')
  const [outcome, setOutcome] = useState(row.outcome ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const sold = new Set(records.sales.filter(completedSale).map((sale) => sale.unitId))
  const units = records.purchases.filter((unit) => !unit.voided && row.date && unit.date <= row.date && !sold.has(unit.id))
  const sales = records.sales.filter(completedSale).filter((sale) => row.date && sale.date <= row.date)
  const names = new Map(records.purchases.map((unit) => [unit.id, unit.name]))

  async function approve(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving.current) return
    const data = new FormData(event.currentTarget)
    const unitId = String(data.get('unit') ?? '') || undefined
    const classification = String(data.get('expense') ?? '')
    const expense = classification === 'operating' ? { kind: 'operating' as const }
      : classification ? { kind: 'selling' as const, saleId: classification } : undefined
    saving.current = true
    setBusy(true)
    setError('')
    try {
      if (mode === 'edit') {
        const cents = (field: string) => {
          const value = String(data.get(field) ?? '').trim()
          if (!value) return null
          if (!/^\d{1,9}(?:\.\d{1,2})?$/.test(value)) throw new Error('Use a PHP amount with up to two decimal places.')
          const [whole, fraction = ''] = value.split('.')
          return Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
        }
        const edit = reviewEdit.parse({
          item: String(data.get('item') ?? '').trim() || null,
          date: String(data.get('date') ?? '') || null,
          amount: cents('amount'), additionalCost: cents('cost'), outcome: outcome || undefined,
        })
        await reviewedPosting.updateRows([row.id], { edit, disposition: undefined })
        onClose()
      } else {
        const parsed = reviewEdit.shape.outcome.parse(outcome || undefined)
        await postReviewedRow({ rowId: row.id, confirmed: true, unitId, expense, outcome: parsed })
        onPosted()
      }
    } catch (cause) {
      setError(cause instanceof ZodError ? 'This row cannot be posted. Check its amount, date, and required details.'
        : cause instanceof Error ? cause.message : 'Could not post this row.')
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  const complete = Boolean(row.item && row.date && ((row.amount !== null && (row.kind === 'purchase' || row.amount > 0)) ||
    (row.kind === 'sale' && outcome && outcome !== 'completed')))
  return <RecordDrawer title={'Review ' + row.kind} description={row.sourceFile + ' / ' + row.sourceSheet + ' / Row ' + row.sourceRow} onClose={onClose}>
    <p>{row.item ?? 'Item unknown'} / {row.date ?? 'Date unknown'} / {row.amount === null ? 'Amount unknown' : php(row.amount)}</p>
    {row.issues.length > 0 && <ul>{row.issues.map((issue) => <li key={issue}>{issue}</li>)}</ul>}
    <p>Destination: Business Records{row.kind === 'purchase' ? ' and unverified historical inventory' : ''}.</p>
    <button className="secondary" type="button" onClick={() => { setMode(mode === 'post' ? 'edit' : 'post'); setError('') }}>
      {mode === 'post' ? 'Edit normalized fields' : 'Back to approval'}
    </button>
    <form key={mode} className="w-full !text-left" onSubmit={approve} aria-label={'Approve ' + row.kind}>
    <fieldset disabled={busy}>
      {mode === 'edit' && <>
        <label>Item or description<input name="item" maxLength={100} defaultValue={row.item ?? ''} /></label>
        <label>Transaction date<input name="date" type="date" max={manilaDate()} defaultValue={row.date ?? ''} /></label>
        <label>Recorded amount (PHP)<input name="amount" inputMode="decimal" defaultValue={row.amount === null ? '' : pesos(row.amount)} /></label>
        {row.kind !== 'expense' && <label>Additional costs (PHP)<input name="cost" inputMode="decimal" defaultValue={row.additionalCost === null ? '' : pesos(row.additionalCost)} /></label>}
      </>}
      {row.kind === 'sale' && <label>Sale outcome<select value={outcome} onChange={(event) => setOutcome(event.target.value)}>
        <option value="">Unknown</option><option value="completed">Completed</option><option value="failed">Failed</option>
        <option value="pending">Pending</option><option value="swap">Swap</option>
      </select></label>}
      {mode === 'post' && row.kind === 'sale' && (outcome === 'completed' || !outcome) && <label>Exact inventory unit<select name="unit" required={!outcome} defaultValue="">
        <option value=""> {outcome ? 'Leave unlinked for reconciliation' : 'Choose the unit that was sold'}</option>
        {units.map((unit) => <option value={unit.id} key={unit.id}>
          {unit.name} / {unit.date} / {php(acquisitionCost(unit))} / {unit.historical?.row ? 'Source row ' + unit.historical.row + ' / ' : ''}{unit.id.slice(0, 8)}
        </option>)}
      </select><small>{units.length ? 'Check the source workbook before selecting a unit.' : 'Post the corresponding purchase first. No eligible unsold units were found.'}</small></label>}
      {mode === 'post' && row.kind === 'expense' && <label>Expense classification<select name="expense" required defaultValue="">
        <option value="" disabled>Choose operating expense or a linked sale</option>
        <option value="operating">Operating expense</option>
        {sales.map((sale) => <option key={sale.id} value={sale.id}>
          Selling cost / {names.get(sale.unitId ?? "") ?? 'Sale'} / {sale.date} / {php(sale.price)} / {sale.id.slice(0, 8)}
        </option>)}
      </select><small>Do not post a fee already included in the linked sale.</small></label>}
      {row.kind !== 'expense' && <p>Additional costs: {row.additionalCost === null ? 'Unknown' : php(row.additionalCost)}.</p>}
      {mode === 'post' && <label className="flex items-center gap-2"><input type="checkbox" required className="!min-h-0 !w-auto" />
        I verified this row and checked that it is not already in the ledger.
      </label>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="primary" disabled={mode === 'post' && (!complete || (row.kind === 'sale' && !outcome && !units.length))}>{mode === 'edit' ? 'Save corrections' : 'Approve and post'}</button>
        <button type="button" className="secondary" onClick={onClose}>Cancel approval</button>
      </div>
    </fieldset>
    {error && <p role="alert">{error}</p>}
  </form></RecordDrawer>
}

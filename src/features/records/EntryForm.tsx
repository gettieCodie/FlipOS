import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ZodError } from 'zod'
import { ledger } from '../../database/ledger'
import { acquisitionCost, expenseInput, php, purchaseInput, saleInput, type Purchase } from '../../domain/records'

export type EntryKind = 'purchase' | 'sale' | 'expense'
const write = { purchase: ledger.logPurchase, sale: ledger.logSale, expense: ledger.logExpense }
const amountPattern = '[0-9]{1,9}([.][0-9]{1,2})?'

const schemas = { purchase: purchaseInput, sale: saleInput, expense: expenseInput }

export function EntryForm({ kind, available, today, onCancel, onSaved }: {
  kind: EntryKind; available: Purchase[]; today: string; onCancel: () => void; onSaved: (message: string) => void
}) {
  const locked = useRef(false)
  const reviewHeading = useRef<HTMLHeadingElement>(null)
  const reviewButton = useRef<HTMLButtonElement>(null)
  const returningToForm = useRef(false)
  const [pending, setPending] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [review, setReview] = useState<{ input: Record<string, FormDataEntryValue>; facts: [string, string][] }>()
  useEffect(() => {
    if (review) reviewHeading.current?.focus()
    else if (returningToForm.current) {
      returningToForm.current = false
      reviewButton.current?.focus()
    }
  }, [review])
  const isSale = kind === 'sale'
  const isExpense = kind === 'expense'
  const canSubmit = !isSale || available.length > 0

  function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (review || !canSubmit) return
    const input = { ...Object.fromEntries(new FormData(event.currentTarget)), id: crypto.randomUUID() }
    const parsed = schemas[kind].safeParse(input)
    if (!parsed.success) {
      setFeedback(parsed.error.issues[0]?.message ?? 'Check the entered values and try again.')
      return
    }
    const record = parsed.data
    const unit = 'unitId' in record ? available.find(({ id }) => id === record.unitId) : undefined
    if ('unitId' in record && (!unit || record.date < unit.date)) {
      setFeedback(unit ? 'A sale cannot predate its purchase.' : 'Select an available inventory unit.')
      return
    }
    const facts: [string, string][] = [
      [isSale ? 'Inventory unit' : 'Description', 'name' in record ? record.name : unit!.name],
      ['Amount', php('amount' in record ? record.amount : record.price)],
      ['Date', record.date],
    ]
    if ('acquisitionCosts' in record) facts.push(['Additional acquisition costs', record.acquisitionCosts === null ? 'Unknown' : php(record.acquisitionCosts)])
    if ('sellingCosts' in record) {
      facts.push(['Direct selling costs', record.sellingCosts === null ? 'Unknown' : php(record.sellingCosts)])
      if (record.platform) facts.push(['Sales platform', record.platform])
    }
    setFeedback('')
    setReview({ input, facts })
  }

  async function confirm() {
    if (locked.current || !review) return
    locked.current = true
    setPending(true)
    setFeedback('')
    try {
      await write[kind](review.input)
      onSaved(`${isExpense ? 'Operating expense' : isSale ? 'Sale' : 'Purchase'} saved.`)
    } catch (error) {
      const message = error instanceof ZodError ? error.issues[0]?.message :
        error instanceof Error && ['This unit is already sold.', 'This inventory unit no longer exists.', 'This inventory unit was voided.', 'A sale cannot predate its purchase.'].includes(error.message)
          ? error.message : undefined
      setFeedback(message ?? 'Could not save the record. Check local storage and try again.')
    } finally {
      locked.current = false
      setPending(false)
    }
  }

  return <form className="record-entry-form" onSubmit={prepare}>
    {isSale && !canSubmit && !review && <p className="muted">No available inventory. Log a purchase before recording a sale.</p>}
    {(canSubmit || review) && <fieldset hidden={Boolean(review)} disabled={Boolean(review)}>
      {isSale ? <label>Inventory unit<select name="unitId" required defaultValue="">
        <option value="" disabled>Select a unit</option>
        {available.map((unit) => <option key={unit.id} value={unit.id}>
          {unit.name} · {unit.id.slice(0, 8)} · {php(acquisitionCost(unit))}
        </option>)}
      </select></label> : <label>{isExpense ? 'Expense description' : 'Item name'}
        <input name="name" required maxLength={100} placeholder={isExpense ? 'e.g. Market stall fee' : 'e.g. Compact camera'} />
      </label>}
      <div className="form-row">
        <label>{isExpense ? 'Expense amount (PHP)' : isSale ? 'Sale price (PHP)' : 'Purchase price (PHP)'}
          <input name={isExpense ? 'amount' : 'price'} inputMode="decimal" pattern={amountPattern} placeholder="0.00" required />
        </label>
        <label>Transaction date<input name="date" type="date" defaultValue={today} max={today} required /></label>
      </div>
      {isSale && <label>Sales platform (optional)<input name="platform" maxLength={60} /></label>}
      {!isExpense && <label>{isSale ? 'Direct selling costs (PHP)' : 'Additional acquisition costs (PHP)'}
        <input name={isSale ? 'sellingCosts' : 'acquisitionCosts'} inputMode="decimal" pattern={amountPattern} placeholder="Unknown" />
        <small>Leave blank if unknown. Enter 0 if there were none.</small>
      </label>}
      <button ref={reviewButton} type="submit" className="primary">Review {kind}</button>
    </fieldset>}
    {review && <section className="record-review" aria-label="Review record">
      <h3 tabIndex={-1} ref={reviewHeading}>Review {kind}</h3>
      <dl className="record-facts">{review.facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <div className="record-confirm-actions">
        <button type="button" className="secondary" disabled={pending} onClick={() => { returningToForm.current = true; setReview(undefined); setFeedback('') }}>Back to form</button>
        <button type="button" className="primary" disabled={pending} onClick={() => void confirm()}>{pending ? 'Saving...' : `Save ${kind}`}</button>
      </div>
    </section>}
    {feedback && <p className="error" role="alert">{feedback}</p>}
    <button type="button" className="record-cancel" disabled={pending} onClick={onCancel}>Cancel</button>
  </form>
}

import { useState, type FormEvent } from 'react'
import { ZodError } from 'zod'
import { voidRecord } from '../../database/void-record'
import type { Expense, Purchase, Sale } from '../../domain/records'

export function VoidRecord({ kind, record }: { kind: 'purchase' | 'sale' | 'expense'; record: Purchase | Sale | Expense }) {
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const data = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      await voidRecord({ kind, recordId: record.id, reason: data.get('reason') })
      setConfirming(false)
    } catch (cause) {
      setError(cause instanceof ZodError ? 'Enter a reason for voiding the record.'
        : cause instanceof Error ? cause.message : 'Could not void the record.')
    } finally { setBusy(false) }
  }

  if (record.voided) return <section className="record-audit">
    <h3>Voided record</h3>
    <p>{record.voided.reason}</p>
    <small><time dateTime={record.voided.at}>{new Intl.DateTimeFormat('en-PH', {
      dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Manila',
    }).format(new Date(record.voided.at))}</time> / Excluded from ledger totals</small>
  </section>

  return <section className="record-audit">
    {!confirming ? <button className="secondary" type="button" onClick={() => setConfirming(true)}>Void {kind}</button> :
      <form onSubmit={submit}><fieldset disabled={busy}>
        <p>Use this for an erroneous entry. Voiding removes its effect from all reports, but keeps the original record. No refund or cash movement is recorded.</p>
        {kind === 'sale' && <p>A linked unit can be sold again once available and verified. Resolve linked expenses first.</p>}
        <label>Reason for void<input name="reason" required maxLength={500} /></label>
        <div className="flex flex-wrap gap-2">
          <button className="primary" type="submit">Confirm void</button>
          <button className="secondary" type="button" onClick={() => { setConfirming(false); setError('') }}>Cancel void</button>
        </div>
      </fieldset></form>}
    {error && <p role="alert">{error}</p>}
  </section>
}

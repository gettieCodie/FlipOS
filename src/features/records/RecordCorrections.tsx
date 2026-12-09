import { useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ZodError } from 'zod'
import { ledger } from '../../database/ledger'
import { correctRecord } from '../../database/record-corrections'
import { purchaseCorrectionDetails, saleCorrectionDetails } from '../../domain/corrections'
import { php, type Purchase, type Sale } from '../../domain/records'

type Target = { kind: 'purchase'; record: Purchase } | { kind: 'sale'; record: Sale }

export function RecordCorrections(target: Target) {
  const { kind, record } = target
  const log = useLiveQuery(async () => {
    try {
      const entries = await ledger.db.recordCorrections.where('recordId').equals(record.id)
        .filter((entry) => entry.kind === kind).sortBy('correctedAt')
      return { entries: entries.reverse() }
    } catch { return { error: true } }
  }, [kind, record.id])
  const [editing, setEditing] = useState<Target>()
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean }>()
  const costs = (value: number | null) => value === null ? 'Unknown' : php(value)
  const previousCost = editing?.kind === 'purchase' ? editing.record.acquisitionCosts : editing?.record.sellingCosts

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editing || busy) return
    const data = new FormData(event.currentTarget)
    const cost = String(data.get('cost') ?? '').trim()
    const shared = { recordId: record.id, reason: data.get('reason') }
    setBusy(true)
    setFeedback(undefined)
    try {
      const changed = await correctRecord(editing.kind === 'purchase'
        ? { ...shared, kind: 'purchase', expected: purchaseCorrectionDetails(editing.record), values: { acquisitionCosts: cost } }
        : { ...shared, kind: 'sale', expected: saleCorrectionDetails(editing.record), values: {
          sellingCosts: cost, payment: data.get('payment'), platform: data.get('platform'),
        } })
      setEditing(undefined)
      setFeedback({ text: changed ? 'Correction saved.' : 'No changes to save.' })
    } catch (error) {
      setFeedback({ text: error instanceof ZodError ? error.issues[0]?.message ?? 'Check the correction fields.'
        : error instanceof Error ? error.message : 'Could not save the correction.', error: true })
    } finally { setBusy(false) }
  }

  return <section className="record-audit">
    <h3>Posted record corrections</h3>
    {!editing ? <button className="secondary" type="button" onClick={() => { setEditing(target); setFeedback(undefined) }}>Correct verified details</button> :
      <form onSubmit={submit}><fieldset disabled={busy}>
        <label>{kind === 'purchase' ? 'Corrected acquisition costs (PHP)' : 'Corrected selling costs (PHP)'}
          <input name="cost" inputMode="decimal" defaultValue={previousCost == null ? '' : (previousCost / 100).toFixed(2)} />
        </label>
        <small>Leave blank if unknown. Enter 0 only if no additional costs were incurred.</small>
        {editing.kind === 'sale' && <>
          <label>Corrected payment status<select name="payment" defaultValue={editing.record.payment ?? 'unknown'}>
            <option value="unknown">Unknown</option><option value="paid">Fully paid</option>
          </select></label>
          <label>Corrected sales platform<input name="platform" maxLength={60} defaultValue={editing.record.platform ?? ''} /></label>
        </>}
        <label>Correction reason<input name="reason" required maxLength={500} /></label>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="primary">Save correction</button>
          <button type="button" className="secondary" onClick={() => { setEditing(undefined); setFeedback(undefined) }}>Cancel correction</button>
        </div>
      </fieldset></form>}
    {feedback && <p role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
    {log?.error && <p role="alert">Could not load correction history.</p>}
    {!!log?.entries?.length && <ul className="record-list">{log.entries.map((entry) => <li key={entry.id}>
      <div><strong>{entry.reason}</strong>
        <small><time dateTime={entry.correctedAt}>{new Intl.DateTimeFormat('en-PH', {
          dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Manila',
        }).format(new Date(entry.correctedAt))}</time></small>
        {entry.kind === 'purchase' ?
          <small>Additional acquisition costs: {costs(entry.before.acquisitionCosts)} to {costs(entry.after.acquisitionCosts)}</small> :
          <>
            {entry.before.sellingCosts !== entry.after.sellingCosts && <small>Direct selling costs: {costs(entry.before.sellingCosts)} to {costs(entry.after.sellingCosts)}</small>}
            {entry.before.payment !== entry.after.payment && <small>Payment: {entry.before.payment} to {entry.after.payment}</small>}
            {entry.before.platform !== entry.after.platform && <small>Platform: {entry.before.platform || 'Unknown'} to {entry.after.platform || 'Unknown'}</small>}
          </>}
      </div>
    </li>)}</ul>}
  </section>
}

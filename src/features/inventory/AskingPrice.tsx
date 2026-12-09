import { useState, type FormEvent } from 'react'
import { ZodError } from 'zod'
import { ledger } from '../../database/ledger'
import { php, type Purchase } from '../../domain/records'
import { RecordDrawer } from '../records/RecordDrawer'

export function AskingPrice({ unit }: { unit: Purchase }) {
  const [editing, setEditing] = useState<{ previous?: number }>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || !editing) return
    const value = String(new FormData(event.currentTarget).get('price') ?? '')
    setBusy(true)
    setError('')
    try {
      await ledger.setAskingPrice(unit.id, value, editing.previous)
      setEditing(undefined)
    } catch (cause) {
      setError(cause instanceof ZodError ? cause.issues[0]?.message ?? 'Check the asking price.'
        : cause instanceof Error ? cause.message : 'Could not save the asking price.')
    } finally { setBusy(false) }
  }

  return <>
    <small>Asking price: {unit.askingPrice === undefined ? 'Not set' : php(unit.askingPrice)}</small>
    <button className="secondary" type="button" onClick={() => { setError(''); setEditing({ previous: unit.askingPrice }) }}>Edit asking price</button>
    {editing && <RecordDrawer title="Asking price" description={unit.name} onClose={() => { if (!busy) setEditing(undefined) }}>
      <form onSubmit={save}><fieldset disabled={busy}>
        <label>Asking price (PHP)<input name="price" inputMode="decimal"
          defaultValue={editing.previous === undefined ? '' : (editing.previous / 100).toFixed(2)} /></label>
        <p>Leave blank to clear. This is not the acquisition cost or a recorded sale.</p>
        <button className="primary" type="submit">Save asking price</button>
      </fieldset></form>
      {error && <p role="alert">{error}</p>}
    </RecordDrawer>}
  </>
}

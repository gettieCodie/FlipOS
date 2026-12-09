import { useEffect, useState, type FormEvent } from 'react'
import type { Purchase } from '../../domain/records'
import { agingInventory, agingThresholds, defaultThresholds } from '../../services/analytics/inventory-aging'
import { RecordDrawer } from '../records/RecordDrawer'

const preferenceKey = 'flipos-inventory-aging-thresholds'
function loadThresholds() {
  try {
    const result = agingThresholds.safeParse(JSON.parse(localStorage.getItem(preferenceKey) ?? 'null'))
    return result.success ? result.data : defaultThresholds
  } catch { return defaultThresholds }
}

export function InventoryAging({ available, onInventory, today }: { available?: Purchase[]; onInventory: () => void; today: string }) {
  const [thresholds, setThresholds] = useState(loadThresholds)
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState('')
  const [expanded, setExpanded] = useState(false)
  const alerts = agingInventory(available ?? [], today, thresholds)

  useEffect(() => {
    const updatePreferences = (event: StorageEvent) => {
      if (event.key === preferenceKey || event.key === null) setThresholds(loadThresholds())
    }
    window.addEventListener('storage', updatePreferences)
    return () => {
      window.removeEventListener('storage', updatePreferences)
    }
  }, [])

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const result = agingThresholds.safeParse(['first', 'second', 'third'].map((name) => Number(form.get(name))))
    if (!result.success) {
      setError('Enter three whole-day thresholds greater than zero in increasing order.')
      return
    }
    try {
      localStorage.setItem(preferenceKey, JSON.stringify(result.data))
      setThresholds(result.data)
      setEditing(false)
    } catch { setError('Could not save the threshold settings in this browser.') }
  }

  return <section className="panel" aria-labelledby="inventory-aging-heading">
    <div className="panel-heading flex-wrap">
      <div><h2 id="inventory-aging-heading">Inventory aging</h2>
        <p>Verified stock held for at least {thresholds[0]} days. Updated while FlipOS is open.</p></div>
      <button type="button" className="secondary" onClick={() => { setError(''); setEditing(true) }}>Set aging thresholds</button>
    </div>
    {available === undefined ? <p>Inventory data is unavailable.</p> : alerts.length === 0 && <p>No available units have reached the first threshold.</p>}
    {!!alerts.length && <>
      <ul className="record-list">{(expanded ? alerts : alerts.slice(0, 10)).map(({ unit, age, threshold }) => <li key={unit.id}>
        <div><strong>{unit.name}</strong><small>Unit {unit.id.slice(0, 8)} / Acquired {unit.date}</small></div>
        <div><strong>{age} days held</strong><small>{threshold}-day threshold reached</small></div>
      </li>)}</ul>
      <div className="flex flex-wrap gap-2">
        {alerts.length > 10 && <button className="secondary" type="button" onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Show fewer units' : 'Show all ' + alerts.length + ' units'}
        </button>}
        <button className="secondary" type="button" onClick={onInventory}>Open inventory</button>
      </div>
    </>}
    {editing && <RecordDrawer title="Inventory aging thresholds" description="Set three day thresholds for the Reminders view." onClose={() => setEditing(false)}>
      <form onSubmit={save}><fieldset>
        {(['first', 'second', 'third'] as const).map((name, index) => <label key={name}>Threshold {index + 1} (days)
          <input type="number" name={name} min={1} step={1} required defaultValue={thresholds[index]} />
        </label>)}
        <button type="submit" className="primary">Save thresholds</button>
      </fieldset></form>
      {error && <p role="alert">{error}</p>}
    </RecordDrawer>}
  </section>
}

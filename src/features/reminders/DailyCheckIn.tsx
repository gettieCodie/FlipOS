import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { customerWorkspace } from '../../database/customer-workspace'
import { ledger, type Snapshot } from '../../database/ledger'
import { php } from '../../domain/records'
import { summarize } from '../../services/analytics/summary'

export function DailyCheckIn({ today, records, onAssistant }: { today: string; records?: Snapshot; onAssistant: () => void }) {
  return <CheckInDay key={today} today={today} records={records} onAssistant={onAssistant} />
}

function CheckInDay({ today, records, onAssistant }: { today: string; records?: Snapshot; onAssistant: () => void }) {
  const completion = useLiveQuery(async () => {
    try { return { completed: Boolean(await ledger.db.dailyCheckIns.get(today)) } }
    catch { return { error: true } }
  }, [today])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const totals = records && summarize(records, today, today)
  const expenses = records?.expenses.filter((expense) => !expense.voided && expense.date === today) ?? []

  async function complete() {
    if (busy) return
    setError('')
    setBusy(true)
    try { await customerWorkspace.completeCheckIn(today) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not save the check-in.') }
    finally { setBusy(false) }
  }

  return <section className="panel space-y-3" aria-labelledby="daily-check-in-title">
    <div><h2 id="daily-check-in-title">Daily business check-in</h2><p>{today} / Manila business day</p></div>
    {totals ? <dl className="breakdown">
      <div><dt>Purchases</dt><dd>{totals.purchaseCount}</dd></div>
      <div><dt>Completed sales</dt><dd>{totals.soldCount}</dd></div>
      <div><dt>Recorded revenue</dt><dd>{php(totals.revenue)}</dd></div>
      <div><dt>Logged expenses</dt><dd>{expenses.length}</dd></div>
    </dl> : <p>Recorded activity is unavailable.</p>}
    <p>Did you buy, sell, or spend anything else today?</p>
    <div className="flex flex-wrap gap-2">
      <button className="secondary" type="button" onClick={onAssistant}>Log missing activity in chat</button>
      {completion?.completed ? <p role="status">Check-in completed for today.</p> :
        <button className="primary" type="button" disabled={!completion || completion.error || busy || !totals}
          onClick={() => void complete()}>Complete daily check-in</button>}
    </div>
    {(error || completion?.error) && <p role="alert">{error || 'Could not load the daily check-in.'}</p>}
  </section>
}

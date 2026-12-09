import { useEffect, useState, type FormEvent } from 'react'
import { BellPlus } from 'lucide-react'
import { customerWorkspace, type CustomerWorkspace } from '../../database/customer-workspace'
import type { Reminder } from '../../domain/customers'
import { manilaDate } from '../../domain/records'
import type { Snapshot } from '../../database/ledger'
import { BackupReminder } from './BackupReminder'
import { RecordCompleteness } from './RecordCompleteness'
import { WeeklyBriefing } from './WeeklyBriefing'
import { DailyCheckIn } from './DailyCheckIn'
import { InventoryAging } from './InventoryAging'
import type { Purchase } from '../../domain/records'
import { RecordDrawer } from '../records/RecordDrawer'

export function Reminders({ workspace, onCustomer, available, onInventory, records, onAssistant, onReview, onBackup, onRecord }: {
  workspace: CustomerWorkspace; onCustomer: (id: string) => void; available?: Purchase[]; onInventory: () => void; records?: Snapshot; onAssistant: () => void; onReview: () => void; onBackup: () => void; onRecord: (id: string) => void
}) {
  const [editor, setEditor] = useState<Reminder | 'new'>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [today, setToday] = useState(manilaDate)
  useEffect(() => {
    const refresh = () => setToday(manilaDate())
    const timer = window.setInterval(refresh, 60_000)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('pageshow', refresh)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('pageshow', refresh)
    }
  }, [])
  const customerById = new Map(workspace.customers.map((customer) => [customer.id, customer]))
  const followUps = workspace.requests.filter((request) => request.status === 'active' && request.followUp)
    .sort((a, b) => (a.followUp ?? '').localeCompare(b.followUp ?? ''))

  function open(reminder: Reminder | 'new') {
    setError('')
    setEditor(reminder)
  }

  async function run(action: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setError('')
    try { await action() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not save the reminder.') }
    finally { setBusy(false) }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editor) return
    const data = new FormData(event.currentTarget)
    const current = editor === 'new' ? undefined : editor
    void run(async () => {
      await customerWorkspace.saveReminder({
        id: current?.id ?? crypto.randomUUID(), title: data.get('title'), due: data.get('due'),
        notes: data.get('notes'), done: current?.done ?? false,
      })
      setEditor(undefined)
    })
  }

  const current = editor === 'new' ? undefined : editor
  const dueLabel = (due: string) => due < today ? 'Overdue' : due === today ? 'Due today' : 'Upcoming'
  return <>
    <header className="page-header"><div><h1>Reminders</h1><p>Review tasks and customer follow-ups in FlipOS.</p></div>
      <button className="primary" type="button" onClick={() => open('new')}><BellPlus size={16} aria-hidden /> New reminder</button>
    </header>
    <DailyCheckIn today={today} records={records} onAssistant={onAssistant} />
    <section className="panel">
      <h2>Tasks</h2>
      {!workspace.reminders.length && <p>No reminders yet.</p>}
      <ul className="record-list">{workspace.reminders.map((reminder) => <li className="flex-wrap" key={reminder.id}>
        <div><strong>{reminder.title}</strong><small>{reminder.done ? 'Completed' : dueLabel(reminder.due)} · {reminder.due}</small>
          {reminder.notes && <p className="whitespace-pre-wrap break-words">{reminder.notes}</p>}</div>
        <div className="flex flex-wrap gap-2">
          <button className="secondary" type="button" onClick={() => open(reminder)}>Edit reminder</button>
          <button className="secondary" type="button" disabled={busy} onClick={() => void run(() => customerWorkspace.setDone(reminder.id, !reminder.done))}>
            {reminder.done ? 'Reopen reminder' : 'Complete reminder'}
          </button>
        </div>
      </li>)}</ul>
    </section>
    <section className="panel">
      <h2>Customer follow-ups</h2>
      {!followUps.length && <p>No active requests have a follow-up date.</p>}
      <ul className="record-list">{followUps.map((request) => <li className="flex-wrap" key={request.id}>
        <div><strong>{request.product}</strong><small>{customerById.get(request.customerId)?.name} · {dueLabel(request.followUp!)} · {request.followUp}</small></div>
        <div className="flex flex-wrap gap-2">
          <button className="secondary" type="button" onClick={() => onCustomer(request.customerId)}>View customer</button>
          <button className="secondary" type="button" disabled={busy} onClick={() => void run(() =>
            customerWorkspace.completeFollowUp(request.id, request.followUp!))}>Complete follow-up</button>
        </div>
      </li>)}</ul>
    </section>
    <WeeklyBriefing today={today} records={records} onReview={onReview} />
    <BackupReminder today={today} onSettings={onBackup} />
    <RecordCompleteness records={records} onRecord={onRecord} />
    <InventoryAging today={today} available={available} onInventory={onInventory} />
    {!editor && error && <p role="alert">{error}</p>}
    {editor && <RecordDrawer title={current ? 'Edit reminder' : 'New reminder'} description="Dates use the Manila business calendar." onClose={() => { if (!busy) setEditor(undefined) }}>
      <form onSubmit={submit}><fieldset disabled={busy}>
        <label>Reminder title<input name="title" required maxLength={100} defaultValue={current?.title} /></label>
        <label>Due date<input name="due" type="date" required defaultValue={current?.due ?? today} /></label>
        <label>Reminder notes<textarea rows={3} name="notes" maxLength={1000} defaultValue={current?.notes} /></label>
        <button className="primary" type="submit">Save reminder</button>
      </fieldset></form>
      {error && <p role="alert">{error}</p>}
    </RecordDrawer>}
  </>
}

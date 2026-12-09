import { useState, type FormEvent } from 'react'
import { Download, ShieldCheck } from 'lucide-react'
import { manilaDate } from '../../domain/records'
import { readBackupDate, rememberBackupDate } from '../../services/backup/recency'
import { captureLedger, decryptArchive, encryptArchive, maxBackupBytes, restoreLedger, type Archive } from '../../services/backup/archive'

export function Backup() {
  const [preview, setPreview] = useState<Archive>()
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ text: string; error: boolean }>()
  const [last, setLast] = useState(() => readBackupDate().date)

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setFeedback(undefined)
    try { await action() }
    catch (failure) { setFeedback({ text: failure instanceof Error ? failure.message : 'Backup operation failed.', error: true }) }
    finally { setBusy(false) }
  }

  function download(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const password = String(new FormData(form).get('password'))
    void run(async () => {
      const bytes = await encryptArchive(await captureLedger(), password)
      const date = manilaDate()
      const objectUrl = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }))
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = `flipos-${date}.backup`
      link.click()
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
      const remembered = rememberBackupDate(date)
      if (remembered) setLast(date)
      form.reset()
      setFeedback({ text: remembered ? 'Encrypted backup prepared. Keep the file and password somewhere safe.'
        : 'Encrypted backup prepared, but this browser could not remember the backup date.', error: false })
    })
  }

  function read(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    const file = fields.get('backup')
    setPreview(undefined)
    void run(async () => {
      if (!(file instanceof File) || file.size > maxBackupBytes) throw new Error('Select a FlipOS backup under 25 MB.')
      setPreview(await decryptArchive(await file.arrayBuffer(), String(fields.get('password'))))
      form.reset()
    })
  }

  return <div className="workspace-tools backup-tools">
    <section className="panel workspace-tool">
      <header className="workspace-tool-heading">
        <span className="workspace-tool-icon"><Download size={19} aria-hidden /></span>
        <div><h2>Encrypted ledger backup</h2><p>Download posted records, conversations, customers, requests, and reminders. Staged workbook rows are not included.</p></div>
      </header>
      {last && <p className="muted">Last backup prepared: {last}</p>}
      <form onSubmit={download}><fieldset disabled={busy}>
        <label>New backup password<input name="password" type="password" minLength={12} maxLength={500} required autoComplete="new-password" />
          <small>Use at least 12 characters. You'll need this password to restore the file.</small>
        </label>
        <button className="primary" type="submit">Download encrypted backup</button>
      </fieldset></form>
    </section>
    <section className="panel workspace-tool">
      <header className="workspace-tool-heading">
        <span className="workspace-tool-icon"><ShieldCheck size={19} aria-hidden /></span>
        <div><h2>Restore a backup</h2><p>Preview an encrypted FlipOS backup before restoring into an empty workspace.</p></div>
      </header>
      <form onSubmit={read}><fieldset disabled={busy}>
        <label className="workspace-file">Backup file<input name="backup" type="file" accept=".backup" required /></label>
        <label>Backup password<input name="password" type="password" maxLength={500} required autoComplete="off" /></label>
        <button className="secondary" type="submit">Preview restore</button>
      </fieldset></form>
      {preview && <div className="restore-preview">
        <h3>Restore preview</h3>
        <p>{preview.purchases.length} purchases, {preview.sales.length} sales, {preview.expenses.length} expenses, {preview.conversations.length} conversations</p>
        <div className="draft-actions">
          <button className="primary" type="button" disabled={busy} onClick={() => void run(async () => {
            await restoreLedger(preview)
            setPreview(undefined)
            setFeedback({ text: 'Ledger restored.', error: false })
          })}>Confirm restore</button>
          <button className="secondary" type="button" disabled={busy} onClick={() => setPreview(undefined)}>Cancel</button>
        </div>
      </div>}
    </section>
    {busy && <p className="workspace-tool-notice" role="status">Working locally...</p>}
    {feedback && <p className="workspace-tool-notice" role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
  </div>
}

import { useEffect, useState } from 'react'
import { backupDateKey, backupIntervalDays, backupRecency, readBackupDate } from '../../services/backup/recency'

export function BackupReminder({ today, onSettings }: { today: string; onSettings: () => void }) {
  const [last, setLast] = useState(readBackupDate)
  useEffect(() => {
    const refresh = () => setLast(readBackupDate())
    const onStorage = (event: StorageEvent) => {
      if (event.key === backupDateKey || event.key === null) refresh()
    }
    window.addEventListener('storage', onStorage)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.removeEventListener('storage', onStorage)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  const recency = backupRecency(last.date ?? null, today)
  return <section className="panel space-y-3" aria-labelledby="backup-reminder-title">
    <div className="panel-heading flex-wrap">
      <div><h2 id="backup-reminder-title">Backup reminder</h2>
        {last.unavailable ? <p>Backup history is unavailable in this browser.</p> :
          recency.state === 'missing' ? <p>No valid backup date recorded in this browser.</p> :
            <p>{recency.state === 'due' ? 'Backup due' : 'Recent backup'} / Last prepared: {recency.date}</p>}
      </div>
      <button type="button" className="secondary" onClick={onSettings}>Open backup settings</button>
    </div>
    <p>Prepare an encrypted backup every {backupIntervalDays} days. FlipOS records when it prepares the download, not whether you kept the file.</p>
  </section>
}

import Dexie, { type Table } from 'dexie'
import type { HistoricalRow, ImportPreview } from './workbook'

type ImportBatch = {
  id: string
  name: string
  stagedAt: string
  added: number
  duplicates: number
}

export function createHistoryRepository(name = 'flipos-historical-review') {
  const db = new Dexie(name) as Dexie & { rows: Table<HistoricalRow, string>; batches: Table<ImportBatch, string> }
  db.version(1).stores({ rows: 'id,identity' })
  db.version(2).stores({ batches: 'id,name,stagedAt' })
  const read = () => db.rows.toArray()

  return {
    db,
    read,
    async inspect(preview: ImportPreview) {
      const existing = await read()
      const ids = new Set(existing.map((row) => row.id))
      const identities = new Set(existing.map((row) => row.identity).filter(Boolean))
      return preview.rows.map((row) => {
        const duplicate = ids.has(row.id)
        const conflict = row.identity !== null && identities.has(row.identity) && !duplicate
        ids.add(row.id)
        if (row.identity) identities.add(row.identity)
        return {
          ...row, duplicate,
          issues: conflict ? [...row.issues, 'Source ID conflicts with another row'] : row.issues,
        }
      })
    },
    async confirm(preview: ImportPreview) {
      return db.transaction('rw', db.rows, db.batches, async () => {
        const ids = new Set<string>(await db.rows.bulkGet(preview.rows.map((row) => row.id))
          .then((rows) => rows.flatMap((row) => row ? [row.id] : [])))
        let added = 0
        let duplicates = 0
        for (const row of preview.rows) {
          if (ids.has(row.id)) {
            duplicates++
            continue
          }
          const conflict = row.identity && await db.rows.get({ identity: row.identity })
          await db.rows.add(conflict
            ? { ...row, issues: [...row.issues, 'Source ID conflicts with another row'] }
            : row)
          ids.add(row.id)
          added++
        }
        await db.batches.add({ id: crypto.randomUUID(), name: preview.name, stagedAt: new Date().toISOString(), added, duplicates })
        return { added, duplicates }
      })
    },
  }
}

export const historyRepository = createHistoryRepository()
export const readHistoricalRows = historyRepository.read

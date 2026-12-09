import { z } from 'zod'
import { ledger, type createLedger } from './ledger'
import { voidAudit } from '../domain/records'

const request = z.strictObject({
  kind: z.enum(['purchase', 'sale', 'expense']), recordId: z.uuid(), reason: voidAudit.shape.reason,
})

export function createVoidRecord({ db }: ReturnType<typeof createLedger>) {
  return async function voidRecord(input: unknown) {
    const { kind, recordId, reason } = request.parse(input)
    return db.transaction('rw', [db.purchases, db.sales, db.expenses], async () => {
      const table = kind === 'purchase' ? db.purchases : kind === 'sale' ? db.sales : db.expenses
      const record = await table.get(recordId)
      if (!record) throw new Error('The posted record was not found.')
      if (record.voided) return false

      if (kind === 'purchase' && await db.sales.get({ activeUnitId: recordId })) {
        throw new Error('Void the active sale before voiding this purchase.')
      }
      if (kind === 'sale' && await db.expenses.filter((row) => row.directSaleId === recordId && !row.voided).first()) {
        throw new Error('This sale has active linked expenses. Resolve them before voiding the sale.')
      }
      const voided = voidAudit.parse({ at: new Date().toISOString(), reason })
      if (kind === 'sale') await db.sales.update(recordId, { voided, activeUnitId: undefined })
      else await table.update(recordId, { voided })
      return true
    })
  }
}

export const voidRecord = createVoidRecord(ledger)

import { completedSale } from '../domain/records'
import { correctionAudit, correctionInput, purchaseCorrectionDetails, saleCorrectionDetails } from '../domain/corrections'
import { ledger, type createLedger } from './ledger'

export function createRecordCorrections({ db }: ReturnType<typeof createLedger>) {
  return async function correctRecord(input: unknown) {
    const request = correctionInput.parse(input)
    const { kind, recordId, reason, values, expected } = request
    return db.transaction('rw', [db.purchases, db.sales, db.recordCorrections], async () => {
      const purchase = kind === 'purchase' ? await db.purchases.get(recordId) : undefined
      const sale = kind === 'sale' ? await db.sales.get(recordId) : undefined
      const before = purchase && !purchase.voided ? purchaseCorrectionDetails(purchase) : sale && completedSale(sale) ? saleCorrectionDetails(sale) : undefined
      if (!before) throw new Error('This posted record cannot be corrected here.')
      if (Object.entries(expected).some(([key, value]) => Reflect.get(before, key) !== value)) {
        throw new Error('The record changed. Reopen the correction before saving.')
      }
      if (Object.entries(values).every(([key, value]) => Reflect.get(before, key) === value)) return false
      const audit = correctionAudit.parse({
        id: crypto.randomUUID(), recordId, kind, reason, correctedAt: new Date().toISOString(),
        before, after: values,
      })
      if (audit.kind === 'purchase') await db.purchases.update(recordId, audit.after)
      else await db.sales.update(recordId, audit.after)
      await db.recordCorrections.add(audit)
      return true
    })
  }
}

export const correctRecord = createRecordCorrections(ledger)

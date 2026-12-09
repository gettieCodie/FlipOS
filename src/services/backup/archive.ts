import { correctionAudit } from '../../domain/corrections'
import { z } from 'zod'
import { dailyCheckInSchema, customerSchema, reminderSchema, requestSchema } from '../../domain/customers'
import { reviewDecision } from '../../domain/history-review'
import { completedSale, historicalOrigin, saleOutcome, voidAudit } from '../../domain/records'
import { ledger } from '../../database/ledger'
import { proposalSchema } from '../ai/contracts'

const id = z.uuid()
const date = z.iso.date()
const time = z.iso.datetime()
const money = z.number().int().min(0).max(99_999_999_999)
const cost = money.nullable()
const name = z.string().trim().min(1).max(100)
const origin = {
  id, date, createdAt: time, source: z.enum(['manual', 'conversation', 'historical']), historical: historicalOrigin.optional(),
  conversationId: id.optional(), messageId: id.optional(), voided: voidAudit.optional(),
}
const dataset = z.strictObject({
  version: z.literal(1),
  historicalReviews: z.array(reviewDecision).optional(),
  customers: z.array(customerSchema).optional(),
  customerRequests: z.array(requestSchema).optional(),
  reminders: z.array(reminderSchema).optional(),
  dailyCheckIns: z.array(dailyCheckInSchema).optional(),
  recordCorrections: z.array(correctionAudit).optional(),
  purchases: z.array(z.strictObject({ ...origin, name, price: money, acquisitionCosts: cost, askingPrice: money.min(1).optional(), unverified: z.boolean().optional() })),
  sales: z.array(z.strictObject({ ...origin, unitId: id.optional(), activeUnitId: id.optional(), customerId: id.optional(), name: name.optional(), outcome: saleOutcome.optional(), price: money.nullable(), sellingCosts: cost, payment: z.enum(['paid', 'unknown']).optional(), platform: z.string().max(60).optional() })),
  expenses: z.array(z.strictObject({ ...origin, name, amount: money.min(1), directSaleId: id.optional() })),
  conversations: z.array(z.strictObject({ id, title: z.string().max(48), updatedAt: time })),
  messages: z.array(z.strictObject({
    id, conversationId: id, text: z.string().min(1).max(2000), createdAt: time, date,
    status: z.enum(['pending', 'processing', 'ready', 'error']), attempt: id.optional(), reply: z.string().optional(),
  })),
  drafts: z.array(z.strictObject({
    id, conversationId: id, messageId: id, proposal: proposalSchema,
    state: z.enum(['proposed', 'confirmed', 'rejected']),
  })),
})
export type Archive = z.infer<typeof dataset>
export const maxBackupBytes = 25_000_000
const magic = new TextEncoder().encode('FlipOS-Backup-v1')
const saltLength = 16
const ivLength = 12
const envelopeSize = magic.length + saltLength + ivLength

function validate(input: unknown): Archive {
  const archive = dataset.parse(input)
  for (const rows of [archive.purchases, archive.sales, archive.expenses, archive.conversations, archive.messages, archive.drafts, archive.historicalReviews ?? [], archive.customers ?? [], archive.customerRequests ?? [], archive.reminders ?? [], archive.dailyCheckIns ?? [], archive.recordCorrections ?? []]) {
    if (new Set(rows.map((row) => row.id)).size !== rows.length) throw new Error('Duplicate archive record.')
  }
  for (const rows of [archive.purchases, archive.sales, archive.expenses]) {
    const keys = rows.flatMap((row) => row.historical ? [row.historical.key] : [])
    if (new Set(keys).size !== keys.length || rows.some((row) => (row.source === 'historical') !== Boolean(row.historical))) {
      throw new Error('Archive contains invalid historical provenance.')
    }
  }
  const customerIds = new Set(archive.customers?.map(({ id }) => id))
  if (archive.customerRequests?.some((request) => !customerIds.has(request.customerId))) {
    throw new Error('Archive contains a request without its customer.')
  }
  if (archive.sales.some((sale) => sale.customerId && (!customerIds.has(sale.customerId) ||
    sale.price === null || (sale.outcome && sale.outcome !== 'completed')))) {
    throw new Error('Archive contains an invalid sale-to-customer link.')
  }
  const units = new Map(archive.purchases.map((row) => [row.id, row]))
  const sales = new Map(archive.sales.map((row) => [row.id, row]))
  if (archive.recordCorrections?.some((entry) => entry.kind === 'purchase' ? !units.has(entry.recordId) : !sales.has(entry.recordId))) {
    throw new Error('Archive contains a correction without its posted record.')
  }
  const threads = new Set(archive.conversations.map((row) => row.id))
  const messages = new Map(archive.messages.map((row) => [row.id, row]))
  const drafts = new Map(archive.drafts.map((row) => [row.id, row]))
  const records = { purchase: units, sale: sales, expense: new Map(archive.expenses.map((row) => [row.id, row])) }
  function validMessage(conversationId?: string, messageId?: string) {
    return Boolean(conversationId && messageId && threads.has(conversationId) && messages.get(messageId)?.conversationId === conversationId)
  }
  const linked = archive.sales.flatMap((row) => !row.voided && row.unitId ? [row.unitId] : [])
  if (new Set(linked).size !== linked.length ||
      archive.sales.some((row) => row.unitId ? !units.has(row.unitId) || (!row.voided && units.get(row.unitId)?.voided) || row.date < units.get(row.unitId)!.date || (row.outcome && row.outcome !== 'completed') || row.price === null || row.price === 0
        : row.source !== 'historical' || !row.name || ((!row.outcome || row.outcome === 'completed') && (row.price === null || row.price === 0))) ||
      archive.expenses.some((row) => row.directSaleId && (!sales.has(row.directSaleId) || (!row.voided && sales.get(row.directSaleId)?.voided) || row.date < sales.get(row.directSaleId)!.date)) ||
      archive.messages.some((row) => !threads.has(row.conversationId)) ||
      archive.drafts.some((row) => !validMessage(row.conversationId, row.messageId) ||
        (row.state === 'confirmed' && records[row.proposal.kind].get(row.id)?.messageId !== row.messageId)) ||
      [...archive.purchases, ...archive.sales, ...archive.expenses].some((row) =>
        row.source === 'conversation' && (!validMessage(row.conversationId, row.messageId) || drafts.get(row.id)?.state !== 'confirmed'))) {
    throw new Error('Archive contains invalid ledger relationships.')
  }
  return archive
}

async function keyFor(password: string, salt: Uint8Array<ArrayBuffer>) {
  if (password.length < 12 || password.length > 500) throw new Error('Use a password from 12 to 500 characters.')
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 },
    material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

export async function encryptArchive(input: Archive, password: string) {
  const plaintext = new TextEncoder().encode(JSON.stringify(validate(input)))
  if (plaintext.byteLength + envelopeSize + 16 > maxBackupBytes) throw new Error('Ledger exceeds the current backup size limit.')
  const salt = crypto.getRandomValues(new Uint8Array(saltLength))
  const iv = crypto.getRandomValues(new Uint8Array(ivLength))
  const envelope = new Uint8Array(envelopeSize)
  envelope.set(magic)
  envelope.set(salt, magic.length)
  envelope.set(iv, magic.length + saltLength)
  const key = await keyFor(password, salt)
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: envelope }, key, plaintext))
  const result = new Uint8Array(envelope.length + ciphertext.length)
  result.set(envelope)
  result.set(ciphertext, envelope.length)
  return result
}

export async function decryptArchive(input: ArrayBuffer, password: string) {
  const bytes = new Uint8Array(input)
  if (bytes.length < envelopeSize + 16 || bytes.length > maxBackupBytes || magic.some((byte, index) => bytes[index] !== byte)) {
    throw new Error('Unrecognized or oversized FlipOS backup.')
  }
  const salt = bytes.slice(magic.length, magic.length + saltLength)
  const iv = bytes.slice(magic.length + saltLength, envelopeSize)
  const key = await keyFor(password, salt)
  let data: ArrayBuffer
  try {
    data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: bytes.slice(0, envelopeSize) }, key, bytes.slice(envelopeSize))
  } catch { throw new Error('Incorrect password or damaged backup.') }
  return validate(JSON.parse(new TextDecoder().decode(data)))
}

export async function captureLedger(database = ledger) {
  const { db } = database
  return db.transaction('r', [db.purchases, db.sales, db.expenses, db.conversations, db.messages, db.drafts, db.historicalReviews, db.customers, db.customerRequests, db.reminders, db.dailyCheckIns, db.recordCorrections], async () => {
    const [purchases, sales, expenses, conversations, messages, drafts, historicalReviews, customers, customerRequests, reminders, dailyCheckIns, recordCorrections] = await Promise.all([
      db.purchases.toArray(), db.sales.toArray(), db.expenses.toArray(), db.conversations.toArray(), db.messages.toArray(), db.drafts.toArray(), db.historicalReviews.toArray(), db.customers.toArray(), db.customerRequests.toArray(), db.reminders.toArray(), db.dailyCheckIns.toArray(), db.recordCorrections.toArray(),
    ])
    return validate({ version: 1, purchases, sales, expenses, conversations, messages, drafts, ...(historicalReviews.length ? { historicalReviews } : {}),
      ...(customers.length ? { customers } : {}), ...(customerRequests.length ? { customerRequests } : {}),
      ...(reminders.length ? { reminders } : {}), ...(dailyCheckIns.length ? { dailyCheckIns } : {}), ...(recordCorrections.length ? { recordCorrections } : {}) })
  })
}

export async function restoreLedger(input: Archive, database = ledger) {
  const data = validate(input)
  const { db } = database
  await db.transaction('rw', [db.purchases, db.sales, db.expenses, db.conversations, db.messages, db.drafts, db.historicalReviews, db.customers, db.customerRequests, db.reminders, db.dailyCheckIns, db.recordCorrections], async () => {
    const tables = [db.purchases, db.sales, db.expenses, db.conversations, db.messages, db.drafts, db.historicalReviews, db.customers, db.customerRequests, db.reminders, db.dailyCheckIns, db.recordCorrections]
    if ((await Promise.all(tables.map((table) => table.count()))).some(Boolean)) {
      throw new Error('Restore is only available in an empty workspace. Open a separate browser profile to avoid overwriting existing records.')
    }
    await Promise.all([
      db.purchases.bulkAdd(data.purchases.map((purchase) => purchase.source === 'historical' && purchase.unverified === undefined
        ? { ...purchase, unverified: true } : purchase)), db.sales.bulkAdd(data.sales.map((sale) => ({ ...sale, activeUnitId: completedSale(sale) ? sale.unitId : undefined }))), db.expenses.bulkAdd(data.expenses),
      db.conversations.bulkAdd(data.conversations), db.messages.bulkAdd(data.messages.map((message) =>
        message.status === 'processing' ? { ...message, status: 'pending', attempt: undefined } : message)),
      db.drafts.bulkAdd(data.drafts), db.historicalReviews.bulkAdd(data.historicalReviews ?? []),
      db.customers.bulkAdd(data.customers ?? []), db.customerRequests.bulkAdd(data.customerRequests ?? []), db.reminders.bulkAdd(data.reminders ?? []),
      db.dailyCheckIns.bulkAdd(data.dailyCheckIns ?? []),
      db.recordCorrections.bulkAdd(data.recordCorrections ?? []),
    ])
  })
}

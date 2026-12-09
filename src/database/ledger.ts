import type { CorrectionAudit } from '../domain/corrections'
import type { Customer, DailyCheckIn, Request, Reminder } from '../domain/customers'
import type { ReviewDecision } from '../domain/history-review'
import Dexie, { type Table } from 'dexie'
import { askingPriceInput, completedSale, expenseInput, purchaseInput, saleInput, historicalOrigin, type HistoricalOrigin, type Expense, type Purchase, type Sale } from '../domain/records'
import { extractionSchema, type ConfirmDraft, type Conversation, type Draft, type Message, type Proposal } from '../services/ai/contracts'

export function createLedger(name = 'flipos-ledger') {
  const db = new Dexie(name) as Dexie & {
    purchases: Table<Purchase, string>
    sales: Table<Sale, string>
    expenses: Table<Expense, string>
    conversations: Table<Conversation, string>
    messages: Table<Message, string>
    drafts: Table<Draft, string>
    historicalReviews: Table<ReviewDecision, string>
    customers: Table<Customer, string>
    customerRequests: Table<Request, string>
    reminders: Table<Reminder, string>
    dailyCheckIns: Table<DailyCheckIn, string>
    recordCorrections: Table<CorrectionAudit, string>
  }
  db.version(1).stores({ purchases: 'id,date', sales: 'id,&unitId,date', expenses: 'id,date' })
  db.version(2).stores({ conversations: 'id,updatedAt', messages: 'id,conversationId', drafts: 'id,conversationId,messageId' })
  db.version(3).stores({
    purchases: 'id,date,&historical.key', sales: 'id,&unitId,date,&historical.key', expenses: 'id,date,&historical.key',
  })

  db.version(4).stores({ historicalReviews: 'id' }).upgrade((transaction) =>
    transaction.table<Purchase>('purchases').filter((purchase) => purchase.source === 'historical' && purchase.unverified === undefined)
      .modify({ unverified: true }),
  )

  db.version(5).stores({ customers: 'id,name', customerRequests: 'id,customerId', reminders: 'id,due' })

  db.version(6).stores({ dailyCheckIns: 'id' })
  db.version(7).stores({ recordCorrections: 'id,recordId' })

  db.version(8).stores({ sales: 'id,unitId,&activeUnitId,date,&historical.key' }).upgrade((transaction) =>
    transaction.table<Sale>('sales').toCollection().modify((sale) => {
      if (completedSale(sale) && sale.unitId) sale.activeUnitId = sale.unitId
    }),
  )

  const metadata = (draft?: Draft | HistoricalOrigin) => ({
    ...(draft && 'rowId' in draft ? { source: 'historical' as const, historical: historicalOrigin.parse(draft) }
      : draft ? { source: 'conversation' as const, conversationId: draft.conversationId, messageId: draft.messageId }
      : { source: 'manual' as const }),
    createdAt: new Date().toISOString(),
  })

  async function logPurchase(input: unknown, draft?: Draft | HistoricalOrigin) {
    const record = purchaseInput.parse(input)
    await db.purchases.add({ ...record, ...metadata(draft) })
  }

  async function logSale(input: unknown, draft?: Draft | HistoricalOrigin) {
    const record = saleInput.parse(input)
    await db.transaction('rw', db.purchases, db.sales, async () => {
      const unit = await db.purchases.get(record.unitId)
      if (!unit) throw new Error('This inventory unit no longer exists.')
      if (unit.voided) throw new Error('This inventory unit was voided.')
      if (record.date < unit.date) throw new Error('A sale cannot predate its purchase.')
      if (await db.sales.get({ activeUnitId: record.unitId })) throw new Error('This unit is already sold.')
      await db.sales.add({ ...record, activeUnitId: record.unitId, ...metadata(draft) })
    })
  }

  async function logExpense(input: unknown, draft?: Draft | HistoricalOrigin) {
    const record = expenseInput.parse(input)
    await db.transaction('rw', db.sales, db.expenses, async () => {
      if (record.directSaleId) {
        const sale = await db.sales.get(record.directSaleId)
        if (!sale || !completedSale(sale)) throw new Error('Choose an existing completed sale.')
        if (record.date < sale.date) throw new Error('A direct selling expense cannot predate its linked sale.')
      }
      await db.expenses.add({ ...record, ...metadata(draft) })
    })
  }

  async function decisions(entries: { id: string; entry?: ConfirmDraft }[], complete: boolean) {
    return db.transaction('rw', db.drafts, db.purchases, db.sales, db.expenses, async () => {
      const drafts = await db.drafts.bulkGet(entries.map(({ id }) => id))
      if (!entries.length || new Set(entries.map(({ id }) => id)).size !== entries.length ||
          drafts.some((draft) => !draft || draft.state !== 'proposed')) return false
      if (complete && (drafts.some((draft) => draft?.messageId !== drafts[0]?.messageId) ||
          await db.drafts.where('messageId').equals(drafts[0]!.messageId).filter((draft) => draft.state === 'proposed').count() !== drafts.length)) {
        return false
      }
      for (const [index, { id, entry }] of entries.entries()) {
        const draft = drafts[index]!
        if (entry) {
          const record = { id, name: entry.name, date: entry.date, price: entry.amount }
          if (draft.proposal.kind === 'purchase') await logPurchase({ ...record, acquisitionCosts: entry.extraCost }, draft)
          if (draft.proposal.kind === 'sale') await logSale({
            ...record, unitId: entry.unitId, sellingCosts: entry.extraCost, payment: entry.payment ?? draft.proposal.payment,
            platform: entry.platform,
          }, draft)
          if (draft.proposal.kind === 'expense') await logExpense({
            ...record, amount: entry.amount, directSaleId: entry.directSaleId || undefined,
          }, draft)
        }
        await db.drafts.update(id, { state: entry ? 'confirmed' : 'rejected' })
      }
      return true
    })
  }

  return {
    async setAskingPrice(id: string, input: string, expected: number | undefined) {
      const askingPrice = askingPriceInput.parse(input.trim())
      await db.transaction('rw', db.purchases, db.sales, async () => {
        const unit = await db.purchases.get(id)
        if (!unit || unit.voided || unit.unverified || await db.sales.get({ activeUnitId: id })) {
          throw new Error('Asking prices can only be set on available inventory.')
        }
        if (unit.askingPrice !== expected) throw new Error('The asking price changed. Reopen this item before saving.')
        await db.purchases.update(id, { askingPrice })
      })
    },
    db, logPurchase, logSale, logExpense,
    async read() {
      return db.transaction('r', db.purchases, db.sales, db.expenses, async () => {
        const [purchases, sales, expenses] = await Promise.all([
          db.purchases.orderBy('date').reverse().toArray(),
          db.sales.orderBy('date').reverse().toArray(),
          db.expenses.orderBy('date').reverse().toArray(),
        ])
        return { purchases, sales, expenses }
      })
    },
    async addMessage(conversationId: string | null, text: string, date: string): Promise<Message> {
      const clean = text.trim()
      if (!clean || clean.length > 2000) throw new Error('Enter a message up to 2,000 characters.')
      const id = conversationId ?? crypto.randomUUID()
      const createdAt = new Date().toISOString()
      const message: Message = { id: crypto.randomUUID(), conversationId: id, text: clean, createdAt, date, status: 'pending' }
      await db.transaction('rw', db.conversations, db.messages, async () => {
        const thread = await db.conversations.get(id)
        await db.conversations.put({ id, title: thread?.title ?? clean.slice(0, 48), updatedAt: createdAt })
        await db.messages.add(message)
      })
      return message
    },
    async startAttempt(id: string) {
      const attempt = crypto.randomUUID()
      return db.transaction('rw', db.messages, async () => {
        const message = await db.messages.get(id)
        if (!message || message.status === 'ready') return null
        await db.messages.update(id, { status: 'processing', attempt, reply: undefined })
        return { message, attempt }
      })
    },
    async finishAttempt(message: Message, attempt: string, proposals: Proposal[], reply: string, status: Message['status']) {
      const validated = extractionSchema.parse({ proposals }).proposals
      await db.transaction('rw', db.messages, db.drafts, async () => {
        const current = await db.messages.get(message.id)
        if (current?.attempt !== attempt || current.status !== 'processing') return
        if (status === 'ready') {
          await db.drafts.bulkAdd(validated.map((proposal): Draft => ({
            id: crypto.randomUUID(), conversationId: message.conversationId, messageId: message.id,
            state: 'proposed', proposal,
          })))
        }
        await db.messages.update(message.id, { reply, status, attempt: undefined })
      })
    },
    decideDraft: (id: string, entry?: ConfirmDraft) => decisions([{ id, entry }], false),
    confirmBatch: (entries: { id: string; entry: ConfirmDraft }[]) => decisions(entries, true),
  }
}

export type Snapshot = Awaited<ReturnType<ReturnType<typeof createLedger>['read']>>
export const ledger = createLedger()

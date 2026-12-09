import { z } from 'zod'
import { completedSale, manilaDate } from '../domain/records'
import { ledger, type createLedger } from './ledger'
import { dailyCheckInSchema, customerSchema, reminderSchema, requestSchema } from '../domain/customers'

export function createCustomerWorkspace({ db }: ReturnType<typeof createLedger>) {
  return {
    async read() {
      return db.transaction('r', [db.customers, db.customerRequests, db.reminders], async () => {
        const [customers, requests, reminders] = await Promise.all([
          db.customers.orderBy('name').toArray(),
          db.customerRequests.toArray(),
          db.reminders.orderBy('due').toArray(),
        ])
        return { customers, requests, reminders }
      })
    },
    async assignSale(saleId: string, customerId: string | undefined, expectedCustomerId: string | undefined) {
      await db.transaction('rw', db.sales, db.customers, async () => {
        const sale = await db.sales.get(z.uuid().parse(saleId))
        if (!sale || !completedSale(sale)) throw new Error('Choose a completed sale.')
        if (sale.customerId !== expectedCustomerId) throw new Error('The customer link changed. Review the current link before saving.')
        if (customerId !== undefined && !await db.customers.get(z.uuid().parse(customerId))) {
          throw new Error('Choose an existing customer.')
        }
        await db.sales.update(sale.id, { customerId })
      })
    },
    async saveCustomer(input: unknown) {
      await db.customers.put(customerSchema.parse(input))
    },
    async saveRequest(input: unknown) {
      const request = requestSchema.parse(input)
      await db.transaction('rw', db.customers, db.customerRequests, async () => {
        if (!await db.customers.get(request.customerId)) throw new Error('Choose an existing customer.')
        await db.customerRequests.put(request)
      })
    },
    async completeFollowUp(id: string, due: string) {
      await db.transaction('rw', db.customerRequests, async () => {
        const request = await db.customerRequests.get(id)
        if (!request || request.status !== 'active' || request.followUp !== due) {
          throw new Error('This follow-up changed. Review the current request.')
        }
        await db.customerRequests.update(id, { followUp: null })
      })
    },
    async completeCheckIn(date: string) {
      await db.transaction('rw', db.dailyCheckIns, async () => {
        const now = new Date()
        if (date !== manilaDate(now)) throw new Error('The Manila business day changed. Review the new check-in.')
        if (!await db.dailyCheckIns.get(date)) {
          await db.dailyCheckIns.add(dailyCheckInSchema.parse({ id: date, completedAt: now.toISOString() }))
        }
      })
    },
    async saveReminder(input: unknown) {
      await db.reminders.put(reminderSchema.parse(input))
    },
    async setDone(id: string, done: boolean) {
      if (!await db.reminders.update(id, { done })) throw new Error('Reminder not found.')
    },
  }
}

export const customerWorkspace = createCustomerWorkspace(ledger)
export type CustomerWorkspace = Awaited<ReturnType<typeof customerWorkspace.read>>

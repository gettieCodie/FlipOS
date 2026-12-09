import { ledger, type createLedger } from './ledger'
import { customerSchema, reminderSchema, requestSchema } from '../domain/customers'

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

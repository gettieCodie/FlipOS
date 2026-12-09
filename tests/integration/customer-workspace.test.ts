import 'fake-indexeddb/auto'
import { expect, test } from 'vitest'
import { createLedger } from '../../src/database/ledger'
import { createCustomerWorkspace } from '../../src/database/customer-workspace'
import { captureLedger, restoreLedger } from '../../src/services/backup/archive'
import { compatibleStock } from '../../src/features/customers/demand'

test('validates customer requests, persists follow-ups, and restores workspace data', async () => {
  const database = createLedger(crypto.randomUUID())
  const restored = createLedger(crypto.randomUUID())
  const workspace = createCustomerWorkspace(database)
  const id = crypto.randomUUID()
  const requestId = crypto.randomUUID()
  const reminderId = crypto.randomUUID()
  const request = { id: requestId, customerId: id, product: 'Camera', brand: 'Fujifilm', model: 'X-T100',
    condition: '', min: 100000, max: 200000, inquiry: '2025-01-01', followUp: '2025-01-03', status: 'active' }
  try {
    await expect(workspace.saveRequest(request)).rejects.toThrow('existing customer')
    await workspace.saveCustomer({ id, name: 'Synthetic buyer', contact: '', platform: '', preferences: '', notes: '' })
    await expect(workspace.saveRequest({ ...request, min: 300000 })).rejects.toThrow('Minimum budget')
    await workspace.saveRequest(request)
    await database.logPurchase({ id: crypto.randomUUID(), name: 'Fujifilm X-T100', date: '2025-01-01', price: '5000.00', acquisitionCosts: '' })
    const stock = (await database.read()).purchases
    const valid = (await workspace.read()).requests[0]
    expect(compatibleStock(valid, stock)).toHaveLength(1)
    expect(compatibleStock({ ...valid, status: 'closed' }, stock)).toHaveLength(0)
    await expect(workspace.completeFollowUp(requestId, '2025-01-04')).rejects.toThrow('changed')
    await workspace.completeFollowUp(requestId, '2025-01-03')
    await workspace.saveReminder({ id: reminderId, title: 'Synthetic task', due: '2025-01-03', notes: '', done: false })
    await workspace.setDone(reminderId, true)
    await restoreLedger(await captureLedger(database), restored)
    expect(await createCustomerWorkspace(restored).read()).toMatchObject({
      customers: [{ name: 'Synthetic buyer' }], requests: [{ followUp: null }], reminders: [{ done: true }],
    })
  } finally { await database.db.delete(); await restored.db.delete() }
})

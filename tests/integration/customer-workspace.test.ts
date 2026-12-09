import 'fake-indexeddb/auto'
import { expect, test } from 'vitest'
import { createLedger } from '../../src/database/ledger'
import { createCustomerWorkspace } from '../../src/database/customer-workspace'
import { captureLedger, restoreLedger } from '../../src/services/backup/archive'
import { manilaDate } from '../../src/domain/records'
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
    expect(compatibleStock({ ...valid, model: 'X-T1' }, stock)).toHaveLength(0)
    await expect(database.setAskingPrice(stock[0].id, '0', undefined)).rejects.toThrow()
    await database.setAskingPrice(stock[0].id, '2000.01', undefined)
    expect(compatibleStock(valid, (await database.read()).purchases)).toHaveLength(0)
    await expect(database.setAskingPrice(stock[0].id, '2000', undefined)).rejects.toThrow('changed')
    await database.setAskingPrice(stock[0].id, '2000', 200001)
    expect(compatibleStock(valid, (await database.read()).purchases)).toHaveLength(1)
    expect(compatibleStock({ ...valid, status: 'closed' }, stock)).toHaveLength(0)
    await expect(workspace.completeFollowUp(requestId, '2025-01-04')).rejects.toThrow('changed')
    await workspace.completeFollowUp(requestId, '2025-01-03')
    await workspace.saveReminder({ id: reminderId, title: 'Synthetic task', due: '2025-01-03', notes: '', done: false })
    await workspace.setDone(reminderId, true)
    const saleId = crypto.randomUUID()
    await database.logSale({ id: saleId, date: '2025-01-02', unitId: stock[0].id, price: '6000', sellingCosts: '' })
    await expect(database.setAskingPrice(stock[0].id, '', 200000)).rejects.toThrow('available inventory')
    const original = (await database.read()).sales[0]
    await expect(workspace.assignSale(saleId, crypto.randomUUID(), undefined)).rejects.toThrow('existing customer')
    await workspace.assignSale(saleId, id, undefined)
    await expect(workspace.assignSale(saleId, undefined, undefined)).rejects.toThrow('link changed')
    expect((await database.read()).sales[0]).toEqual({ ...original, customerId: id })
    const today = manilaDate()
    await expect(workspace.completeCheckIn('2020-01-01')).rejects.toThrow('day changed')
    await Promise.all([workspace.completeCheckIn(today), workspace.completeCheckIn(today)])
    const checkIns = await database.db.dailyCheckIns.toArray()
    expect(checkIns).toMatchObject([{ id: today }])
    await restoreLedger(await captureLedger(database), restored)
    expect(await restored.db.dailyCheckIns.toArray()).toEqual(checkIns)
    expect((await restored.read()).purchases[0]).toMatchObject({ price: 500000, askingPrice: 200000 })
    expect((await restored.read()).sales[0].customerId).toBe(id)
    await workspace.assignSale(saleId, undefined, id)
    expect((await database.read()).sales[0].customerId).toBeUndefined()
    expect(await createCustomerWorkspace(restored).read()).toMatchObject({
      customers: [{ name: 'Synthetic buyer' }], requests: [{ followUp: null }], reminders: [{ done: true }],
    })
  } finally { await database.db.delete(); await restored.db.delete() }
})

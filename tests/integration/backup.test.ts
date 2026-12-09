import 'fake-indexeddb/auto'
import { expect, test } from 'vitest'
import { createLedger } from '../../src/database/ledger'
import { captureLedger, decryptArchive, encryptArchive, restoreLedger } from '../../src/services/backup/archive'

test('authenticated backup restores atomically only into an empty ledger', async () => {
  const source = createLedger(crypto.randomUUID())
  const target = createLedger(crypto.randomUUID())
  const password = 'synthetic-backup-password'
  try {
    await source.logPurchase({ id: crypto.randomUUID(), name: 'Synthetic camera', date: '2025-01-01', price: '42.05', acquisitionCosts: '' })
    await source.addMessage(null, 'Synthetic pending message', '2025-01-01')
    const archive = await captureLedger(source)
    const encrypted = await encryptArchive(archive, password)
    expect(new TextDecoder().decode(encrypted)).not.toContain('Synthetic camera')
    await expect(decryptArchive(encrypted.buffer, 'wrong-password')).rejects.toThrow('Incorrect password')
    const tampered = encrypted.slice()
    tampered[tampered.length - 1] ^= 1
    await expect(decryptArchive(tampered.buffer, password)).rejects.toThrow('damaged backup')
    const restored = await decryptArchive(encrypted.buffer, password)
    await restoreLedger(restored, target)
    expect(await captureLedger(target)).toEqual(archive)
    await expect(restoreLedger(restored, target)).rejects.toThrow('empty workspace')
    expect(await captureLedger(target)).toEqual(archive)
  } finally {
    await source.db.delete()
    await target.db.delete()
  }
})

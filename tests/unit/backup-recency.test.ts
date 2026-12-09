import { expect, test } from 'vitest'
import { backupRecency } from '../../src/services/backup/recency'

test('validates local backup dates and marks backups due at seven Manila calendar days', () => {
  expect(backupRecency(null, '2026-01-04').state).toBe('missing')
  expect(backupRecency('2025-02-30', '2026-01-04').state).toBe('missing')
  expect(backupRecency('2026-01-05', '2026-01-04').state).toBe('missing')
  expect(backupRecency('2025-12-29', '2026-01-04')).toMatchObject({ state: 'recent', age: 6 })
  expect(backupRecency('2025-12-28', '2026-01-04')).toMatchObject({ state: 'due', age: 7 })
})

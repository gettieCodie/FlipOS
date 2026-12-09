import { z } from 'zod'
import { inventoryAgeDays } from '../analytics/inventory-aging'

export const backupDateKey = 'flipos-last-backup'
export const backupIntervalDays = 7
const businessDate = z.iso.date()

export function backupRecency(value: string | null, today: string) {
  const parsed = businessDate.safeParse(value)
  if (!parsed.success || parsed.data > today) return { state: 'missing' as const }
  const age = inventoryAgeDays(parsed.data, today)
  return { state: age >= backupIntervalDays ? 'due' as const : 'recent' as const, date: parsed.data, age }
}

export function readBackupDate() {
  try { return { date: localStorage.getItem(backupDateKey) } }
  catch { return { unavailable: true as const } }
}

export function rememberBackupDate(date: string) {
  try { localStorage.setItem(backupDateKey, businessDate.parse(date)); return true }
  catch { return false }
}

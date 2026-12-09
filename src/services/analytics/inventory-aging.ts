import { z } from 'zod'
import type { Purchase } from '../../domain/records'

const days = z.number().int().min(1)
export const agingThresholds = z.tuple([days, days, days])
  .refine(([first, second, third]) => first < second && second < third, 'Enter three thresholds in increasing order.')
export type AgingThresholds = z.infer<typeof agingThresholds>
export const defaultThresholds: AgingThresholds = [30, 60, 90]

export function inventoryAgeDays(acquired: string, today: string) {
  return (Date.parse(today) - Date.parse(acquired)) / 86_400_000
}

export function agingInventory(available: Purchase[], today: string, thresholds: AgingThresholds) {
  return available.flatMap((unit) => {
    const age = inventoryAgeDays(unit.date, today)
    const threshold = thresholds.findLast((value) => age >= value)
    return threshold === undefined ? [] : [{ unit, age, threshold }]
  }).sort((a, b) => b.age - a.age || a.unit.id.localeCompare(b.unit.id))
}

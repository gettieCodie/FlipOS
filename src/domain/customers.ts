import { z } from 'zod'

const name = z.string().trim().min(1).max(100)
const note = z.string().trim().max(1000)
const short = z.string().trim().max(100)
const centavos = z.number().int().min(0).max(99_999_999_999).nullable()

export const customerSchema = z.strictObject({
  id: z.uuid(), name, contact: short, platform: short, preferences: short, notes: note,
})
export const requestSchema = z.strictObject({
  id: z.uuid(), customerId: z.uuid(), product: name, brand: short, model: short, condition: short,
  min: centavos, max: centavos, inquiry: z.iso.date(), followUp: z.iso.date().nullable(),
  status: z.enum(['active', 'closed']),
}).refine((row) => row.min === null || row.max === null || row.min <= row.max, 'Minimum budget cannot exceed maximum.')
export const reminderSchema = z.strictObject({
  id: z.uuid(), title: name, due: z.iso.date(), notes: note, done: z.boolean(),
})

export type Customer = z.infer<typeof customerSchema>
export type Request = z.infer<typeof requestSchema>
export type Reminder = z.infer<typeof reminderSchema>

export const dailyCheckInSchema = z.strictObject({ id: z.iso.date(), completedAt: z.iso.datetime() })
export type DailyCheckIn = z.infer<typeof dailyCheckInSchema>

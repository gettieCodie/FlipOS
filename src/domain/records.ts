import { z } from 'zod'

const amount = z.string().trim().regex(/^\d{1,9}(\.\d{1,2})?$/, 'Use pesos with up to two decimal places.')
  .transform((value) => {
    const [pesos, centavos = ''] = value.split('.')
    return Number(pesos) * 100 + Number(centavos.padEnd(2, '0'))
  })
const positiveAmount = amount.refine((value) => value > 0, 'Enter an amount greater than zero.')
export const askingPriceInput = z.union([z.literal('').transform(() => undefined), positiveAmount])
const optionalCost = z.union([z.literal('').transform(() => null), amount])

export function manilaDate(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now)
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value
  return `${part('year')}-${part('month')}-${part('day')}`
}

const date = z.iso.date().refine((value) => value <= manilaDate(), 'Use today or an earlier date.')
const description = z.string().trim().min(1, 'Enter a name or description.').max(100)
const source = z.object({ id: z.uuid(), date })
export const purchaseInput = source.extend({
  name: description, price: amount, acquisitionCosts: optionalCost,
})
export const saleInput = source.extend({
  unitId: z.uuid(), price: positiveAmount, sellingCosts: optionalCost, payment: z.enum(['paid', 'unknown']).optional(), platform: z.string().trim().max(60).optional(),
})
export const expenseInput = source.extend({ name: description, amount: positiveAmount, directSaleId: z.uuid().optional() })

export const historicalOrigin = z.strictObject({
  key: z.string().min(1).max(2048), rowId: z.string().min(1).max(2048),
  file: z.string().min(1).max(255), sheet: z.string().min(1).max(100), row: z.number().int().min(2),
})
export type HistoricalOrigin = z.infer<typeof historicalOrigin>

export const voidAudit = z.strictObject({ at: z.iso.datetime(), reason: z.string().trim().min(1).max(500) })

type Metadata = { createdAt: string; source: 'manual' | 'conversation' | 'historical'; historical?: HistoricalOrigin; conversationId?: string; messageId?: string; voided?: z.infer<typeof voidAudit> }
export const saleOutcome = z.enum(["completed", "failed", "pending", "swap"])
export const completedSale = (sale: Sale): sale is Sale & { price: number } =>
  (!sale.voided && (!sale.outcome || sale.outcome === "completed")) && sale.price !== null
export type Purchase = z.output<typeof purchaseInput> & Metadata & { unverified?: boolean; askingPrice?: number }
export type Sale = Omit<z.output<typeof saleInput>, "unitId" | "price"> & Metadata & { unitId?: string; activeUnitId?: string; customerId?: string; price: number | null; name?: string; outcome?: z.infer<typeof saleOutcome> }
export type Expense = z.output<typeof expenseInput> & Metadata

export const acquisitionCost = (purchase: Purchase) =>
  purchase.price + (purchase.acquisitionCosts ?? 0)

const currency = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' })

export function php(centavos: number | bigint): string {
  const value = BigInt(centavos)
  const magnitude = value < 0n ? -value : value
  const parts = currency.formatToParts(magnitude / 100n)
  const formatted = parts.map((part) => part.type === 'fraction'
    ? String(magnitude % 100n).padStart(2, '0') : part.value).join('')
  return value < 0n ? `−${formatted}` : formatted
}

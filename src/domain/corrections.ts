import { z } from 'zod'
import { purchaseInput, saleInput, type Purchase, type Sale } from './records'

const cost = z.number().int().min(0).max(99_999_999_999).nullable()
const payment = z.enum(['paid', 'unknown'])
const purchaseDetails = z.strictObject({ acquisitionCosts: cost })
const saleDetails = z.strictObject({ sellingCosts: cost, payment, platform: z.string().trim().max(60) })
const shared = { recordId: z.uuid(), reason: z.string().trim().min(1, 'Enter a reason for this correction.').max(500) }

export const correctionInput = z.discriminatedUnion('kind', [
  z.strictObject({ ...shared, kind: z.literal('purchase'), expected: purchaseDetails,
    values: z.strictObject({ acquisitionCosts: purchaseInput.shape.acquisitionCosts }) }),
  z.strictObject({ ...shared, kind: z.literal('sale'), expected: saleDetails,
    values: z.strictObject({ sellingCosts: saleInput.shape.sellingCosts, payment, platform: saleDetails.shape.platform }) }),
])

const audit = { ...shared, id: z.uuid(), correctedAt: z.iso.datetime() }
export const correctionAudit = z.discriminatedUnion('kind', [
  z.strictObject({ ...audit, kind: z.literal('purchase'), before: purchaseDetails, after: purchaseDetails }),
  z.strictObject({ ...audit, kind: z.literal('sale'), before: saleDetails, after: saleDetails }),
])
export type CorrectionAudit = z.infer<typeof correctionAudit>

export const purchaseCorrectionDetails = (record: Purchase) => ({ acquisitionCosts: record.acquisitionCosts })
export const saleCorrectionDetails = (record: Sale) => ({
  sellingCosts: record.sellingCosts, payment: record.payment ?? 'unknown' as const, platform: record.platform ?? '',
})

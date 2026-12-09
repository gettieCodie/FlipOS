import { z } from 'zod'
import { saleOutcome } from './records'

export const reviewEdit = z.strictObject({
  item: z.string().trim().min(1).max(100).nullable(),
  date: z.iso.date().nullable(),
  amount: z.number().int().nonnegative().max(99_999_999_999).nullable(),
  additionalCost: z.number().int().nonnegative().max(99_999_999_999).nullable(),
  outcome: saleOutcome.optional(),
})

export const reviewDecision = z.strictObject({
  id: z.string().min(1),
  edit: reviewEdit.optional(),
  disposition: z.enum(['skipped', 'discarded', 'failed']).optional(),
  match: z.enum(['resolved', 'rejected']).optional(),
  saleId: z.uuid().optional(),
  unitId: z.uuid().optional(),
})
export type ReviewDecision = z.infer<typeof reviewDecision>
export type ReviewEdit = z.infer<typeof reviewEdit>

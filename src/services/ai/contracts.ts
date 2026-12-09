import { z } from 'zod'

const money = z.string().regex(/^\d{1,9}(?:\.\d{1,2})?$/)
export const proposalSchema = z.strictObject({
  kind: z.enum(['purchase', 'sale', 'expense']),
  name: z.string().trim().min(1).max(100).nullable(),
  amount: money.nullable(),
  date: z.iso.date().nullable(),
  payment: z.enum(['paid', 'unknown']),
})
export const extractionSchema = z.strictObject({ proposals: z.array(proposalSchema).max(8) })
export type Proposal = z.infer<typeof proposalSchema>

export type Conversation = { id: string; title: string; updatedAt: string }
export type Message = {
  id: string; conversationId: string; text: string; createdAt: string
  date: string; status: 'pending' | 'processing' | 'ready' | 'error'; attempt?: string
  reply?: string
}
export type Draft = {
  id: string; conversationId: string; messageId: string; proposal: Proposal
  state: 'proposed' | 'confirmed' | 'rejected'
}
export type ConfirmDraft = {
  name: string; amount: string; date: string; extraCost: string; unitId: string; directSaleId: string; payment?: 'paid' | 'unknown'; platform?: string
}

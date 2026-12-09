import { extractionSchema, type Proposal } from './contracts'

export type Provider = (text: string, date: string) => Promise<Proposal[]>

function peso(input: string) {
  const match = /^(\d{1,9})(?:\.(\d{1,2}))?(k)?$/i.exec(input.replaceAll(',', ''))
  if (!match) return null
  const [, whole, fraction = '', thousands] = match
  return thousands ? String(Number(whole) * 1000 + Number(fraction.padEnd(2, '0')) * 10) : [whole, fraction].filter(Boolean).join('.')
}

const moneyPattern = '(?:PHP\\s*|₱\\s*)?((?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?k?)(?=$|\\s|[.!?](?!\\d)|,(?!\\d))'
const purchaseLead = /(?:\bbumili ako(?:\s+(?:today|kahapon|yesterday))?\s+ng\b|\b(?:i )?(?:bought|purchased)\b)/i
const saleLead = /(?:\bnabenta ko(?:\s+(?:today|kahapon|yesterday))?(?:\s+(?:yung|ang))?\b|\b(?:i )?sold\b)/i
const expenseLead = /(?:\bnagastos ako(?:\s+(?:today|kahapon|yesterday))?(?:\s+ng)?\b|\b(?:i )?spent\b)/i

export const localProvider: Provider = async (text, today) => {
  const clauses = text.split(/\n|\.(?=\s|$)|;|\s+(?:tapos|and then|then)\s+/i)
  const yesterday = new Date(Date.parse(today) - 86400000).toISOString().slice(0, 10)
  const proposals: Proposal[] = []
  for (const clause of clauses) {
    if (/\b(?:did not|didn't|hindi|not yet|balak|planning to|will buy|will sell|might buy|might sell)\b/i.test(clause)) continue
    const date = /\d{4}-\d{2}-\d{2}/.exec(clause)?.[0]
      ?? (/\b(kahapon|yesterday)\b/i.test(clause) ? yesterday : /\b(last week|last month|noong|tomorrow|bukas)\b/i.test(clause) ? null : today)
    const cleaned = clause.replace(/\d{4}-\d{2}-\d{2}|\b(today|kahapon|yesterday)\b/gi, '').trim().replace(/\s+/g, ' ')
    const expense = expenseLead.exec(cleaned)
    if (expense) {
      const details = cleaned.slice(expense.index + expense[0].length).trim()
      const match = new RegExp('^' + moneyPattern + '(?:\\s+(?:for|on|sa)\\s+(.+))?', 'i').exec(details)
      proposals.push({ kind: 'expense', name: match?.[2]?.trim() || null, amount: match ? peso(match[1]) : null, date, payment: 'unknown' })
      continue
    }
    const purchase = purchaseLead.exec(cleaned)
    const sale = saleLead.exec(cleaned)
    const lead = purchase ?? sale
    if (!lead) continue
    const details = cleaned.slice(lead.index + lead[0].length).trim().replace(/[,\s]+(?:(?:not|never)\s+)?fully paid\b.*$/i, '')
    const match = new RegExp('^(.+?)\\s+(?:for|at|sa)\\s+' + moneyPattern, 'i').exec(details)
    const name = (match?.[1] ?? details.split(/\s+(?:for|at|sa)\s*/i)[0]).trim()
    proposals.push({
      kind: purchase ? 'purchase' : 'sale', name: name ? name.replace(/\bXT(?=\d)/gi, 'X-T') : null,
      amount: match ? peso(match[2]) : null, date,
      payment: sale && /\bfully paid\b/i.test(clause) && !/\b(?:not|never|isn't|wasn't)\s+fully paid\b/i.test(clause) ? 'paid' : 'unknown',
    })
  }
  return extractionSchema.parse({ proposals }).proposals
}

export const onlineProvider: Provider = async (text, date) => {
  const response = await fetch('/api/assistant', {
    method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, date }), signal: AbortSignal.timeout(20000), redirect: 'error',
  })
  if (!response.ok) {
    if (response.status === 429) throw new Error('Online AI is at its request limit.')
    throw new Error('Online AI could not be reached or is not configured.')
  }
  return extractionSchema.parse(await response.json()).proposals
}

export function matchingUnits<T extends {name: string}>(name: string | null, units: T[]) {
  const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '')
  const needle = normalize(name ?? '')
  return needle ? units.filter((unit) => normalize(unit.name) === needle) : []
}

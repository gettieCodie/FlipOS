import { z } from 'zod'
import { manilaDate, saleOutcome } from '../../domain/records'

type Cell = string | number | boolean | Date | null
export type WorkbookSheet = { sheet: string; data: Cell[][] }
type RowKind = 'purchase' | 'sale' | 'expense' | 'inventory' | 'candidate link' | 'review issue'

export interface HistoricalRow {
  id: string
  identity: string | null
  sourceFile: string
  sourceSheet: string
  sourceRow: number
  kind: RowKind
  externalId: string | null
  item: string | null
  date: string | null
  amount: number | null
  additionalCost: number | null
  candidatePurchaseId: string | null
  candidateSaleId: string | null
  outcome?: z.infer<typeof saleOutcome>
  inventoryRef?: string | null
  condition?: string | null
  supplier?: string | null
  original?: Record<string, string | null>
  importedAt?: string
  issues: string[]
}

export interface ImportPreview {
  name: string
  rows: HistoricalRow[]
  ignored: string[]
}

const profiles = new Map<string, RowKind>([
  ['purchases', 'purchase'], ['sales', 'sale'], ['expenses', 'expense'], ['inventory', 'inventory'],
  ['candidate links', 'candidate link'], ['review queue', 'review issue'],
])
const isoDate = z.iso.date()
const normalize = (value: string) => value.trim().toLowerCase().replace(/[\s_-]+/g, ' ')
const sizeLimit = 5_000_000
const maxRows = 5000

function cellText(value: Cell | undefined): string | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null
  const text = String(value).trim()
  return text ? text.slice(0, 160) : null
}

function toCentavos(value: Cell | undefined) {
  const raw = typeof value === 'string' || typeof value === 'number' ? String(value).trim() : ''
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(raw)) return null
  const [pesos, cents = ''] = raw.split('.')
  return Number(pesos) * 100 + Number(cents.padEnd(2, '0'))
}

function readDate(value: Cell | undefined, today: string) {
  const date = value instanceof Date && Number.isFinite(value.getTime()) && value.toISOString().slice(11) === '00:00:00.000Z'
    ? value.toISOString().slice(0, 10)
    : typeof value === 'string' ? value.trim() : null
  return date && date <= today && isoDate.safeParse(date).success ? date : null
}

export function previewSheets(name: string, sheets: WorkbookSheet[], today = manilaDate()): ImportPreview {
  const rows: HistoricalRow[] = []
  const importedAt = new Date().toISOString()
  const ignored: string[] = []
  const identities = new Set<string>()
  let supportedRows = 0
  for (const { sheet, data } of sheets) {
    const kind = profiles.get(normalize(sheet))
    if (!kind) {
      ignored.push(sheet)
      continue
    }
    const [header = [], ...body] = data
    supportedRows += body.length
    if (supportedRows > maxRows) throw new Error('The workbook has too many rows for local review.')
    const aliases = new Map(Object.entries({
      'transaction id': 'id', 'record id': 'id', 'product': 'item', 'product name': 'item', 'model': 'item',
      'purchase date': 'date', 'sale date': 'date', 'transaction date': 'date', 'purchase price': 'amount',
      'selling price': 'amount', 'sale price': 'amount', 'status': 'outcome', 'sale status': 'outcome',
      'inventory id': 'inventory ref', 'inventory item id': 'inventory ref',
    }))
    const columns = header.map((value) => {
      const key = normalize(cellText(value) ?? '')
      return aliases.get(key) ?? key
    })
    const allowed = ['id', 'item', 'date', 'amount', 'additional cost', 'purchase id', 'sale id', 'outcome', 'inventory ref', 'condition', 'supplier']
    const supplied = columns.filter((column) => allowed.includes(column))
    if (!supplied.length) {
      ignored.push(sheet + ' (unsupported headings)')
      continue
    }
    if (new Set(supplied).size !== supplied.length) {
      throw new Error('A supported worksheet has duplicate column headings.')
    }
    body.forEach((cells, index) => {
      const field = (column: string) => cells[columns.indexOf(column)]
      if (!supplied.some((column) => {
        const value = field(column)
        return value != null && value !== ''
      })) return
      const externalId = cellText(field('id')) ?? (kind === 'purchase' ? cellText(field('purchase id'))
        : kind === 'sale' ? cellText(field('sale id')) : kind === 'inventory' ? cellText(field('inventory ref')) : null)
      const item = cellText(field('item'))
      const date = readDate(field('date'), today)
      const amount = toCentavos(field('amount'))
      const additionalCost = toCentavos(field('additional cost'))
      const candidatePurchaseId = cellText(field('purchase id'))
      const candidateSaleId = cellText(field('sale id'))
      const rawOutcome = normalize(cellText(field('outcome')) ?? '')
      const status = saleOutcome.safeParse(['successful', 'sold', 'complete'].includes(rawOutcome) ? 'completed' : rawOutcome)
      const outcome = kind === 'sale' && status.success ? status.data : undefined
      const inventoryRef = cellText(field('inventory ref'))
      const original = Object.fromEntries(allowed.flatMap((column) => supplied.includes(column) ? [[column, cellText(field(column)) ?? (field(column) instanceof Date ? (field(column) as Date).toISOString() : null)]] : []))
      const issues: string[] = []
      const transactional = kind === 'purchase' || kind === 'sale' || kind === 'expense'
      if (transactional) {
        if (!item) issues.push('Missing item or description')
        if (!date) issues.push('Missing or ambiguous date')
        if ((amount === null || (amount === 0 && kind !== 'purchase')) && !(kind === 'sale' && outcome && outcome !== 'completed')) issues.push('Missing or invalid amount')
      }
      if ((kind === 'purchase' || kind === 'sale') && additionalCost === null) issues.push('Additional costs unknown')
      if (kind === 'sale' && !outcome) issues.push('Confirm the sale outcome')
      if (kind === 'candidate link' && (!candidatePurchaseId || !candidateSaleId)) issues.push('Missing purchase or sale source reference')
      if (kind === 'inventory' || kind === 'review issue') issues.push('Verify the source before posting')
      const identity = externalId ? JSON.stringify([kind, externalId.toLowerCase()]) : null
      if (identity && identities.has(identity)) issues.push('Repeated source ID within workbook')
      if (identity) identities.add(identity)
      const sourceRow = index + 2
      const id = JSON.stringify([identity ?? [normalize(sheet), sourceRow],
        item, date, amount, additionalCost, candidatePurchaseId, candidateSaleId,
        ...(outcome || inventoryRef ? [outcome ?? null, inventoryRef] : [])])
      rows.push({
        id, identity, sourceFile: name.slice(0, 255), sourceSheet: sheet, sourceRow,
        kind, externalId, item, date, amount, additionalCost, candidatePurchaseId, candidateSaleId, outcome, inventoryRef, condition: cellText(field('condition')), supplier: cellText(field('supplier')), original, importedAt, issues,
      })
    })
  }
  return { name, rows, ignored }
}

export async function readWorkbook(file: File): Promise<ImportPreview> {
  if (!/\.xlsx$/i.test(file.name)) throw new Error('Choose an .xlsx workbook. Macro-enabled files are not accepted.')
  if (file.size > sizeLimit) throw new Error('Choose an .xlsx workbook smaller than 5 MB.')
  const { default: readExcelFile } = await import('read-excel-file/browser')
  const sheets = await readExcelFile(file, { worker: false, parseNumber: (value) => value })
  return previewSheets(file.name, sheets)
}

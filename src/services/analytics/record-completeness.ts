import type { Snapshot } from '../../database/ledger'
import { completedSale } from '../../domain/records'

export function recordCompleteness({ purchases, sales }: Snapshot) {
  const units = new Map(purchases.map((unit) => [unit.id, unit.name]))
  const issues = purchases.flatMap((unit) => !unit.voided && unit.acquisitionCosts === null ? [{
    id: unit.id, name: unit.name, date: unit.date, kind: 'Purchase', missing: ['Additional acquisition costs'],
  }] : [])

  for (const sale of sales.filter(completedSale)) {
    const name = sale.unitId ? units.get(sale.unitId) : undefined
    const missing = [
      !name && 'Verified inventory link',
      sale.sellingCosts === null && 'Direct selling costs',
      sale.payment !== 'paid' && 'Confirmed payment status',
      !sale.platform?.trim() && 'Sales platform',
    ].filter((label): label is string => Boolean(label))
    if (missing.length) {
      issues.push({ id: sale.id, name: sale.name ?? name ?? 'Unlinked sale', date: sale.date, kind: 'Sale', missing })
    }
  }

  return issues.sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id))
}

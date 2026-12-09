import type { Request } from '../../domain/customers'
import type { Purchase } from '../../domain/records'

const normalize = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '')

export function compatibleStock(request: Request, available: Purchase[]) {
  if (request.status !== 'active') return []
  const term = normalize(request.model || request.product)
  const brand = normalize(request.brand)
  if (!term) return []
  return available.filter((unit) => {
    const name = normalize(unit.name)
    return name.includes(term) && (!brand || name.includes(brand))
  })
}

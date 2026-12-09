import type { Request } from '../../domain/customers'
import type { Purchase } from '../../domain/records'

const normalize = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '')

function hasTerm(label: string, term: string) {
  const words = label.toLowerCase().match(/[a-z0-9]+/g) ?? []
  return words.some((_, start) => {
    let candidate = ''
    for (let end = start; end < words.length && candidate.length < term.length; end++) candidate += words[end]
    return candidate === term
  })
}

export function compatibleStock(request: Request, available: Purchase[]) {
  if (request.status !== 'active') return []
  const term = normalize(request.model || request.product)
  const brand = normalize(request.brand)
  if (!term) return []
  return available.filter((unit) => {
    if (!hasTerm(unit.name, term) || (brand && !hasTerm(unit.name, brand))) return false
    const price = unit.askingPrice
    return price === undefined || ((request.min === null || price >= request.min) && (request.max === null || price <= request.max))
  })
}

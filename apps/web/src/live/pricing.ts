import type { Dish, Line, Offer, Order } from './types'

export const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export const istDate = (at = new Date()) => new Date(at.getTime() + 19800000).toISOString().slice(0, 10)
export const dayInIndia = () => new Date(istDate() + 'T00:00:00Z').getUTCDay()
export const normalizePhone = (value: string) => value.replace(/[ +()-]/g, '').replace(/^91(?=\d{10}$)/, '')
export function todaysDeals(offers: Offer[], day = dayInIndia()) {
  return offers
    .filter((o) => o.active && o.rule.days.includes(day))
    .map(({ name, id, rule }) => ({ name, id, rule }))
}
export function describeOffer({ rule: r }: Pick<Offer, 'rule'>, menu: { id: string; name: string }[]) {
  const item = (id?: string) => menu.find((d) => d.id === id)?.name || 'Unavailable item'
  const group = r.items.length
    ? r.items.length > 3
      ? r.items.length + ' selected menu items'
      : r.items.map(item).join(' or ')
    : 'any menu item'
  const spend = r.minimum ? ' · Orders from ₹' + (r.minimum / 100).toLocaleString('en-IN') : ''
  return (
    (r.kind === 'percent'
      ? r.percent +
        '% off ' +
        (r.items.length ? group : 'the whole menu') +
        ' · Min. ' +
        r.quantity +
        ' eligible'
      : 'Buy ' +
        r.quantity +
        ' × ' +
        group +
        ', get ' +
        r.freeQty +
        ' × ' +
        item(r.freeId) +
        ' free' +
        (r.repeat ? ' per set' : '')) + spend
  )
}
// Only paid units qualify. A ticket keeps its original offer rules when more dishes are ordered.
export function priceTicket(
  paid: Line[],
  deals: Order['deals'],
  menu: Dish[],
  existing: Line[] = [],
  round = 0,
) {
  const sum = (lines: Line[]) => lines.reduce((n, l) => n + l.price * l.qty, 0)
  const subtotal = sum(paid)
  const bonus: Line[] = []
  let discount = 0,
    promotion: string | null = null
  for (const { rule: r, name, id } of deals) {
    if (subtotal < r.minimum) continue
    const matches = paid.filter((l) => !r.items.length || r.items.includes(l.id))
    const quantity = matches.reduce((n, l) => n + l.qty, 0)
    if (quantity < r.quantity) continue
    if (r.kind === 'percent') {
      const amount = Math.round((sum(matches) * r.percent) / 100)
      if (amount > discount) {
        discount = amount
        promotion = name
      }
    } else {
      const free = menu.find((d) => d.id === r.freeId && d.active && d.available)
      const previous = existing.filter((l) => l.offerId === id).reduce((n, l) => n + l.qty, 0)
      const qty = r.freeQty * (r.repeat ? Math.floor(quantity / r.quantity) : 1) - previous
      if (free && qty > 0)
        bonus.push({
          id: free.id,
          name: free.name,
          price: 0,
          photo: free.photo,
          choices: ['Free · ' + name],
          qty,
          offerId: id,
          round,
        })
    }
  }
  return { subtotal, total: subtotal - discount, discount, promotion, bonus }
}

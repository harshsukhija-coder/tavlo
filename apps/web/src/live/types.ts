import type * as s from '../../server/schema'
export type RecipePart = { id: string; qty: number }
export type Deal = {
  kind: 'free' | 'percent'
  days: number[]
  items: string[]
  minimum: number
  quantity: number
  percent: number
  freeId?: string
  freeQty: number
  repeat: boolean
}
export type Offer = Pick<typeof s.offers.$inferSelect, 'id' | 'name' | 'active' | 'rule'>
export type Wallet = { visits: number; gifts: { id: string; expires: string }[] }
export type Customer = { id: string; phone: string; name: string | null; dob: string | null } & Wallet
export type Group = { name: string; min: number; max: number; options: { id: string; extra: number }[] }
export type Line = {
  id: string
  name: string
  qty: number
  price: number
  choices: string[]
  parts?: string[]
  offerId?: string
  round?: number
  gift?: boolean
  photo: number | null
}
export type Selection = { id: string; qty: number; picks: string[][] }
export type PurchaseLine = { id: string; qty: number; price: number }
export type Product = typeof s.products.$inferSelect
export type Dish = Product & {
  available: boolean
  localName?: string | null
  localDescription?: string | null
  localPhoto?: number | null
  globalName?: string
  track?: boolean
  recipe?: RecipePart[]
}
export type Combo = typeof s.combos.$inferSelect
export type Restaurant = Omit<typeof s.restaurants.$inferSelect, 'created'>
export type Staff = Pick<
  typeof s.users.$inferSelect,
  'name' | 'email' | 'id' | 'role' | 'active' | 'restaurantId'
>
export type User = Staff & { orgId: string; root: boolean }
export type Order = Omit<
  typeof s.orders.$inferSelect,
  'created' | 'completed' | 'device' | 'usage' | 'additions' | 'giftId'
> & {
  created: string
  completed: string | null
}
export type Profile = { user: User; restaurants: Restaurant[] }
export type Org = { id: string; name: string; active: boolean; kind: string; restaurants: Restaurant[] }
export type State = {
  restaurant: Restaurant
  menu: Dish[]
  combos: Combo[]
  catalog: Product[]
  orders: Order[]
  staff: Staff[]
  customers: Customer[]
  offers: Offer[]
  supplies: (typeof s.supplies.$inferSelect)[]
  suppliers: (typeof s.suppliers.$inferSelect)[]
  purchases: (Omit<typeof s.purchases.$inferSelect, 'created'> & { created: string })[]
  ledger: { id: string; created: string; supplyId: string; change: number; reason: string }[]
  audit: { id: string; action: string; by: string; created: string }[]
}
export type Guest = {
  restaurant: Restaurant
  menu: Dish[]
  combos: Combo[]
  visits: number
  offers: Offer[]
  wallet?: Wallet
  linked?: boolean
  hasOlder: boolean
  history: Order[]
  last4: string
}
export const stages = ['New', 'Preparing', 'Ready', 'Served', 'Completed'] as const
export function availableCombo(c: Combo, menu: Dish[]) {
  return (
    c.available &&
    c.groups.every(
      (g) =>
        !g.min || g.options.some((opt) => menu.some((d) => d.id === opt.id && d.available && d.active)),
    )
  )
}
export function selectionLine(selection: Selection, menu: Dish[], combos: Combo[]): Line {
  const dish = menu.find((d) => d.id === selection.id && d.available && d.active)
  if (dish && !selection.picks.length)
    return {
      id: dish.id,
      name: dish.name,
      qty: selection.qty,
      price: dish.price,
      choices: [],
      photo: dish.photo,
    }
  const combo = combos.find((c) => c.id === selection.id && c.available)
  if (!combo || combo.groups.length !== selection.picks.length)
    throw Error('This item is no longer available.')
  let price = combo.price
  const choices: string[] = []
  combo.groups.forEach((g, i) => {
    const picks = selection.picks[i]
    if (picks.length < g.min || picks.length > g.max)
      throw Error('Check your selections for ' + g.name + '.')
    for (const pick of picks) {
      const opt = g.options.find((a) => a.id === pick),
        item = menu.find((d) => d.id === pick && d.available && d.active)
      if (!opt || !item) throw Error('An item in this combo is unavailable.')
      price += opt.extra
      choices.push(g.name + ' · ' + item.name)
    }
  })
  return {
    id: combo.id,
    name: combo.name,
    qty: selection.qty,
    price,
    choices,
    parts: selection.picks.flat(),
    photo: menu.find((d) => d.id === combo.groups.flatMap((g) => g.options)[0]?.id)?.photo ?? null,
  }
}

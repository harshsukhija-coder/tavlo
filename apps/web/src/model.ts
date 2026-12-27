import { bill, type Tax, type Line } from './money'
import { type Role } from './routes'
export type Outlet = { id: string; name: string; city: string }
export type Tenant = {
  id: string
  name: string
  plan: string
  outlets: Outlet[]
  status: string
  email?: string
}
export type Scope = { org_id: string; outlet_id: string }
export type Item = Omit<Line, 'qty'> & {
  code: string
  available: boolean
  veg: string
  favorite?: boolean
  allergens?: string
  variant?: string
  extra?: string
  extraPrice?: number
  deliveryPrice?: number
  areaPrice?: number
  cost?: number
}
export const channels = ['Dine-in', 'Takeaway', 'Delivery', 'Online'] as const
export const methods = ['Cash', 'UPI', 'Card', 'Wallet', 'Credit'] as const
export type Channel = (typeof channels)[number]
export type Payment = { mode: (typeof methods)[number]; amount: number }
export const stages = ['New', 'Preparing', 'Ready', 'Served'] as const
export type Stage = (typeof stages)[number] | 'On hold' | 'Pending' | 'Cancelled'
export type Ticket = Scope & {
  id: string
  no: number
  time: number
  day: string
  type: Channel
  table: string
  lines: Line[]
  customer: string
  staff: string
  stage: Stage
  tax: Tax
  discount: number
  reason?: string
  settled?: number
  invoice?: string
  payments?: Payment[]
  totals?: ReturnType<typeof bill>
  void?: string
  refund?: number
  feedback?: string
  rating?: number
  details?: string
  issuer?: string
  foodCost?: number
  prep?: string
  source?: string
}
export type Person = {
  id: string
  name: string
  phone: string
  address: string
  consent: boolean
  points: number
}
export type Employee = { id: string; name: string; role: Role; present: boolean; phone: string }
export type Stock = { id: string; name: string; unit: string; min: number; price: number }
export type Event = Scope & { id: string; time: number; by: string; message: string }
export type Data = Scope & {
  version: number
  menu: Item[]
  orders: Ticket[]
  tables: { name: string; seats: number; area: string }[]
  bookings: {
    id: string
    name: string
    time: string
    size: number
    table: string
    phone: string
    status: string
  }[]
  customers: Person[]
  staff: Employee[]
  materials: Stock[]
  stock: (Scope & { id: string; time: number; material: string; change: number; reason: string })[]
  purchases: {
    id: string
    vendor: string
    item: string
    quantity: number
    amount: number
    status: string
    reference?: string
  }[]
  vendors: { id: string; name: string; phone: string }[]
  campaigns: { name: string; body: string; count: number; code: string; value: number }[]
  audit: Event[]
  day: {
    open: boolean
    opening: number
    since: number
    events: { label: string; amount: number }[]
    closes: { date: number; cash: number; actual: number; total: number }[]
  }
  settings: {
    tax: Tax
    gstin: string
    fssai: string
    sac: string
    series: string
    printer: string
    sound: boolean
    address: string
  }
  support: { id: string; subject: string; body: string; closed: boolean }[]
}
export const uid = () => crypto.randomUUID()
export const dateKey = (time = Date.now()) => new Date(time + 19800000).toISOString().slice(0, 10)
export const clock = (time: number) =>
  new Date(time)
    .toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    })
    .toUpperCase()
export const dateLabel = (time: number) =>
  new Date(time).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  })
export const scopeOf = (d: Scope): Scope => ({ org_id: d.org_id, outlet_id: d.outlet_id })
export const scoped = (d: Scope, s: Scope) => d.org_id === s.org_id && d.outlet_id === s.outlet_id
export const storageKey = (s: Scope) => 'tavlo.v1.' + s.org_id + '.' + s.outlet_id
export const isActive = (o: Ticket) => !o.settled && o.stage !== 'Cancelled' && !o.void
export const isSale = (o: Ticket) => !!o.settled && !o.void
export const displayStatus = (o: Ticket) =>
  o.void ? 'Voided' : o.refund !== undefined ? 'Refunded' : o.settled ? 'Paid' : o.stage
export const amount = (o: Ticket) => o.totals?.total ?? bill(o.lines, o.tax, o.discount).total
export const revenue = (o: Ticket) => (isSale(o) ? amount(o) - (o.refund || 0) : 0)
export function quantity(d: Data, id: string) {
  return d.stock.reduce((n, s) => n + (s.material === id ? s.change : 0), 0)
}
export function movement(d: Data, id: string, change: number, reason: string) {
  if (!Number.isFinite(change) || !change) throw Error('Enter a non-zero quantity.')
  d.stock.push({ ...scopeOf(d), id: uid(), time: Date.now(), material: id, change, reason })
}
export function stockFor(d: Data, t: Ticket, sign: number) {
  for (const l of t.lines)
    for (const [id, qty] of Object.entries(l.recipe || {}))
      movement(d, id, sign * qty * l.qty, (sign === 1 ? 'Reversal ' : 'Sale ') + t.invoice)
}
export const nextNo = (d: Data) => d.orders.reduce((n, t) => Math.max(n, t.no), 1000) + 1
export function newTicket(d: Data, type: Channel, staff: string, table = ''): Ticket {
  return {
    ...scopeOf(d),
    id: uid(),
    no: nextNo(d),
    time: Date.now(),
    day: dateKey(),
    staff,
    lines: [],
    tax: { ...d.settings.tax },
    type,
    table,
    stage: 'New',
    customer: '',
    discount: 0,
  }
}
export function financialYear(day: string) {
  return Number(day.slice(0, 4)) - (Number(day.slice(5, 7)) < 4 ? 1 : 0)
}
export function saveTicket(d: Data, t: Ticket) {
  if (!scoped(d, t)) throw Error('This order belongs to another outlet.')
  if (!d.day.open) throw Error('Open the day before placing an order.')
  if (!t.lines.length || t.lines.some((l) => l.qty < 1 || !Number.isInteger(l.qty)))
    throw Error('Add at least one item.')
  if (t.type === 'Dine-in' && !t.table) throw Error('Select a table for this order.')
  if (t.table && d.orders.some((o) => o.id !== t.id && isActive(o) && o.table === t.table))
    throw Error('That table already has an order. Resume it from Tables.')
  const i = d.orders.findIndex((o) => o.id === t.id)
  if (i >= 0 && !isActive(d.orders[i])) throw Error('This order is already closed.')
  const order = structuredClone(t)
  if (i >= 0) d.orders[i] = order
  else {
    order.no = nextNo(d)
    d.orders.unshift(order)
  }
  return order
}
export function settle(
  d: Data,
  t: Ticket,
  payments: Payment[],
  tip: number,
  round: boolean,
  issuer: string,
) {
  const o = saveTicket(d, t)
  const totals = bill(o.lines, o.tax, o.discount, tip, round)
  if (
    payments.some((p) => p.amount < 0 || !Number.isSafeInteger(p.amount)) ||
    payments.reduce((n, p) => n + p.amount, 0) !== totals.total
  )
    throw Error('Payment must equal the bill total.')
  if (payments.some((p) => p.mode === 'Credit') && !o.customer) throw Error('Select a customer for credit.')
  const day = dateKey()
  const prefix = d.settings.series + '-' + String(financialYear(day)).slice(-2) + '-'
  const n = 1 + d.orders.filter((k) => k.invoice?.startsWith(prefix)).length
  o.invoice = prefix + String(n).padStart(5, '0')
  if (o.invoice.length > 16) throw Error('Invoice series too long.')
  o.issuer = issuer
  o.totals = totals
  o.payments = payments
  o.settled = Date.now()
  o.day = day
  if (o.stage === 'On hold') o.stage = 'New'
  o.foodCost = o.lines.reduce(
    (n, l) =>
      n +
      l.qty *
        Object.entries(l.recipe || {}).reduce(
          (c, [id, q]) => c + q * (d.materials.find((m) => m.id === id)?.price || 0),
          0,
        ),
    0,
  )
  stockFor(d, o, -1)
  const customer = d.customers.find((c) => c.id === o.customer)
  if (customer) customer.points += Math.floor(totals.total / 10000)
  return o
}
export function reverse(d: Data, id: string, reason: string, refund: boolean, restore: boolean) {
  const t = d.orders.find((k) => k.id === id)
  if (!t || !isSale(t) || t.refund !== undefined || !reason.trim())
    throw Error('Select a paid bill and give a reason.')
  if (refund) {
    t.refund = amount(t)
    t.reason = reason
  } else t.void = reason
  t.stage = 'Cancelled'
  if (restore) stockFor(d, t, 1)
  const c = d.customers.find((c) => c.id === t.customer)
  if (c) c.points = Math.max(0, c.points - Math.floor(amount(t) / 10000))
}
export function commit(
  original: Data,
  scope: Scope,
  by: string,
  message: string,
  fn: (copy: Data) => void,
  id = uid(),
) {
  if (!scoped(original, scope)) throw Error('Outlet scope mismatch.')
  if (original.audit.some((a) => a.id === id)) return original
  const d = structuredClone(original)
  fn(d)
  if (!scoped(d, scope) || [...d.orders, ...d.stock, ...d.audit].some((o) => !scoped(o, scope)))
    throw Error('Invalid outlet data.')
  d.version++
  d.audit.unshift({ ...scopeOf(d), id, time: Date.now(), by, message })
  return d
}
export function byItem(orders: Ticket[]) {
  const rows = new Map<
    string,
    { name: string; photo?: number; sold: number; sales: number; category: string }
  >()
  for (const o of orders)
    if (isSale(o) && !o.refund)
      for (const item of o.lines) {
        const row = rows.get(item.name) ?? {
          name: item.name,
          photo: item.photo,
          sold: 0,
          sales: 0,
          category: item.category,
        }
        row.sold += item.qty
        row.sales += (item.price - (item.discount || 0)) * item.qty
        rows.set(item.name, row)
      }
  return Array.from(rows.values()).sort((a, b) => b.sold - a.sold)
}
export function cashOnHand(d: Data) {
  return (
    d.day.opening +
    d.day.events.reduce((n, e) => n + e.amount, 0) +
    d.orders
      .filter((o) => isSale(o) && !o.refund && (o.settled ?? 0) >= d.day.since)
      .reduce(
        (n, o) => n + (o.payments || []).reduce((s, p) => s + (p.mode === 'Cash' ? p.amount : 0), 0),
        0,
      )
  )
}

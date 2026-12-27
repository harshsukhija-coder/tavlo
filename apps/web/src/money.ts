export type Line = {
  id: string
  name: string
  price: number
  qty: number
  note?: string
  photo?: number
  category: string
  recipe?: Record<string, number>
  station: string
  discount?: number
  reason?: string
}
export type Tax = { rate: number; inclusive: boolean; interstate: boolean; aggregator?: boolean }
export const standardTax: Tax = { rate: 500, inclusive: true, interstate: false }
export function paise(raw: string) {
  const v = raw.trim()
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(v)) throw Error('Enter a valid amount with up to two decimal places.')
  const [whole, part = ''] = v.split('.')
  return Number(whole) * 100 + Number(part.padEnd(2, '0'))
}
export function money(value: number) {
  return (
    (value < 0 ? '−' : '') +
    '₹' +
    (Math.abs(value) / 100).toLocaleString('en-IN', {
      maximumFractionDigits: 2,
      minimumFractionDigits: value % 100 ? 2 : 0,
    })
  )
}
export function divide(n: number, d: number) {
  if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d) || d <= 0)
    throw Error('Amount exceeds supported range')
  return Math.floor((n + Math.floor(d / 2)) / d)
}
export function portion(total: number, weight: number, sum: number) {
  if (!sum) return 0
  // Use integer intermediates even when the product exceeds Number.MAX_SAFE_INTEGER.
  return Number((BigInt(total) * BigInt(weight) + BigInt(Math.floor(sum / 2))) / BigInt(sum))
}
export function split(total: number, count: number) {
  if (!Number.isSafeInteger(count) || count <= 0) throw Error('Enter a valid share count.')
  return Array.from({ length: count }, (_, i) => Math.floor(total / count) + (i < total % count ? 1 : 0))
}
export function bill(lines: Line[], tax: Tax, discount = 0, tip = 0, round = false) {
  if (
    lines.some(
      (l) =>
        !Number.isSafeInteger(l.price) ||
        l.price < 0 ||
        !Number.isSafeInteger(l.qty) ||
        l.qty <= 0 ||
        (l.discount ?? 0) < 0 ||
        (l.discount ?? 0) > l.price ||
        !Number.isSafeInteger(l.discount ?? 0),
    )
  )
    throw Error('Invalid item price, quantity or discount.')
  if (![tax.rate, discount, tip].every(Number.isSafeInteger)) throw Error('Amounts must be integer paise.')
  const subtotal = lines.reduce((n, l) => n + l.price * l.qty, 0)
  const itemDiscount = lines.reduce((n, l) => n + (l.discount || 0) * l.qty, 0)
  const net = subtotal - discount - itemDiscount
  if (
    net < 0 ||
    discount < 0 ||
    tip < 0 ||
    tax.rate < 0 ||
    tax.rate > 10000 ||
    !Number.isSafeInteger(net + tip)
  )
    throw Error('Check the discount and bill amount.')
  const gst = tax.aggregator ? 0 : portion(net, tax.rate, 10000 + (tax.inclusive ? tax.rate : 0))
  const taxable = net - (tax.inclusive ? gst : 0)
  const gross = taxable + gst + tip
  const rounding = round ? divide(gross, 100) * 100 - gross : 0
  const [cgst, sgst] = tax.interstate ? [0, 0] : split(gst, 2)
  return {
    subtotal,
    itemDiscount,
    discount,
    taxable,
    gst,
    cgst,
    sgst,
    igst: tax.interstate ? gst : 0,
    tip,
    rounding,
    total: gross + rounding,
  }
}

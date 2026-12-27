import test from 'node:test'
import assert from 'node:assert/strict'
import { bill, standardTax, divide, paise, split, money } from '../src/money'
import { allowed } from '../src/routes'
import {
  cashOnHand,
  commit,
  newTicket,
  saveTicket,
  settle,
  reverse,
  revenue,
  quantity,
  storageKey,
  byItem,
  financialYear,
  movement,
} from '../src/model'
import { seed, lineOf } from '../src/seed'
const scope = { org_id: 'a', outlet_id: 'ny' }
const other = { org_id: 'b', outlet_id: 'ny' }
const d = seed(scope, false)
const item = lineOf(d.menu[0])
test('paise parser and Indian grouping', () => {
  assert.equal(paise('102.3'), 10230)
  assert.equal(paise('0.01'), 1)
  assert.equal(money(12345678), '₹1,23,456.78')
  for (const s of ['0.001', 'NaN', '1e8', '-1', '']) assert.throws(() => paise(s))
})
test('inclusive, exclusive, interstate and aggregator treatment', () => {
  const a = { ...item, price: 10500 }
  assert.deepEqual(bill([a], standardTax), {
    subtotal: 10500,
    discount: 0,
    itemDiscount: 0,
    gst: 500,
    taxable: 10000,
    sgst: 250,
    cgst: 250,
    igst: 0,
    rounding: 0,
    tip: 0,
    total: 10500,
  })
  const b = bill([a], { inclusive: false, interstate: true, rate: 1800 }, 500, 250)
  assert.equal(b.total, 12050)
  assert.equal(b.igst, 1800)
  assert.equal(b.cgst + b.sgst, 0)
  assert.equal(bill([a], { ...standardTax, aggregator: true }).gst, 0)
})
test('splits and line discounts conserve paise including odd tax', () => {
  for (let value = 0; value < 20000; value += 7) {
    const b = bill([{ ...item, price: value + 4, qty: 2, discount: 3 }], standardTax, 1, 1, true)
    assert.equal(b.cgst + b.sgst, b.gst)
    assert.equal(b.taxable + b.gst + b.tip + b.rounding, b.total)
    assert.equal(
      split(b.total, 3).reduce((a, b) => a + b, 0),
      b.total,
    )
    assert.equal(b.total % 100, 0)
  }
  assert.equal(divide(5, 2), 3)
  assert.throws(() => bill([item], standardTax, item.price + 1))
})
test('scope keys, draft rejection and cross-outlet write protection', () => {
  const t = { ...newTicket(d, 'Takeaway', 'Owner'), lines: [item] }
  assert.notEqual(storageKey(scope), storageKey(other))
  assert.throws(() => commit(d, other, 'Test', 'scope', () => {}))
  assert.throws(() => saveTicket(seed(other, false), t))
  assert.throws(() =>
    commit(d, scope, 'Test', 'invalid', (s) => s.orders.push({ ...t, outlet_id: 'other' })),
  )
  assert.equal(d.orders.length, 0)
})
test('duplicate operation id has no second effect', () => {
  const id = crypto.randomUUID()
  const update = () => commit(d, scope, 'A', 'stock', (s) => movement(s, 'rice', 12, 'Count'), id)
  const first = update()
  const second = commit(first, scope, 'A', 'stock', (s) => movement(s, 'rice', 12, 'Count'), id)
  assert.equal(quantity(second, 'rice'), 12)
  assert.equal(second.audit.length, 1)
})
test('KOT, payment, stock deduction, snapshot, void and numbering', () => {
  const data = seed(scope, false)
  const draft = { ...newTicket(data, 'Dine-in', 'Test', 'T01'), lines: [item] }
  saveTicket(data, draft)
  assert.throws(() => saveTicket(data, { ...draft, id: 'second' }))
  const sale = settle(
    data,
    draft,
    [
      { mode: 'Cash', amount: 1000 },
      { mode: 'UPI', amount: item.price - 1000 },
    ],
    0,
    false,
    'Issuer',
  )
  assert.equal(data.orders.length, 1)
  assert.equal(quantity(data, 'chicken'), -180)
  assert.equal(cashOnHand(data), 1000)
  data.menu[0].price = 0
  assert.equal(revenue(sale), item.price)
  assert.equal(byItem([sale])[0].sales, item.price)
  assert.throws(() => settle(data, draft, [], 0, false, 'Issuer'))
  assert.throws(() => reverse(data, sale.id, '', false, true))
  reverse(data, sale.id, 'Not made', false, true)
  assert.equal(revenue(sale), 0)
  assert.equal(quantity(data, 'chicken'), 0)
  assert.equal(cashOnHand(data), 0)
  const second = settle(
    data,
    { ...draft, id: 'next' },
    [{ mode: 'Cash', amount: item.price }],
    0,
    false,
    'Issuer',
  )
  assert.match(second.invoice!, /00002$/)
  assert.equal(data.orders.length, 2)
  reverse(data, second.id, 'Refund', true, false)
  assert.equal(cashOnHand(data), 0)
  assert.equal(quantity(data, 'chicken'), -180)
  assert.throws(() => reverse(data, second.id, 'Again', true, false))
})
test('closed day, partial payment and credit without customer rejected', () => {
  const t = { ...newTicket(d, 'Takeaway', 'Test'), lines: [item] }
  assert.throws(() =>
    commit(d, scope, 'Test', 'pay', (s) => settle(s, t, [{ mode: 'Cash', amount: 1 }], 0, false, '')),
  )
  assert.throws(() =>
    commit(d, scope, 'Test', 'credit', (s) =>
      settle(s, t, [{ mode: 'Credit', amount: item.price }], 0, false, ''),
    ),
  )
  assert.throws(() =>
    commit(d, scope, 'Test', 'close', (s) => {
      s.day.open = false
      saveTicket(s, t)
    }),
  )
  assert.equal(d.orders.length, 0)
})
test('financial year rolls in April and kitchen login has limited navigation', () => {
  assert.equal(financialYear('2026-03-31'), 2025)
  assert.equal(financialYear('2026-04-01'), 2026)
  assert.ok(allowed('Kitchen staff', 'kitchen'))
  assert.ok(!allowed('Kitchen staff', 'tenants'))
  assert.ok(!allowed('Cashier', 'reports'))
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { istDate, todaysDeals, priceTicket } from '../src/live/pricing'
import type { Dish, Offer, Line } from '../src/live/types'
const free: Dish = {
  id: 'drink',
  name: 'Lassi',
  description: '',
  diet: 'Veg',
  photo: 1,
  category: 'Drinks',
  price: 10000,
  starter: false,
  active: true,
  available: true,
}
const special: Offer = {
  id: 'friday',
  name: 'Friday',
  active: true,
  rule: {
    kind: 'free',
    items: ['pizza'],
    minimum: 40000,
    quantity: 2,
    percent: 10,
    days: [5],
    freeId: free.id,
    freeQty: 1,
    repeat: true,
  },
}
const pizza: Line = { id: 'pizza', name: 'Pizza', price: 20000, qty: 2, choices: [], photo: null }
test('weekday and birthday boundaries use Indian time', () => {
  assert.equal(istDate(new Date('2026-01-01T18:29:59Z')), '2026-01-01')
  assert.equal(istDate(new Date('2026-01-01T18:30:00Z')), '2026-01-02')
  assert.equal(todaysDeals([special], 5).length, 1)
  assert.equal(todaysDeals([special], 4).length, 0)
  assert.equal(todaysDeals([{ ...special, active: false }], 5).length, 0)
})
test('the single largest discount stacks with a free item without discounting the wrong dishes', () => {
  const selected: Offer = {
    ...special,
    id: 'a',
    name: 'Pizza special',
    rule: { ...special.rule, kind: 'percent', percent: 25 },
  }
  const whole: Offer = {
    ...special,
    id: 'b',
    name: 'Any dish',
    rule: { ...selected.rule, items: [], percent: 18 },
  }
  const p = priceTicket(
    [pizza, { ...pizza, id: 'cake', qty: 1, price: 8000 }],
    [special, selected, whole],
    [free],
  )
  assert.equal(p.total, 38000)
  assert.equal(p.promotion, 'Pizza special')
  assert.equal(p.bonus[0].qty, 1)
  const q = priceTicket([pizza, { ...pizza, id: 'cake' }], [selected, whole], [])
  assert.equal(q.promotion, 'Any dish')
  assert.equal(q.discount, 14400)
})
test('minimum, optional repeat and previous free items are respected on a ticket', () => {
  assert.equal(priceTicket([{ ...pizza, price: 19999 }], [special], [free]).bonus.length, 0)
  const initial = priceTicket([pizza], [special], [free])
  assert.equal(priceTicket([pizza, pizza], [special], [free], initial.bonus).bonus[0].qty, 1)
  assert.equal(
    priceTicket(
      [pizza, pizza],
      [{ ...special, rule: { ...special.rule, repeat: false } }],
      [free],
      initial.bonus,
    ).bonus.length,
    0,
  )
  assert.equal(priceTicket([pizza], [special], [{ ...free, available: false }]).bonus.length, 0)
})

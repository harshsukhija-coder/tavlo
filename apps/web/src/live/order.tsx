'use client'
import { useEffect, useState } from 'react'
import { ArrowRight, Plus, Check, Gift, MapPin, Printer } from 'lucide-react'
import {
  useMenuWindow,
  Button,
  Mark,
  Find,
  request,
  Sheet,
  DishPhoto,
  Loading,
  Save,
  Empty,
  money,
  when,
} from './shared'
import type { Restaurant, Order } from './types'
import { ThemeSwitch } from './shell'
import { OfferStrip } from './offers'
import { ScanTable } from './scanner'
import { requestId, useBasket, Counter, BasketControls, type Book } from './basket'
export function Directory() {
  const [items, set] = useState<Restaurant[]>(),
    [q, search] = useState(''),
    [error, fail] = useState('')
  useEffect(() => {
    request<Restaurant[]>('/public/restaurants')
      .then(set)
      .catch((e) => fail(e.message))
  }, [])
  const matches = items?.filter((i) => (i.name + ' ' + i.city).toLowerCase().includes(q.toLowerCase()))
  if (!items || !matches) return <Loading scene="directory" error={error} />
  return (
    <div className="diner-v">
      <div className="diner-head">
        <Mark />
        <a className="ml-auto" href="/login">
          Staff sign in
        </a>
        <ThemeSwitch />
      </div>
      <div className="directory">
        <ScanTable restaurants={items} />
        <h2>Find your restaurant</h2>
        <Find q={q} set={search} placeholder="Find a restaurant or city" />
        <div className="shop-grid">
          {matches.map((item, i) => (
            <a key={item.id} href={'/dine/' + item.id} className="shop-tile">
              <DishPhoto photo={[2, 6, 5, 8, 3][i % 5]} />
              <div>
                <h3>{item.name}</h3>
                <p>
                  <MapPin size={15} />
                  {item.city} · {item.open ? 'Open' : 'Closed'}
                </p>
              </div>
              <ArrowRight />
            </a>
          ))}
        </div>
        {!items.length ? (
          <Empty>
            No restaurants have joined yet.{' '}
            <a className="text-link" href="/signup">
              Create a restaurant <ArrowRight size={16} />
            </a>
          </Empty>
        ) : (
          !matches.length && <Empty>No restaurants match your search.</Empty>
        )}
      </div>
    </div>
  )
}
export function Redeem({
  order,
  restaurant,
  expires,
  guest = false,
  refresh,
}: {
  order: Order
  restaurant: Restaurant
  expires?: string
  guest?: boolean
  refresh: () => Promise<void>
}) {
  const [open, toggle] = useState(false),
    [key, set] = useState('')
  if (
    !restaurant.open ||
    !restaurant.rewardOn ||
    !expires ||
    order.reward ||
    !['New', 'Preparing', 'Ready'].includes(order.stage)
  )
    return null
  const eligible = order.total >= restaurant.redeemMinimum
  return (
    <>
      <div className="pulse-callout">
        <small>
          Gift expires {when(expires)} IST · Minimum {money(restaurant.redeemMinimum)}
        </small>
        <Button
          variant="outline"
          disabled={!eligible}
          onClick={() => {
            set(requestId())
            toggle(true)
          }}
        >
          Redeem surprise gift
        </Button>
      </div>
      {open && (
        <Sheet title={'Redeem on #' + order.number + '?'} close={() => toggle(false)}>
          <Save
            label="Confirm redemption"
            save={async () => {
              await request(
                (guest ? '/public' : '') +
                  '/restaurants/' +
                  restaurant.id +
                  '/orders/' +
                  order.id +
                  '/items',
                { table: order.table, redeem: true, requestId: key, expectedTotal: order.total },
              )
              toggle(false)
              await refresh()
            }}
          >
            <p>
              {guest
                ? 'Use your oldest available gift for a free dish.'
                : 'Confirm the guest wants to use their oldest available gift.'}{' '}
              This sends a new dish to the kitchen. The bill stays at {money(order.total)}.
            </p>
          </Save>
        </Sheet>
      )}
    </>
  )
}
export function OrderLines({ order: o }: { order: Order }) {
  return (
    <div className="line-stack">
      {o.lines.map((l, i) => (
        <div className="bill-line" key={i}>
          <div>
            {!!l.round && o.lines[i - 1]?.round !== l.round && (
              <small className="pulse-tag">Addition {l.round}</small>
            )}
            <strong>
              {l.qty} × {l.name}
            </strong>
            {l.choices.map((choice, j) => (
              <small key={j}>{choice}</small>
            ))}
          </div>
          {l.price != null && <b>{l.price ? money(l.price * l.qty) : 'Free'}</b>}
        </div>
      ))}
      {o.discount > 0 && (
        <div className="bill-line">
          <span>{o.promotion}</span>
          <b>−{money(o.discount)}</b>
        </div>
      )}
      {o.note && <p className="note-v">{o.note}</p>}
      {o.reason && <p>{o.reason}</p>}
    </div>
  )
}
export function Receipt({ order: o, restaurant: r }: { order: Order; restaurant: Restaurant }) {
  const [open, show] = useState(false)
  if (!o.completed) return null
  return (
    <>
      <Button variant="outline" onClick={() => show(true)}>
        <Printer />
        View receipt
      </Button>
      {open && (
        <Sheet title={r.name} description={r.city + ' · Receipt #' + o.number} close={() => show(false)}>
          <div className="bill-line">
            <b>Table {o.table}</b>
            <small>{when(o.completed)}</small>
          </div>
          <OrderLines order={o} />
          <div className="bill-line">
            <b>Paid · {o.payment}</b>
            <b>{money(o.total)}</b>
          </div>
          <Button className="print-receipt" onClick={() => window.print()}>
            <Printer />
            Print or save
          </Button>
        </Sheet>
      )}
    </>
  )
}
export function OrderPad({ book, after }: { book: Book; after: (table: string) => Promise<void> }) {
  const { restaurant: r } = book
  const [q, search] = useState(''),
    [category, filter] = useState('All')
  const basket = useBasket(book, false, after)
  const { dishes, combos, pick, items, add, update } = basket
  const tabs = ['All', ...new Set([...(combos.length ? ['Combos'] : []), ...dishes.map((d) => d.category)])]
  const matches = (n: string, cat: string) =>
    (category === 'All' || category === cat) && n.toLowerCase().includes(q.toLowerCase())
  const food = dishes.filter((d) => matches(d.name, d.category))
  const specials = combos.filter((d) => matches(d.name, 'Combos'))
  const { visible, more } = useMenuWindow(food, [q, category])
  return (
    <div className="menu-pad">
      {basket.current ? (
        <div className="pulse-callout">
          Adding to #{basket.current.number} · Table {basket.current.table} · Existing bill{' '}
          {money(basket.current.total)}
        </div>
      ) : (
        <OfferStrip book={book} />
      )}
      {basket.closed && <p className="problem">This order is no longer editable.</p>}
      <div className="menu-controls">
        <Find q={q} set={search} placeholder="Search dishes and combos" />
        <div className="food-filters">
          {tabs.map((t) => (
            <button
              key={t}
              className={t === category ? 'chosen' : ''}
              aria-pressed={t === category}
              onClick={(e) => {
                filter(t)
                e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })
              }}
            >
              {t}
            </button>
          ))}
        </div>
      </div>
      {!r.open && <p className="problem">Orders are paused at this restaurant.</p>}
      <div className="food-grid">
        {specials.map((c) => (
          <button key={c.id} className="combo-card" onClick={() => pick(c)}>
            <div className="combo-photos">
              {c.groups.slice(0, 3).map((g, i) => (
                <DishPhoto key={i} photo={dishes.find((d) => d.id === g.options[0]?.id)?.photo} />
              ))}
            </div>
            <span>Build your combo</span>
            <h3>{c.name}</h3>
            <p>{c.description}</p>
            <div>
              From {money(c.price)} <Plus size={16} />
            </div>
          </button>
        ))}
        {visible.map((d) => {
          const i = items.findIndex((s) => s.id === d.id)
          return (
            <article className="dish-v" key={d.id}>
              <button
                className="photo-add"
                aria-label={'Add ' + d.name}
                onClick={() => add({ id: d.id, qty: 1, picks: [] })}
              >
                <DishPhoto photo={d.photo} name={d.name} category={d.category} />
              </button>
              <small className="diet">
                <i className={d.diet} />
                {d.diet} · {d.category}
              </small>
              <h3>{d.name}</h3>
              <p>{d.description}</p>
              <div>
                <b>{money(d.price)}</b>
                {i < 0 ? (
                  <button
                    className="add-circle"
                    aria-label={'Add to cart · ' + d.name}
                    onClick={() => add({ id: d.id, qty: 1, picks: [] })}
                  >
                    <Plus size={18} />
                  </button>
                ) : (
                  <Counter qty={items[i].qty} set={(n) => update(i, n)} />
                )}
              </div>
            </article>
          )
        })}
      </div>
      {more}
      {!food.length && !specials.length && <Empty>No matching dishes.</Empty>}
      <BasketControls basket={basket} />
    </div>
  )
}
export function VisitCard({ visits, every }: { visits: number; every: number }) {
  const progress = visits % every
  return (
    <div className="visit-box">
      <div>
        <span>
          <Gift />
        </span>
        <div>
          <h3>{progress === every - 1 ? 'Surprise on your next order!' : 'Your surprise box'}</h3>
          <p>
            {visits} completed {visits === 1 ? 'visit' : 'visits'} · Free item every {every} visits
          </p>
        </div>
      </div>
      <div className="stamps">
        {every <= 12 ? (
          Array.from({ length: every }, (_, i) => (
            <b className={i < progress ? 'lit' : ''} key={i}>
              {i === every - 1 ? <Gift size={18} /> : i < progress ? <Check size={16} /> : i + 1}
            </b>
          ))
        ) : (
          <progress value={progress} max={every} />
        )}
      </div>
    </div>
  )
}

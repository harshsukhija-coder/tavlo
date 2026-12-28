'use client'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Armchair,
  ChevronDown,
  ChevronRight,
  Gift,
  Heart,
  MapPin,
  Plus,
  ReceiptText,
  Utensils,
  Leaf,
  Soup,
} from 'lucide-react'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { ThemeSwitch } from './shell'
import { useMenuWindow, Button, DishPhoto, Empty, Find, Loading, Sheet, request, money } from './shared'
import { BasketControls, Counter, TableField, useBasket } from './basket'
import type { Guest, Dish, Combo } from './types'
import { OfferStrip } from './offers'
import { GuestHistory, isLive } from './guest-history'

const destinations = [
  { key: 'menu', label: 'Menu', icon: Utensils },
  { key: 'saved', label: 'Saved', icon: Heart },
  { key: 'orders', label: 'Orders', icon: ReceiptText },
  { key: 'visits', label: 'My visits', icon: Gift },
]
function readTab() {
  return destinations.find((d) => '#' + d.key === location.hash)?.key || 'menu'
}
function readSaved(key: string): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(key) || '[]')
    if (Array.isArray(list)) return list.filter((id) => typeof id === 'string')
  } catch {}
  return []
}
export function GuestMenu({ id }: { id: string }) {
  const [data, set] = useState<Guest>(),
    [error, fail] = useState('')
  const serial = useRef(0)
  async function load() {
    const n = ++serial.current
    try {
      const next = await request<Guest>('/public/restaurants/' + id)
      if (n === serial.current) {
        set(next)
        fail('')
      }
    } catch (e) {
      if (n === serial.current) fail((e as Error).message)
    }
  }
  useEffect(() => {
    let timer: number
    let mounted = true
    async function poll() {
      if (!document.hidden) await load()
      if (mounted) timer = window.setTimeout(poll, 6000)
    }
    function refresh() {
      if (!document.hidden) void load()
    }
    void poll()
    document.addEventListener('visibilitychange', refresh)
    return () => {
      mounted = false
      serial.current++
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [id])
  if (!data) return <Loading scene="menu" error={error} />
  return <DiningRoom key={id} data={data} load={load} error={error} />
}

function ComboBanner({ combo: c, menu, open }: { combo: Combo; menu: Dish[]; open: () => void }) {
  const photos = c.groups
    .flatMap((g) => g.options.slice(0, 1))
    .map((o) => menu.find((d) => d.id === o.id)?.photo)
  const minimum = c.groups.reduce(
    (sum, g) => sum + (g.min && g.options.length ? g.min * Math.min(...g.options.map((o) => o.extra)) : 0),
    c.price,
  )
  return (
    <button className="special-banner" onClick={open}>
      <span className="special-copy">
        <span className="kicker">
          <Soup size={16} />
          Build a combo
        </span>
        <strong>{c.name}</strong>
        <span className="special-description">{c.description}</span>
        <span className="special-cta">
          From {money(minimum)}
          <ArrowRight size={17} />
        </span>
      </span>
      <span className="special-art" aria-hidden>
        {photos.slice(0, 3).map((photo, i) => (
          <DishPhoto photo={photo} key={i} />
        ))}
      </span>
    </button>
  )
}
function DiningRoom({ data, error, load }: { data: Guest; error: string; load: () => Promise<void> }) {
  const r = data.restaurant
  const key = 'tavlo-saved:' + r.id
  const [tab, setTab] = useState(readTab),
    [saved, save] = useState(() => readSaved(key))
  const [category, filter] = useState('All'),
    [query, search] = useState(''),
    [veg, toggle] = useState(false)
  const [assign, show] = useState(false),
    [preview, select] = useState(''),
    [qty, count] = useState(1)
  const [placed, confirm] = useState(false)
  useEffect(() => {
    document.title = r.name + ' · Dine in | Tavlo'
  }, [r.name])
  const basket = useBasket(data, true, async () => {
    confirm(true)
    change('orders')
    await load()
    confirm(false)
  })
  const { dishes, combos, items, update, pick, add, table } = basket
  const detail = dishes.find((d) => d.id === preview)
  const active = data.history.find(isLive)
  const surprise = data.history.some((o) => o.reward && isLive(o))
  const savedOnly = tab === 'saved'
  const categories = [
    'All',
    ...new Set([...(combos.length ? ['Combos'] : []), ...dishes.map((d) => d.category)]),
  ]
  const match = (name: string, cat: string) =>
    (category === 'All' || cat === category) &&
    (name + ' ' + cat).toLowerCase().includes(query.trim().toLowerCase())
  const specials = savedOnly
    ? []
    : combos.filter(
        (c) =>
          match(c.name, 'Combos') &&
          (!veg ||
            c.groups.every((g) =>
              g.options.every((o) => dishes.some((d) => d.id === o.id && d.diet === 'Veg')),
            )),
      )
  const food = dishes.filter(
    (d) => (!savedOnly || saved.includes(d.id)) && match(d.name, d.category) && (!veg || d.diet === 'Veg'),
  )
  const { visible, more } = useMenuWindow(food, [tab, query, category, veg])
  function addDish(id: string, qty: number, source?: HTMLElement) {
    add({ id, qty, picks: [] })
    if (source)
      requestAnimationFrame(() => {
        const dock = document.querySelector('.dine-basket')
        const bottom = source.getBoundingClientRect().bottom
        if (dock && bottom + 12 > dock.getBoundingClientRect().top) {
          window.scrollBy({
            top: bottom + 12 - dock.getBoundingClientRect().top,
            behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
          })
        }
      })
  }
  function favorite(id: string) {
    const next = saved.includes(id) ? saved.filter((s) => s !== id) : [...saved, id]
    save(next)
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {}
  }
  function clear() {
    search('')
    filter('All')
    toggle(false)
  }
  function change(t: string) {
    if (t !== tab) history.pushState(null, '', '#' + t)
    setTab(t)
    clear()
    window.scrollTo(0, 0)
  }
  useEffect(() => {
    function pop() {
      setTab(readTab())
      clear()
      show(false)
      select('')
      basket.open(false)
      basket.edit(undefined)
    }
    window.addEventListener('popstate', pop)
    return () => window.removeEventListener('popstate', pop)
  }, [])
  return (
    <main className="diner-v dining-room">
      <header className="dining-top">
        <a className="round-key" aria-label="Restaurants" href="/restaurants">
          <ArrowLeft />
        </a>
        <div>
          <h1>{r.name}</h1>
          <small>
            <MapPin size={13} />
            {r.city} <i /> {r.open ? 'Open' : 'Closed'}
          </small>
        </div>
        <button disabled={!!basket.target} className="table-chip" onClick={() => show(true)}>
          <Armchair size={17} />
          {table ? 'Table ' + table : 'Set table'}
          <ChevronDown size={14} />
        </button>
        <ThemeSwitch />
      </header>
      {error && (
        <p role="alert" className="problem">
          Couldn’t refresh. {error} <button onClick={load}>Retry</button>
        </p>
      )}
      <Tabs value={tab} onValueChange={change} className="guest-tabs">
        <TabsList aria-label="Dine in" className="thumb-nav">
          {destinations.map(({ key, label, icon: Icon }) => (
            <TabsTrigger
              key={key}
              value={key}
              onClick={() => {
                if (key === tab) window.scrollTo(0, 0)
              }}
            >
              <Icon size={21} />
              {label}
              {((key === 'orders' && active) || (key === 'visits' && surprise)) && <i />}
            </TabsTrigger>
          ))}
        </TabsList>
        {tab === 'orders' || tab === 'visits' ? (
          <TabsContent value={tab} key={tab}>
            <GuestHistory
              key={data.history[0]?.id ?? 'none'}
              data={data}
              visits={tab === 'visits'}
              placed={placed}
              load={load}
              append={(o) => {
                basket.append(o)
                change('menu')
              }}
              menu={() => change('menu')}
            />
          </TabsContent>
        ) : (
          <TabsContent value={tab} key={tab}>
            {savedOnly && <h2 className="section-title">Saved dishes</h2>}
            {!r.open && <p className="problem">Orders are paused at this restaurant.</p>}
            {basket.target && (
              <div className="pulse-callout bill-line">
                <strong>
                  {basket.closed
                    ? 'Order closed'
                    : 'Adding to #' + basket.current?.number + ' · Table ' + table}
                </strong>
                <button className="text-link" onClick={() => basket.append()}>
                  New order
                </button>
              </div>
            )}
            {!basket.target && !savedOnly && <OfferStrip book={data} />}
            {active && !basket.target && (
              <button className="track-link" onClick={() => change('orders')}>
                <i />
                Order #{active.number} · {active.stage}
                <ChevronRight size={18} />
              </button>
            )}
            <div className="browse-tools">
              <Find q={query} set={search} placeholder="Search dishes and combos" />
              <button className="veg-toggle" aria-pressed={veg} onClick={() => toggle(!veg)}>
                <Leaf size={17} />
                Veg only
              </button>
            </div>
            {!savedOnly && (
              <div className="category-strip">
                {categories.map((t) => (
                  <button
                    key={t}
                    onClick={(e) => {
                      filter(t)
                      e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })
                    }}
                    aria-pressed={t === category}
                  >
                    {t}
                  </button>
                ))}
              </div>
            )}
            {!!specials.length && (
              <div
                className={'specials-row' + (category === 'Combos' || query.trim() ? ' all-combos' : '')}
              >
                {specials.map((c) => (
                  <ComboBanner key={c.id} combo={c} menu={dishes} open={() => pick(c)} />
                ))}
              </div>
            )}
            {food.length > 0 && (
              <>
                <div className="menu-heading">
                  <h2>
                    {savedOnly
                      ? 'Your picks'
                      : query
                        ? 'Results'
                        : category === 'All'
                          ? 'On the menu'
                          : category}{' '}
                    <span>{food.length}</span>
                  </h2>
                  {r.rewardOn && (
                    <button onClick={() => change('visits')}>
                      <Gift size={16} />
                      {surprise
                        ? 'Free dish'
                        : data.wallet?.gifts.length
                          ? 'Gift due'
                          : (data.visits % r.rewardEvery) + ' / ' + r.rewardEvery + ' visits'}
                      <ChevronRight size={15} />
                    </button>
                  )}
                </div>
                <div className="dish-collection">
                  {visible.map((d) => {
                    const i = items.findIndex((item) => item.id === d.id)
                    return (
                      <article className="menu-dish" key={d.id}>
                        <button
                          className="favorite-dish"
                          aria-label={'Save ' + d.name}
                          aria-pressed={saved.includes(d.id)}
                          onClick={() => favorite(d.id)}
                        >
                          <Heart size={18} />
                        </button>
                        <button
                          className="inspect-dish"
                          onClick={() => {
                            select(d.id)
                            count(1)
                          }}
                        >
                          <DishPhoto photo={d.photo} name={d.name} category={d.category} />
                          <small className="diet">
                            <i className={d.diet} />
                            {d.diet} · {d.category}
                          </small>
                          <h3>{d.name}</h3>
                        </button>
                        <div className="dish-price">
                          <b>{money(d.price)}</b>
                          {i < 0 ? (
                            <button
                              className="plus-dish"
                              aria-label={'Add ' + d.name}
                              onClick={(e) => addDish(d.id, 1, e.currentTarget.parentElement!)}
                            >
                              <Plus size={20} />
                            </button>
                          ) : (
                            <Counter qty={items[i].qty} set={(n) => update(i, n)} />
                          )}
                        </div>
                      </article>
                    )
                  })}
                </div>
              </>
            )}
            {more}
            {!food.length && !specials.length && (
              <Empty>
                {savedOnly && !saved.length
                  ? 'Tap the heart on a dish to save it on this device.'
                  : 'No dishes match your filters.'}
                <button className="text-link" onClick={() => (savedOnly ? change('menu') : clear())}>
                  {savedOnly ? 'Explore the menu' : 'Clear filters'}
                </button>
              </Empty>
            )}
          </TabsContent>
        )}
      </Tabs>
      {assign && (
        <Sheet
          title="Your table"
          description={'Check the table number at ' + r.name + ' before ordering.'}
          close={() => show(false)}
        >
          <TableField basket={basket} />
          <Button disabled={!table} onClick={() => show(false)}>
            Done
          </Button>
        </Sheet>
      )}
      {detail && (
        <Sheet
          title={detail.name}
          description={detail.diet + ' · ' + detail.category}
          close={() => select('')}
          className="dish-detail"
        >
          <DishPhoto photo={detail.photo} name={detail.name} category={detail.category} />
          {detail.description && <p>{detail.description}</p>}
          <div className="bill-line">
            <b>{money(detail.price)} each</b>
            <Counter qty={qty} set={(n) => count(Math.max(1, n))} />
          </div>
          <Button
            onClick={() => {
              addDish(detail.id, qty)
              select('')
            }}
          >
            Add to cart · {money(qty * detail.price)}
          </Button>
        </Sheet>
      )}
      <BasketControls basket={basket} />
    </main>
  )
}

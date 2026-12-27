'use client'
import { Choice } from './choice'
import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Minus, Plus, ShoppingBag, Pencil, Trash2 } from 'lucide-react'
import { Button, DishPhoto, Field, money, request, Save, Sheet } from './shared'
import { availableCombo, selectionLine, type Combo, type Selection, type State } from './types'

export type Book = Pick<State, 'restaurant' | 'menu' | 'combos'>

export function Counter({ qty, set, max = 50 }: { qty: number; set: (v: number) => void; max?: number }) {
  return (
    <div className="qty">
      <button type="button" aria-label="Decrease" disabled={!qty} onClick={() => set(qty - 1)}>
        <Minus size={16} />
      </button>
      <b>{qty}</b>
      <button type="button" aria-label="Increase" disabled={qty >= max} onClick={() => set(qty + 1)}>
        <Plus size={16} />
      </button>
    </div>
  )
}

// randomUUID requires a secure context, unlike getRandomValues on a local network.
function requestId() {
  if (crypto.randomUUID) return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  const h = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join('-')
}
type Draft = { items: Selection[]; id: string }
function restore(key: string): Draft {
  try {
    const cached = key && JSON.parse(sessionStorage.getItem(key) || 'null')
    if (
      cached &&
      typeof cached.id === 'string' &&
      Array.isArray(cached.items) &&
      cached.items.every(
        (item: Selection) =>
          item &&
          typeof item.id === 'string' &&
          Number.isInteger(item.qty) &&
          item.qty >= 1 &&
          item.qty <= 50 &&
          Array.isArray(item.picks) &&
          item.picks.every((p) => Array.isArray(p) && p.every((s) => typeof s === 'string')),
      )
    )
      return cached
  } catch {}
  return { items: [], id: requestId() }
}
export function useBasket(book: Book, guest: boolean, after: (table: string) => Promise<void>) {
  const r = book.restaurant
  const initialTable = new URLSearchParams(location.search).get('table') || ''
  const valid = (t: string) =>
    /^\d+$/.test(t) && Number(t) >= 1 && Number(t) <= r.tables ? String(Number(t)) : ''
  const storageKey = (t: string) => (guest ? 'tavlo-cart:' + r.id + ':' + t : '')
  const [table, setTable] = useState(valid(initialTable)),
    [draft, setDraft] = useState(() => restore(storageKey(valid(initialTable))))
  const [cart, open] = useState(false),
    [editor, edit] = useState<{ combo: Combo; index?: number }>()
  const [phone, setPhone] = useState(''),
    [note, comment] = useState(''),
    [saving, lock] = useState(false)
  const { items } = draft
  const dishes = book.menu.filter((d) => d.available && d.active)
  const combos = book.combos.filter((c) => availableCombo(c, dishes))
  const lines = items.map((i) => {
    try {
      return selectionLine(i, dishes, combos)
    } catch {
      return null
    }
  })
  const total = lines.reduce((n, l) => n + (l ? l.price * l.qty : 0), 0)
  const quantity = items.reduce((n, i) => n + i.qty, 0)
  function commit(items: Selection[], destination = table) {
    const next = { items, id: requestId() }
    setDraft(next)
    if (guest)
      try {
        sessionStorage.removeItem(storageKey(table))
        if (items.length) sessionStorage.setItem(storageKey(destination), JSON.stringify(next))
      } catch {}
  }
  function move(next: string) {
    if (next === table) return
    if (guest) {
      const url = new URL(location.href)
      if (next) url.searchParams.set('table', next)
      else url.searchParams.delete('table')
      history.replaceState(history.state, '', url)
      if (items.length) commit(items, next)
      else setDraft(restore(storageKey(next)))
    }
    setTable(next)
  }
  function update(index: number, value: number) {
    const next = items.map((item, i) => (i === index ? { ...item, qty: value } : item)).filter((l) => l.qty)
    commit(next)
    if (!next.length) open(false)
  }
  function add(item: Selection) {
    const idx = items.findIndex(
      (l) => l.id === item.id && JSON.stringify(l.picks) === JSON.stringify(item.picks),
    )
    if (idx < 0) commit([...items, item])
    else update(idx, Math.min(50, items[idx].qty + item.qty))
  }
  function pick(combo: Combo, index?: number) {
    edit({ combo, index })
  }
  async function order() {
    lock(true)
    try {
      await request((guest ? '/public' : '') + '/restaurants/' + r.id + '/orders', {
        table: Number(table),
        phone,
        note,
        items,
        requestId: draft.id,
        expectedTotal: total,
      })
      commit([])
      open(false)
      comment('')
      setPhone('')
      await after(table)
    } finally {
      lock(false)
    }
  }
  return {
    book,
    guest,
    items,
    dishes,
    combos,
    lines,
    quantity,
    total,
    cart,
    open,
    editor,
    edit,
    phone,
    setPhone,
    note,
    comment,
    saving,
    table: valid(table),
    move,
    update,
    add,
    pick,
    order,
    commit,
  }
}

type Basket = ReturnType<typeof useBasket>
export function TableField({ basket: b }: { basket: Basket }) {
  return (
    <label className="field-v">
      Table
      <Choice
        aria-label="Table"
        required
        value={b.table}
        disabled={b.saving}
        onValueChange={(v) => b.move(v)}
      >
        <option value="">Select table</option>
        {Array.from({ length: b.book.restaurant.tables }, (_, i) => (
          <option key={i} value={i + 1}>
            Table {i + 1}
          </option>
        ))}
      </Choice>
    </label>
  )
}

function PickCombo({ basket: b }: { basket: Basket }) {
  const { combo, index } = b.editor!
  const original = index === undefined ? null : b.items[index]
  const [picks, choose] = useState<string[][]>(
    () =>
      original?.picks ??
      combo.groups.map((g) => {
        const options = g.options.filter((o) => b.dishes.some((d) => d.id === o.id))
        return options.length === 1 ? Array(g.min).fill(options[0].id) : []
      }),
  )
  const [step, show] = useState(0)
  const g = combo.groups[step],
    last = step === combo.groups.length - 1
  const selected = picks[step]
  const options = g.options.filter((o) => b.dishes.some((d) => d.id === o.id))
  const valid = selected.length >= g.min && selected.length <= g.max
  const fixed = options.length === 1 && g.min === g.max
  const amount =
    combo.price +
    combo.groups.reduce(
      (s, g, i) => s + picks[i].reduce((n, id) => n + (g.options.find((o) => o.id === id)?.extra ?? 0), 0),
      0,
    )
  const close = () => b.edit(undefined)
  function change(next: string[]) {
    choose(picks.map((p, i) => (i === step ? next : p)))
  }
  const current = b.combos.find((c) => c.id === combo.id)
  const stale =
    !current ||
    current.price !== combo.price ||
    JSON.stringify(current.groups) !== JSON.stringify(combo.groups) ||
    combo.groups.some(
      (group, i) =>
        picks[i].some((id) => !b.dishes.some((d) => d.id === id)) ||
        (group.min && !group.options.some((o) => b.dishes.some((d) => d.id === o.id))),
    )
  function finish() {
    const result = { id: combo.id, picks, qty: original?.qty ?? 1 }
    if (index !== undefined) b.commit(b.items.map((item, i) => (i === index ? result : item)))
    else b.add(result)
    close()
  }
  return (
    <Sheet
      title={combo.name}
      description={combo.description || 'Choose the dishes for your combo.'}
      close={close}
      className="combo-picker"
    >
      <div className="pick-steps">
        {combo.groups.map((group, i) => (
          <button
            key={i}
            disabled={i > step}
            onClick={() => show(i)}
            aria-current={i === step ? 'step' : undefined}
            aria-label={group.name}
          />
        ))}
      </div>
      <section key={step} className="pick-step vstack">
        <span className="kicker">
          Step {step + 1} of {combo.groups.length}
        </span>
        <div className="bill-line">
          <h3>{g.name}</h3>
          <span className="pick-count">
            {selected.length} / {g.max}
          </span>
        </div>
        <p>
          {!options.length
            ? 'No options available. Skip this step.'
            : fixed
              ? 'Included automatically.'
              : !g.min
                ? 'Optional · Choose up to ' + g.max + '.'
                : g.max === 1
                  ? 'Choose one dish to continue.'
                  : 'Pick ' +
                    (g.min === g.max ? g.min : g.min + '–' + g.max) +
                    '. Mix dishes or repeat a choice.'}
        </p>
        {options.map((o) => {
          const d = b.dishes.find((m) => m.id === o.id)!
          const qty = selected.filter((id) => id === o.id).length
          const content = (
            <>
              <DishPhoto photo={d.photo} name={d.name} category={d.category} />
              <span>
                <strong>{d.name}</strong>
                <small className="diet">
                  <i className={d.diet} />
                  {d.diet} · {o.extra ? '+' + money(o.extra) : 'Included'}
                </small>
                {d.description && <small>{d.description}</small>}
              </span>
            </>
          )
          if (g.max === 1 && !fixed)
            return (
              <button
                key={o.id}
                className="pick-option"
                aria-pressed={!!qty}
                onClick={() => change(qty && !g.min ? [] : [o.id])}
              >
                {content}
                <i>{!!qty && <Check size={17} />}</i>
              </button>
            )
          return (
            <div className="pick-option" key={o.id} data-picked={!!qty}>
              {content}
              {fixed ? (
                <b>× {qty}</b>
              ) : (
                <Counter
                  qty={qty}
                  max={qty + g.max - selected.length}
                  set={(n) =>
                    change(
                      n > qty
                        ? [...selected, o.id]
                        : selected.filter((_, k) => k !== selected.lastIndexOf(o.id)),
                    )
                  }
                />
              )}
            </div>
          )
        })}
      </section>
      {step > 0 && (
        <div className="pick-summary">
          {combo.groups.slice(0, step).map((prev, i) => (
            <button onClick={() => show(i)} key={i}>
              <span>
                {prev.name} ·{' '}
                {picks[i].map((id) => b.dishes.find((d) => d.id === id)?.name).join(', ') || 'Skipped'}
              </span>
              <Pencil size={14} />
            </button>
          ))}
        </div>
      )}
      {stale && (
        <p role="alert" className="problem">
          The menu changed. Close this sheet and choose again.
        </p>
      )}
      <div className="pick-footer">
        {step > 0 && (
          <Button variant="outline" aria-label="Back one step" onClick={() => show(step - 1)}>
            <ArrowLeft />
          </Button>
        )}
        <Button disabled={!valid || stale} onClick={() => (last ? finish() : show(step + 1))}>
          {last ? (original ? 'Update combo' : 'Add combo') : !selected.length && !g.min ? 'Skip' : 'Next'}{' '}
          · {money(amount * (original?.qty ?? 1))}
          {!last && <ArrowRight />}
        </Button>
      </div>
    </Sheet>
  )
}

export function BasketControls({ basket: b }: { basket: Basket }) {
  const { restaurant: r } = b.book
  return (
    <>
      {b.items.length > 0 && (
        <Button className={'open-basket' + (b.guest ? ' dine-basket' : '')} onClick={() => b.open(true)}>
          <ShoppingBag />
          View cart · {b.quantity}
          <b>{money(b.total)}</b>
          <ArrowRight />
        </Button>
      )}
      {b.cart && (
        <Sheet
          className="order-review"
          title="Your order"
          description={r.name + ' · Dine-in'}
          close={() => {
            if (!b.saving) b.open(false)
          }}
        >
          <fieldset disabled={b.saving} className="line-stack">
            {b.lines.map((l, i) => {
              const combo = b.combos.find((c) => c.id === l?.id)
              return (
                <div key={i} className="review-line">
                  <DishPhoto photo={l?.photo} name={l?.name} />
                  <div>
                    <strong>{l?.name || 'Unavailable · remove this item'}</strong>
                    {l?.choices.map((c, j) => (
                      <small key={j}>{c}</small>
                    ))}
                    {combo && (
                      <button className="text-link" onClick={() => b.pick(combo, i)}>
                        <Pencil size={14} />
                        Edit combo
                      </button>
                    )}
                    {l && <b>{money(l.price * l.qty)}</b>}
                  </div>
                  <div>
                    <button
                      aria-label={'Remove ' + (l?.name || 'unavailable item')}
                      onClick={() => b.update(i, 0)}
                    >
                      <Trash2 size={17} />
                    </button>
                    {l && <Counter qty={l.qty} set={(n) => b.update(i, n)} />}
                  </div>
                </div>
              )
            })}
          </fieldset>
          <Save
            label={'Place order · ' + money(b.total)}
            disabled={!r.open || !b.table || !b.items.length || b.lines.includes(null)}
            save={b.order}
          >
            <TableField basket={b} />
            <Field
              label={'Mobile number' + (b.guest ? '' : ' (optional)')}
              type="tel"
              placeholder="10-digit mobile number"
              autoComplete="tel"
              required={b.guest}
              value={b.phone}
              disabled={b.saving}
              onChange={(e) => b.setPhone(e.target.value)}
            />
            <Field
              label="Kitchen note (optional)"
              placeholder="Any special requests?"
              required={false}
              maxLength={240}
              value={b.note}
              disabled={b.saving}
              onChange={(e) => b.comment(e.target.value)}
            />
            <div className="bill-line">
              <strong>Total · pay at restaurant</strong>
              <b>{money(b.total)}</b>
            </div>
            {!r.open ? (
              <p className="problem">Ordering is paused.</p>
            ) : (
              b.guest && (
                <small>
                  No sign-in needed. Your mobile number links paid orders to visits at {r.name}.
                </small>
              )
            )}
          </Save>
        </Sheet>
      )}
      {b.editor && <PickCombo basket={b} />}
    </>
  )
}

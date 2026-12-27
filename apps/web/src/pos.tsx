import { useEffect, useState } from 'react'
import {
  Plus,
  Minus,
  ShoppingBag,
  Settings2,
  Pause,
  Send,
  ChevronRight,
  CheckCircle2,
  Receipt,
} from 'lucide-react'
import {
  type Ticket,
  type Payment,
  type Item,
  channels,
  amount,
  isActive,
  methods,
  newTicket,
  saveTicket,
  settle,
  uid,
  storageKey,
} from './model'
import { bill, money, paise, split, type Line, divide, portion } from './money'
import { lineOf } from './seed'
import {
  useApp,
  Heading,
  Form,
  Input,
  Select,
  Toggle,
  Find,
  Photo,
  Modal,
  Empty,
  Tabs,
  field,
  Pill,
} from './ui'

export function Totals({
  ticket: t,
  tip = 0,
  round = false,
}: {
  ticket: Ticket
  tip?: number
  round?: boolean
}) {
  const v = t.totals ?? bill(t.lines, t.tax, t.discount, tip, round)
  return (
    <div className="totals">
      <div>
        Subtotal<b>{money(v.subtotal)}</b>
      </div>
      {!!(v.itemDiscount + v.discount) && (
        <div>
          Discount<b>−{money(v.itemDiscount + v.discount)}</b>
        </div>
      )}
      {t.tax.aggregator ? (
        <div>GST handled by aggregator</div>
      ) : (
        <div>
          GST {t.tax.rate / 100}% {t.tax.inclusive ? '(included)' : ''}
          <b>{money(v.gst)}</b>
        </div>
      )}
      {!!v.tip && (
        <div>
          Tip<b>{money(v.tip)}</b>
        </div>
      )}
      {!!v.rounding && (
        <div>
          Round off<b>{money(v.rounding)}</b>
        </div>
      )}
      <div className="grand">
        Total<b>{money(v.total)}</b>
      </div>
    </div>
  )
}
function PaymentModal({
  ticket,
  close,
  pay,
  guest,
}: {
  ticket: Ticket
  close: () => void
  pay: (payments: Payment[], tip: number, round: boolean) => boolean
  guest: boolean
}) {
  const [mode, setMode] = useState<string>(guest ? 'UPI' : 'Cash'),
    [tip, setTip] = useState(''),
    [round, setRound] = useState(false),
    [count, setCount] = useState(2),
    [kind, setKind] = useState('By amount')
  const tipValue = /^\d{1,7}(\.\d{1,2})?$/.test(tip) ? paise(tip) : 0
  const total = bill(ticket.lines, ticket.tax, ticket.discount, tipValue, round).total
  const portions =
    kind === 'By item'
      ? ticket.lines.map((l) => (l.price - (l.discount || 0)) * l.qty)
      : split(total, count)
  if (kind === 'By item') {
    const sum = portions.reduce((s, a) => s + a, 0)
    let left = total
    portions.forEach((v, i) => {
      portions[i] = i === portions.length - 1 ? left : sum ? Math.min(left, portion(total, v, sum)) : 0
      left -= portions[i]
    })
  }
  return (
    <Modal title={guest ? 'Demo payment' : 'Settle bill'} close={close}>
      <Form
        label={(guest ? 'Place demo order · ' : 'Record payment · ') + money(total)}
        save={(f) => {
          const payments: Payment[] =
            mode === 'Split'
              ? portions.map((_, i) => ({
                  mode: field(f, 'mode' + i) as Payment['mode'],
                  amount: paise(field(f, 'amount' + i)),
                }))
              : [{ mode: mode as Payment['mode'], amount: total }]
          if (payments.reduce((s, p) => s + p.amount, 0) !== total)
            throw Error('Split amounts must add up to ' + money(total))
          if (payments.some((p) => p.mode === 'Credit' && !ticket.customer))
            throw Error('Choose a customer on the order before recording credit.')
          return pay(payments, tip ? paise(tip) : 0, round)
        }}
      >
        <Totals ticket={ticket} tip={tipValue} round={round} />
        <div className="pair">
          <Input
            label="Tip (₹)"
            value={tip}
            onChange={(e) => setTip(e.target.value)}
            required={false}
            placeholder="0"
            type="number"
            min="0"
            max="9999999"
            step="0.01"
          />
          <Toggle label="Round to rupee" checked={round} onChange={(e) => setRound(e.target.checked)} />
        </div>
        <Tabs items={guest ? ['UPI', 'Card'] : [...methods, 'Split']} value={mode} set={setMode} />
        {mode === 'Split' && (
          <>
            <Select
              label="Split payment"
              items={['By amount', 'By person', 'By item']}
              value={kind}
              onChange={(e) => setKind(e.target.value)}
            />
            {kind !== 'By item' && (
              <Select
                label="Number of shares"
                value={count}
                items={['2', '3', '4', '5', '6', '7', '8']}
                onChange={(e) => setCount(Number(e.target.value))}
              />
            )}
            {portions.map((v, i) => (
              <div className="pair" key={kind + i + '-' + v}>
                <Select label={'Method ' + (i + 1)} name={'mode' + i} items={methods} />
                <Input
                  label={kind === 'By item' ? ticket.lines[i].name : 'Amount (₹)'}
                  name={'amount' + i}
                  type="number"
                  step="0.01"
                  min="0"
                  readOnly={kind !== 'By amount'}
                  defaultValue={(v / 100).toFixed(2)}
                />
              </div>
            ))}
          </>
        )}
        <p className="muted">Local payment simulation. No funds will be transferred.</p>
      </Form>
    </Modal>
  )
}
export function POS({
  initial,
  table,
  guest = false,
}: {
  initial?: Ticket
  table?: string
  guest?: boolean
}) {
  const { data, tenant, outlet, order, go, user, manager, notify, write, inspect } = useApp()
  const [small, setSmall] = useState(() => matchMedia('(max-width:810px)').matches)
  const [cartOpen, showCart] = useState(!!initial)
  useEffect(() => {
    const mq = matchMedia('(max-width:810px)')
    function resize() {
      setSmall(mq.matches)
    }
    mq.addEventListener('change', resize)
    return () => mq.removeEventListener('change', resize)
  }, [])
  const captain = user.role === 'Captain'
  const guestTable = guest ? new URLSearchParams(location.search).get('table') || '' : ''
  const draftKey = storageKey(data) + (guest ? '.guest.' + guestTable : '.draft.' + user.id)
  const fresh = () =>
    newTicket(
      data,
      table || guestTable ? 'Dine-in' : guest ? 'Online' : 'Takeaway',
      guest ? 'Guest' : user.name,
      table || guestTable,
    )
  const [t, set] = useState<Ticket>(() => {
    if (initial) return structuredClone(initial)
    const saved = sessionStorage.getItem(draftKey)
    if (!table && saved) {
      const draft = JSON.parse(saved) as Ticket
      if (!data.orders.find((o) => o.id === draft.id && !isActive(o))) return draft
    }
    return fresh()
  })
  const [q, search] = useState(''),
    [category, filter] = useState('All items'),
    [modal, show] = useState(''),
    [error, fail] = useState('')
  const [done, finish] = useState(guest ? sessionStorage.getItem(draftKey + '.done') || '' : '')
  const [itemIndex, select] = useState(0),
    [selected, pick] = useState<Item>()
  const existing = data.orders.find((o) => o.id === t.id)
  const completed = data.orders.find((o) => o.id === done)
  const choices = data.menu.filter((m) => m.available)
  const area = data.tables.find((a) => a.name === t.table)?.area
  const items = choices.filter(
    (m) =>
      (category === 'All items' || (category === 'Favourites' ? m.favorite : m.category === category)) &&
      (m.name + ' ' + m.code).toLowerCase().includes(q.toLowerCase()),
  )
  const categories = [
    'All items',
    ...(guest ? [] : ['Favourites']),
    ...new Set(choices.map((m) => m.category)),
  ]
  useEffect(() => {
    if (!done && t.lines.length) sessionStorage.setItem(draftKey, JSON.stringify(t))
    else sessionStorage.removeItem(draftKey)
  }, [t, done, draftKey])
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === 'F2') {
        e.preventDefault()
        document.querySelector<HTMLInputElement>('.catalog .find input')?.focus()
      }
      if (e.key === 'F8' && !captain && t.lines.length && !modal) {
        e.preventDefault()
        show('pay')
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [t, captain, modal])
  function patch(values: Partial<Ticket>) {
    fail('')
    set((old) => {
      const next = { ...old, ...values }
      if ((values.table !== undefined || values.type) && !existing) {
        const terrace = data.tables.find((a) => a.name === next.table)?.area === 'Terrace'
        next.lines = old.lines.map((l) => {
          const m = data.menu.find((m) => m.id === l.id)
          if (!m) return l
          const base =
            next.type === 'Online' || next.type === 'Delivery'
              ? (m.deliveryPrice ?? m.price)
              : terrace
                ? (m.areaPrice ?? m.price)
                : m.price
          const price =
            base +
            (l.name.includes(' · ') ? divide(base, 2) : 0) +
            (l.name.includes(' + ') ? m.extraPrice || 0 : 0)
          return { ...l, price, discount: Math.min(l.discount || 0, price) }
        })
        const v = bill(next.lines, next.tax)
        if (next.discount > v.subtotal - v.itemDiscount) next.discount = 0
      }
      return next
    })
  }
  function close() {
    show('')
  }
  function price(m: Item) {
    return t.type === 'Delivery' || t.type === 'Online'
      ? (m.deliveryPrice ?? m.price)
      : area === 'Terrace'
        ? (m.areaPrice ?? m.price)
        : m.price
  }
  function add(line: Line) {
    const i = t.lines.findIndex(
      (l) =>
        l.id === line.id &&
        l.price === line.price &&
        l.name === line.name &&
        !l.note &&
        !l.discount &&
        !line.note,
    )
    if (i < 0) patch({ lines: [...t.lines, line] })
    else adjust(i, 1)
    close()
  }
  function change(i: number, line: Line) {
    const lines = t.lines.map((l, n) => (n === i ? line : l)).filter((l) => l.qty > 0)
    patch({
      lines,
      ...(bill(lines, t.tax).subtotal < t.discount + bill(lines, t.tax).itemDiscount && {
        discount: 0,
        reason: '',
      }),
    })
  }
  function adjust(i: number, n: number) {
    change(i, { ...t.lines[i], qty: t.lines[i].qty + n })
  }
  function startNew() {
    showCart(false)
    sessionStorage.removeItem(draftKey)
    sessionStorage.removeItem(draftKey + '.done')
    finish('')
    set(
      newTicket(
        data,
        guest ? (guestTable ? 'Dine-in' : 'Online') : 'Takeaway',
        guest ? 'Guest' : user.name,
        guestTable,
      ),
    )
    filter('All items')
    search('')
    if (!guest) order()
  }
  function validate() {
    if (!data.day.open) return 'The day is closed.'
    if (t.type === 'Dine-in' && !t.table) return 'Select a table first.'
    if (t.table && data.orders.some((o) => isActive(o) && o.table === t.table && o.id !== t.id))
      return 'This table is occupied.'
    if (!t.lines.length) return 'Add an item to your order.'
    if (existing && !isActive(existing)) return 'This order was already closed.'
    return ''
  }
  function submit(kind: string, payments?: Payment[], tip = 0, round = false) {
    const issue = validate()
    if (issue) {
      fail(issue)
      close()
      return false
    }
    const ticket: Ticket = {
      ...t,
      stage:
        kind === 'Hold'
          ? 'On hold'
          : kind === 'Settle' &&
              existing &&
              existing.stage !== 'On hold' &&
              JSON.stringify(existing.lines) === JSON.stringify(t.lines)
            ? existing.stage
            : 'New',
      source: guest ? 'Guest' : t.source,
    }
    const success = write(kind + ' order #' + t.no, (d) => {
      if (payments)
        settle(
          d,
          ticket,
          payments,
          tip,
          round,
          [
            tenant.name,
            outlet.name,
            d.settings.address,
            'GSTIN ' + (d.settings.gstin || '—'),
            'FSSAI ' + (d.settings.fssai || '—'),
            'SAC ' + d.settings.sac,
          ].join(' · '),
        )
      else saveTicket(d, ticket)
    })
    if (success) {
      close()
      finish(t.id)
      sessionStorage.removeItem(draftKey)
      if (guest) sessionStorage.setItem(draftKey + '.done', t.id)
      if (!guest && !payments) {
        notify(kind === 'Hold' ? 'Order on hold' : 'KOT sent to kitchen')
        go('orders')
      }
    }
    return success
  }
  const cart = (
    <section className="cart panel pad stack" id="cart">
      {!small && (
        <div className="row">
          <h2>{guest ? 'Your cart' : 'Current order'}</h2>
          {!!t.lines.length && (
            <button className="link" onClick={() => show('clear')}>
              Clear
            </button>
          )}
        </div>
      )}
      <Tabs
        items={guest ? (guestTable ? (['Dine-in'] as const) : (['Online', 'Takeaway'] as const)) : channels}
        value={t.type}
        set={(type) =>
          patch({ type, table: type === 'Dine-in' ? guestTable : '', tax: { ...t.tax, aggregator: false } })
        }
      />
      {t.type === 'Dine-in' &&
        (guest ? (
          <b>Table {t.table}</b>
        ) : (
          <Select label="Table" value={t.table} onChange={(e) => patch({ table: e.target.value })}>
            <option value="">Choose table</option>
            {data.tables
              .filter((a) => !data.orders.some((o) => o.id !== t.id && isActive(o) && o.table === a.name))
              .map((a) => (
                <option key={a.name} value={a.name}>
                  {a.name} · {a.area}
                </option>
              ))}
          </Select>
        ))}
      {!guest && (
        <Select label="Customer" value={t.customer} onChange={(e) => patch({ customer: e.target.value })}>
          <option value="">Walk-in customer</option>
          {data.customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      )}
      {['Delivery', 'Online'].includes(t.type) && (
        <Input
          label="Delivery details"
          required={false}
          value={t.details || ''}
          onChange={(e) => patch({ details: e.target.value })}
          placeholder="Address or pickup instructions"
        />
      )}
      {!guest && t.type === 'Online' && (
        <Toggle
          label="Aggregator handles GST"
          checked={!!t.tax.aggregator}
          onChange={(e) => patch({ tax: { ...t.tax, aggregator: e.target.checked } })}
        />
      )}
      <div className="cart-lines">
        {!t.lines.length ? (
          <Empty>Choose an item from the menu</Empty>
        ) : (
          t.lines.map((l, i) => (
            <div className="cart-line" key={i}>
              <button
                className="text-left"
                onClick={() => {
                  select(i)
                  show('line')
                }}
              >
                <b>{l.name}</b>
                <small>
                  {l.note || 'Add note'}
                  {l.discount ? ' · Discount ' + money(l.discount) : ''}
                </small>
              </button>
              <div className="stepper">
                <button aria-label={'Remove one ' + l.name} onClick={() => adjust(i, -1)}>
                  <Minus size={14} />
                </button>
                {l.qty}
                <button aria-label={'Add one ' + l.name} onClick={() => adjust(i, 1)}>
                  <Plus size={14} />
                </button>
              </div>
              <b>{money((l.price - (l.discount || 0)) * l.qty)}</b>
            </div>
          ))
        )}
      </div>
      {!guest && manager && t.lines.length > 0 && (
        <button className="link" onClick={() => show('discount')}>
          {t.discount ? 'Edit discount' : '+ Apply discount or coupon'}
        </button>
      )}
      <Totals ticket={t} />
      {error && <p className="error">{error}</p>}
      {!guest && (
        <div className="pair">
          <button disabled={!t.lines.length} className="btn" onClick={() => submit('Hold')}>
            <Pause size={15} />
            Hold
          </button>
          <button disabled={!t.lines.length} className="btn" onClick={() => submit('KOT')}>
            <Send size={15} />
            Send KOT
          </button>
        </div>
      )}
      {!captain && (
        <button
          className="btn primary"
          disabled={!t.lines.length}
          onClick={() => {
            const issue = validate()
            if (issue) fail(issue)
            else show('pay')
          }}
        >
          {guest ? 'Review payment' : 'Settle bill'} · {money(amount(t))}
          <ChevronRight size={16} />
        </button>
      )}
      {small && !!t.lines.length && (
        <button className="link" onClick={() => show('clear')}>
          Clear order
        </button>
      )}
    </section>
  )

  if (completed)
    return (
      <div className="center panel pad stack">
        <CheckCircle2 className="green" size={46} />
        <h1>{guest ? 'Order received' : 'Payment recorded'}</h1>
        <h2>
          #{completed.no} · {money(amount(completed))}
        </h2>
        <Pill>{completed.stage}</Pill>
        {guest ? (
          <>
            <p>Keep this page open to track your order.</p>
            {completed.rating ? (
              <p>Thanks for your feedback!</p>
            ) : (
              <Form
                label="Send feedback"
                save={(f) =>
                  write('Guest feedback', (d) => {
                    const o = d.orders.find((k) => k.id === done)!
                    o.rating = Number(field(f, 'rating'))
                    o.feedback = field(f, 'feedback')
                  })
                }
              >
                <Select label="Rating" name="rating" items={['5', '4', '3', '2', '1']} />
                <Input label="Comments" name="feedback" required={false} />
              </Form>
            )}
          </>
        ) : (
          <button className="btn" onClick={() => inspect(completed)}>
            <Receipt size={17} />
            View receipt
          </button>
        )}
        <button className="btn primary" onClick={startNew}>
          <Plus size={18} />
          New order
        </button>
      </div>
    )
  const current = t.lines[itemIndex]
  return (
    <>
      <Heading
        title={guest ? tenant.name : existing ? 'Order #' + t.no : 'Point of sale'}
        sub={guest ? outlet.name + ' · Demo ordering' : undefined}
      >
        {!guest && (
          <>
            <button className="btn pos-orders" onClick={() => go('orders')}>
              <ShoppingBag size={16} />
              Orders
            </button>
            <button className="btn" onClick={() => show('open')}>
              <Plus size={17} />
              Open item
            </button>
          </>
        )}
      </Heading>
      {!data.day.open ? (
        <div className="notice">
          Day closed{' '}
          {!guest && (
            <button className="link" onClick={() => go('day')}>
              Open day
            </button>
          )}
        </div>
      ) : (
        <div className="pos">
          <div className="catalog stack">
            <div
              onKeyDown={(e) => {
                if (e.key === 'Enter' && q) {
                  const m = items.find((i) => i.code === q) || items[0]
                  if (m) {
                    add({ ...lineOf(m), price: price(m) })
                    search('')
                  }
                }
              }}
            >
              <Find
                value={q}
                set={search}
                placeholder={
                  guest
                    ? 'Search menu'
                    : small
                      ? 'Search items or enter a code'
                      : 'Search items or scan a code · F2'
                }
              />
            </div>
            <Tabs items={categories} value={category} set={filter} />
            <div className="foods">
              {items.map((m) => (
                <div className="food" key={m.id}>
                  <button
                    aria-label={'Add ' + m.name}
                    onClick={() => add({ ...lineOf(m), price: price(m) })}
                  >
                    <Photo i={m.photo} />
                    <strong>
                      <i className={'veg ' + m.veg} />
                      {m.name}
                    </strong>
                    <span>{money(price(m))}</span>
                  </button>
                  <button
                    className="customise icon-btn"
                    title={'Customise ' + m.name}
                    onClick={() => {
                      pick(m)
                      show('custom')
                    }}
                  >
                    <Settings2 size={16} />
                  </button>
                </div>
              ))}
            </div>
            {!items.length && <Empty>No menu items available</Empty>}
          </div>
          {small ? (
            <>
              {(t.lines.length > 0 || table || existing || guestTable) && (
                <button className="btn jump" onClick={() => showCart(true)}>
                  <ShoppingBag size={19} />
                  View cart · {t.lines.reduce((n, l) => n + l.qty, 0)}
                  <b>{money(amount(t))}</b>
                  <ChevronRight size={17} />
                </button>
              )}
              {cartOpen && (
                <Modal title={guest ? 'Your cart' : 'Current order'} close={() => showCart(false)}>
                  {cart}
                </Modal>
              )}
            </>
          ) : (
            cart
          )}
        </div>
      )}
      {modal === 'pay' && (
        <PaymentModal
          ticket={t}
          close={close}
          guest={guest}
          pay={(payments, tip, round) => submit('Settle', payments, tip, round)}
        />
      )}
      {modal === 'clear' && (
        <Modal title="Clear current order?" close={close}>
          <div className="stack">
            <p>This clears unsaved changes. Saved orders stay in Orders.</p>
            <button
              className="btn danger"
              onClick={() => {
                close()
                startNew()
              }}
            >
              Clear cart
            </button>
          </div>
        </Modal>
      )}
      {modal === 'open' && (
        <Modal title="Open item" close={close}>
          <Form
            label="Add to order"
            save={(f) =>
              add({
                name: field(f, 'name'),
                id: uid(),
                category: 'Open item',
                station: 'Kitchen',
                qty: 1,
                price: paise(field(f, 'price')),
              })
            }
          >
            <Input name="name" label="Item name" />
            <Input type="number" name="price" step="0.01" min="0" label="Price (₹)" />
          </Form>
        </Modal>
      )}
      {modal === 'custom' && selected && (
        <Modal title={selected.name} close={close}>
          <Form
            label="Add to order"
            save={(f) => {
              const large = f.has('large'),
                extra = f.has('extra')
              add({
                ...lineOf(selected),
                name:
                  selected.name +
                  (large ? ' · ' + selected.variant : '') +
                  (extra ? ' + ' + selected.extra : ''),
                note: field(f, 'note'),
                price:
                  price(selected) +
                  (large ? divide(price(selected), 2) : 0) +
                  (extra ? selected.extraPrice || 0 : 0),
              })
            }}
          >
            {selected.allergens && <p>Contains {selected.allergens.toLowerCase()}</p>}
            {selected.variant && (
              <Toggle name="large" label={selected.variant + ' + ' + money(divide(price(selected), 2))} />
            )}
            {selected.extra && (
              <Toggle name="extra" label={selected.extra + ' + ' + money(selected.extraPrice || 0)} />
            )}
            <Input label="Kitchen note" name="note" required={false} />
          </Form>
        </Modal>
      )}
      {modal === 'line' && current && (
        <Modal title={current.name} close={close}>
          <Form
            save={(f) => {
              const discount = f.has('discount') ? paise(field(f, 'discount')) : current.discount
              const reason = field(f, 'reason') || current.reason
              if (discount && !reason) throw Error('Enter a reason for the discount.')
              change(itemIndex, { ...current, note: field(f, 'note'), discount, reason })
              close()
            }}
          >
            <Input label="Kitchen note" name="note" defaultValue={current.note} required={false} />
            {manager && !guest && (
              <>
                <Input
                  label="Discount per item (₹)"
                  name="discount"
                  type="number"
                  step="0.01"
                  min="0"
                  max={current.price / 100}
                  defaultValue={(current.discount || 0) / 100}
                />
                <Input
                  label="Discount reason"
                  name="reason"
                  required={false}
                  defaultValue={current.reason}
                />
              </>
            )}
          </Form>
        </Modal>
      )}
      {modal === 'discount' && (
        <Modal title="Bill discount" close={close}>
          <Form
            save={(f) => {
              const code = field(f, 'coupon'),
                coupon = data.campaigns.find((c) => c.code && c.code === code)
              if (code && !coupon) throw Error('Unknown coupon.')
              const discount = coupon?.value ?? paise(field(f, 'value')),
                reason = code || field(f, 'reason')
              if (discount && !reason) throw Error('Enter a discount reason.')
              bill(t.lines, t.tax, discount)
              patch({ discount, reason })
              close()
            }}
          >
            <Input
              name="value"
              type="number"
              step="0.01"
              min="0"
              label="Discount amount (₹)"
              defaultValue={t.discount / 100}
            />
            <Input name="reason" label="Reason" defaultValue={t.reason} required={false} />
            <Input label="Or apply coupon code" name="coupon" required={false} />
          </Form>
        </Modal>
      )}
    </>
  )
}

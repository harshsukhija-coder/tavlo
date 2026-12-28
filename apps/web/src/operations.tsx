import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  CalendarDays,
  Clock,
  Monitor,
  Plus,
  Printer,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react'
import {
  type Ticket,
  amount,
  displayStatus,
  isActive,
  isSale,
  reverse,
  channels,
  stages,
  clock,
  dateLabel,
  uid,
  cashOnHand,
  revenue,
} from './model'
import { money, paise } from './money'
import {
  useApp,
  Heading,
  Form,
  Input,
  Select,
  Toggle,
  Find,
  Modal,
  Empty,
  Tabs,
  field,
  Pill,
  Grid,
} from './ui'
import { Recent } from './dashboard'
import { Totals } from './pos'
export { POS } from './pos'

export function Orders() {
  const { data, order, user } = useApp()
  const [tab, set] = useState('All orders'),
    [q, search] = useState(''),
    [limit, more] = useState(25),
    [type, filter] = useState('All types')
  const rows = data.orders.filter(
    (o) =>
      (type === 'All types' || o.type === type) &&
      (tab === 'All orders' || (tab === 'Running' && isActive(o)) || tab === displayStatus(o)) &&
      ('#' + o.no + ' ' + o.table + ' ' + (o.invoice || '') + ' ' + o.lines.map((l) => l.name).join(' '))
        .toLowerCase()
        .includes(q.toLowerCase()),
  )
  return (
    <>
      <Heading title="Orders">
        <button className="btn primary" onClick={() => order()}>
          <Plus size={18} />
          New order
        </button>
      </Heading>
      <section className="panel">
        <div className="toolbar">
          <Tabs
            items={[
              'All orders',
              'Running',
              'On hold',
              'Pending',
              'Paid',
              'Cancelled',
              'Voided',
              'Refunded',
            ]}
            value={tab}
            set={set}
          />
          <div className="actions">
            <Find value={q} set={search} placeholder="Order, item or table" />
            <Select
              value={type}
              items={['All types', ...channels]}
              onChange={(e) => filter(e.target.value)}
            />
          </div>
        </div>
        <Recent orders={rows.slice(0, limit)} />
        {rows.length > limit && (
          <button className="btn more" onClick={() => more(limit + 25)}>
            Load more
          </button>
        )}
      </section>
      {user.role !== 'Captain' && (
        <p className="subtitle">
          Manage simulated delivery orders in{' '}
          <button className="orange" onClick={() => set('Pending')}>
            Pending
          </button>
          .
        </p>
      )}
    </>
  )
}
function advance(t: Ticket) {
  const i = stages.findIndex((s) => s === t.stage)
  return i >= 0 ? stages[i + 1] : undefined
}
export function Detail({ ticket: t, close }: { ticket: Ticket; close: () => void }) {
  const { data, write, tenant, outlet, manager, user, order, notify } = useApp()
  const [action, choose] = useState(''),
    [printed, setPrinted] = useState(false)
  const next = advance(t)
  const others = data.orders.filter((o) => isActive(o) && o.id !== t.id && o.stage !== 'Pending')
  function update(label: string, fn: (o: Ticket) => void) {
    const ok = write(label + ' #' + t.no, (d) => fn(d.orders.find((o) => o.id === t.id)!))
    if (ok) {
      choose('')
      notify(label)
    }
    return ok
  }
  return (
    <Modal title={'Order #' + t.no} close={close}>
      <div className="stack">
        <div
          className="printable stack"
          style={{ '--paper': data.settings.printer.replace(' ', '') } as React.CSSProperties}
        >
          <div className="row">
            <strong>
              {t.type} {t.table}
            </strong>
            <Pill>{displayStatus(t)}</Pill>
          </div>
          {t.invoice && (
            <>
              <h3>
                {printed ? 'DUPLICATE · ' : ''}
                {t.invoice}
              </h3>
              <small>{t.issuer || tenant.name + ' · ' + outlet.name}</small>
            </>
          )}
          <small>
            {dateLabel(t.time)} · {clock(t.time)} · {t.staff}
            {t.source ? ' · ' + t.source : ''} {data.customers.find((c) => c.id === t.customer)?.name}
          </small>
          {(t.details || t.prep) && (
            <p>
              {t.details} {t.prep}
            </p>
          )}
          {t.lines.map((l, i) => (
            <div className="row" key={i}>
              <span>
                {l.qty} × {l.name}
                <small className="block">
                  {l.note} {l.reason}
                </small>
              </span>
              <b>{money(l.price * l.qty)}</b>
            </div>
          ))}
          <Totals ticket={t} />
          {t.totals && (
            <small>
              Taxable {money(t.totals.taxable)} ·{' '}
              {t.tax.interstate
                ? 'IGST ' + money(t.totals.igst)
                : 'CGST ' + money(t.totals.cgst) + ' · SGST ' + money(t.totals.sgst)}
            </small>
          )}
          {t.payments?.map((p, i) => (
            <div className="row" key={i}>
              {p.mode}
              <b>{money(p.amount)}</b>
            </div>
          ))}
          {(t.void || t.reason) && <p>Reason · {t.void || t.reason}</p>}
          {!!t.rating && (
            <p>
              {t.rating}/5 · {t.feedback}
            </p>
          )}
        </div>
        {!action ? (
          <div className="actions">
            {t.stage === 'Pending' ? (
              <button className="btn primary" onClick={() => choose('Accept')}>
                Accept order
              </button>
            ) : (
              isActive(t) && (
                <button className="btn primary" onClick={() => order(t)}>
                  {user.role === 'Captain' ? 'Edit order' : 'Resume & settle'}
                </button>
              )
            )}
            {next && (
              <button className="btn" onClick={() => update('Marked ' + next, (o) => (o.stage = next))}>
                Mark {next.toLowerCase()}
              </button>
            )}
            {isActive(t) && t.stage !== 'Pending' && (
              <>
                <button className="btn" onClick={() => choose('Transfer')}>
                  Transfer
                </button>
                {!!others.length && (
                  <button className="btn" onClick={() => choose('Merge')}>
                    Merge
                  </button>
                )}
              </>
            )}
            <button
              className="btn"
              onClick={() => {
                setPrinted(true)
                write('Print duplicate #' + t.no, () => {})
                setTimeout(() => window.print(), 80)
              }}
            >
              <Printer size={16} />
              {t.invoice ? 'Reprint' : 'Print KOT'}
            </button>
            {isActive(t) && (
              <button className="btn red" onClick={() => choose('Cancel order')}>
                {t.stage === 'Pending' ? 'Reject' : 'Cancel order'}
              </button>
            )}
            {manager && isSale(t) && t.refund === undefined && (
              <>
                <button className="btn red" onClick={() => choose('Void bill')}>
                  Void
                </button>
                <button className="btn" onClick={() => choose('Refund bill')}>
                  Refund
                </button>
              </>
            )}
          </div>
        ) : (
          <>
            <hr />
            <h3>{action}</h3>
            <Form
              label={'Confirm ' + action.toLowerCase()}
              save={(f) => {
                if (action === 'Accept')
                  return update('Accepted', (o) => {
                    o.stage = 'New'
                    o.prep = 'Prep ' + field(f, 'minutes') + ' min'
                  })
                if (action === 'Transfer')
                  return update('Transferred', (o) => {
                    o.type = 'Dine-in'
                    o.table = field(f, 'table')
                  })
                if (action === 'Merge') {
                  const ok = write('Merged #' + t.no + ' into ' + field(f, 'target'), (d) => {
                    const target = d.orders.find((o) => o.id === field(f, 'target'))!
                    if (
                      !isActive(target) ||
                      target.tax.rate !== t.tax.rate ||
                      target.tax.inclusive !== t.tax.inclusive ||
                      !!target.tax.aggregator !== !!t.tax.aggregator
                    )
                      throw Error('Choose an active order with matching tax settings.')
                    target.lines.push(...t.lines)
                    target.discount += t.discount
                    target.stage = 'New'
                    const source = d.orders.find((o) => o.id === t.id)!
                    source.stage = 'Cancelled'
                    source.reason = 'Merged into #' + target.no
                  })
                  if (ok) close()
                  return ok
                }
                const reason = field(f, 'reason')
                if (action === 'Cancel order')
                  return update('Cancelled · ' + reason, (o) => {
                    o.stage = 'Cancelled'
                    o.reason = reason
                  })
                if (field(f, 'pin') !== '1234') throw Error('Incorrect demo PIN')
                if (!data.day.open) throw Error('Open a cash day first.')
                if ((t.settled || 0) < data.day.since)
                  throw Error(
                    'This bill belongs to a closed cash session. Prior-session adjustments are unavailable in training.',
                  )
                const ok = write(action + ' ' + t.invoice + ' · ' + reason, (d) =>
                  reverse(d, t.id, reason, action === 'Refund bill', f.has('restore')),
                )
                if (ok) choose('')
                return ok
              }}
            >
              {action === 'Transfer' ? (
                <Select required label="Move to table" name="table">
                  {data.tables
                    .filter((a) => !data.orders.some((o) => isActive(o) && o.table === a.name))
                    .map((a) => (
                      <option key={a.name}>{a.name}</option>
                    ))}
                </Select>
              ) : action === 'Accept' ? (
                <Input label="Prep time (minutes)" name="minutes" type="number" defaultValue="20" min={1} />
              ) : action === 'Merge' ? (
                <Select label="Merge into" name="target">
                  {others.map((o) => (
                    <option key={o.id} value={o.id}>
                      #{o.no} {o.table} · {money(amount(o))}
                    </option>
                  ))}
                </Select>
              ) : (
                <>
                  <Input label="Reason" name="reason" />
                  {t.settled && (
                    <>
                      <Input label="Manager PIN · demo 1234" name="pin" type="password" />
                      <Toggle label="Food was not made. Restore stock." name="restore" />
                      <small>Local adjustment only. No funds will move.</small>
                    </>
                  )}
                </>
              )}
            </Form>
            <button className="btn" onClick={() => choose('')}>
              Back
            </button>
          </>
        )}
      </div>
    </Modal>
  )
}
function useTime() {
  const [time, tick] = useState(Date.now)
  useEffect(() => {
    const h = setInterval(() => tick(Date.now()), 15000)
    return () => clearInterval(h)
  }, [])
  return (t: number) => Math.max(0, Math.floor((time - t) / 60000))
}
export function Tables() {
  const { data, go, write, inspect, order, manager } = useApp(),
    elapsed = useTime()
  const [area, set] = useState('All areas'),
    [availability, filter] = useState('All tables'),
    [q, search] = useState(''),
    [add, show] = useState(false)
  const rows = data.tables
    .map((table, i) => {
      const t = data.orders.find((o) => o.table === table.name && isActive(o))
      const reservation = data.bookings.find((b) => b.table === table.name && b.status === 'Confirmed')
      return { table, i, t, reservation, status: t ? 'Occupied' : reservation ? 'Reserved' : 'Available' }
    })
    .filter(
      ({ table, status }) =>
        (area === 'All areas' || table.area === area) &&
        (availability === 'All tables' || availability === status) &&
        (table.name + ' ' + table.area).toLowerCase().includes(q.trim().toLowerCase()),
    )
  return (
    <>
      <Heading title="Tables">
        <button className="btn" onClick={() => go('reservations')}>
          <CalendarDays size={17} />
          Reservations
        </button>
        {manager && (
          <button className="btn primary" onClick={() => show(true)}>
            <Plus size={17} />
            Add table
          </button>
        )}
      </Heading>
      <div className="toolbar">
        <Tabs items={['All areas', ...new Set(data.tables.map((a) => a.area))]} value={area} set={set} />
        <div className="actions">
          <Find value={q} set={search} placeholder="Find table or area" />
          <Select
            value={availability}
            aria-label="Table status"
            items={['All tables', 'Occupied', 'Reserved', 'Available']}
            onChange={(e) => filter(e.target.value)}
          />
        </div>
      </div>
      {!rows.length && (
        <Empty>
          No matching tables.{' '}
          <button
            className="btn"
            onClick={() => {
              set('All areas')
              filter('All tables')
              search('')
            }}
          >
            Clear filters
          </button>
        </Empty>
      )}
      <div className="cards table-map mt-5">
        {rows.map(({ table, i, t, reservation, status }) => {
          return (
            <button
              key={table.name}
              draggable={manager}
              onDragStart={(e) => e.dataTransfer.setData('text/plain', String(i))}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                const n = Number(e.dataTransfer.getData('text/plain'))
                if (manager && data.tables[n])
                  write('Table layout updated', (d) => {
                    const [a] = d.tables.splice(n, 1)
                    d.tables.splice(i, 0, a)
                  })
              }}
              className={'pad panel stack table-tile ' + (t ? 'busy' : '')}
              onClick={() =>
                t ? inspect(t) : reservation ? go('reservations') : order(undefined, table.name)
              }
            >
              <div className="row">
                <h2>{table.name}</h2>
                <Pill>{status}</Pill>
              </div>
              <div className="row muted">
                <span>{table.area}</span>
                <span className="actions">
                  <Users size={16} />
                  {table.seats}
                </span>
              </div>
              <hr />
              <div className="row">
                {t ? (
                  <>
                    <b>{money(amount(t))}</b>
                    <span>{elapsed(t.time)} min</span>
                  </>
                ) : (
                  <>
                    {reservation?.name || 'Start order'}
                    <ArrowRight size={16} />
                  </>
                )}
              </div>
            </button>
          )
        })}
      </div>
      {add && (
        <Modal title="Add table" close={() => show(false)}>
          <Form
            label="Add table"
            save={(f) => {
              const name = field(f, 'name')
              if (data.tables.some((a) => a.name.toLowerCase() === name.toLowerCase()))
                throw Error('Table already exists')
              if (
                write('Added ' + name, (d) =>
                  d.tables.push({ name, area: field(f, 'area'), seats: Number(field(f, 'seats')) }),
                )
              )
                show(false)
            }}
          >
            <Input label="Table name" name="name" />
            <Input label="Area" name="area" defaultValue="Main hall" />
            <Input label="Seats" name="seats" type="number" min="1" defaultValue="4" />
          </Form>
        </Modal>
      )}
    </>
  )
}
export function Reservations() {
  const { data, write, go, order } = useApp(),
    [add, set] = useState(false)
  return (
    <>
      <Heading title="Reservations">
        <button className="btn" onClick={() => go('tables')}>
          Tables
        </button>
        <button className="btn primary" onClick={() => set(true)}>
          New reservation
        </button>
      </Heading>
      <section className="panel">
        <Grid
          headers={['Guest', 'Date & time', 'Party', 'Table', 'Status', '']}
          rows={data.bookings.map((b) => [
            b.name,
            b.time.replace('T', ' '),
            b.size,
            b.table || '—',
            <Pill>{b.status}</Pill>,
            !['Seated', 'Cancelled'].includes(b.status) && (
              <div className="actions">
                <button
                  className="btn"
                  onClick={() => {
                    if (
                      write(
                        'Seated ' + b.name,
                        (d) => (d.bookings.find((a) => a.id === b.id)!.status = 'Seated'),
                      )
                    )
                      order(undefined, b.table || '')
                  }}
                >
                  Seat
                </button>
                <button
                  className="link"
                  onClick={() =>
                    write(
                      'Cancelled booking',
                      (d) => (d.bookings.find((a) => a.id === b.id)!.status = 'Cancelled'),
                    )
                  }
                >
                  Cancel
                </button>
              </div>
            ),
          ])}
          empty="No reservations or guests waiting"
        />
      </section>
      {add && (
        <Modal title="New reservation" close={() => set(false)}>
          <Form
            label="Save reservation"
            save={(f) => {
              const table = field(f, 'table'),
                time = field(f, 'time')
              if (
                table &&
                data.bookings.some((b) => b.table === table && b.time === time && b.status === 'Confirmed')
              )
                throw Error('Already reserved.')
              if (
                write('New reservation', (d) =>
                  d.bookings.unshift({
                    id: uid(),
                    name: field(f, 'name'),
                    size: Number(field(f, 'size')),
                    phone: field(f, 'phone'),
                    table,
                    time,
                    status: table ? 'Confirmed' : 'Waitlist',
                  }),
                )
              )
                set(false)
            }}
          >
            <Input name="name" label="Guest name" />
            <Input name="phone" label="Phone" required={false} />
            <Input name="size" type="number" label="Party size" min="1" />
            <Input type="datetime-local" label="Date & time" name="time" />
            <Select name="table" label="Table">
              <option value="">Waitlist</option>
              {data.tables.map((t) => (
                <option key={t.name}>{t.name}</option>
              ))}
            </Select>
          </Form>
        </Modal>
      )}
    </>
  )
}
function activeKOT(t: Ticket) {
  return ['New', 'Preparing', 'Ready'].includes(t.stage) && !t.void && !t.refund
}
function bell() {
  const c = new AudioContext(),
    osc = c.createOscillator(),
    gain = c.createGain()
  osc.frequency.value = 790
  gain.gain.value = 0.09
  osc.connect(gain)
  gain.connect(c.destination)
  osc.start()
  osc.stop(c.currentTime + 0.16)
  osc.onended = () => void c.close()
}
export function Kitchen() {
  const { data, write, go, user } = useApp(),
    elapsed = useTime()
  const [station, set] = useState('All stations'),
    [stage, filter] = useState('All tickets')
  const tickets = data.orders.filter(activeKOT),
    old = useRef(tickets.length)
  useEffect(() => {
    if (data.settings.sound && tickets.length > old.current) bell()
    old.current = tickets.length
  }, [data.settings.sound, tickets.length])
  const list = tickets.filter(
    (t) =>
      (station === 'All stations' || t.lines.some((l) => l.station === station)) &&
      (stage === 'All tickets' || t.stage === stage),
  )
  return (
    <>
      <Heading title="Kitchen">
        <button
          className="btn"
          onClick={() => {
            if (!data.settings.sound) bell()
            write('Kitchen alerts', (d) => (d.settings.sound = !d.settings.sound))
          }}
        >
          {data.settings.sound ? <Volume2 size={16} /> : <VolumeX size={16} />}Sound{' '}
          {data.settings.sound ? 'on' : 'off'}
        </button>
        <button className="btn" onClick={() => go('tokens')}>
          <Monitor size={16} />
          Token display
        </button>
      </Heading>
      <div className="row flex-wrap">
        <Tabs items={['All tickets', 'New', 'Preparing', 'Ready']} value={stage} set={filter} />
        <Select
          value={station}
          items={['All stations', ...new Set(data.menu.map((i) => i.station))]}
          onChange={(e) => set(e.target.value)}
        />
      </div>
      <div className="cards kitchen mt-6">
        {list.map((t) => (
          <section className="panel pad stack" key={t.id}>
            <div className="row">
              <h2>
                #{t.no} · {t.table || t.type}
              </h2>
              <Pill>{t.stage}</Pill>
            </div>
            <div className={'actions ' + (elapsed(t.time) > 15 ? 'red' : 'muted')}>
              <Clock size={16} />
              {elapsed(t.time)} min · {t.staff}
            </div>
            <hr />
            {t.lines.map((l, i) => (
              <div className="row" key={i}>
                <div>
                  <b>
                    {l.qty} × {l.name}
                  </b>
                  <p className="orange">{l.note}</p>
                </div>
                <small>{l.station}</small>
              </div>
            ))}
            <div className="mt-auto pt-3">
              {t.stage === 'Ready' && user.role === 'Kitchen staff' ? (
                <span>Waiting for the cashier to serve</span>
              ) : (
                <button
                  className="btn primary w-full"
                  onClick={() =>
                    write(
                      'Kitchen #' + t.no + ' · ' + advance(t),
                      (d) => (d.orders.find((a) => a.id === t.id)!.stage = advance(t)!),
                    )
                  }
                >
                  {t.stage === 'New'
                    ? 'Start preparing'
                    : t.stage === 'Preparing'
                      ? 'Mark ready'
                      : 'Mark served'}
                  <ArrowRight size={16} />
                </button>
              )}
            </div>
          </section>
        ))}
      </div>
      {!list.length && <Empty>No tickets in this queue</Empty>}
    </>
  )
}
export function Tokens() {
  const { go, data } = useApp()
  return (
    <>
      <Heading title="Token display">
        <button className="btn" onClick={() => go('kitchen')}>
          Kitchen
        </button>
      </Heading>
      <div className="cols">
        {['Preparing', 'Ready'].map((s, i) => (
          <section className="panel pad stack" key={s}>
            <h2 className={i ? 'green' : 'orange'}>{s}</h2>
            <div className="actions">
              {data.orders
                .filter((t) => activeKOT(t) && (t.stage === s || (!i && t.stage === 'New')))
                .map((t) => (
                  <b className="big" key={t.id}>
                    #{t.no}
                  </b>
                ))}
            </div>
          </section>
        ))}
      </div>
    </>
  )
}
const notes = [500, 200, 100, 50, 20, 10, 5, 2, 1]
export function Day() {
  const { data, go, write } = useApp()
  const { day } = data
  const [action, set] = useState(''),
    [count, update] = useState<number[]>([])
  const actual = notes.reduce((n, v, i) => n + v * (count[i] || 0) * 100, 0)
  const cash = cashOnHand(data)
  const sales = data.orders.filter((o) => (o.settled || 0) >= day.since).reduce((n, o) => n + revenue(o), 0)
  const pending = data.orders.filter(isActive).length
  return (
    <>
      <Heading title="Day & cash">
        {day.open ? (
          <>
            <button className="btn" onClick={() => set('Cash movement')}>
              Cash in / out
            </button>
            <button className="btn primary" onClick={() => set('Close day')}>
              Close day
            </button>
          </>
        ) : (
          <button className="btn primary" onClick={() => set('Open day')}>
            Open day
          </button>
        )}
      </Heading>
      <div className="cols">
        <section className="panel pad stack">
          <div className="row">
            <h2>Cash drawer</h2>
            <Pill>{day.open ? 'Open' : 'Closed'}</Pill>
          </div>
          <div className="big">{money(cash)}</div>
          <div className="row muted">
            Opening float<b>{money(day.opening)}</b>
          </div>
          {day.events.map((e, i) => (
            <div className="row" key={i}>
              {e.label}
              <b>{money(e.amount)}</b>
            </div>
          ))}
        </section>
        <section className="panel pad stack">
          <h2>Session sales</h2>
          <div className="big">{money(sales)}</div>
          <button onClick={() => go('orders')} className="link mr-auto">
            {pending} unsettled orders <ArrowRight />
          </button>
        </section>
      </div>
      <section className="panel mt-6">
        <div className="panel-head">
          <h2>Day-end reports</h2>
        </div>
        <Grid
          headers={['Closed', 'Sales', 'Expected cash', 'Counted', 'Difference']}
          rows={day.closes.map((c) => [
            dateLabel(c.date) + ' ' + clock(c.date),
            money(c.total),
            money(c.cash),
            money(c.actual),
            money(c.actual - c.cash),
          ])}
        />
      </section>
      {action && (
        <Modal title={action} close={() => set('')}>
          <Form
            label={action === 'Close day' ? 'Confirm close' : action}
            save={(f) => {
              if (action === 'Close day' && pending)
                throw Error('Settle or cancel all open orders before closing.')
              const ok = write(action, (d) => {
                if (action === 'Close day') {
                  d.day.open = false
                  d.day.closes.unshift({ date: Date.now(), cash, actual, total: sales })
                } else if (action === 'Open day')
                  d.day = {
                    ...d.day,
                    open: true,
                    opening: paise(field(f, 'amount')),
                    since: Date.now(),
                    events: [],
                  }
                else
                  d.day.events.unshift({
                    label: field(f, 'type') + ' · ' + field(f, 'name'),
                    amount: paise(field(f, 'amount')) * (field(f, 'type') === 'Cash in' ? 1 : -1),
                  })
              })
              if (ok) {
                update([])
                set('')
              }
              return ok
            }}
          >
            {action === 'Close day' ? (
              <>
                {!!pending && <p className="orange">{pending} open orders remain</p>}
                <p>Count notes and coins in the drawer.</p>
                <div className="counts">
                  {notes.map((n, i) => (
                    <Input
                      key={n}
                      type="number"
                      min="0"
                      label={'₹' + n}
                      value={count[i] || ''}
                      placeholder="0"
                      required={false}
                      onChange={(e) => {
                        const next = [...count]
                        next[i] = Number(e.target.value)
                        update(next)
                      }}
                    />
                  ))}
                </div>
                <strong>
                  {money(actual)} counted · {money(actual - cash)} difference
                </strong>
              </>
            ) : (
              <>
                {action === 'Cash movement' && (
                  <>
                    <Select label="Movement" name="type" items={['Cash in', 'Cash out', 'Expense']} />
                    <Input name="name" label="Reason" />
                  </>
                )}
                <Input
                  name="amount"
                  type="number"
                  step="0.01"
                  min="0"
                  label={day.open ? 'Amount (₹)' : 'Opening float (₹)'}
                />
              </>
            )}
          </Form>
        </Modal>
      )}
    </>
  )
}

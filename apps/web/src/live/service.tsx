import { Choice } from './choice'
import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Plus,
  QrCode,
  Armchair,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  Download,
  Copy,
  Grid2X2,
  List,
  ArrowUpRight,
  ReceiptText,
  SearchX,
} from 'lucide-react'
import { useStudio } from './context'
import { OrderLines, Receipt, Redeem } from './order'
import { Button, Field, Head, Save, Sheet, Status, str, money, when, Find, Empty } from './shared'
import { stages, type Order } from './types'

function active(o: Order) {
  return !['Completed', 'Cancelled'].includes(o.stage)
}
function NextStage({ o }: { o: Order }) {
  const { write, toast, profile } = useStudio(),
    [action, set] = useState(''),
    [busy, lock] = useState(false)
  const next = stages[stages.findIndex((s) => s === o.stage) + 1]
  if (!active(o)) return null
  if (next === 'Served' && profile.user.role === 'kitchen')
    return <small>Ready for pickup · Cashier marks served</small>
  return (
    <>
      <Button
        className="w-full"
        disabled={busy}
        onClick={async () => {
          if (next === 'Completed') {
            set(next)
            return
          }
          lock(true)
          try {
            await write('/orders/' + o.id, { stage: next }, 'PATCH')
          } catch (err) {
            toast((err as Error).message)
          } finally {
            lock(false)
          }
        }}
      >
        {next === 'Preparing'
          ? 'Start preparing'
          : next === 'Completed'
            ? 'Settle bill'
            : 'Mark ' + next.toLowerCase()}{' '}
        <ArrowRight />
      </Button>
      {action && (
        <Sheet title={'Record payment · #' + o.number} close={() => set('')}>
          <Save
            label={'Confirm payment · ' + money(o.total)}
            save={async (f) => {
              await write(
                '/orders/' + o.id,
                { stage: action, payment: str(f, 'payment') || undefined },
                'PATCH',
              )
              set('')
            }}
          >
            <OrderLines order={o} />
            {next === 'Completed' && (
              <>
                <label className="field-v">
                  Payment collected by
                  <Choice aria-label="Payment collected by" name="payment">
                    {['Cash', 'UPI', 'Card'].map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </Choice>
                </label>
                <p>This records a payment already collected at the restaurant.</p>
              </>
            )}
          </Save>
        </Sheet>
      )}
    </>
  )
}
export function Ticket({ o, kitchen = false }: { o: Order; kitchen?: boolean }) {
  const { write, data, go, refresh } = useStudio(),
    [cancel, set] = useState(false)
  const person = !kitchen && data.customers.find((c) => c.id === o.customerId)
  return (
    <article className="surface-v vstack ticket-v">
      <div className="bill-line">
        <h3>
          #{o.number} · T{o.table}
        </h3>
        <Status value={o.stage} />
      </div>
      <small>
        {when(o.created)} · {Math.max(0, Math.round((Date.now() - Date.parse(o.created)) / 60000))} min ago
      </small>
      {person && (
        <small>
          {person.name || 'Guest'} · {person.phone} · {person.visits} visits
          {person.gifts.length ? ' · Gift available' : ''}
        </small>
      )}
      {person && (
        <Redeem
          order={o}
          restaurant={data.restaurant}
          expires={person.gifts[0]?.expires}
          refresh={refresh}
        />
      )}
      <OrderLines order={o} />
      {!kitchen && active(o) && o.stage !== 'Served' && (
        <Button variant="outline" onClick={() => go('pos?table=' + o.table + '&append=' + o.id)}>
          Add items
        </Button>
      )}
      {!kitchen && (
        <div className="bill-line">
          <b>{o.payment || 'Total'}</b>
          <strong>{money(o.total)}</strong>
        </div>
      )}
      {!kitchen && <Receipt order={o} restaurant={data.restaurant} />}
      {active(o) && (
        <div className="mt-auto flex gap-2">
          <NextStage o={o} />
          {!kitchen && (
            <Button variant="outline" onClick={() => set(true)}>
              Cancel
            </Button>
          )}
        </div>
      )}
      {cancel && (
        <Sheet title={'Cancel order #' + o.number} close={() => set(false)}>
          <Save
            label="Cancel order"
            save={async (f) => {
              await write('/orders/' + o.id, { stage: 'Cancelled', reason: str(f, 'reason') }, 'PATCH')
              set(false)
            }}
          >
            <Field label="Reason" name="reason" />
          </Save>
        </Sheet>
      )}
    </article>
  )
}
export function Queue({ kitchen = false }: { kitchen?: boolean }) {
  const { data, go } = useStudio(),
    [q, search] = useState(''),
    [filter, set] = useState('Active')
  const options = kitchen
    ? ['Active', 'New', 'Preparing', 'Ready']
    : ['Active', 'Served', 'Completed', 'Cancelled', 'All']
  const list = data.orders.filter(
    (o) =>
      (kitchen ? !['Served', 'Completed', 'Cancelled'].includes(o.stage) : true) &&
      (filter === 'All' || (filter === 'Active' && active(o)) || filter === o.stage) &&
      ('#' + o.number + ' table ' + o.table + ' ' + o.lines.map((l) => l.name).join(' '))
        .toLowerCase()
        .includes(q.toLowerCase()),
  )
  return (
    <>
      <Head
        title={
          kitchen ? (
            <>
              Kitchen <em>display</em>
            </>
          ) : (
            'Orders'
          )
        }
        subtitle={
          kitchen
            ? 'Oldest tickets first · updates every six seconds'
            : 'Track service and record payments.'
        }
      >
        {!kitchen && (
          <Button onClick={() => go('pos')}>
            <Plus />
            New order
          </Button>
        )}
      </Head>
      <div className="queue-bar">
        <div className="food-filters">
          {options.map((t) => (
            <button
              key={t}
              aria-pressed={t === filter}
              className={t === filter ? 'chosen' : ''}
              onClick={(e) => {
                set(t)
                e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })
              }}
            >
              {t}{' '}
              <span>
                {
                  data.orders.filter(
                    (o) =>
                      (!kitchen || !['Served', 'Completed', 'Cancelled'].includes(o.stage)) &&
                      (t === 'All' || (t === 'Active' && active(o)) || o.stage === t),
                  ).length
                }
              </span>
            </button>
          ))}
        </div>
        <Find q={q} set={search} placeholder="Dish, order or table" />
      </div>
      <div className="cards-v">
        {(kitchen ? list.reverse() : list).map((o) => (
          <Ticket key={o.id} o={o} kitchen={kitchen} />
        ))}
      </div>
      {!list.length && (
        <section className="surface-v waiting-v">
          <div className="empty-art">{q ? <SearchX /> : kitchen ? <ChefHat /> : <ReceiptText />}</div>
          <h2>{q ? 'No matches' : kitchen ? 'Your station is clear' : 'No orders in this queue.'}</h2>
          {kitchen && <p>No orders in this queue.</p>}
          {q || filter !== 'Active' ? (
            <Button
              variant="outline"
              onClick={() => {
                search('')
                set('Active')
              }}
            >
              Reset filters
            </Button>
          ) : kitchen ? (
            <span className="flag-v Open">Watching for tickets</span>
          ) : (
            <button className="text-link" onClick={() => go('tables')}>
              <QrCode size={17} />
              Share a table QR code
            </button>
          )}
        </section>
      )}
    </>
  )
}

function TableCode({ table }: { table: number }) {
  const { data, toast } = useStudio()
  const [qr, set] = useState(''),
    [error, fail] = useState(false)
  const link = location.origin + '/dine/' + data.restaurant.id + '?table=' + table
  useEffect(() => {
    let mounted = true
    import('qrcode')
      .then((q) => q.toDataURL(link, { width: 640, margin: 4 }))
      .then((url) => {
        if (mounted) set(url)
      })
      .catch(() => {
        if (mounted) fail(true)
      })
    return () => {
      mounted = false
    }
  }, [link])
  return (
    <div className="table-code vstack">
      {qr ? (
        <img src={qr} width={192} height={192} alt={'Table ' + table + ' QR code'} />
      ) : (
        <p>{error ? 'Could not generate this code. Use the menu link below.' : 'Generating QR…'}</p>
      )}
      <div className="duo-v">
        <Button
          variant="outline"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(link)
              toast('Link copied')
            } catch {
              window.prompt('Copy this menu link', link)
            }
          }}
        >
          <Copy />
          Copy link
        </Button>
        <Button variant="outline" asChild>
          <a href={link} target="_blank" rel="noreferrer">
            Open menu <ArrowUpRight />
          </a>
        </Button>
      </div>
      {qr && (
        <a download={'table-' + table + '.png'} href={qr} className="text-link">
          <Download size={16} />
          Download QR code
        </a>
      )}
      {['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) && (
        <small>
          This code works on this computer only. Open Tavlo at an address diners can reach before printing.
        </small>
      )}
    </div>
  )
}

const views = ['All', 'Available', 'Occupied']
function floorState() {
  const params = new URLSearchParams(location.search)
  return {
    filter: views.find((v) => v === params.get('show')) || 'All',
    search: params.get('q') || '',
    list: params.has('list'),
    table: Number(params.get('table')),
    code: params.has('qr'),
  }
}
export function Tables() {
  const { data, go } = useStudio(),
    [view, set] = useState(floorState)
  const { filter, search, list, table, code } = view
  const groups = new Map<number, Order[]>()
  for (const o of data.orders)
    if (active(o)) {
      const group = groups.get(o.table) ?? []
      group.push(o)
      groups.set(o.table, group)
    }
  const all = Array.from({ length: data.restaurant.tables }, (_, i) => i + 1)
  const matches = all.filter((n) => String(n).includes(search.trim().replace(/^table\s*/i, '')))
  const filtered = matches.filter((n) => filter === 'All' || groups.has(n) === (filter === 'Occupied'))
  const counts = [
    matches.length,
    matches.filter((n) => !groups.has(n)).length,
    matches.filter((n) => groups.has(n)).length,
  ]
  const orders = groups.get(table) || []
  const selected = all.includes(table)
  const cycle = filtered.includes(table) ? filtered : all
  const index = cycle.indexOf(table)
  useEffect(() => {
    function sync() {
      set(floorState())
    }
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [])
  function update(part: Partial<typeof view>) {
    const next = { ...view, ...part }
    const params = new URLSearchParams()
    if (next.table) params.set('table', String(next.table))
    if (next.filter !== 'All') params.set('show', next.filter)
    if (next.search) params.set('q', next.search)
    if (next.list) params.set('list', '1')
    if (next.code) params.set('qr', '1')
    const path = '/tables' + (params.size ? '?' + params : '')
    if (!selected && next.table) history.pushState(null, '', path)
    else history.replaceState(null, '', path)
    set(next)
  }
  function start(n: number) {
    const params = new URLSearchParams(location.search)
    params.set('table', String(n))
    params.delete('qr')
    go('pos?' + params)
  }
  return (
    <>
      <Head
        title={
          <>
            Tables <em>&amp; QR</em>
          </>
        }
        subtitle={all.length - groups.size + ' available · ' + groups.size + ' occupied'}
      >
        <div className="table-mode">
          {[Grid2X2, List].map((Icon, i) => (
            <button
              key={i}
              aria-label={i ? 'List view' : 'Grid view'}
              aria-pressed={list === !!i}
              onClick={() => update({ list: !!i })}
            >
              <Icon size={18} />
            </button>
          ))}
        </div>
      </Head>
      <div className="queue-bar floor-filters">
        <div className="food-filters">
          {views.map((v, i) => (
            <button
              key={v}
              aria-pressed={filter === v}
              className={filter === v ? 'chosen' : ''}
              onClick={() => update({ filter: v })}
            >
              {v} <span>{counts[i]}</span>
            </button>
          ))}
        </div>
        <Find q={search} set={(q) => update({ search: q })} placeholder="Find table number" />
      </div>
      <div className={'tables-v floor-grid' + (list ? ' as-list' : '')}>
        {filtered.map((n) => {
          const tickets = groups.get(n) || [],
            busy = !!tickets.length
          return (
            <article className={'surface-v ' + (busy ? 'busy-v' : '')} key={n}>
              <button
                className="table-main"
                aria-label={'View table ' + n}
                onClick={() => update({ table: n, code: false })}
              >
                <span>
                  <Armchair size={20} /> Table {n}
                </span>
                <small>
                  {busy
                    ? tickets.length + ' open · ' + money(tickets.reduce((s, o) => s + o.total, 0))
                    : 'Available'}
                </small>
              </button>
              <div className="table-quick">
                <button
                  aria-label={(busy ? 'View orders for table ' : 'New order for table ') + n}
                  onClick={() => (busy ? update({ table: n, code: false }) : start(n))}
                >
                  {busy ? <ReceiptText size={16} /> : <Plus size={16} />}
                  {busy ? 'Orders' : 'New order'}
                </button>
                <button aria-label={'QR for table ' + n} onClick={() => update({ table: n, code: true })}>
                  <QrCode size={19} />
                </button>
              </div>
            </article>
          )
        })}
      </div>
      {!filtered.length && (
        <Empty>
          No matching tables.{' '}
          <button className="text-link" onClick={() => update({ filter: 'All', search: '' })}>
            Clear filters
          </button>
        </Empty>
      )}
      {selected && (
        <Sheet
          className="table-panel"
          title={'Table ' + table}
          description={
            orders.length
              ? orders.length + ' open · ' + money(orders.reduce((sum, o) => sum + o.total, 0))
              : 'Available'
          }
          close={() => update({ table: 0, code: false })}
        >
          <div className="table-switch">
            <button
              aria-label="Previous table"
              disabled={cycle.length < 2}
              onClick={() => update({ table: cycle[(index + cycle.length - 1) % cycle.length] })}
            >
              <ChevronLeft />
            </button>
            <label>
              <Choice
                aria-label="Jump to table"
                value={table}
                onValueChange={(v) => update({ table: Number(v) })}
              >
                {all.map((n) => (
                  <option key={n} value={n}>
                    Table {n} · {groups.has(n) ? 'Occupied' : 'Available'}
                  </option>
                ))}
              </Choice>
            </label>
            <button
              aria-label="Next table"
              disabled={cycle.length < 2}
              onClick={() => update({ table: cycle[(index + 1) % cycle.length] })}
            >
              <ChevronRight />
            </button>
          </div>
          <div className="table-actions">
            <Button onClick={() => start(table)}>
              <Plus />
              New order
            </Button>
            <Button variant="outline" aria-pressed={code} onClick={() => update({ code: !code })}>
              <QrCode />
              {code ? 'Hide QR' : 'Show QR'}
            </Button>
          </div>
          {code && <TableCode table={table} key={table} />}
          {orders.map((o) => (
            <Ticket key={o.id} o={o} />
          ))}
          {!code && !orders.length && (
            <p>Start an order or show the QR code so guests can order from their phones.</p>
          )}
        </Sheet>
      )}
    </>
  )
}

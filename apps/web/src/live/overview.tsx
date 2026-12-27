import { Choice } from './choice'
import { useState } from 'react'
import {
  Armchair,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  Clock3,
  CreditCard,
  Download,
  Gift,
  Plus,
  QrCode,
  ReceiptText,
  ShoppingBasket,
  Smartphone,
  Wallet,
  Utensils,
} from 'lucide-react'
import { useStudio } from './context'
import { Button, Head, Sheet, Status, money, when, DishPhoto } from './shared'
import { dateKey } from '../model'
import { spreadsheet } from '../sheets'
import type { Order } from './types'
import { Ticket } from './service'

function Occupancy({ occupied, capacity }: { occupied: number; capacity: number }) {
  const count = 24
  const point = (i: number, r: number) =>
    [150 - Math.cos((Math.PI * i) / count) * r, 150 - Math.sin((Math.PI * i) / count) * r].join(' ')
  return (
    <div className="meter-art">
      <svg viewBox="0 0 300 152" aria-hidden>
        {Array.from({ length: count }, (_, i) => (
          <path
            key={i}
            d={'M' + point(i + 0.5, 106) + ' L' + point(i + 0.5, 139)}
            className={i < Math.round((occupied / capacity) * count) ? 'on' : ''}
            style={{ animationDelay: i * 18 + 'ms' }}
          />
        ))}
      </svg>
      <div>
        <Armchair size={22} />
        <strong>
          {occupied}
          <span>/{capacity}</span>
        </strong>
        <small>Tables in use</small>
      </div>
    </div>
  )
}

function SalesTrend({ paid, range }: { paid: Order[]; range: string }) {
  const today = range === 'Today'
  const days = range === 'Last 30 days' ? 30 : 7
  const hours = ['12 am', '4 am', '8 am', '12 pm', '4 pm', '8 pm']
  const month = range === 'All time'
  const labels = month
    ? [...new Set(paid.map((o) => dateKey(Date.parse(o.completed!)).slice(0, 7)))].sort()
    : today
      ? hours
      : Array.from({ length: days }, (_, i) => dateKey(Date.now() - (days - i - 1) * 86400000))
  const values = labels.map(() => 0)
  for (const o of paid) {
    const time = Date.parse(o.completed!)
    const i = today
      ? Math.floor(new Date(time + 19800000).getUTCHours() / 4)
      : labels.indexOf(dateKey(time).slice(0, month ? 7 : 10))
    if (i >= 0) values[i] += o.total
  }
  const max = Math.max(1, ...values)
  const [at, focus] = useState<number | null>(null)
  const display = (k: string) =>
    today
      ? k
      : new Date(k + (month ? '-01' : '') + 'T12:00:00Z').toLocaleDateString(
          'en-IN',
          month
            ? { month: 'short', year: '2-digit' }
            : { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' },
        )
  return (
    <div className="trend-v">
      <div className="bill-line">
        <h2>Sales by {today ? 'time' : month ? 'month' : 'day'}</h2>
        <small>
          {at != null && labels[at] ? display(labels[at]) + ' · ' + money(values[at]) : 'Paid bills'}
        </small>
      </div>
      {paid.length ? (
        <div className="sales-bars">
          {values.map((v, i) => (
            <button
              key={i}
              onMouseEnter={() => focus(i)}
              onMouseLeave={() => focus(null)}
              onFocus={() => focus(i)}
              onBlur={() => focus(null)}
              onClick={() => focus(i)}
              aria-label={display(labels[i]) + ' ' + money(v)}
            >
              <span style={{ height: Math.max(2, (v / max) * 100) + '%' }} />
              <small>
                {values.length <= 7 || i % Math.ceil(values.length / 5) === 0 ? display(labels[i]) : ''}
              </small>
            </button>
          ))}
        </div>
      ) : (
        <p className="no-trend">
          <ChartNoAxesCombined />
          Your first paid bill will appear here.
        </p>
      )}
    </div>
  )
}

export function Dashboard({ reports = false }: { reports?: boolean }) {
  const { data, go, toast } = useStudio(),
    [range, set] = useState(reports ? 'Last 7 days' : 'Today'),
    [selected, pick] = useState('')
  const since =
    range === 'All time'
      ? ''
      : dateKey(Date.now() - 86400000 * (range === 'Today' ? 0 : range === 'Last 7 days' ? 6 : 29))
  const list = data.orders.filter((o) => dateKey(Date.parse(o.completed || o.created)) >= since)
  const paid = list.filter((o) => o.completed),
    sales = paid.reduce((n, o) => n + o.total, 0)
  const open = data.orders.filter((o) => !['Completed', 'Cancelled'].includes(o.stage))
  const r = data.restaurant,
    order = data.orders.find((o) => o.id === selected)
  const occupied = new Set(open.filter((o) => o.table <= r.tables).map((o) => o.table)).size
  const sold = new Map<string, { qty: number; photo: number | null; value: number }>()
  for (const o of paid)
    for (const l of o.lines) {
      const prev = sold.get(l.name)
      sold.set(l.name, {
        qty: (prev?.qty || 0) + l.qty,
        photo: l.photo,
        value: (prev?.value || 0) + l.qty * l.price,
      })
    }
  const recent = reports ? list : [...open, ...list.filter((o) => !open.includes(o))].slice(0, 5)
  const menu = data.menu.filter((d) => d.available && d.active)
  const picks = menu
    .slice()
    .sort(
      (a, b) => Number(b.diet === 'Veg') - Number(a.diet === 'Veg') || (a.photo ?? 99) - (b.photo ?? 99),
    )
  const popular = sold.size
    ? [...sold.entries()]
        .sort((a, b) => b[1].qty - a[1].qty)
        .map(([name, d]) => ({ name, photo: d.photo, value: d.value, detail: d.qty + ' sold' }))
    : picks.map((d) => ({ name: d.name, photo: d.photo, value: d.price, detail: d.category }))
  const measures = [
    { title: 'Paid orders', value: paid.length, icon: CircleCheck },
    {
      title: 'Avg. bill',
      value: money(paid.length ? Math.round(sales / paid.length) : 0),
      icon: ReceiptText,
    },
    reports
      ? { title: 'Surprises', value: paid.filter((o) => o.reward).length, icon: Gift }
      : { title: 'Open orders', value: open.length, icon: Clock3 },
  ]
  return (
    <>
      <Head
        title={reports ? 'Reports' : 'Overview'}
        subtitle={
          reports
            ? 'Sales, payments and service history'
            : new Date().toLocaleDateString('en-IN', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                timeZone: 'Asia/Kolkata',
              }) +
              '  ·  ' +
              r.city
        }
      >
        <label className="period-v">
          <CalendarDays size={16} />
          {range}
          <ChevronDown size={14} />
          <Choice aria-label="Period" value={range} onValueChange={(v) => set(v)}>
            {['Today', 'Last 7 days', 'Last 30 days', 'All time'].map((name) => (
              <option key={name}>{name}</option>
            ))}
          </Choice>
        </label>
        {reports ? (
          <Button
            onClick={() =>
              spreadsheet(
                'sales',
                ['Order', 'Table', 'Paid', 'Method', 'Paise'],
                paid.map((o) => [o.number, o.table, when(o.completed!), o.payment!, o.total]),
              ).catch(() => toast('Cannot export data'))
            }
          >
            <Download />
            Export
          </Button>
        ) : (
          <Button onClick={() => go('pos')}>
            <Plus />
            New order
          </Button>
        )}
      </Head>
      <div className="overview-grid">
        <section className={'surface-v net-card ' + (reports ? 'trend-card' : '')}>
          <div className="sales-top">
            <div className="sales-copy">
              <h2>Net sales</h2>
              <strong className={sales > 99999999 ? 'long-amount' : ''} key={sales}>
                {money(sales)}
              </strong>
              {reports ? (
                <p>
                  {paid.length} paid bills · {range}
                </p>
              ) : (
                <button className="report-jump" onClick={() => go('reports')}>
                  Sales report <ArrowRight size={15} />
                </button>
              )}
            </div>
            {!reports && (
              <div className="sales-art" aria-hidden>
                {[3, 4, 2].map((i) => (
                  <DishPhoto key={i} photo={i} />
                ))}
              </div>
            )}
          </div>
          {reports && <SalesTrend range={range} paid={paid} />}
          <div className="measure-row">
            {measures.map(({ title, value, icon: Icon }) => (
              <div key={title}>
                <span>
                  <Icon size={16} />
                  {title}
                </span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
        </section>
        {reports ? (
          <section className="surface-v tender-card">
            <h2>Payments</h2>
            {['Cash', 'UPI', 'Card'].map((m, i) => {
              const total = paid.filter((o) => o.payment === m).reduce((n, o) => n + o.total, 0)
              const Icon = [Wallet, Smartphone, CreditCard][i]
              return (
                <div key={m}>
                  <div className="bill-line">
                    <Icon size={18} />
                    <span className="grow">{m}</span>
                    <b>{money(total)}</b>
                  </div>
                  <progress max={Math.max(1, sales)} value={total} aria-label={m} />
                </div>
              )
            })}
            <button className="bill-line" onClick={() => go('rewards')} disabled={!data.staff.length}>
              <Gift size={18} />
              Rewards given<b>{paid.filter((o) => o.reward).length}</b>
            </button>
          </section>
        ) : (
          <section className="surface-v room-card">
            <div className="bill-line">
              <h2>Table occupancy</h2>
              <button className="round-key" aria-label="View tables" onClick={() => go('tables')}>
                <ArrowUpRight />
              </button>
            </div>
            <Occupancy occupied={occupied} capacity={r.tables} />
            <div className="room-foot">
              <div>
                <i />
                {occupied} occupied
              </div>
              <div>
                <i />
                {r.tables - occupied} available
              </div>
            </div>
          </section>
        )}
        <section className="surface-v latest-card">
          <div className="bill-line">
            <h2>{reports ? 'Orders' : 'Recent orders'}</h2>
            <button className="text-link" onClick={() => go('orders')}>
              View all <ArrowUpRight size={15} />
            </button>
          </div>
          {!recent.length ? (
            <div className="start-service">
              <div className="empty-art">
                <ReceiptText />
              </div>
              <h3>No orders {range === 'Today' ? 'yet' : 'in this period'}</h3>
              <p>
                {reports
                  ? 'Choose another period to see more orders.'
                  : 'Take an order at the counter or share a table QR code.'}
              </p>
              {!reports && (
                <div>
                  <Button variant="outline" onClick={() => go('tables')}>
                    <QrCode />
                    Table QR
                  </Button>
                  <Button variant="outline" onClick={() => go('pos')}>
                    <Plus />
                    Take order
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="recent-list">
              {recent.map((o) => (
                <button key={o.id} onClick={() => pick(o.id)}>
                  <span>
                    <ReceiptText size={18} />
                  </span>
                  <div>
                    <b>
                      #{o.number} · Table {o.table}
                    </b>
                    <small>{when(o.created)}</small>
                  </div>
                  <Status value={o.stage} />
                  <b>{money(o.total)}</b>
                  <ChevronRight size={16} />
                </button>
              ))}
            </div>
          )}
        </section>
        <section className="surface-v best-card">
          <div className="bill-line">
            <h2>{sold.size ? 'Top dishes' : 'On the menu'}</h2>
            <button className="text-link" onClick={() => go('menu')}>
              Menu <ArrowUpRight size={15} />
            </button>
          </div>
          {popular.slice(0, 4).map((d) => (
            <div key={d.name} className="best-row">
              <DishPhoto photo={d.photo} />
              <div>
                <b>{d.name}</b>
                <small>{d.detail}</small>
              </div>
              <b>{money(d.value)}</b>
            </div>
          ))}
          {!popular.length && <p className="blank-v">No available dishes.</p>}
        </section>
      </div>
      {reports ? (
        <div className="surface-v mt-5">
          <h2>Recent activity</h2>
          <div className="rows-v">
            {data.audit.map((a) => (
              <div className="row-v" key={a.id}>
                <div className="grow">
                  {a.action}
                  <small>{a.by}</small>
                </div>
                <small>{when(a.created)}</small>
              </div>
            ))}
            {!data.audit.length && <p>No activity yet.</p>}
          </div>
        </div>
      ) : (
        <section className="shortcuts">
          {[
            {
              path: 'kitchen',
              title: 'Kitchen',
              icon: Utensils,
              detail: open.filter((o) => o.stage !== 'Served').length + ' tickets',
            },
            { path: 'menu', title: 'Menu', icon: BookOpen, detail: picks.length + ' dishes' },
            {
              path: 'inventory',
              title: 'Inventory',
              icon: ShoppingBasket,
              detail: data.supplies.filter((s) => s.stock <= s.minimum).length + ' low stock',
            },
          ].map(({ path, title, icon: Icon, detail }) => (
            <button key={title} onClick={() => go(path)} className="surface-v">
              <Icon />
              <div>
                <b>{title}</b>
                <small>{detail}</small>
              </div>
              <ChevronRight />
            </button>
          ))}
        </section>
      )}
      {order && (
        <Sheet title="Order details" close={() => pick('')}>
          <Ticket o={order} />
        </Sheet>
      )}
    </>
  )
}

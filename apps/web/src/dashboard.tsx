import { useState } from 'react'
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChevronRight,
  Armchair,
  ReceiptText,
  ShoppingBag,
  Users,
  Plus,
  Utensils,
  Truck,
  Globe,
} from 'lucide-react'
import {
  byItem,
  dateKey,
  clock,
  type Ticket,
  displayStatus,
  amount,
  isSale,
  revenue,
  channels,
} from './model'
import { divide, money } from './money'
import { Heading, Options, Photo, Pill, Empty, useApp, Modal, Grid } from './ui'

const ranges = ['Today', 'Yesterday', 'Last 7 days'] as const
const hours = ['8 AM', '10 AM', '12 PM', '2 PM', '4 PM', '6 PM', '8 PM', '10 PM']
export function filterDay<T extends { day: string }>(orders: T[], range: string) {
  const since = range === 'Yesterday' ? 1 : range === 'Last 7 days' ? 6 : 0
  return orders.filter(
    (o) =>
      o.day >= dateKey(Date.now() - since * 86400000) &&
      (range !== 'Yesterday' || o.day === dateKey(Date.now() - 86400000)),
  )
}
function summary(orders: Ticket[]) {
  const sales = orders.filter((o) => isSale(o) && o.refund === undefined)
  const total = sales.reduce((sum, o) => sum + revenue(o), 0)
  return [
    total,
    sales.length,
    sales.length ? divide(total, sales.length) : 0,
    orders.filter((o) => o.stage !== 'Cancelled' && o.type === 'Dine-in').length,
  ]
}
function pathFor(a: number[], max: number, w: number, h: number) {
  const step = w / (a.length - 1)
  const heights = a.map((n) => h - (h * n) / max)
  // Smooth each segment without overshooting a local high or low.
  const slopes = heights.map((y, i) => {
    const left = y - heights[i - 1],
      right = heights[i + 1] - y
    if (i === 0) return right
    if (i === heights.length - 1) return left
    return left * right > 0 ? (2 * left * right) / (left + right) : 0
  })
  return heights.reduce(
    (s, y, i) =>
      i
        ? s +
          ' C' +
          (i - 2 / 3) * step +
          ' ' +
          (heights[i - 1] + slopes[i - 1] / 3) +
          ' ' +
          (i - 1 / 3) * step +
          ' ' +
          (y - slopes[i] / 3) +
          ' ' +
          i * step +
          ' ' +
          y
        : 'M0 ' + y,
    '',
  )
}
const secondary = ['Total orders', 'Avg. order', 'Dine-in']
const icons = [ShoppingBag, ReceiptText, Users]
function Occupancy() {
  const { data, go } = useApp()
  const total = data.tables.length
  const used = data.tables.filter((t) =>
    data.orders.some((o) => o.table === t.name && !o.settled && o.stage !== 'Cancelled'),
  ).length
  const reserved = data.tables.filter(
    (t) =>
      data.bookings.some((b) => b.table === t.name && b.status === 'Confirmed') &&
      !data.orders.some((o) => o.table === t.name && !o.settled && o.stage !== 'Cancelled'),
  ).length
  const arc = (r: number, a: number) => [160 - Math.cos(a) * r, 155 - Math.sin(a) * r].join(' ')
  const count = Math.min(28, total)
  return (
    <section className="panel floor">
      <div className="panel-head">
        <h2>Table occupancy</h2>
        <button className="circle" onClick={() => go('tables')} aria-label="View tables">
          <ArrowUpRight size={19} />
        </button>
      </div>
      <div className="floor-gauge">
        <svg viewBox="0 0 320 168" role="img" aria-label={used + ' out of ' + total + ' tables occupied'}>
          {Array.from({ length: count }, (_, i) => {
            const step = Math.PI / count
            const r = 151,
              w = 111,
              theta = i * step
            const gap = Math.min(14, step * 78),
              a = theta + gap / (2 * r),
              b = theta + step - gap / (2 * r)
            const lit = i < Math.round((used * count) / total)
            return (
              <path
                key={i}
                className={lit ? 'gauge-fill' : 'gauge-track'}
                d={
                  'M ' +
                  arc(r, a) +
                  ' A ' +
                  r +
                  ' ' +
                  r +
                  ' 0 0 1 ' +
                  arc(r, b) +
                  ' L ' +
                  arc(w, theta + step - gap / (2 * w)) +
                  ' A ' +
                  w +
                  ' ' +
                  w +
                  ' 0 0 0 ' +
                  arc(w, theta + gap / (2 * w)) +
                  ' Z'
                }
                strokeWidth={gap * 0.71}
                strokeLinejoin="round"
                style={
                  lit ? { color: 'hsl(' + (16 + 2 * i) + ' 100% ' + (68 + i * 1.8) + '%)' } : undefined
                }
              />
            )
          })}
        </svg>
        <div className="floor-value">
          <Armchair size={21} />
          <strong>
            {used}
            <span> / {total}</span>
          </strong>
          <small>Tables in use</small>
        </div>
      </div>
      <div className="floor-bottom">
        {['Occupied', 'Available', 'Reserved'].map((label, i) => (
          <div key={label}>
            <b>{[used, total - used - reserved, reserved][i]}</b>
            <span>
              <i />
              {label}
            </span>
          </div>
        ))}
      </div>
    </section>
  )
}
function slot(o: Ticket) {
  return Math.max(0, Math.min(14, new Date((o.settled || o.time) + 19800000).getUTCHours() - 8))
}
function Chart({ orders, prev, range }: { orders: Ticket[]; prev: Ticket[]; range: string }) {
  const [metric, setMetric] = useState<'Sales' | 'Orders'>('Sales')
  const [hover, setHover] = useState<number | null>(null)
  const week = range === 'Last 7 days'
  const labels = week
    ? Array.from({ length: 7 }, (_, i) =>
        new Date(Date.now() - (6 - i) * 86400000).toLocaleDateString('en-IN', {
          weekday: 'short',
          timeZone: 'Asia/Kolkata',
        }),
      )
    : hours
  const buckets = (tickets: Ticket[], offset: number) =>
    Array.from(
      { length: week ? 7 : 15 },
      (_, i) =>
        summary(
          tickets.filter((o) =>
            week ? o.day === dateKey(Date.now() - (6 - i + offset) * 86400000) : slot(o) === i,
          ),
        )[metric === 'Sales' ? 0 : 1],
    )
  const now = buckets(orders, 0),
    then = buckets(prev, 7)
  const peak = Math.max(...now, ...then, 1)
  const unit =
    metric === 'Sales' ? (peak > 5000000 ? 1000000 : peak > 200000 ? 100000 : 10000) : peak > 50 ? 10 : 1
  const step = Math.ceil(peak / 4 / unit) * unit,
    max = step * 4
  const format = (v: number) =>
    metric === 'Sales' ? (v >= 100000 ? '₹' + v / 100000 + 'k' : money(v)) : String(v)
  const path = pathFor(now, max, 600, 220)
  const i = hover ?? now.indexOf(Math.max(...now))
  const x = (i / (now.length - 1)) * 100,
    y = 100 - (now[i] / max) * 100
  const stats = summary(orders),
    past = summary(prev)
  const idx = metric === 'Sales' ? 0 : 1
  const diff = past[idx] ? (100 * (stats[idx] - past[idx])) / past[idx] : 0
  return (
    <section className="panel chart">
      <div className="chart-summary">
        <div className="stat">
          <Options name="Chart metric" value={metric} set={setMetric} items={['Sales', 'Orders']} />
          <div
            className={
              'sales-value ' +
              (stats[idx] >= 10000000 || (!idx && stats[idx] % 100 !== 0) ? 'long-sales' : '')
            }
          >
            <strong>{idx === 0 ? money(stats[0]) : stats[1]}</strong>
            {past[idx] > 0 && (
              <span className={diff >= 0 ? 'green' : 'red'}>
                {diff >= 0 ? <ArrowUpRight /> : <ArrowDownRight />}
                {Math.abs(diff).toFixed(1)}%
              </span>
            )}
          </div>
        </div>
        <div className="legend">
          <span>{range}</span>
          <span>{range === 'Today' ? 'Yesterday' : week ? 'Previous week' : 'Previous day'}</span>
        </div>
      </div>
      <div
        className="plot"
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect()
          setHover(
            Math.max(
              0,
              Math.min(
                now.length - 1,
                Math.round(((e.clientX - rect.left) / rect.width) * (now.length - 1)),
              ),
            ),
          )
        }}
        onPointerLeave={() => setHover(null)}
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="grid-line" style={{ top: i * 25 + '%' }}>
            <span>{format((4 - i) * step)}</span>
          </div>
        ))}
        <svg
          viewBox="0 0 600 220"
          preserveAspectRatio="none"
          role="img"
          aria-label={metric + ' trend for ' + range}
        >
          <defs>
            <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="var(--orange)" stopOpacity=".44" />
              <stop offset="1" stopColor="#ff652e" stopOpacity=".01" />
            </linearGradient>
          </defs>
          <path fill="url(#area)" d={path + ' L600 220 L0 220 Z'} />
          <path
            fill="none"
            stroke="var(--compare)"
            strokeDasharray="5 6"
            strokeLinecap="round"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
            d={pathFor(then, max, 600, 220)}
          />
          <path
            fill="none"
            className="chart-line"
            stroke="var(--orange)"
            strokeWidth="3"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            d={path}
          />
        </svg>
        <div className="x-labels desktop-time">
          {labels.map((h, j) => (
            <span key={h} style={{ left: (j * 100) / (labels.length - 1) + '%' }}>
              {h}
            </span>
          ))}
        </div>
        <div className="x-labels phone-time">
          {(week
            ? labels.filter((_, i) => i % 2 === 0)
            : ['8 AM', '11 AM', '2 PM', '5 PM', '8 PM', '10 PM']
          ).map((h, j) => (
            <span key={h} style={{ left: (week ? j / 3 : Math.min(14, j * 3) / 14) * 100 + '%' }}>
              {h}
            </span>
          ))}
        </div>
        {(hover != null || now[i] > 0) && (
          <div className="marker" style={{ left: x + '%', top: y + '%' }}>
            <i />
            {hover !== null && (
              <div
                className="graph-tip"
                style={{ transform: x > 85 ? 'translateX(-92%)' : x < 15 ? 'translateX(-12%)' : '' }}
              >
                {week ? labels[i] : clock(new Date('2026-05-01T08:00:00+05:30').getTime() + i * 3600000)}
                <b>{metric === 'Sales' ? money(now[i]) : now[i] + ' orders'}</b>
              </div>
            )}
          </div>
        )}
      </div>
      <div className="chart-meta">
        {secondary.map((s, i) => {
          const Icon = icons[i]
          return (
            <div key={s}>
              <span>
                <Icon size={17} />
                {s}
              </span>
              <b>{i === 1 ? money(divide(stats[2], 100) * 100) : stats[i + 1]}</b>
            </div>
          )
        })}
      </div>
    </section>
  )
}
export const typeIcons = [Utensils, ShoppingBag, Truck, Globe]
export function Recent({ orders }: { orders: Ticket[] }) {
  const { inspect } = useApp()
  return orders.length ? (
    <div className="scroll">
      <table className="recent">
        <thead>
          <tr>
            {['Order ID', 'Order type', 'Items', 'Amount', 'Status', 'Time', ''].map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => {
            const Icon = typeIcons[channels.indexOf(o.type)]
            return (
              <tr key={o.id} onClick={() => inspect(o)}>
                <td>
                  <button className="order-no">#{o.no}</button>
                </td>
                <td>
                  <span className="flex items-center gap-2">
                    <Icon size={16} />
                    {o.type}
                    {o.table && <small>· {o.table}</small>}
                  </span>
                </td>
                <td>
                  {o.lines.reduce((s, l) => s + l.qty, 0)}{' '}
                  {o.lines.length === 1 && o.lines[0].qty === 1 ? 'item' : 'items'}
                </td>
                <td className="font-medium">{money(amount(o))}</td>
                <td>
                  <Pill>{displayStatus(o)}</Pill>
                </td>
                <td className="muted">{clock(o.time)}</td>
                <td>
                  <ChevronRight size={16} />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  ) : (
    <Empty>No orders for this period</Empty>
  )
}
export default function Dashboard() {
  const { data, go, order } = useApp()
  const [range, setRange] = useState<(typeof ranges)[number]>('Today'),
    [all, setAll] = useState(false)
  const orders = filterDay(data.orders, range)
  const prev = data.orders.filter((o) =>
    range === 'Last 7 days'
      ? o.day < dateKey(Date.now() - 6 * 86400000) && o.day >= dateKey(Date.now() - 13 * 86400000)
      : o.day === dateKey(Date.now() - (range === 'Today' ? 1 : 2) * 86400000),
  )
  const items = byItem(orders)
  return (
    <div className="dashboard">
      <Heading title="Dashboard">
        <Options
          name="Date range"
          icon={<CalendarDays size={17} />}
          items={ranges}
          value={range}
          set={setRange}
        />
        <button className="btn primary" onClick={() => order()}>
          <Plus size={19} />
          New order
        </button>
      </Heading>
      <div className="dashboard-grid">
        <Chart orders={orders} prev={prev} range={range} />
        <Occupancy />
        <section className="panel top-list">
          <div className="panel-head">
            <h2>Top selling items</h2>
            <button className="link" onClick={() => setAll(true)}>
              View all <ArrowRight />
            </button>
          </div>
          <div className="top-rows">
            {items.slice(0, 5).map((row) => (
              <div key={row.name} className="top-item">
                <Photo i={row.photo} />
                <div>
                  <strong>{row.name}</strong>
                  <small>{row.sold} sold</small>
                </div>
                <b>{money(row.sales)}</b>
              </div>
            ))}
            {!items.length && <Empty>No paid orders yet</Empty>}
          </div>
        </section>
        <section className="panel recent-panel">
          <div className="panel-head">
            <h2>Recent orders</h2>
            <button className="link" onClick={() => go('orders')}>
              View all <ArrowRight />
            </button>
          </div>
          <Recent orders={orders.slice(0, 5)} />
        </section>
      </div>
      {all && (
        <Modal title={'Top selling items · ' + range} close={() => setAll(false)} wide>
          <Grid
            headers={['Item', 'Quantity sold', 'Item sales']}
            rows={items.map((i) => [
              <span className="with-photo">
                <Photo i={i.photo} />
                {i.name}
              </span>,
              i.sold,
              money(i.sales),
            ])}
          />
        </Modal>
      )}
    </div>
  )
}

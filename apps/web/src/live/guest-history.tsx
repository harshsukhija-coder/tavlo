'use client'
import { useState } from 'react'
import {
  ArrowRight,
  Check,
  ChefHat,
  CircleCheck,
  ConciergeBell,
  Gift,
  ReceiptText,
  Sparkles,
  Utensils,
} from 'lucide-react'
import { Button, DishPhoto, Status, money, when } from './shared'
import { OrderLines, Receipt } from './order'
import { stages, type Order, type Guest } from './types'

export function isLive(o: Order) {
  return !['Completed', 'Cancelled'].includes(o.stage)
}

function Tracker({ order: o }: { order: Order }) {
  const current = stages.findIndex((s) => s === o.stage)
  const labels = ['Ordered', 'Cooking', 'Ready', 'Served', 'Paid']
  return (
    <section className="tracker" aria-live="polite">
      <span className="kicker">
        <i />
        Live updates
      </span>
      <h2>
        {['Order placed', 'In the kitchen', 'Ready to serve', 'Enjoy your meal', 'Bill paid'][current]}
      </h2>
      <p>
        {
          [
            'Your order has reached the restaurant.',
            'The kitchen is preparing your order.',
            'Your food is ready for the team to bring over.',
            'Pay at the restaurant when you’re ready.',
          ][current]
        }
      </p>
      <ol>
        {[ReceiptText, ChefHat, ConciergeBell, Utensils, CircleCheck].map((Icon, i) => (
          <li
            key={i}
            className={i < current ? 'done' : ''}
            aria-current={i === current ? 'step' : undefined}
          >
            <span>{i < current ? <Check size={17} /> : <Icon size={17} />}</span>
            {labels[i]}
          </li>
        ))}
      </ol>
    </section>
  )
}
function Surprise({ order: o }: { order: Order }) {
  const key = 'tavlo-opened:' + o.id
  const [opened, show] = useState(() => {
    try {
      return !!localStorage.getItem(key)
    } catch {
      return false
    }
  })
  const [animate, play] = useState(false)
  function open() {
    play(true)
    show(true)
    try {
      localStorage.setItem(key, '1')
    } catch {}
  }
  const free = o.lines.find((l) => !l.price)
  return (
    <div className={'reward-stage' + (animate ? ' unwrapped' : '')} aria-live="polite">
      <Sparkles className="stars" size={29} />
      <Sparkles className="stars" size={19} />
      {opened ? (
        <>
          <DishPhoto photo={free?.photo} />
          <span className="kicker">On the house</span>
          <h3>Your free {o.reward}</h3>
          <p>Included with order #{o.number}.</p>
        </>
      ) : (
        <>
          <div className="present" aria-hidden>
            <i />
            <span />
          </div>
          <h3>You unlocked a surprise!</h3>
          <Button onClick={open}>
            <Gift />
            Open your surprise box
          </Button>
        </>
      )}
    </div>
  )
}
function Progress({ data }: { data: Guest }) {
  const { visits, restaurant: r, history } = data
  const every = r.rewardEvery,
    n = visits % every
  const next = every - n
  const due = history.some((o) => isLive(o) && o.reward)
  return (
    <section className="loyalty-v">
      <span className="kicker">
        <Gift size={17} />
        Surprise box
      </span>
      <h2>
        {due
          ? 'A gift is waiting below'
          : next === 1
            ? 'Your next order earns a gift'
            : next + ' visits to your surprise'}
      </h2>
      <div
        className="stamp-grid"
        style={{
          gridTemplateColumns:
            'repeat(' + (every <= 6 ? every : every <= 8 ? 4 : every <= 10 ? 5 : 6) + ',1fr)',
        }}
      >
        {every <= 12 ? (
          Array.from({ length: every }, (_, i) => (
            <b className={i < n ? 'collected' : i === every - 1 ? 'gift-stamp' : ''} key={i}>
              {i < n ? <Check /> : i === every - 1 ? <Gift /> : i + 1}
            </b>
          ))
        ) : (
          <progress value={n} max={every} />
        )}
      </div>
      <b>
        {visits} completed {visits === 1 ? 'visit' : 'visits'}
      </b>
      <p>Use the same mobile number each time. Every {every} visits, a free dish is added to your order.</p>
    </section>
  )
}
export function GuestHistory({
  data,
  visits,
  placed,
  menu,
}: {
  data: Guest
  visits: boolean
  placed: boolean
  menu: () => void
}) {
  const r = data.restaurant
  const orders = visits ? data.history.filter((o) => o.completed || (o.reward && isLive(o))) : data.history
  return (
    <section className="history-v vstack">
      <h2 className="section-title">{visits ? 'My visits' : 'Your orders'}</h2>
      {placed && <p role="status">Order placed. Getting your ticket…</p>}
      {visits &&
        (r.rewardOn ? (
          <Progress data={data} />
        ) : (
          <h3>
            {data.visits} completed {data.visits === 1 ? 'visit' : 'visits'}
          </h3>
        ))}
      <p>
        {data.last4
          ? 'Orders on this device · Mobile ending ' + data.last4 + '.'
          : 'Orders placed on this device appear here.'}{' '}
        {visits && 'Each paid order counts as one visit.'}
      </p>
      {orders.map((o) => (
        <article key={o.id} className="surface-v guest-ticket vstack">
          <div className="bill-line">
            <h3>
              #{o.number} · Table {o.table}
            </h3>
            <Status value={o.stage} />
          </div>
          <small>
            {when(o.created)}
            {o.visit ? ' · Visit ' + o.visit : ''}
          </small>
          {isLive(o) && <Tracker order={o} />}
          {o.reward && o.stage !== 'Cancelled' && <Surprise order={o} />}
          <OrderLines order={{ ...o, lines: o.lines.filter((l) => l.price !== 0) }} />
          <div className="bill-line">
            <b>
              {o.payment
                ? 'Paid · ' + o.payment
                : o.stage === 'Cancelled'
                  ? 'Cancelled'
                  : 'Pay at the restaurant'}
            </b>
            <b>{money(o.total)}</b>
          </div>
          <Receipt order={o} restaurant={r} />
        </article>
      ))}
      {!orders.length && !placed && (
        <div className="history-empty">
          <ReceiptText />
          <h3>{visits ? 'No paid orders here yet' : 'No orders yet'}</h3>
        </div>
      )}
      <Button variant="outline" onClick={menu}>
        Back to menu <ArrowRight />
      </Button>
    </section>
  )
}

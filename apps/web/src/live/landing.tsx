'use client'
import { ThemeSwitch } from './shell'
import { useState, useEffect, useRef } from 'react'
import {
  ArrowRight,
  SkipForward,
  SkipBack,
  ArrowUpRight,
  ChefHat,
  ChevronDown,
  Gift,
  Menu,
  Play,
  QrCode,
  ShoppingBasket,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react'
import { Dust, Ribbon, TicketDemo } from './motion'
import { Mark, Button } from './shared'
const features = [
  {
    icon: QrCode,
    title: 'Order at the table',
    copy: 'Guests scan a QR code, choose their meal and order with a phone number. No app or sign-in needed.',
    link: '/restaurants',
  },
  {
    icon: ChefHat,
    title: 'Cook from one queue',
    copy: 'See each table’s order, special requests and prep status on a dedicated kitchen screen.',
    link: '/training/kitchen',
  },
  {
    icon: Gift,
    title: 'Give regulars a surprise',
    copy: 'Count paid visits automatically and treat returning guests to a free dish from your menu.',
    link: '/signup',
  },
  {
    icon: UtensilsCrossed,
    title: 'Build your menu',
    copy: 'Choose dishes from a shared catalogue, set your own prices and let guests mix and match combos.',
    link: '/signup',
  },
  {
    icon: ShoppingBasket,
    title: 'Keep the pantry stocked',
    copy: 'Order ingredients, record deliveries and returns, and spot low stock before service.',
    link: '/training/purchases',
  },
  {
    icon: Users,
    title: 'Set team permissions',
    copy: 'Give cooks, cashiers and buyers access to their own work while you oversee each restaurant.',
    link: '/signup',
  },
]
const questions = [
  [
    'Can diners order without an account?',
    'Yes. They can scan a table QR or choose a restaurant, select their table and enter a mobile number. They pay at the restaurant.',
  ],
  [
    'Can I manage several restaurants?',
    'Yes. Create another restaurant in your organization. Each one has its own prices, combos, team, visit counts and stock.',
  ],
  [
    'How does the surprise box work?',
    'After seven qualifying visits, guests can use their gift on the next order or save it until expiry. Owners set the number of visits, minimum spend, validity and free dishes.',
  ],
  [
    'Can I try the tools before signing up?',
    'Open the interactive demo to try the training workspace with sample data. Create an account for a separate restaurant backed by the live database.',
  ],
]
function ServicePlayer() {
  const stages = ['Order received', 'In the kitchen', 'Ready to serve', 'Served', 'Bill paid']
  const [at, select] = useState(1)
  function step(n: number) {
    select((i) => (i + n + stages.length) % stages.length)
  }
  return (
    <div className="pulse-player" role="group" aria-label="Sample order tracker">
      <div className="pulse-vinyl" aria-hidden="true" />
      <div className="pulse-sleeve">
        <span>Table 04</span>
        <strong>Paneer tikka</strong>
      </div>
      <div className="pulse-deck">
        <div className="pulse-playing">
          <div className="pulse-eq" aria-hidden="true">
            {[30, 70, 45, 85, 60].map((n) => (
              <i key={n} style={{ height: n + '%' }} />
            ))}
          </div>
          <div aria-live="polite">
            <small>
              Sample order · {at + 1} / {stages.length}
            </small>
            <b>{stages[at]}</b>
          </div>
          <button onClick={() => step(-1)} aria-label="Previous order stage">
            <SkipBack size={17} fill="currentColor" />
          </button>
          <button onClick={() => step(1)} aria-label="Next order stage">
            <SkipForward size={17} fill="currentColor" />
          </button>
        </div>
        <div className="pulse-seek">
          <i style={{ width: ((at + 1) / stages.length) * 100 + '%' }} />
        </div>
      </div>
    </div>
  )
}
export default function Landing() {
  const [open, set] = useState(false),
    [paused, pause] = useState(false)
  const mast = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const dismiss = (event: PointerEvent) => {
      if (!mast.current?.contains(event.target as Node)) set(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        set(false)
        mast.current?.querySelector<HTMLButtonElement>('.nav-trigger')?.focus()
      }
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', escape)
    }
  }, [open])
  return (
    <div className={'lobby ' + (paused ? 'still' : '')}>
      <div className="stage-v">
        <Dust paused={paused} />
        <div className="wrap-v">
          <div className="mast" ref={mast}>
            <Mark />
            <div
              id="landing-links"
              className={'mast-links ' + (open ? 'shown' : '')}
              onClick={() => set(false)}
            >
              <a href="#product">Product</a>
              <a href="#how">How it works</a>
              <a href="/restaurants">For diners</a>
              <a href="#faq">FAQs</a>
            </div>
            <div className="mast-actions">
              <ThemeSwitch />
              <a href="/login">Sign in</a>
              <Button asChild>
                <a href="/signup">
                  Get started <ArrowUpRight />
                </a>
              </Button>
              <button
                aria-label="Menu"
                aria-controls="landing-links"
                aria-expanded={open}
                className="nav-trigger"
                onClick={() => set(!open)}
              >
                {open ? <X /> : <Menu />}
              </button>
            </div>
          </div>
          <section className="intro-v">
            <div className="pitch">
              <div className="eyebrow">
                <span>
                  <UtensilsCrossed size={15} />
                </span>
                Restaurant operating system
              </div>
              <h1>
                Your restaurant,
                <br />
                <em>in perfect sync.</em>
              </h1>
              <p>Take orders, run the kitchen and reward regulars from one place.</p>
              <div className="hero-actions">
                <Button asChild>
                  <a href="/signup">
                    Get started free <ArrowRight />
                  </a>
                </Button>
                <Button variant="outline" asChild>
                  <a href="/training">
                    <Play fill="currentColor" />
                    Explore demo
                  </a>
                </Button>
              </div>
              <div className="diner-link">
                Here to eat?{' '}
                <a href="/restaurants">
                  Find a restaurant <ArrowUpRight size={15} />
                </a>
              </div>
            </div>
            <ServicePlayer />
            <div className="stamp-v" aria-hidden="true" />
          </section>
        </div>
      </div>
      <Ribbon paused={paused} toggle={() => pause(!paused)} />
      <div className="wrap-v">
        <section className="benefits" id="product">
          <div className="section-opening">
            <h2>
              From first order to <em>last bill.</em>
            </h2>
            <p>Tools for every part of service, from the floor to the back office.</p>
          </div>
          <div className="benefit-grid">
            {features.map(({ icon: Icon, title, copy, link }) => (
              <a key={title} href={link}>
                <div>
                  <span>
                    <Icon size={25} />
                  </span>
                  <ArrowUpRight />
                </div>
                <h3>{title}</h3>
                <p>{copy}</p>
              </a>
            ))}
          </div>
        </section>
        <section className="how-v" id="how">
          <div>
            <h2>
              Ready for <em>service?</em>
            </h2>
            <Button asChild>
              <a href="/signup">
                Set up your restaurant <ArrowRight />
              </a>
            </Button>
          </div>
          <div className="kitchen-sample">
            <TicketDemo paused={paused} />
          </div>
          <ol>
            {[
              'Create a workspace and add your tables.',
              'Set prices, build combos and invite staff.',
              'Share table QR codes and start taking orders.',
            ].map((t, i) => (
              <li key={t}>
                <span>0{i + 1}</span>
                {t}
              </li>
            ))}
          </ol>
        </section>
        <section id="faq" className="faq-v">
          <h2>
            Quick <em>answers.</em>
          </h2>
          <div>
            {questions.map(([q, a]) => (
              <details key={q}>
                <summary>
                  {q}
                  <ChevronDown size={18} />
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
        <div className="sitefoot">
          <Mark />
          <a href="/guide">Action guide</a>
          <a href="/restaurants">Order food</a>
          <a href="/login">Staff sign in</a>
          <a href="/signup">Open a restaurant account</a>
        </div>
      </div>
    </div>
  )
}

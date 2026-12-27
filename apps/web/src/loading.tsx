'use client'

import { useEffect, useState } from 'react'
import { Lightbulb } from 'lucide-react'
import { Brand } from './brand'

const hints = {
  workspace: [
    ['Opening your workspace', 'Press ⌘ K or Ctrl K to jump to any page you can access.'],
    ['Setting the tables', 'Open Tables & QR to start an order with the table already selected.'],
    ['Checking the menu', 'Select products across catalogue pages and add them to the menu together.'],
    ['Catching up on orders', 'Kitchen tickets show the oldest orders first.'],
  ],
  menu: [
    ['Getting the menu ready', 'Tap a heart to save a favourite dish on this device.'],
    ['Gathering the specials', 'Open a combo to choose your dishes and see upgrade prices.'],
    ['Setting your table', 'Add a kitchen note in the cart before you place your order.'],
    ['Checking the menu', 'Follow your meal in Orders, from the kitchen to your table.'],
  ],
  directory: [
    ['Finding restaurants', 'Scan the QR code on your table to open its menu directly.'],
    ['Setting the tables', 'Search by restaurant name or city.'],
    ['Gathering the menus', 'You can order at the table with your phone number. No account needed.'],
  ],
  training: [
    ['Opening the demo', 'Explore a sample shift here without changing your live restaurant.'],
    ['Setting up your counter', 'Use the profile menu to switch roles and try a different view.'],
    ['Preparing the kitchen', 'Send an order to the kitchen and follow it through to payment.'],
  ],
  home: [
    ['Opening Tavlo', 'Choose Explore demo to try a sample restaurant.'],
    ['Setting the tables', 'Here for a meal? Choose Find a restaurant or scan the table QR code.'],
  ],
}
type Scene = keyof typeof hints

export function SkeletonRows({ count = 5 }: { count?: number }) {
  return (
    <div className="skeleton-rows" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i}>
          <i />
          <div>
            <i />
            <i />
          </div>
          <i />
        </div>
      ))}
    </div>
  )
}

export function LoadingScreen({ scene = 'workspace' }: { scene?: Scene }) {
  const [index, setIndex] = useState(0)
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    let timer: number | undefined
    function update() {
      window.clearInterval(timer)
      if (!media.matches)
        timer = window.setInterval(() => {
          if (!document.hidden) setIndex((n) => n + 1)
        }, 4200)
    }
    update()
    media.addEventListener('change', update)
    return () => {
      window.clearInterval(timer)
      media.removeEventListener('change', update)
    }
  }, [])
  const [message, tip] = hints[scene][index % hints[scene].length]
  const staff = scene === 'workspace' || scene === 'training'
  return (
    <div className="wait-scene" data-view={scene}>
      <div className="wait-frame" aria-hidden="true">
        {staff && (
          <div className="wait-rail">
            {Array.from({ length: 11 }, (_, i) => (
              <i key={i} />
            ))}
          </div>
        )}
        <div className="wait-body">
          <div className="wait-tools">
            <i />
            <i />
            <i />
          </div>
          <div className="wait-hero">
            <i />
            <i />
            <i />
          </div>
          {scene === 'menu' ? (
            <div className="wait-dishes">
              {Array.from({ length: 8 }, (_, i) => (
                <div key={i}>
                  <i />
                  <i />
                  <i />
                </div>
              ))}
            </div>
          ) : (
            <SkeletonRows />
          )}
        </div>
      </div>
      <div className="wait-card" role="status">
        <a href="/" aria-label="Tavlo home">
          <Brand />
        </a>
        <span className="sr-only">{hints[scene][0][0]}</span>
        <div key={index} className="wait-copy" aria-live="off">
          <div className="wait-message">
            {message}
            <span aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          </div>
          <div className="wait-tip">
            <Lightbulb size={18} />
            <span>{tip}</span>
          </div>
        </div>
      </div>
    </div>
  )
}

'use client'
import { useEffect, useRef, useState } from 'react'
import { Check, ChefHat, Clock3, Pause, Play } from 'lucide-react'
import { DishPhoto } from './shared'
export function Dust({ paused }: { paused: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null),
    freeze = useRef(paused),
    resume = useRef<() => void>(() => {})
  useEffect(() => {
    freeze.current = paused
    if (!paused) resume.current()
  }, [paused])
  useEffect(() => {
    const surface = ref.current
    if (!surface || typeof window.matchMedia !== 'function') return
    let drawing
    try {
      drawing = surface.getContext('2d')
    } catch {
      return
    }
    if (!drawing) return
    const ctx = drawing,
      canvas = surface
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let w = 0,
      h = 0,
      raf = 0,
      visible = true,
      prev = 0,
      time = 0
    const pointer = { x: -1000, y: -1000 }
    // Small glints follow the pointer and fade as they drift away.
    const sparks: { x: number; y: number; vx: number; vy: number; life: number; size: number }[] = []
    let previousMove = 0
    function clear() {
      pointer.x = pointer.y = -1000
    }
    const particles = Array.from({ length: 135 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.65 + Math.random() * 1.75,
      a: Math.random() * 6.28,
      dx: 0,
      dy: 0,
      s: 7 + Math.random() * 19,
      kind: i % 17,
    }))
    let visibleParticles = particles
    function resize() {
      visibleParticles = canvas.clientWidth < 700 ? particles.slice(0, 50) : particles
      const dpr = Math.min(2, devicePixelRatio)
      w = canvas.clientWidth
      h = canvas.clientHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    function move(e: PointerEvent) {
      if (!visible || freeze.current || reduced.matches) return
      const r = canvas.getBoundingClientRect()
      pointer.x = e.clientX - r.left
      pointer.y = e.clientY - r.top
      if (pointer.y < 0 || pointer.y > h || e.timeStamp - previousMove < 25 || sparks.length > 36) return
      previousMove = e.timeStamp
      const angle = Math.random() * 2 * Math.PI
      sparks.push({
        x: pointer.x,
        y: pointer.y,
        vx: Math.cos(angle) * 56,
        vy: Math.sin(angle) * 42 - 38,
        life: 1,
        size: Math.random() * 4 + 2,
      })
    }
    function draw(now: number) {
      if (!w || !h) return
      const dt = Math.min(0.05, (now - prev) / 1000)
      prev = now
      time += dt
      ctx.clearRect(0, 0, w, h)
      const light = document.documentElement.classList.contains('pearl')
      const ink = light ? '#000' : '#fff'
      const accent = light ? '#007638' : '#47e881'
      for (const p of visibleParticles) {
        const x = p.x * w + Math.sin(time * 0.58 + p.a) * 32
        const y = (p.y * h - ((time * p.s) % h) + h) % h
        const a = x - pointer.x,
          b = y - pointer.y,
          mag = Math.hypot(a, b)
        const k = Math.max(0, 1 - mag / 145) * 1.25
        p.dx += (a * k - p.dx) * dt * 6
        p.dy += (b * k - p.dy) * dt * 6
        const xx = x + p.dx,
          yy = y + p.dy
        const textZone = xx < w * (w < 840 ? 1 : 0.54) && yy > h * 0.1 && yy < h * (w < 840 ? 0.57 : 0.83)
        ctx.globalAlpha = (textZone ? 0.1 : light ? 0.3 : 0.56) * (0.75 + 0.25 * Math.sin(time + p.a))
        ctx.fillStyle = p.kind % 6 === 0 ? accent : ink
        ctx.save()
        ctx.translate(xx, yy)
        ctx.rotate(time * 0.65 + p.a)
        ctx.beginPath()
        if (p.kind === 0 || p.kind === 1) {
          const size = p.r * 2.2
          for (let j = 0; j < 4; j++) {
            ctx.moveTo(0, -size)
            ctx.quadraticCurveTo(0, 0, size, 0)
            ctx.lineTo(0, 0)
            ctx.rotate(Math.PI / 2)
          }
        } else if (p.kind === 3) {
          ctx.ellipse(0, 0, p.r, p.r * 2.7, 0, 0, 2 * Math.PI)
        } else ctx.arc(0, 0, p.r * 0.72, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i]
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.vy += 95 * dt
        p.life -= dt * 1.6
        if (p.life <= 0) {
          sparks.splice(i, 1)
          continue
        }
        ctx.globalAlpha = p.life * 0.68
        ctx.fillStyle = p.size > 4 ? accent : ink
        ctx.beginPath()
        ctx.ellipse(p.x, p.y, p.size * p.life, p.size * p.life * 0.55, p.life * 5, 0, 2 * Math.PI)
        ctx.fill()
      }
      if (visible && !freeze.current && !reduced.matches) raf = requestAnimationFrame(draw)
    }
    function restart() {
      cancelAnimationFrame(raf)
      resize()
      draw(performance.now())
    }
    const obs =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting
            restart()
          })
    resume.current = restart
    obs?.observe(canvas)
    restart()
    document.addEventListener('pointerleave', clear)
    window.addEventListener('pointerup', clear)
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('resize', restart)
    reduced.addEventListener?.('change', restart)
    return () => {
      cancelAnimationFrame(raf)
      obs?.disconnect()
      resume.current = () => {}
      document.removeEventListener('pointerleave', clear)
      window.removeEventListener('pointerup', clear)
      window.removeEventListener('resize', restart)
      window.removeEventListener('pointermove', move)
      reduced.removeEventListener?.('change', restart)
    }
  }, [])
  return <canvas className="flavour" aria-hidden ref={ref} />
}
const pipeline = [
  ['New order', Clock3],
  ['Preparing', ChefHat],
  ['Ready to serve', Check],
] as const
export function TicketDemo({ paused }: { paused: boolean }) {
  const [phase, set] = useState(2)
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const tick = setInterval(() => {
      if (!paused && !media.matches && !document.hidden) set((p) => (p + 1) % 6)
    }, 3200)
    return () => clearInterval(tick)
  }, [paused])
  const [stage, Icon] = pipeline[phase % 3],
    b = phase >= 3
  return (
    <div className="live-ticket" aria-label="Example kitchen ticket">
      <div className="ticket-head">
        <strong>Table {b ? '12' : '08'}</strong>
        <span key={phase} className={'stage-' + (phase % 3)}>
          <Icon size={13} />
          {stage}
        </span>
      </div>
      <div className="ticket-row" key={String(b)}>
        <DishPhoto photo={b ? 2 : 5} />
        <div>
          {b ? 'Paneer Tikka' : 'Dal Makhani'}
          <small>{b ? '1 × Virgin Mojito' : '2 × Garlic Naan'}</small>
        </div>
        <b>₹{b ? 410 : 520}</b>
      </div>
    </div>
  )
}
export function Ribbon({ paused, toggle }: { paused: boolean; toggle: () => void }) {
  return (
    <div className="ticker-outer">
      <div className="ticker" aria-label="Restaurant types">
        <div>
          {[0, 1, 2, 3].map((i) => (
            <div className="ticker-set" key={i} aria-hidden={i !== 0}>
              {[
                'Cafés',
                'Fine dining',
                'Bistros',
                'Food courts',
                'Bakeries',
                'Casual dining',
                'Pizzerias',
              ].map((s) => (
                <span key={s}>
                  {s}
                  <b>✳</b>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
      <button
        className="pause-v"
        aria-label={paused ? 'Play animation' : 'Pause animation'}
        onClick={toggle}
      >
        {paused ? <Play /> : <Pause />}
      </button>
    </div>
  )
}

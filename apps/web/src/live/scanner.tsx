'use client'
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ImagePlus, ScanLine } from 'lucide-react'
import { DishPhoto, Sheet } from './shared'
import type { Restaurant } from './types'

// Only accept a known table and rebuild a local path. A scanned URL is never followed directly.
export function tablePath(value: string, restaurants: Restaurant[]) {
  try {
    const url = new URL(value)
    if (!['http:', 'https:'].includes(url.protocol)) return
    const restaurant = restaurants.find((r) => url.pathname === '/dine/' + r.id)
    const t = Number(url.searchParams.get('table'))
    if (restaurant && Number.isInteger(t) && t > 0 && t <= restaurant.tables)
      return '/dine/' + restaurant.id + '?table=' + t
  } catch {}
}
function Camera({ restaurants, close }: { restaurants: Restaurant[]; close: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [hint, set] = useState('Allow camera access or choose a photo below.')
  const [error, fail] = useState('')
  const [ready, show] = useState(false)
  const frame = useRef<HTMLCanvasElement>(null)
  const leaving = useRef(false)
  async function scan(source: CanvasImageSource, width: number, height: number) {
    const { default: decode } = await import('jsqr')
    const canvas = frame.current
    if (!canvas || !width || !height || leaving.current) return
    const scale = Math.min(1, 1200 / Math.max(width, height))
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) throw Error()
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const result = decode(data.data, data.width, data.height)
    if (!result) return false
    const path = tablePath(result.data, restaurants)
    if (!path) {
      fail('Use a Tavlo table code from one of the listed restaurants.')
      return true
    }
    leaving.current = true
    location.assign(path)
    return true
  }
  useEffect(() => {
    let active = true,
      stream: MediaStream | undefined,
      timer: number | undefined
    const stop = () => stream?.getTracks().forEach((t) => t.stop())
    const player = video.current!
    async function tick() {
      if (!active || leaving.current) return
      try {
        if (player.readyState >= 2) await scan(player, player.videoWidth, player.videoHeight)
      } catch {
        set('Choose a clear photo of your table code.')
        stop()
        return
      }
      if (active) timer = window.setTimeout(tick, 370)
    }
    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        })
        if (!active) {
          stop()
          return
        }
        player.srcObject = stream
        await player.play()
        if (!active) return
        show(true)
        set('Hold your table code inside the frame.')
        void tick()
      } catch {
        stop()
        if (active) set('Camera unavailable. Choose a QR photo or open the menu from the restaurant list.')
      }
    }
    void start()
    window.addEventListener('pagehide', stop)
    return () => {
      active = false
      clearTimeout(timer)
      window.removeEventListener('pagehide', stop)
      stop()
      player.srcObject = null
    }
  }, [restaurants])
  return (
    <Sheet title="Scan your table" description={hint} close={close}>
      <div className="camera-frame">
        <video ref={video} muted playsInline autoPlay />
        {!ready && <ScanLine size={66} />}
      </div>
      <canvas hidden ref={frame} />
      <label className="photo-upload">
        <ImagePlus size={20} />
        Choose QR photo
        <input
          type="file"
          accept="image/*"
          onChange={async (e) => {
            const file = e.target.files?.[0]
            if (!file) return
            e.target.value = ''
            const url = URL.createObjectURL(file)
            try {
              const img = new Image()
              img.src = url
              await img.decode()
              if (!(await scan(img, img.naturalWidth, img.naturalHeight)))
                fail('No QR code found. Try a closer, sharper photo.')
            } catch {
              fail('Unable to read this photo. Try another image.')
            } finally {
              URL.revokeObjectURL(url)
            }
          }}
        />
      </label>
      {error && (
        <p role="alert" className="problem">
          {error}
        </p>
      )}
      <small>Images are read on your device.</small>
    </Sheet>
  )
}
export function ScanTable({ restaurants }: { restaurants: Restaurant[] }) {
  const [open, set] = useState(false)
  return (
    <>
      <section className="scan-banner">
        <div>
          <span className="kicker">Dine in</span>
          <h1>At your table?</h1>
          <p>Scan the QR code to open your menu and order without signing in.</p>
          <button onClick={() => set(true)}>
            <ScanLine size={20} />
            Scan table QR
            <ArrowRight size={17} />
          </button>
        </div>
        <DishPhoto photo={10} />
        <DishPhoto photo={2} />
      </section>
      {open && <Camera restaurants={restaurants} close={() => set(false)} />}
    </>
  )
}

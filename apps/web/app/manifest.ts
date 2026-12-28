import type { MetadataRoute } from 'next'
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Tavlo Pulse',
    short_name: 'Tavlo',
    display: 'standalone',
    start_url: '/',
    theme_color: '#090b0a',
    background_color: '#090b0a',
    icons: [
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
      { src: '/tavlo-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/tavlo-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}

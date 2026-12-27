import type { MetadataRoute } from 'next'
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Tavlo Restaurant OS',
    short_name: 'Tavlo',
    display: 'standalone',
    start_url: '/',
    theme_color: '#060713',
    background_color: '#060713',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  }
}

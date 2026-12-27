import type { NextConfig } from 'next'
const storage = Boolean(process.env.TAVLO_S3_BUCKET)
const config: NextConfig = {
  devIndicators: false,
  reactStrictMode: true,
  env: { NEXT_PUBLIC_TAVLO_MEDIA: storage ? 'storage' : 'local' },
  async rewrites() {
    // The offline training client retains its existing cache keys.
    return {
      beforeFiles: storage
        ? ['dishes', 'menu'].map((name) => ({
            source: '/' + name + '.png',
            destination: '/media/products/' + name + '.webp',
          }))
        : [],
      afterFiles: [],
      fallback: [],
    }
  },
}
export default config

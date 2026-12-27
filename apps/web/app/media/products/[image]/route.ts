import { productImageName, readImage } from '@/server/storage'
export const runtime = 'nodejs'

export async function GET(_request: Request, { params }: { params: Promise<{ image: string }> }) {
  const { image } = await params
  if (!process.env.TAVLO_S3_BUCKET || !productImageName(image)) return new Response(null, { status: 404 })
  try {
    const data = await readImage(image)
    if (!data) return new Response(null, { status: 404 })
    return new Response(new Uint8Array(data), {
      headers: {
        'Content-Type': 'image/webp',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'public, max-age=86400',
        'Vercel-CDN-Cache-Control': 'public, s-maxage=604800, stale-while-revalidate=86400',
      },
    })
  } catch (err) {
    const missing = (err as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode === 404
    return new Response(null, { status: missing ? 404 : 502, headers: { 'Cache-Control': 'no-store' } })
  }
}

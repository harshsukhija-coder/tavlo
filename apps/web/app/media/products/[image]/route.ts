import { productImageName, readImage } from '@/server/storage'
import { db } from '@/server/db'
import { productPhotos } from '@/server/schema'
import { eq } from 'drizzle-orm'
export const runtime = 'nodejs'

export async function GET(_request: Request, { params }: { params: Promise<{ image: string }> }) {
  const { image } = await params
  if (!productImageName(image)) return new Response(null, { status: 404 })
  try {
    let data
    if (process.env.TAVLO_S3_BUCKET) data = await readImage(image)
    else {
      const id = Number(image.split('.')[0])
      if (!Number.isInteger(id) || id < 16 || id > 2147483647) return new Response(null, { status: 404 })
      const [row] = await db
        .select({ image: productPhotos.localWebp })
        .from(productPhotos)
        .where(eq(productPhotos.id, id))
      if (row?.image) data = Buffer.from(row.image, 'base64')
    }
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

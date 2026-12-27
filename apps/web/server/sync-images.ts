import sharp from 'sharp'
import { storeImage, readImage } from './storage'

async function sync() {
  async function put(name: string, data: Buffer) {
    await storeImage(name, data)
    const copy = await readImage(name)
    if (!copy || !Buffer.from(copy).equals(data)) throw Error('Image verification failed')
    console.log('Verified', name, data.length)
  }
  for (const sheet of ['dishes', 'menu']) {
    const data = await sharp('public/' + sheet + '.png')
      .webp({ quality: 87 })
      .toBuffer()
    await put(sheet + '.webp', data)
  }
  const source = sharp('public/dishes.png')
  const { width, height } = await source.metadata()
  for (let row = 0; row < 4; row++) {
    await Promise.all(
      [0, 1, 2, 3].map(async (col) => {
        const left = Math.round((width * col) / 4),
          top = Math.round((height * row) / 4)
        const bytes = await source
          .clone()
          .extract({
            left,
            top,
            width: Math.round((width * (col + 1)) / 4) - left,
            height: Math.round((height * (row + 1)) / 4) - top,
          })
          .webp({ quality: 90 })
          .toBuffer()
        await put(4 * row + col + '.webp', bytes)
      }),
    )
  }
}
sync().catch((err) => {
  console.error('Storage sync failed', err.name, err.$metadata?.httpStatusCode)
  process.exitCode = 1
})

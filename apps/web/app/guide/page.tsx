import { readFile } from 'node:fs/promises'
import { Guide } from '@/src/live/guide'
export const metadata = { title: 'Action guide · Tavlo Pulse' }

export default async function GuidePage() {
  const source = await readFile('GUIDE.md', 'utf8')
  const sections = source
    .split(/^## /m)
    .slice(1)
    .map((block) => {
      const [title, ...items] = block.trim().split(/^### /m)
      return {
        title: title.trim(),
        items: items.map((item) => {
          const [heading, ...copy] = item.trim().split('\n')
          return { heading, copy: copy.join(' ').trim() }
        }),
      }
    })
  return <Guide sections={sections} />
}

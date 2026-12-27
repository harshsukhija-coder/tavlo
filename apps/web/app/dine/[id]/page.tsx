import { GuestMenu } from '@/src/live/guest'
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <GuestMenu id={(await params).id} />
}

import Live from '@/src/live/live'
export default async function Page({ params }: { params: Promise<{ screen: string }> }) {
  const { screen } = await params
  return <Live page={screen} />
}

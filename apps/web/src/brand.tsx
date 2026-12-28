import Image from 'next/image'

export function Brand() {
  return (
    <span className="tavlo-brand">
      <Image
        className="tavlo-symbol"
        src="/icon.svg"
        alt=""
        width={40}
        height={40}
        unoptimized
        loading="eager"
      />
      Tavlo<span className="pulse-name">Pulse</span>
    </span>
  )
}

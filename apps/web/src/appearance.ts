import { flushSync } from 'react-dom'

export function switchAppearance(button: HTMLButtonElement, light: boolean, render: () => void) {
  const root = document.documentElement
  // Persist before capturing a frame so a navigation immediately after the click keeps the preference.
  try {
    localStorage.setItem('tavlo-appearance', light ? 'pearl' : 'night')
  } catch {}
  const update = () => {
    root.classList.toggle('pearl', light)
    render()
  }
  if (
    !document.startViewTransition ||
    matchMedia('(prefers-reduced-motion: reduce)').matches ||
    root.querySelector('.app.low, .lobby.still')
  ) {
    update()
    return
  }
  const rect = button.getBoundingClientRect()
  root.style.setProperty('--switch-x', rect.left + rect.width / 2 + 'px')
  root.style.setProperty('--switch-y', rect.top + rect.height / 2 + 'px')
  document.startViewTransition(() => flushSync(update))
}

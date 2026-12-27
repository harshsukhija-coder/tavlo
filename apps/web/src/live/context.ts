import { createContext, useContext } from 'react'
import type { Profile, State } from './types'
export type AppState = {
  data: State
  profile: Profile
  refresh: () => Promise<void>
  go: (path: string) => void
  write: (route: string, body: unknown, method?: string) => Promise<void>
  toast: (s: string) => void
}
export const Context = createContext<AppState | null>(null)
export const useStudio = () => useContext(Context)!

import { useSyncExternalStore } from 'react'
import type { Store } from '../game/store'

/** Re-render whenever the game engine reports a change. */
export function useStore(store: Store): number {
  return useSyncExternalStore(store.subscribe, store.getVersion)
}

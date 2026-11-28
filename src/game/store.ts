/**
 * Minimal observable base for the game engines. React subscribes through
 * useSyncExternalStore and re-renders whenever `version` changes.
 */
export class Store {
  version = 0
  private listeners = new Set<() => void>()

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  getVersion = () => this.version

  protected changed() {
    this.version++
    for (const l of this.listeners) l()
  }
}

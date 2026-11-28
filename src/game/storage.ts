/** localStorage that never throws (it can be blocked in private mode or sandboxed iframes). */
export function readStore(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writeStore(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Storage unavailable: settings just won't persist.
  }
}

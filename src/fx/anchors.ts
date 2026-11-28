/**
 * Named DOM anchors (phone frame, each board grid, each tray) so the effects layer
 * and drag-and-drop can find screen positions without the game logic knowing the DOM.
 */
export type AnchorName = 'frame' | 'board-blue' | 'board-red' | 'tray-blue' | 'tray-red'

const anchors = new Map<AnchorName, HTMLElement>()

export const getAnchor = (name: AnchorName) => anchors.get(name) ?? null

/** Ref callback factory; create it once per component (useMemo) and pass as `ref`. */
export function anchorRef(name: AnchorName) {
  let current: HTMLElement | null = null
  return (el: HTMLElement | null) => {
    if (el) {
      current = el
      anchors.set(name, el)
    } else {
      if (anchors.get(name) === current) anchors.delete(name)
      current = null
    }
  }
}

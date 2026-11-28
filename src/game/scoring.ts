/** How many placements in a row may clear nothing before the combo breaks. */
export const COMBO_WINDOW = 3

export interface ComboState {
  /** Current combo level; 0 = no combo running. */
  combo: number
  /** Placements in a row with no clear, since the last clear. */
  dry: number
}

export const freshCombo = (): ComboState => ({ combo: 0, dry: 0 })

export function nextCombo(state: ComboState, lines: number): ComboState {
  if (lines > 0) return { combo: state.combo + 1, dry: 0 }
  if (state.combo === 0) return state
  const dry = state.dry + 1
  return dry >= COMBO_WINDOW ? freshCombo() : { combo: state.combo, dry }
}

const LINE_BONUS = [0, 10, 30, 60, 100]

export const lineBonus = (lines: number) => LINE_BONUS[Math.min(lines, LINE_BONUS.length - 1)]

/** Score for one placement. `combo` is the combo level after this move. */
export function scoreFor(cellsPlaced: number, lines: number, combo: number): number {
  if (!lines) return cellsPlaced
  return cellsPlaced + Math.round(lineBonus(lines) * (1 + 0.5 * Math.max(0, combo - 1)))
}

export function shockLabel(lines: number): string | null {
  if (lines >= 4) return 'MEGA SHOCK'
  if (lines === 3) return 'TRIPLE SHOCK'
  if (lines === 2) return 'DOUBLE SHOCK'
  return null
}

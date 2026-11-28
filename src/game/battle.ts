import { emptyCells, filledCells, setCell } from './board'
import { awkwardPiece } from './pieces'
import { SIZE, shuffle } from './types'
import type { Board, ColoredCell, Tray } from './types'

/** All battle balance numbers in one place for easy tuning. */
export const BATTLE = {
  maxHp: 100,
  matchSeconds: 120,
  /** Damage by number of lines cleared in one move (index = lines; capped at the last value). */
  lineDamage: [0, 6, 14, 24, 34],
  /** Extra damage per combo level above 1. */
  comboDamageStep: 0.2,
  overloadBonus: 10,
  staticJunk: 2,
  overloadGaps: 2,
  shortCircuitDamage: 15,
  /** Share of filled cells destroyed by a short circuit. */
  shortCircuitBlast: 0.55,
  /** Delay before the stuck side short-circuits (lets the player see why). */
  shortCircuitDelay: 900,
  /** Delay between an attack firing and landing (lightning travel time). */
  attackTravelMs: 240,
} as const

export type AttackKind = 'static' | 'scramble' | 'overload'

export const ATTACK_LABEL: Record<AttackKind, string> = {
  static: 'STATIC',
  scramble: 'SCRAMBLE',
  overload: 'OVERLOAD',
}

export const ATTACK_HINT: Record<AttackKind, string> = {
  static: '+2 junk blocks',
  scramble: 'swap a piece',
  overload: 'junk row + 10 dmg',
}

export function damageFor(lines: number, combo: number): number {
  const base = BATTLE.lineDamage[Math.min(lines, BATTLE.lineDamage.length - 1)]
  return Math.round(base * (1 + BATTLE.comboDamageStep * Math.max(0, combo - 1)))
}

/** Combo thresholds → automatic battle effect (no buttons, as specced). */
export function attackForCombo(combo: number): AttackKind | null {
  if (combo >= 4) return 'overload'
  if (combo === 3) return 'scramble'
  if (combo === 2) return 'static'
  return null
}

/** Would filling (r, c) complete its row or column? Junk must never hand out a free clear. */
function completesLine(board: Board, r: number, c: number): boolean {
  let rowFull = true
  let colFull = true
  for (let k = 0; k < SIZE; k++) {
    if (k !== c && !board[r][k]) rowFull = false
    if (k !== r && !board[k][c]) colFull = false
  }
  return rowFull || colFull
}

/** "Static": drop junk blocks onto random empty cells. */
export function dropJunk(board: Board, count: number) {
  const next = board.map((line) => line.slice())
  const cells: ColoredCell[] = []
  for (const [r, c] of shuffle(emptyCells(next))) {
    if (cells.length >= count) break
    if (completesLine(next, r, c)) continue
    setCell(next, r, c, 'junk')
    cells.push({ r, c, color: 'junk' })
  }
  return { board: next, cells }
}

/** "Overload": an electrified junk row, leaving a couple of gaps so it can still be cleared. */
export function junkRow(board: Board) {
  const next = board.map((line) => line.slice())
  const rows = shuffle([...Array(SIZE).keys()])
    .map((r) => ({ r, empty: next[r].filter((x) => !x).length }))
    .sort((a, b) => b.empty - a.empty)
  const target = rows.find((x) => x.empty > BATTLE.overloadGaps) ?? rows[0]
  const cells: ColoredCell[] = []
  if (!target || target.empty <= BATTLE.overloadGaps) return { board: next, cells }

  const empties = shuffle([...Array(SIZE).keys()].filter((c) => !next[target.r][c]))
  for (const c of empties.slice(BATTLE.overloadGaps)) {
    if (completesLine(next, target.r, c)) continue
    setCell(next, target.r, c, 'junk')
    cells.push({ r: target.r, c, color: 'junk' })
  }
  return { board: next, cells }
}

/** "Scramble": swap one unplaced tray piece for an awkward one. Returns the slot hit. */
export function scrambleTray(tray: Tray) {
  const slots = tray.flatMap((p, i) => (p ? [i] : []))
  if (!slots.length) return { tray, slot: -1, pieceId: 0 }
  const slot = shuffle(slots)[0]
  const piece = awkwardPiece()
  return { tray: tray.map((p, i) => (i === slot ? piece : p)), slot, pieceId: piece.id }
}

/** "Short circuit": blow up a share of the filled cells so a stuck board can keep playing. */
export function blowCells(board: Board, share: number) {
  const next = board.map((line) => line.slice())
  const filled = shuffle(filledCells(next))
  const cells = filled.slice(0, Math.ceil(filled.length * share))
  for (const { r, c } of cells) next[r][c] = null
  return { board: next, cells }
}

import { fitsAnywhere } from './board'
import { BLOCK_COLORS, pick, shuffle, uid } from './types'
import type { BlockColor, Board, Coord, Piece } from './types'

interface ShapeDef {
  rows: string[]
  /** Relative spawn frequency. */
  weight: number
  /** Also allow the mirror image (L→J, S→Z). */
  mirror?: boolean
}

/** Every shape fits in 3×3, except the straight I4/I5 pieces. */
const SHAPES: Record<string, ShapeDef> = {
  dot: { rows: ['#'], weight: 3 },
  i2: { rows: ['##'], weight: 6 },
  i3: { rows: ['###'], weight: 8 },
  i4: { rows: ['####'], weight: 5 },
  i5: { rows: ['#####'], weight: 2 },
  corner: { rows: ['##', '#.'], weight: 7 },
  l4: { rows: ['#.', '#.', '##'], weight: 8, mirror: true },
  t4: { rows: ['###', '.#.'], weight: 6 },
  s4: { rows: ['.##', '##.'], weight: 4, mirror: true },
  o4: { rows: ['##', '##'], weight: 7 },
  bigL: { rows: ['#..', '#..', '###'], weight: 3 },
  rect6: { rows: ['###', '###'], weight: 3 },
  plus: { rows: ['.#.', '###', '.#.'], weight: 1 },
  sq9: { rows: ['###', '###', '###'], weight: 1 },
}

/** Pieces the "Scramble" attack swaps in: big and hard to fit. */
const AWKWARD = ['plus', 'sq9', 'bigL', 'i5', 'rect6']

const parse = (rows: string[]): Coord[] =>
  rows.flatMap((line, r) => [...line].flatMap((ch, c) => (ch === '#' ? [[r, c] as const] : [])))

function normalize(cells: Coord[]): Coord[] {
  const minR = Math.min(...cells.map(([r]) => r))
  const minC = Math.min(...cells.map(([, c]) => c))
  return cells
    .map(([r, c]) => [r - minR, c - minC] as const)
    .sort((a, b) => a[0] - b[0] || a[1] - b[1])
}

const rotate = (cells: Coord[]) => normalize(cells.map(([r, c]) => [c, -r] as const))
const mirror = (cells: Coord[]) => normalize(cells.map(([r, c]) => [r, -c] as const))
const keyOf = (cells: Coord[]) => cells.map(([r, c]) => `${r},${c}`).join('|')

function orientations(def: ShapeDef): Coord[][] {
  const found = new Map<string, Coord[]>()
  const base = normalize(parse(def.rows))
  for (const start of def.mirror ? [base, mirror(base)] : [base]) {
    let cur = start
    for (let i = 0; i < 4; i++) {
      found.set(keyOf(cur), cur)
      cur = rotate(cur)
    }
  }
  return [...found.values()]
}

const POOL = Object.entries(SHAPES).map(([name, def]) => ({ name, def, orients: orientations(def) }))
const TOTAL_WEIGHT = POOL.reduce((sum, e) => sum + e.def.weight, 0)

export function makePiece(name: string, color: BlockColor = pick(BLOCK_COLORS)): Piece {
  const entry = POOL.find((e) => e.name === name) ?? POOL[0]
  const cells = pick(entry.orients)
  return {
    id: uid(),
    shape: name,
    cells,
    w: Math.max(...cells.map(([, c]) => c)) + 1,
    h: Math.max(...cells.map(([r]) => r)) + 1,
    color,
  }
}

export function randomPiece(color?: BlockColor): Piece {
  let roll = Math.random() * TOTAL_WEIGHT
  for (const e of POOL) {
    roll -= e.def.weight
    if (roll <= 0) return makePiece(e.name, color)
  }
  return makePiece('dot', color)
}

export const awkwardPiece = (): Piece => makePiece(pick(AWKWARD))

/**
 * Deal a fresh tray of 3 pieces in 3 different colors. Re-rolls a few times so that
 * at least one piece fits, which keeps runs from ending unfairly on a bad deal.
 */
export function dealTray(board: Board): Piece[] {
  for (let attempt = 0; attempt < 14; attempt++) {
    const colors = shuffle(BLOCK_COLORS)
    const tray = [randomPiece(colors[0]), randomPiece(colors[1]), randomPiece(colors[2])]
    if (tray.some((p) => fitsAnywhere(board, p))) return tray
  }
  return [makePiece('dot'), makePiece('i2'), makePiece('dot')]
}

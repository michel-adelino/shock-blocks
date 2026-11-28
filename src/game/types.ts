/** Board is SIZE × SIZE. */
export const SIZE = 7

export const BLOCK_COLORS = ['cyan', 'blue', 'violet', 'yellow', 'green', 'magenta'] as const
export type BlockColor = (typeof BLOCK_COLORS)[number]
/** 'junk' = charged garbage block dropped by an opponent attack. */
export type CellColor = BlockColor | 'junk'

export interface Cell {
  color: CellColor
  /** Unique per placed block; used as a render key so the drop-in animation replays. */
  id: number
}

/** board[row][col] */
export type Board = (Cell | null)[][]

export type Coord = readonly [row: number, col: number]

export interface Piece {
  id: number
  shape: string
  /** Cell offsets relative to the piece's top-left corner. */
  cells: readonly Coord[]
  w: number
  h: number
  color: BlockColor
}

/** Three slots; null = already placed this round. */
export type Tray = (Piece | null)[]

/** blue = local player, red = opponent. */
export type Side = 'blue' | 'red'

/** A cell plus the color it had, used for effects (sparks take the block's color). */
export interface ColoredCell {
  r: number
  c: number
  color: CellColor
}

export const other = (side: Side): Side => (side === 'blue' ? 'red' : 'blue')

let nextId = 1
export const uid = (): number => nextId++

export function pick<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)]
}

export function shuffle<T>(list: readonly T[]): T[] {
  const out = list.slice()
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

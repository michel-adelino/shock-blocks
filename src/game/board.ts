import { SIZE, uid } from './types'
import type { Board, Cell, CellColor, ColoredCell, Coord, Piece, Tray } from './types'

export const emptyBoard = (): Board =>
  Array.from({ length: SIZE }, () => Array<Cell | null>(SIZE).fill(null))

export const inBounds = (r: number, c: number) => r >= 0 && c >= 0 && r < SIZE && c < SIZE

export function canPlace(board: Board, piece: Piece, row: number, col: number): boolean {
  for (const [r, c] of piece.cells) {
    const rr = row + r
    const cc = col + c
    if (!inBounds(rr, cc) || board[rr][cc]) return false
  }
  return true
}

/** Returns a new board with the piece placed (caller must check canPlace first). */
export function placePiece(board: Board, piece: Piece, row: number, col: number) {
  const next = board.map((line) => line.slice())
  const cells: ColoredCell[] = []
  for (const [r, c] of piece.cells) {
    next[row + r][col + c] = { color: piece.color, id: uid() }
    cells.push({ r: row + r, c: col + c, color: piece.color })
  }
  return { board: next, cells }
}

/** Full rows and columns. Both clear at the same time, as in the spec. */
export function findClears(board: Board) {
  const rows: number[] = []
  const cols: number[] = []
  for (let r = 0; r < SIZE; r++) if (board[r].every(Boolean)) rows.push(r)
  for (let c = 0; c < SIZE; c++) {
    let full = true
    for (let r = 0; r < SIZE && full; r++) if (!board[r][c]) full = false
    if (full) cols.push(c)
  }
  return { rows, cols }
}

export function clearLines(board: Board, rows: number[], cols: number[]) {
  if (!rows.length && !cols.length) return { board, cleared: [] as ColoredCell[] }
  const next = board.map((line) => line.slice())
  const cleared: ColoredCell[] = []
  const hit = new Set<number>()
  const take = (r: number, c: number) => {
    const key = r * SIZE + c
    if (hit.has(key)) return
    hit.add(key)
    const cell = next[r][c]
    if (cell) cleared.push({ r, c, color: cell.color })
    next[r][c] = null
  }
  for (const r of rows) for (let c = 0; c < SIZE; c++) take(r, c)
  for (const c of cols) for (let r = 0; r < SIZE; r++) take(r, c)
  return { board: next, cleared }
}

/** All anchor positions (top-left) where the piece fits. */
export function placements(board: Board, piece: Piece): Coord[] {
  const out: Coord[] = []
  for (let r = 0; r <= SIZE - piece.h; r++)
    for (let c = 0; c <= SIZE - piece.w; c++) if (canPlace(board, piece, r, c)) out.push([r, c])
  return out
}

export function fitsAnywhere(board: Board, piece: Piece): boolean {
  for (let r = 0; r <= SIZE - piece.h; r++)
    for (let c = 0; c <= SIZE - piece.w; c++) if (canPlace(board, piece, r, c)) return true
  return false
}

export const hasAnyMove = (board: Board, tray: Tray) =>
  tray.some((p) => p !== null && fitsAnywhere(board, p))

/** Cell indices (r * SIZE + c) that would be cleared if the piece were dropped here. */
export function previewClears(board: Board, piece: Piece, row: number, col: number): Set<number> | null {
  if (!canPlace(board, piece, row, col)) return null
  const { board: placed } = placePiece(board, piece, row, col)
  const { rows, cols } = findClears(placed)
  if (!rows.length && !cols.length) return null
  const out = new Set<number>()
  for (const r of rows) for (let c = 0; c < SIZE; c++) out.add(r * SIZE + c)
  for (const c of cols) for (let r = 0; r < SIZE; r++) out.add(r * SIZE + c)
  return out
}

export function filledCells(board: Board): ColoredCell[] {
  const out: ColoredCell[] = []
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++) {
      const cell = board[r][c]
      if (cell) out.push({ r, c, color: cell.color })
    }
  return out
}

export function emptyCells(board: Board): Coord[] {
  const out: Coord[] = []
  for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) if (!board[r][c]) out.push([r, c])
  return out
}

export function setCell(board: Board, r: number, c: number, color: CellColor | null) {
  board[r][c] = color ? { color, id: uid() } : null
}

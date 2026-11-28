import { canPlace, clearLines, emptyBoard, findClears, hasAnyMove, placePiece } from './board'
import { dealTray } from './pieces'
import { freshCombo, nextCombo, scoreFor } from './scoring'
import type { ComboState } from './scoring'
import { uid } from './types'
import type { Board, CellColor, ColoredCell, Piece, Tray } from './types'

/** A cleared cell still flashing on screen after it's logically gone. */
export interface Zap {
  key: number
  r: number
  c: number
  color: CellColor
  born: number
}

export interface MoveResult {
  piece: Piece
  placed: ColoredCell[]
  rows: number[]
  cols: number[]
  cleared: ColoredCell[]
  lines: number
  combo: number
  points: number
}

const ZAP_TTL = 700

/** One player's board, tray, combo and stats. Used by both game modes and by the bot. */
export class Field {
  board: Board = emptyBoard()
  tray: Tray = []
  combo: ComboState = freshCombo()
  score = 0
  zaps: Zap[] = []
  /** Id of a tray piece that was just swapped by a Scramble attack (for its animation). */
  scrambledId = 0
  stats = { lines: 0, maxCombo: 0, moves: 0 }

  constructor() {
    this.reset()
  }

  reset() {
    this.board = emptyBoard()
    this.tray = dealTray(this.board)
    this.combo = freshCombo()
    this.score = 0
    this.zaps = []
    this.scrambledId = 0
    this.stats = { lines: 0, maxCombo: 0, moves: 0 }
  }

  canPlace(index: number, row: number, col: number): boolean {
    const piece = this.tray[index]
    return !!piece && canPlace(this.board, piece, row, col)
  }

  hasMove(): boolean {
    return hasAnyMove(this.board, this.tray)
  }

  place(index: number, row: number, col: number): MoveResult | null {
    const piece = this.tray[index]
    if (!piece || !canPlace(this.board, piece, row, col)) return null

    const { board: placed, cells } = placePiece(this.board, piece, row, col)
    const { rows, cols } = findClears(placed)
    const lines = rows.length + cols.length
    const { board, cleared } = clearLines(placed, rows, cols)

    this.board = board
    this.addZaps(cleared)
    this.tray = this.tray.map((p, k) => (k === index ? null : p))
    if (this.tray.every((p) => p === null)) this.tray = dealTray(this.board)

    this.combo = nextCombo(this.combo, lines)
    const points = scoreFor(piece.cells.length, lines, this.combo.combo)
    this.score += points
    this.stats.moves++
    this.stats.lines += lines
    this.stats.maxCombo = Math.max(this.stats.maxCombo, this.combo.combo)

    return { piece, placed: cells, rows, cols, cleared, lines, combo: this.combo.combo, points }
  }

  addZaps(cells: ColoredCell[]) {
    const now = performance.now()
    this.zaps = this.zaps.filter((z) => now - z.born < ZAP_TTL)
    for (const cell of cells) this.zaps.push({ key: uid(), ...cell, born: now })
  }

  redeal() {
    this.tray = dealTray(this.board)
  }
}

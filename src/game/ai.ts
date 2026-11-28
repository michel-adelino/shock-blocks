import { clearLines, findClears, fitsAnywhere, placePiece, placements } from './board'
import { SIZE } from './types'
import type { Board, Tray } from './types'

export type Difficulty = 'easy' | 'normal' | 'hard'

export const AI_PROFILES: Record<
  Difficulty,
  { label: string; thinkMs: number; noise: number; lookahead: boolean }
> = {
  easy: { label: 'Easy', thinkMs: 3200, noise: 45, lookahead: false },
  normal: { label: 'Normal', thinkMs: 2200, noise: 14, lookahead: true },
  hard: { label: 'Hard', thinkMs: 1400, noise: 3, lookahead: true },
}

export interface BotMove {
  index: number
  row: number
  col: number
}

const filled = (b: Board, r: number, c: number) =>
  r < 0 || c < 0 || r >= SIZE || c >= SIZE || b[r][c] !== null

/** Higher is better: open space, few isolated holes, smooth surfaces. */
function evaluate(board: Board): number {
  let empty = 0
  let holes = 0
  let transitions = 0
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const here = board[r][c] !== null
      if (!here) {
        empty++
        const walls =
          +filled(board, r - 1, c) + +filled(board, r + 1, c) + +filled(board, r, c - 1) + +filled(board, r, c + 1)
        if (walls === 4) holes += 1
        else if (walls === 3) holes += 0.35
      }
      if (here !== filled(board, r, c - 1)) transitions++
      if (here !== filled(board, r - 1, c)) transitions++
    }
  }
  return empty * 1.2 - holes * 6 - transitions * 0.7
}

/** Greedy: try every placement of every tray piece and keep the best-scoring one. */
export function chooseMove(board: Board, tray: Tray, difficulty: Difficulty): BotMove | null {
  const profile = AI_PROFILES[difficulty]
  let best: BotMove | null = null
  let bestScore = -Infinity

  for (let index = 0; index < tray.length; index++) {
    const piece = tray[index]
    if (!piece) continue
    for (const [row, col] of placements(board, piece)) {
      const { board: placed } = placePiece(board, piece, row, col)
      const { rows, cols } = findClears(placed)
      const lines = rows.length + cols.length
      const { board: after } = clearLines(placed, rows, cols)

      let score = lines * 40 + lines * lines * 10 + evaluate(after)
      if (profile.lookahead) {
        for (let k = 0; k < tray.length; k++) {
          const other = tray[k]
          if (other && k !== index && !fitsAnywhere(after, other)) score -= 30
        }
      }
      score += Math.random() * profile.noise
      if (score > bestScore) {
        bestScore = score
        best = { index, row, col }
      }
    }
  }
  return best
}

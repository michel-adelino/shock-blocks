import { useMemo } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { anchorRef } from '../fx/anchors'
import type { Zap } from '../game/field'
import { SIZE } from '../game/types'
import type { Board, Piece, Side } from '../game/types'

interface Props {
  board: Board
  side: Side
  mini?: boolean
  /** Snapped drop preview. */
  ghost?: { piece: Piece; row: number; col: number } | null
  /** Cells that the ghost would clear; they light up in the ghost's color. */
  preview?: Set<number> | null
  zaps?: Zap[]
  stuck?: boolean
}

export function BoardView({ board, side, mini = false, ghost, preview, zaps = [], stuck = false }: Props) {
  const ref = useMemo(() => anchorRef(side === 'blue' ? 'board-blue' : 'board-red'), [side])
  const ghostCells = useMemo(
    () => (ghost ? new Set(ghost.piece.cells.map(([r, c]) => (ghost.row + r) * SIZE + ghost.col + c)) : null),
    [ghost],
  )

  const cells: ReactNode[] = []
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const i = r * SIZE + c
      const cell = board[r][c]
      const charged = !!ghost && (preview?.has(i) ?? false)
      const isGhost = !cell && !!ghost && (ghostCells?.has(i) ?? false)
      cells.push(
        <div key={i} className={charged ? 'cell cell--charged' : 'cell'}>
          {cell && <div key={cell.id} className={`block block--${charged && ghost ? ghost.piece.color : cell.color}`} />}
          {isGhost && ghost && (
            <div className={`block block--${ghost.piece.color} block--ghost${charged ? ' block--ghost-charged' : ''}`} />
          )}
        </div>,
      )
    }
  }

  return (
    <div className={`board board--${side}${mini ? ' board--mini' : ''}${stuck ? ' board--stuck' : ''}`}>
      <div className="board__grid" ref={ref}>
        {cells}
        {zaps.map((z) => (
          <div key={z.key} className={`zap block--${z.color}`} style={{ '--r': z.r, '--c': z.c } as CSSProperties} />
        ))}
      </div>
    </div>
  )
}

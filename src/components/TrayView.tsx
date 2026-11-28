import { useMemo } from 'react'
import type { HTMLAttributes } from 'react'
import { anchorRef } from '../fx/anchors'
import { fitsAnywhere } from '../game/board'
import type { Board, Piece, Side, Tray } from '../game/types'
import { PieceView } from './PieceView'

interface Props {
  tray: Tray
  side: Side
  board: Board
  mini?: boolean
  dragIndex?: number | null
  scrambledId?: number
  bind?: (index: number, piece: Piece) => HTMLAttributes<HTMLDivElement>
}

export function TrayView({ tray, side, board, mini = false, dragIndex = null, scrambledId = 0, bind }: Props) {
  const ref = useMemo(() => anchorRef(side === 'blue' ? 'tray-blue' : 'tray-red'), [side])
  return (
    <div className={`tray tray--${side}${mini ? ' tray--mini' : ''}`} ref={ref}>
      {[0, 1, 2].map((i) => {
        const piece = tray[i] ?? null
        const dead = piece ? !fitsAnywhere(board, piece) : false
        const handlers = piece && bind ? bind(i, piece) : {}
        const cls = [
          piece?.id === scrambledId ? 'piece--scrambled' : 'piece--deal',
          dragIndex === i && 'piece--lifted',
          dead && 'piece--dead',
        ]
          .filter(Boolean)
          .join(' ')
        return (
          <div key={i} className={`tray__slot${piece && bind ? ' is-grabbable' : ''}`} {...handlers}>
            {piece && <PieceView key={piece.id} piece={piece} className={cls} style={{ animationDelay: `${i * 70}ms` }} />}
          </div>
        )
      })}
    </div>
  )
}

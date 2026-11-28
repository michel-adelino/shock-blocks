import type { CSSProperties } from 'react'
import type { Piece } from '../game/types'

interface Props {
  piece: Piece
  className?: string
  style?: CSSProperties
}

/** Renders a piece. Cell size comes from the CSS variable --pc, set by the parent. */
export function PieceView({ piece, className = '', style }: Props) {
  return (
    <div className={`piece ${className}`} style={{ '--pw': piece.w, '--ph': piece.h, ...style } as CSSProperties}>
      {piece.cells.map(([r, c]) => (
        <div key={`${r}-${c}`} className="piece__cell" style={{ '--r': r, '--c': c } as CSSProperties}>
          <div className={`block block--${piece.color}`} />
        </div>
      ))}
    </div>
  )
}

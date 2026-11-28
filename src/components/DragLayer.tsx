import type { CSSProperties, RefObject } from 'react'
import { createPortal } from 'react-dom'
import type { DragInfo } from '../hooks/useDrag'
import { PieceView } from './PieceView'

interface Props {
  drag: DragInfo | null
  floatRef: RefObject<HTMLDivElement | null>
}

/** The piece following the finger/cursor. Portaled to <body> so screen shake doesn't move it. */
export function DragLayer({ drag, floatRef }: Props) {
  if (!drag) return null
  return createPortal(
    <div className="drag-float" ref={floatRef} style={{ '--pc': `${drag.cell}px` } as CSSProperties}>
      <PieceView piece={drag.piece} className="piece--floating" />
    </div>,
    document.body,
  )
}

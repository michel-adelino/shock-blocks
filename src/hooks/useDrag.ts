import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { getAnchor } from '../fx/anchors'
import { bus } from '../game/events'
import { SIZE } from '../game/types'
import type { Piece } from '../game/types'

export interface DragInfo {
  index: number
  piece: Piece
  /** Board cell size in px, so the floating piece matches the board. */
  cell: number
}

export interface GhostPos {
  row: number
  col: number
}

interface Options {
  enabled: boolean
  canPlace: (index: number, row: number, col: number) => boolean
  onDrop: (index: number, row: number, col: number, pieceId: number) => boolean
}

interface Live extends DragInfo {
  pointerId: number
  lift: number
  x: number
  y: number
  ghost: GhostPos | null
}

/**
 * Pointer-events drag-and-drop for tray pieces (mouse + touch).
 * The floating piece is moved via direct DOM transforms (no React re-render per move).
 * React state only changes when the snapped board position changes.
 */
export function useDrag(opts: Options) {
  const [drag, setDrag] = useState<DragInfo | null>(null)
  const [ghost, setGhost] = useState<GhostPos | null>(null)
  const floatRef = useRef<HTMLDivElement>(null)
  const live = useRef<Live | null>(null)
  const optsRef = useRef(opts)
  useLayoutEffect(() => {
    optsRef.current = opts
  })

  const update = useCallback(() => {
    const d = live.current
    if (!d) return
    const w = d.piece.w * d.cell
    const h = d.piece.h * d.cell
    const left = d.x - w / 2
    const top = d.y - h / 2 - d.lift
    const el = floatRef.current
    if (el) el.style.transform = `translate3d(${left}px, ${top}px, 0)`

    let next: GhostPos | null = null
    const board = getAnchor('board-blue')
    if (board) {
      const r = board.getBoundingClientRect()
      const cs = r.width / SIZE
      const col = Math.round((left - r.left) / cs)
      const row = Math.round((top - r.top) / cs)
      if (optsRef.current.canPlace(d.index, row, col)) next = { row, col }
    }
    const prev = d.ghost
    if (prev?.row !== next?.row || prev?.col !== next?.col) {
      d.ghost = next
      setGhost(next)
    }
  }, [])

  // Position the floating piece as soon as it mounts.
  useLayoutEffect(() => {
    if (drag) update()
  }, [drag, update])

  const end = useCallback((commit: boolean) => {
    const d = live.current
    if (!d) return
    live.current = null
    let placed = false
    if (commit && d.ghost) placed = optsRef.current.onDrop(d.index, d.ghost.row, d.ghost.col, d.piece.id)
    if (!placed) bus.emit({ type: 'drop-cancel' })
    setDrag(null)
    setGhost(null)
  }, [])

  const bind = useCallback(
    (index: number, piece: Piece) => ({
      onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
        if (!optsRef.current.enabled || live.current) return
        if (e.pointerType === 'mouse' && e.button !== 0) return
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
        const board = getAnchor('board-blue')
        const cell = board ? board.getBoundingClientRect().width / SIZE : 44
        // On touch, lift the piece above the finger so it stays visible.
        const lift = e.pointerType === 'touch' ? (piece.h * cell) / 2 + cell * 1.1 : 0
        live.current = { index, piece, cell, pointerId: e.pointerId, lift, x: e.clientX, y: e.clientY, ghost: null }
        setDrag({ index, piece, cell })
        bus.emit({ type: 'pickup' })
      },
      onPointerMove: (e: ReactPointerEvent<HTMLElement>) => {
        const d = live.current
        if (!d || d.pointerId !== e.pointerId) return
        d.x = e.clientX
        d.y = e.clientY
        update()
      },
      onPointerUp: (e: ReactPointerEvent<HTMLElement>) => {
        if (live.current?.pointerId === e.pointerId) end(true)
      },
      onPointerCancel: (e: ReactPointerEvent<HTMLElement>) => {
        if (live.current?.pointerId === e.pointerId) end(false)
      },
      onLostPointerCapture: (e: ReactPointerEvent<HTMLElement>) => {
        if (live.current?.pointerId === e.pointerId) end(true)
      },
    }),
    [end, update],
  )

  return { drag, ghost, floatRef, bind }
}

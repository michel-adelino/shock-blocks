import { useEffect, useRef } from 'react'
import { FxEngine } from './fxEngine'

/** Full-viewport canvas for lightning and sparks. Sits above the game, ignores input. */
export function FxLayer() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const fx = new FxEngine(canvas)
    return () => fx.destroy()
  }, [])
  return <canvas ref={ref} className="fx-layer" aria-hidden="true" />
}

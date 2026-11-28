import { useEffect, useRef, useState } from 'react'
import { bus } from '../game/events'
import { uid } from '../game/types'
import type { Side } from '../game/types'

interface Props {
  side: Side
  hp: number
  max: number
}

export function HpBar({ side, hp, max }: Props) {
  const [floats, setFloats] = useState<{ id: number; amount: number }[]>([])
  const trackRef = useRef<HTMLDivElement>(null)

  useEffect(
    () =>
      bus.on((e) => {
        if (e.type !== 'damage' || e.side !== side) return
        const id = uid()
        setFloats((list) => [...list.slice(-3), { id, amount: e.amount }])
        trackRef.current?.animate(
          [
            { transform: 'translateX(0)' },
            { transform: 'translateX(-6px)' },
            { transform: 'translateX(5px)' },
            { transform: 'translateX(-3px)' },
            { transform: 'translateX(0)' },
          ],
          { duration: 340 },
        )
      }),
    [side],
  )

  const pct = Math.max(0, Math.min(100, (hp / max) * 100))
  return (
    <div className={`hp hp--${side}${pct <= 30 ? ' hp--low' : ''}`}>
      <div className="hp__track" ref={trackRef}>
        <div className="hp__lag" style={{ width: `${pct}%` }} />
        <div className="hp__fill" style={{ width: `${pct}%` }} />
        <span className="hp__text">{Math.ceil(hp)}</span>
      </div>
      {floats.map((f) => (
        <span
          key={f.id}
          className="hp__float"
          onAnimationEnd={() => setFloats((list) => list.filter((x) => x.id !== f.id))}
        >
          -{f.amount}
        </span>
      ))}
    </div>
  )
}

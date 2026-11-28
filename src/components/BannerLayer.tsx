import { useEffect, useState } from 'react'
import { bus } from '../game/events'
import type { BannerTone } from '../game/events'
import { uid } from '../game/types'
import type { Side } from '../game/types'

interface Item {
  id: number
  text: string
  sub?: string
  tone: BannerTone
  small?: boolean
}

const TTL = 1400

/** Big animated call-outs over a board ("COMBO x3", "OVERLOAD!", "SHORT CIRCUIT"). */
export function BannerLayer({ side }: { side: Side }) {
  const [items, setItems] = useState<Item[]>([])

  useEffect(() => {
    const timers = new Set<number>()
    const off = bus.on((e) => {
      if (e.type !== 'banner' || e.side !== side) return
      const id = uid()
      setItems((list) => [...list.slice(-1), { id, text: e.text, sub: e.sub, tone: e.tone, small: e.small }])
      const t = window.setTimeout(() => {
        timers.delete(t)
        setItems((list) => list.filter((b) => b.id !== id))
      }, TTL)
      timers.add(t)
    })
    return () => {
      off()
      timers.forEach((t) => window.clearTimeout(t))
    }
  }, [side])

  return (
    <div className="banners" aria-live="polite">
      {items.map((b) => (
        <div key={b.id} className={`banner banner--${b.tone}${b.small ? ' banner--small' : ''}`}>
          <div className="banner__text">{b.text}</div>
          {b.sub && <div className="banner__sub">{b.sub}</div>}
        </div>
      ))}
    </div>
  )
}

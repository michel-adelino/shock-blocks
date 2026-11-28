import { useEffect, useRef, useState } from 'react'
import { AI_PROFILES } from '../game/ai'
import type { Difficulty } from '../game/ai'
import { loadBest } from '../game/classicGame'
import { bus } from '../game/events'
import { makePiece } from '../game/pieces'
import type { Side } from '../game/types'
import { BoltIcon, SoundIcon } from './Icons'
import { PieceView } from './PieceView'

interface Props {
  difficulty: Difficulty
  onDifficulty: (d: Difficulty) => void
  onPlay: (mode: 'classic' | 'battle') => void
  muted: boolean
  onToggleMute: () => void
}

const LEVELS: Difficulty[] = ['easy', 'normal', 'hard']
const rand = (a: number, b: number) => a + Math.random() * (b - a)

export function MainMenu({ difficulty, onDifficulty, onPlay, muted, onToggleMute }: Props) {
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [best] = useState(loadBest)
  const [pieces] = useState(() => [makePiece('t4', 'cyan'), makePiece('o4', 'magenta'), makePiece('l4', 'yellow')])

  // Lightning strikes the logo, alternating blue and red.
  useEffect(() => {
    let n = 0
    const strike = () => {
      const el = titleRef.current
      if (!el) return
      const r = el.getBoundingClientRect()
      const side: Side = n++ % 2 === 0 ? 'blue' : 'red'
      const x = r.left + r.width * (side === 'blue' ? rand(0.12, 0.45) : rand(0.55, 0.88))
      bus.emit({ type: 'strike', side, x, y: r.top + r.height * (side === 'blue' ? 0.3 : 0.7) })
      el.classList.remove('is-struck')
      void el.offsetWidth
      el.classList.add('is-struck')
    }
    const first = window.setTimeout(strike, 450)
    const loop = window.setInterval(strike, 2300)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(loop)
    }
  }, [])

  return (
    <div className="screen menu">
      <div className="menu__top">
        <span className="menu__kicker">
          <BoltIcon /> PHASE 1 · PLAYABLE PROTOTYPE
        </span>
        <button type="button" className="icon-btn" onClick={onToggleMute} aria-label={muted ? 'Unmute' : 'Mute'}>
          <SoundIcon muted={muted} />
        </button>
      </div>

      <div className="menu__hero">
        <h1 className="title" ref={titleRef}>
          <span className="title__a">ELECTRO</span>
          <span className="title__b">BLOCK</span>
        </h1>
        <p className="menu__tag">Competitive 7×7 block puzzle</p>
      </div>

      <div className="menu__float" aria-hidden="true">
        {pieces.map((p, i) => (
          <PieceView key={p.id} piece={p} className={`float-piece float-piece--${i}`} />
        ))}
      </div>

      <div className="menu__modes">
        <button type="button" className="mode mode--classic" onClick={() => onPlay('classic')}>
          <span className="mode__name">CLASSIC</span>
          <span className="mode__desc">Endless offline run{best ? ` · Best ${best}` : ''}</span>
          <span className="mode__go">▶</span>
        </button>
        <button type="button" className="mode mode--battle" onClick={() => onPlay('battle')}>
          <span className="mode__name">BATTLE</span>
          <span className="mode__desc">Hybrid duel vs VOLT-X bot</span>
          <span className="mode__go">▶</span>
        </button>
        <div className="seg" role="radiogroup" aria-label="Bot difficulty">
          {LEVELS.map((d) => (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={difficulty === d}
              className={`seg__btn${difficulty === d ? ' is-on' : ''}`}
              onClick={() => onDifficulty(d)}
            >
              {AI_PROFILES[d].label}
            </button>
          ))}
        </div>
      </div>

      <ul className="menu__how">
        <li>
          <b>Drag</b> blocks onto the grid
        </li>
        <li>
          <b>Fill</b> a row or column to shock it away
        </li>
        <li>
          <b>Chain</b> combos to auto-fire attacks
        </li>
      </ul>
    </div>
  )
}

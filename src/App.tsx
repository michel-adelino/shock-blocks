import { useEffect, useMemo, useState } from 'react'
import { BattleMode } from './components/BattleMode'
import { ClassicMode } from './components/ClassicMode'
import { MainMenu } from './components/MainMenu'
import { anchorRef } from './fx/anchors'
import { installAudio, isMuted, setMuted } from './fx/audio'
import { FxLayer } from './fx/FxLayer'
import type { Difficulty } from './game/ai'
import { readStore, writeStore } from './game/storage'
import './styles/game.css'

type Screen = 'menu' | 'classic' | 'battle'

const DIFF_KEY = 'electro-block:difficulty'
const loadDifficulty = (): Difficulty => {
  const v = readStore(DIFF_KEY)
  return v === 'easy' || v === 'hard' ? v : 'normal'
}

const FEATURES = [
  '7×7 board with drag-and-drop',
  'Offline Classic Mode',
  'Hybrid Battle vs simulated opponent',
  'Automatic combo attacks: Static · Scramble · Overload',
  'Animated blue & red side lightning',
  'Electric shock on every clear',
  'Portrait, touch-first, 60 fps',
]

export default function App() {
  const [screen, setScreen] = useState<Screen>('menu')
  const [difficulty, setDifficulty] = useState<Difficulty>(loadDifficulty)
  const [muted, setMutedState] = useState(isMuted)
  const frameRef = useMemo(() => anchorRef('frame'), [])

  useEffect(() => installAudio(), [])

  const chooseDifficulty = (d: Difficulty) => {
    setDifficulty(d)
    writeStore(DIFF_KEY, d)
  }

  const toggleMute = () => {
    setMuted(!muted)
    setMutedState(!muted)
  }

  const toMenu = () => setScreen('menu')

  return (
    <div className="stage">
      <aside className="pitch" aria-label="About this prototype">
        <div className="pitch__logo">
          <span className="title__a">ELECTRO</span> <span className="title__b">BLOCK</span>
        </div>
        <p className="pitch__lead">Phase 1 · playable prototype</p>
        <ul className="pitch__list">
          {FEATURES.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
        <p className="pitch__note">Use the mouse to drag pieces, or open this page on a phone for touch play.</p>
      </aside>

      <main className="phone" ref={frameRef}>
        <div className="bg-grid" aria-hidden="true" />
        {screen === 'menu' && (
          <MainMenu
            difficulty={difficulty}
            onDifficulty={chooseDifficulty}
            onPlay={setScreen}
            muted={muted}
            onToggleMute={toggleMute}
          />
        )}
        {screen === 'classic' && <ClassicMode onExit={toMenu} />}
        {screen === 'battle' && <BattleMode difficulty={difficulty} onExit={toMenu} />}
      </main>

      <FxLayer />
    </div>
  )
}

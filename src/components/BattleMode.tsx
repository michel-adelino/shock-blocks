import { useEffect, useMemo, useState } from 'react'
import { AI_PROFILES } from '../game/ai'
import type { Difficulty } from '../game/ai'
import { BATTLE } from '../game/battle'
import { BattleGame } from '../game/battleGame'
import { previewClears } from '../game/board'
import { useDrag } from '../hooks/useDrag'
import { useStore } from '../hooks/useStore'
import { BannerLayer } from './BannerLayer'
import { BoardView } from './BoardView'
import { ComboMeter } from './ComboMeter'
import { DragLayer } from './DragLayer'
import { HpBar } from './HpBar'
import { BackIcon, BoltIcon } from './Icons'
import { ResultModal } from './ResultModal'
import { TrayView } from './TrayView'

const fmt = (s: number) => {
  const t = Math.ceil(s)
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`
}

const RESULT = {
  win: { title: 'VICTORY', tone: 'blue', subtitle: 'VOLT-X has been short-circuited' },
  lose: { title: 'DEFEAT', tone: 'red', subtitle: 'VOLT-X overpowered your grid' },
  draw: { title: 'DRAW', tone: 'gold', subtitle: 'Equal charge — rematch?' },
  end: { title: 'MATCH OVER', tone: 'gold', subtitle: '' },
} as const

export function BattleMode({ difficulty, onExit }: { difficulty: Difficulty; onExit: () => void }) {
  const [game] = useState(() => new BattleGame(difficulty))
  useStore(game)

  useEffect(() => {
    game.start()
    return () => game.stop()
  }, [game])

  const me = game.fields.blue
  const bot = game.fields.red
  const playing = game.phase === 'playing'

  const { drag, ghost, floatRef, bind } = useDrag({
    enabled: playing,
    canPlace: (i, r, c) => me.canPlace(i, r, c),
    onDrop: (i, r, c, id) => game.playerPlace(i, r, c, id),
  })

  const board = me.board
  const dragPiece = drag?.piece
  const ghostView = useMemo(
    () => (dragPiece && ghost ? { piece: dragPiece, row: ghost.row, col: ghost.col } : null),
    [dragPiece, ghost],
  )
  const preview = useMemo(
    () => (ghostView ? previewClears(board, ghostView.piece, ghostView.row, ghostView.col) : null),
    [board, ghostView],
  )

  const result = game.outcome ? RESULT[game.outcome] : null

  return (
    <div className="screen battle">
      <header className="topbar">
        <button type="button" className="icon-btn" onClick={onExit} aria-label="Back to menu">
          <BackIcon />
        </button>
        <div className="fighter fighter--red">
          <div className="avatar avatar--red">
            <BoltIcon />
          </div>
          <div className="fighter__info">
            <div className="fighter__name">
              VOLT-X <span className="tag tag--red">BOT · {AI_PROFILES[difficulty].label}</span>
            </div>
            <HpBar side="red" hp={game.hp.red} max={BATTLE.maxHp} />
          </div>
        </div>
        <div className={`timer${playing && game.timeLeft <= 15 ? ' timer--low' : ''}`}>{fmt(game.timeLeft)}</div>
      </header>

      <section className="opp-zone">
        <div className="opp-board">
          <BoardView board={bot.board} side="red" mini ghost={game.botGhost} zaps={bot.zaps} stuck={game.stuck.red} />
          <BannerLayer side="red" />
        </div>
        <TrayView tray={bot.tray} side="red" board={bot.board} mini scrambledId={bot.scrambledId} />
      </section>

      <div className="vs-strip">
        <ComboMeter side="blue" combo={me.combo} hint />
        <div className="vs">VS</div>
        <ComboMeter side="red" combo={bot.combo} />
      </div>

      <div className="board-slot">
        <BoardView
          board={board}
          side="blue"
          ghost={ghostView}
          preview={preview}
          zaps={me.zaps}
          stuck={game.stuck.blue}
        />
        <BannerLayer side="blue" />
      </div>

      <div className="player-bar">
        <div className="avatar avatar--blue">YOU</div>
        <HpBar side="blue" hp={game.hp.blue} max={BATTLE.maxHp} />
      </div>

      <TrayView
        tray={me.tray}
        side="blue"
        board={board}
        dragIndex={drag?.index ?? null}
        scrambledId={me.scrambledId}
        bind={bind}
      />
      <DragLayer drag={drag} floatRef={floatRef} />

      {(game.phase === 'countdown' || game.showFight) && (
        <div className={`countdown${game.showFight ? ' countdown--fight' : ''}`}>
          <span key={game.showFight ? 'fight' : game.countdown} className="countdown__num">
            {game.showFight ? 'FIGHT!' : game.countdown}
          </span>
          {!game.showFight && (
            <p className="countdown__hint">
              Clear lines to damage VOLT-X.
              <br />
              Combos fire attacks automatically.
            </p>
          )}
        </div>
      )}

      {result && (
        <ResultModal
          tone={result.tone}
          title={result.title}
          subtitle={result.subtitle}
          stats={[
            { label: 'YOUR HP', value: Math.ceil(game.hp.blue) },
            { label: 'DAMAGE DEALT', value: game.stats.dealt.blue },
            { label: 'MAX COMBO', value: `x${me.stats.maxCombo}` },
            { label: 'ATTACKS SENT', value: game.stats.attacks.blue },
          ]}
          primary={{ label: 'REMATCH', onClick: () => game.start() }}
          secondary={{ label: 'MENU', onClick: onExit }}
        />
      )}
    </div>
  )
}

import { useMemo, useState } from 'react'
import { previewClears } from '../game/board'
import { ClassicGame } from '../game/classicGame'
import { useDrag } from '../hooks/useDrag'
import { useStore } from '../hooks/useStore'
import { BannerLayer } from './BannerLayer'
import { BoardView } from './BoardView'
import { ComboMeter } from './ComboMeter'
import { DragLayer } from './DragLayer'
import { BackIcon } from './Icons'
import { ResultModal } from './ResultModal'
import { TrayView } from './TrayView'

export function ClassicMode({ onExit }: { onExit: () => void }) {
  const [game] = useState(() => new ClassicGame())
  useStore(game)
  const field = game.field

  const { drag, ghost, floatRef, bind } = useDrag({
    enabled: !game.over,
    canPlace: (i, r, c) => field.canPlace(i, r, c),
    onDrop: (i, r, c, id) => game.place(i, r, c, id),
  })

  const board = field.board
  const dragPiece = drag?.piece
  const ghostView = useMemo(
    () => (dragPiece && ghost ? { piece: dragPiece, row: ghost.row, col: ghost.col } : null),
    [dragPiece, ghost],
  )
  const preview = useMemo(
    () => (ghostView ? previewClears(board, ghostView.piece, ghostView.row, ghostView.col) : null),
    [board, ghostView],
  )

  return (
    <div className="screen classic">
      <header className="topbar">
        <button type="button" className="icon-btn" onClick={onExit} aria-label="Back to menu">
          <BackIcon />
        </button>
        <div className="scorebox">
          <span className="scorebox__label">SCORE</span>
          <span key={field.score} className="scorebox__value">
            {field.score}
          </span>
        </div>
        <div className="bestbox">
          <span className="scorebox__label">BEST</span>
          <span className="bestbox__value">{game.best}</span>
        </div>
      </header>

      <div className="classic__strip">
        <ComboMeter side="blue" combo={field.combo} />
        <div className="classic__lines">
          <span className="scorebox__label">LINES</span>
          <span className="bestbox__value">{field.stats.lines}</span>
        </div>
      </div>

      <div className="board-slot">
        <BoardView board={board} side="blue" ghost={ghostView} preview={preview} zaps={field.zaps} stuck={game.over} />
        <BannerLayer side="blue" />
      </div>

      <TrayView tray={field.tray} side="blue" board={board} dragIndex={drag?.index ?? null} bind={bind} />
      <DragLayer drag={drag} floatRef={floatRef} />

      {game.over && (
        <ResultModal
          tone={game.newBest ? 'gold' : 'red'}
          title="OVERLOAD"
          subtitle="No space left for your pieces"
          badge={game.newBest ? 'NEW BEST!' : undefined}
          stats={[
            { label: 'SCORE', value: field.score },
            { label: 'BEST', value: game.best },
            { label: 'LINES', value: field.stats.lines },
            { label: 'MAX COMBO', value: `x${field.stats.maxCombo}` },
          ]}
          primary={{ label: 'PLAY AGAIN', onClick: () => game.restart() }}
          secondary={{ label: 'MENU', onClick: onExit }}
        />
      )}
    </div>
  )
}

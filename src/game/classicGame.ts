import { filledCells } from './board'
import { bus } from './events'
import { Field } from './field'
import { shockLabel } from './scoring'
import { readStore, writeStore } from './storage'
import { Store } from './store'

const BEST_KEY = 'electro-block:best'

export const loadBest = (): number => Number(readStore(BEST_KEY) ?? 0) || 0

/** Offline Classic Mode: endless, chase the high score. */
export class ClassicGame extends Store {
  field = new Field()
  best = loadBest()
  over = false
  newBest = false

  restart() {
    this.field.reset()
    this.over = false
    this.newBest = false
    this.changed()
  }

  place(index: number, row: number, col: number, pieceId: number): boolean {
    if (this.over || this.field.tray[index]?.id !== pieceId) return false
    const res = this.field.place(index, row, col)
    if (!res) {
      bus.emit({ type: 'invalid' })
      return false
    }

    bus.emit({ type: 'place', side: 'blue', cells: res.placed })
    if (res.lines > 0) {
      bus.emit({
        type: 'clear',
        side: 'blue',
        rows: res.rows,
        cols: res.cols,
        cells: res.cleared,
        lines: res.lines,
        combo: res.combo,
      })
      const big = shockLabel(res.lines)
      if (big || res.combo >= 2) {
        bus.emit({
          type: 'banner',
          side: 'blue',
          text: big ?? `COMBO x${res.combo}`,
          sub: big && res.combo >= 2 ? `COMBO x${res.combo} · +${res.points}` : `+${res.points}`,
          tone: res.lines >= 3 ? 'gold' : 'blue',
        })
      }
    }

    if (this.field.score > this.best) {
      this.best = this.field.score
      this.newBest = true
      writeStore(BEST_KEY, String(this.best))
    }

    if (!this.field.hasMove()) {
      this.over = true
      bus.emit({ type: 'banner', side: 'blue', text: 'NO MOVES', sub: 'SYSTEM OVERLOAD', tone: 'red' })
      bus.emit({ type: 'overload', side: 'blue', cells: filledCells(this.field.board) })
      bus.emit({ type: 'game-over', outcome: 'end' })
    }
    this.changed()
    return true
  }
}

import { AI_PROFILES, chooseMove } from './ai'
import type { Difficulty } from './ai'
import {
  ATTACK_LABEL,
  BATTLE,
  attackForCombo,
  blowCells,
  damageFor,
  dropJunk,
  junkRow,
  scrambleTray,
} from './battle'
import type { AttackKind } from './battle'
import { bus } from './events'
import type { Outcome } from './events'
import { Field } from './field'
import type { MoveResult } from './field'
import { freshCombo, shockLabel } from './scoring'
import { Store } from './store'
import { other } from './types'
import type { ColoredCell, Piece, Side } from './types'

export type Phase = 'countdown' | 'playing' | 'over'

const perSide = <T,>(v: T): Record<Side, T> => ({ blue: v, red: v })

/**
 * Hybrid Battle Mode: both sides play their own 7×7 board at the same time.
 * Clearing lines damages the opponent. Combos automatically fire attacks at the other board.
 * The red side is a simulated opponent (bot) paced like a human player.
 */
export class BattleGame extends Store {
  readonly difficulty: Difficulty
  fields: Record<Side, Field> = { blue: new Field(), red: new Field() }
  hp = perSide<number>(BATTLE.maxHp)
  phase: Phase = 'countdown'
  countdown = 3
  showFight = false
  timeLeft: number = BATTLE.matchSeconds
  outcome: Outcome | null = null
  /** Where the bot is about to drop its piece (shown on its mini board). */
  botGhost: { piece: Piece; row: number; col: number } | null = null
  stats = { dealt: perSide(0), attacks: perSide(0) }
  stuck = perSide(false)

  private timers = new Set<number>()
  private endAt = 0

  constructor(difficulty: Difficulty) {
    super()
    this.difficulty = difficulty
  }

  // ---------- lifecycle ----------

  start() {
    this.stop()
    this.fields.blue.reset()
    this.fields.red.reset()
    this.hp = perSide<number>(BATTLE.maxHp)
    this.phase = 'countdown'
    this.countdown = 3
    this.showFight = false
    this.timeLeft = BATTLE.matchSeconds
    this.outcome = null
    this.botGhost = null
    this.stats = { dealt: perSide(0), attacks: perSide(0) }
    this.stuck = perSide(false)
    this.changed()
    bus.emit({ type: 'countdown', value: 3 })

    const step = (n: number) =>
      this.later(() => {
        this.countdown = n
        bus.emit({ type: 'countdown', value: n })
        if (n > 0) step(n - 1)
        else this.beginPlay()
        this.changed()
      }, 800)
    step(2)
  }

  stop() {
    for (const id of this.timers) window.clearTimeout(id)
    this.timers.clear()
  }

  private beginPlay() {
    this.phase = 'playing'
    this.showFight = true
    this.later(() => {
      this.showFight = false
      this.changed()
    }, 750)
    this.endAt = performance.now() + BATTLE.matchSeconds * 1000
    this.tickClock()
    this.scheduleBot(1100)
  }

  private tickClock = () => {
    if (this.phase !== 'playing') return
    const left = Math.max(0, (this.endAt - performance.now()) / 1000)
    const secondChanged = Math.ceil(left) !== Math.ceil(this.timeLeft)
    this.timeLeft = left
    if (left <= 0) {
      const { blue, red } = this.hp
      this.finish(blue > red ? 'win' : blue < red ? 'lose' : 'draw')
      return
    }
    if (secondChanged) this.changed()
    this.later(this.tickClock, 200)
  }

  private finish(outcome: Outcome) {
    if (this.phase === 'over') return
    this.phase = 'over'
    this.outcome = outcome
    this.botGhost = null
    this.stop()
    bus.emit({ type: 'game-over', outcome })
    bus.emit({ type: 'storm', side: outcome === 'lose' ? 'red' : 'blue' })
    this.changed()
  }

  private later(fn: () => void, ms: number) {
    const id = window.setTimeout(() => {
      this.timers.delete(id)
      fn()
    }, ms)
    this.timers.add(id)
  }

  // ---------- moves ----------

  playerPlace(index: number, row: number, col: number, pieceId: number): boolean {
    if (this.phase !== 'playing' || this.stuck.blue) return false
    if (this.fields.blue.tray[index]?.id !== pieceId) return false
    return this.move('blue', index, row, col)
  }

  private move(side: Side, index: number, row: number, col: number): boolean {
    const res = this.fields[side].place(index, row, col)
    if (!res) {
      if (side === 'blue') bus.emit({ type: 'invalid' })
      return false
    }
    bus.emit({ type: 'place', side, cells: res.placed })

    if (res.lines > 0) {
      bus.emit({
        type: 'clear',
        side,
        rows: res.rows,
        cols: res.cols,
        cells: res.cleared,
        lines: res.lines,
        combo: res.combo,
      })
      const attack = attackForCombo(res.combo)
      let damage = damageFor(res.lines, res.combo)
      if (attack === 'overload') damage += BATTLE.overloadBonus
      this.announce(side, res, attack, damage)
      if (attack) this.fire(side, attack)
      this.hit(other(side), damage, side)
    }

    this.changed()
    this.checkStuck(side)
    return true
  }

  private announce(side: Side, res: MoveResult, attack: AttackKind | null, damage: number) {
    const big = shockLabel(res.lines)
    if (side === 'blue') {
      if (attack) {
        bus.emit({
          type: 'banner',
          side,
          text: `COMBO x${res.combo}`,
          sub: `${ATTACK_LABEL[attack]} ⚡ ${damage} DMG`,
          tone: attack === 'overload' ? 'gold' : 'blue',
        })
      } else if (big) {
        bus.emit({ type: 'banner', side, text: big, sub: `${damage} DMG`, tone: 'blue' })
      }
    } else if (attack || big) {
      bus.emit({
        type: 'banner',
        side,
        text: attack ? `x${res.combo} ${ATTACK_LABEL[attack]}` : (big ?? ''),
        tone: 'red',
        small: true,
      })
    }
  }

  private hit(target: Side, amount: number, by: Side | null) {
    if (amount <= 0 || this.phase !== 'playing') return
    this.hp[target] = Math.max(0, this.hp[target] - amount)
    if (by) this.stats.dealt[by] += amount
    bus.emit({ type: 'damage', side: target, amount })
    if (this.hp[target] <= 0) this.finish(target === 'red' ? 'win' : 'lose')
  }

  /** Automatic combo effect: lands on the other board after a short lightning travel. */
  private fire(from: Side, kind: AttackKind) {
    this.stats.attacks[from]++
    const to = other(from)
    this.later(() => {
      if (this.phase !== 'playing') return
      const target = this.fields[to]
      let cells: ColoredCell[] = []
      let slot: number | undefined

      if (kind === 'static') {
        const r = dropJunk(target.board, BATTLE.staticJunk)
        target.board = r.board
        cells = r.cells
      } else if (kind === 'overload') {
        const r = junkRow(target.board)
        target.board = r.board
        cells = r.cells
      } else {
        const r = scrambleTray(target.tray)
        target.tray = r.tray
        target.scrambledId = r.pieceId
        if (r.slot >= 0) slot = r.slot
      }

      bus.emit({ type: 'attack', from, to, kind, cells, slot })
      if (kind === 'overload') bus.emit({ type: 'storm', side: from })
      if (to === 'blue') {
        bus.emit({ type: 'banner', side: 'blue', text: `${ATTACK_LABEL[kind]}!`, sub: 'INCOMING ATTACK', tone: 'red' })
      }
      this.changed()
      this.checkStuck(to)
    }, BATTLE.attackTravelMs)
  }

  /** No legal move → short circuit after a beat: take damage, blow up part of the board, redeal. */
  private checkStuck(side: Side) {
    if (this.phase !== 'playing' || this.stuck[side]) return
    const field = this.fields[side]
    if (field.hasMove()) return

    this.stuck[side] = true
    bus.emit({ type: 'banner', side, text: 'NO MOVES!', sub: 'SHORT CIRCUIT…', tone: 'gold', small: side === 'red' })
    this.changed()

    this.later(() => {
      this.stuck[side] = false
      if (this.phase !== 'playing') return
      if (field.hasMove()) {
        this.changed()
        return
      }
      const { board, cells } = blowCells(field.board, BATTLE.shortCircuitBlast)
      field.board = board
      field.addZaps(cells)
      field.redeal()
      field.combo = freshCombo()
      bus.emit({ type: 'short-circuit', side, cells })
      bus.emit({
        type: 'banner',
        side,
        text: 'SHORT CIRCUIT',
        sub: `-${BATTLE.shortCircuitDamage} HP`,
        tone: 'gold',
        small: side === 'red',
      })
      this.hit(side, BATTLE.shortCircuitDamage, null)
      this.changed()
      this.checkStuck(side)
    }, BATTLE.shortCircuitDelay)
  }

  // ---------- bot ----------

  private scheduleBot(delay?: number) {
    if (this.phase !== 'playing') return
    const think = AI_PROFILES[this.difficulty].thinkMs
    this.later(this.botTurn, delay ?? think * (0.65 + Math.random() * 0.7))
  }

  private botTurn = () => {
    if (this.phase !== 'playing') return
    const field = this.fields.red
    if (this.stuck.red) return this.scheduleBot(600)

    const move = chooseMove(field.board, field.tray, this.difficulty)
    const piece = move ? field.tray[move.index] : null
    if (!move || !piece) {
      this.checkStuck('red')
      return this.scheduleBot(800)
    }

    // Show where the bot is about to drop its piece, then place it.
    this.botGhost = { piece, row: move.row, col: move.col }
    this.changed()
    this.later(() => {
      this.botGhost = null
      if (this.phase !== 'playing') return
      const stillValid =
        field.tray[move.index]?.id === piece.id && field.canPlace(move.index, move.row, move.col)
      if (stillValid) this.move('red', move.index, move.row, move.col)
      else this.changed()
      this.scheduleBot()
    }, 420)
  }
}

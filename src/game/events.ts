import type { AttackKind } from './battle'
import type { ColoredCell, Side } from './types'

/**
 * Game → presentation events. The game logic only describes what happened; the
 * effects layer, the audio and the UI banners each listen and react on their own.
 * (In Unity this maps to a C# event / message bus.)
 */
export type GameEvent =
  | { type: 'pickup' }
  | { type: 'drop-cancel' }
  | { type: 'invalid' }
  | { type: 'place'; side: Side; cells: ColoredCell[] }
  | {
      type: 'clear'
      side: Side
      rows: number[]
      cols: number[]
      cells: ColoredCell[]
      lines: number
      combo: number
    }
  | { type: 'attack'; from: Side; to: Side; kind: AttackKind; cells: ColoredCell[]; slot?: number }
  | { type: 'damage'; side: Side; amount: number }
  | { type: 'short-circuit'; side: Side; cells: ColoredCell[] }
  | { type: 'overload'; side: Side; cells: ColoredCell[] }
  | { type: 'storm'; side: Side }
  | { type: 'banner'; side: Side; text: string; sub?: string; tone: BannerTone; small?: boolean }
  | { type: 'countdown'; value: number }
  | { type: 'game-over'; outcome: Outcome }
  | { type: 'strike'; x: number; y: number; side: Side }

export type BannerTone = 'blue' | 'red' | 'gold' | 'white'
export type Outcome = 'win' | 'lose' | 'draw' | 'end'

type Listener = (e: GameEvent) => void
const listeners = new Set<Listener>()

export const bus = {
  emit(e: GameEvent) {
    for (const l of listeners) l(e)
  },
  on(l: Listener) {
    listeners.add(l)
    return () => {
      listeners.delete(l)
    }
  },
}

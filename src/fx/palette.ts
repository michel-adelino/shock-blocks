import type { CellColor, Side } from '../game/types'

export const SIDE_COLOR: Record<Side, string> = {
  blue: '#4fd8ff',
  red: '#ff3d63',
}

export const BLOCK_HEX: Record<CellColor, string> = {
  cyan: '#38f2ff',
  blue: '#4d7cff',
  violet: '#b35cff',
  yellow: '#ffd23f',
  green: '#3dff9a',
  magenta: '#ff4fd8',
  junk: '#c3cad8',
}
